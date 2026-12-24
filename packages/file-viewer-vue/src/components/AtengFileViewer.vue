<script setup lang="ts">
/**
 * AtengFileViewer 核心文档与工程图纸浏览器原生渲染容器。
 *
 * 封装上游专业渲染核心与常用 Office 预设（Word/Excel/PPT/PDF），
 * 提供三阶智能类型嗅探、双轨 Token 注入、ADR-0004 Blob-JSON 双态拦截、
 * 确定性请求取消、四维 DLP 安全防护、动态防篡改水印，
 * 以及多页受控翻页、多工作表底栏切换、文档大纲 TOC 抽屉与弱引用状态记忆恢复。
 *
 * @author Ateng
 * @since 2026-10-26
 */

import {
  computed,
  ref,
  watch,
  nextTick,
  onMounted,
  onUnmounted,
  type ComponentPublicInstance,
} from 'vue';
import { FileViewer } from '@file-viewer/vue3';
import '@file-viewer/preset-office';
import { registerFileViewerAutoRendererPreset } from '@file-viewer/core';
import { textRenderer } from '@file-viewer/renderer-text';
import { BusinessException } from '@atengk/core';

// 注册纯文本与 Markdown 原生流式渲染预设
registerFileViewerAutoRendererPreset(
  {
    id: 'file-viewer-preset-text',
    label: 'File Viewer text and markdown renderer preset',
    renderers: [textRenderer],
  },
  {
    id: 'text',
    packageName: '@file-viewer/renderer-text',
  },
);
import type {
  AtengFileViewerProps,
  AtengFileViewerEmits,
  AtengFileViewerSlots,
  AtengFileViewerExpose,
  FileViewerDocumentAnchor,
  FileViewerSheet,
} from '../types';
import { detectFileType } from '../utils/sniff';
import { fetchRemoteFileStream } from '../utils/fetcher';
import {
  normalizeWatermark,
  createWatermarkOverlay,
  type WatermarkInstance,
} from '../utils/watermark';
import { setupDlpProtection, type DlpController } from '../utils/dlp';
import {
  resolveViewStateKey,
  saveViewStateHistory,
  restoreViewStateHistory,
} from '../utils/viewStateHistory';
import { resolveThreeTierAssetBaseUrl, createTieredAssetOptions } from '../utils/assets';
import { resolvePresets, type FileViewerPreset } from '../utils/presets';
import {
  DEFAULT_MAX_SIZE,
  FileSizeExceededError,
  parseSizeLimit,
  formatFileSize,
  isFileSizeExceeded,
  type FileViewerDownloadProgress,
} from '../utils/sizeGuard';
import { diagnoseFileViewerError, type FileViewerDiagnostic } from '../utils/diagnostic';
import { extractDocumentHeadings } from '../utils/toc';
import { useResolvedTheme } from '../composables/useResolvedTheme';

defineOptions({
  name: 'AtengFileViewer',
});

interface InnerViewerPublicMethods {
  zoomIn?: () => void;
  zoomOut?: () => void;
  resetZoom?: () => void;
  rotate?: () => void;
  downloadOriginalFile?: () => Promise<void>;
  printRenderedHtml?: () => Promise<void>;
  getViewState?: () => Record<string, unknown> | null;
  applyViewState?: (state: Record<string, unknown>, options?: unknown) => Promise<unknown>;
  collectDocumentAnchors?: () => Promise<FileViewerDocumentAnchor[]>;
  scrollToAnchor?: (anchor: FileViewerDocumentAnchor | string) => Promise<boolean>;
  getScrollContainer?: () => HTMLElement | null;
  destroy?: () => void;
}

const props = withDefaults(defineProps<AtengFileViewerProps>(), {
  url: '',
  file: undefined,
  fileName: '',
  fileType: '',
  page: undefined,
  sheet: undefined,
  sheets: () => [],
  showSheetBar: true,
  showToc: true,
  tocList: () => [],
  preserveViewState: true,
  height: '100%',
  width: '100%',
  showToolbar: true,
  theme: 'auto',
  auth: true,
  headers: () => ({}),
  options: () => ({}),
  customClass: '',
  downloadable: true,
  printable: true,
  copyable: true,
  contextMenu: true,
  watermark: undefined,
  assetBaseUrl: undefined,
  preset: undefined,
  maxSize: DEFAULT_MAX_SIZE,
  password: '',
});

const emit = defineEmits<AtengFileViewerEmits>();
defineSlots<AtengFileViewerSlots>();

// 内部核心容器引用与渲染状态
const containerRef = ref<HTMLElement | null>(null);
const innerFileViewerRef = ref<(ComponentPublicInstance & InnerViewerPublicMethods) | null>(null);
const resolvedTheme = useResolvedTheme(() => props.theme);
const isLoading = ref<boolean>(true);
const loadError = ref<unknown>(null);
const reloadKey = ref<number>(0);
const zoomScale = ref<number>(1);
const rotationDegree = ref<number>(0);
let isUnmounted = false;
let loadSeq = 0;
let tocScanTimer: ReturnType<typeof setTimeout> | null = null;
const pendingRevokeTimers = new Map<ReturnType<typeof setTimeout>, string>();

// SizeGuard 大文件防崩护栏与下载进度状态
const isSizeGuarded = ref<boolean>(false);
const isForceRendered = ref<boolean>(false);
const currentFileSize = ref<number>(0);
const downloadProgress = ref<FileViewerDownloadProgress>({
  loaded: 0,
  total: undefined,
  percent: 0,
  speed: 0,
  formattedSpeed: '0 KB/s',
  formattedLoaded: '0 B',
  formattedTotal: '未知大小',
});

// 结构化异常诊断与加密文档原地密码解密状态 (#137)
const currentDiagnostic = ref<FileViewerDiagnostic | null>(null);
const isPasswordRequired = ref<boolean>(false);
const currentPassword = ref<string>(props.password || '');
const passwordInputVal = ref<string>('');
const showPasswordText = ref<boolean>(false);
const isDecrypting = ref<boolean>(false);
const passwordErrorMessage = ref<string>('');

// 多页受控状态
const currentPage = ref<number>(props.page ?? 1);
const pageCount = ref<number>(props.page ? Math.max(props.page, 1) : 1);
const inputPage = ref<number>(props.page ?? 1);

// 多工作表受控状态
const currentSheet = ref<number | string>(props.sheet ?? 0);
const detectedSheets = ref<FileViewerSheet[]>([]);

// 目录大纲 (TOC) 状态
const isTocOpen = ref<boolean>(false);
const internalTocList = ref<FileViewerDocumentAnchor[]>([]);
const resolvedTocList = computed<FileViewerDocumentAnchor[]>(() => {
  if (props.tocList && props.tocList.length > 0) {
    return props.tocList;
  }
  return internalTocList.value;
});

// DLP 与水印运行时实例引用
let watermarkInstance: WatermarkInstance | null = null;
let dlpController: DlpController | null = null;

// 远程拉取结果与取消令牌
const resolvedFile = ref<File | undefined>(undefined);
const resolvedFileName = ref<string>('');
const resolvedFileType = ref<string>('');
const createdObjectUrl = ref<string>('');
let activeAbortController: AbortController | null = null;

// 释放前序创建的 ObjectURL
function releaseObjectUrl() {
  if (createdObjectUrl.value && typeof URL !== 'undefined') {
    URL.revokeObjectURL(createdObjectUrl.value);
    createdObjectUrl.value = '';
  }
}

// 计算当前展示的文件名
const computedFileName = computed<string>(() => {
  if (props.fileName) return props.fileName;
  if (resolvedFileName.value) return resolvedFileName.value;
  if (props.file instanceof File) return props.file.name;
  if (props.url) {
    const part0 = props.url.split('?')[0];
    const clean = part0 ? part0.split('#')[0] : '';
    if (clean) {
      const slashIdx = clean.lastIndexOf('/');
      if (slashIdx >= 0) {
        const extracted = clean.slice(slashIdx + 1);
        if (extracted) {
          try {
            return decodeURIComponent(extracted);
          } catch {
            return extracted;
          }
        }
      }
    }
  }
  return 'document';
});

// 计算当前展示的文件类型/扩展名
const computedFileType = computed<string>(() => {
  if (props.fileType) return props.fileType.toLowerCase().replace(/^\./, '');
  if (resolvedFileType.value) return resolvedFileType.value;
  const name = computedFileName.value;
  const dotIdx = name.lastIndexOf('.');
  if (dotIdx >= 0) {
    return name.slice(dotIdx + 1).toLowerCase();
  }
  return '';
});

// 计算合并后的工作表列表 (保底返回数组)
const resolvedSheets = computed<FileViewerSheet[]>(() => {
  if (props.sheets && props.sheets.length > 0) {
    return props.sheets;
  }
  if (detectedSheets.value.length > 0) {
    return detectedSheets.value;
  }
  const ext = computedFileType.value;
  if (['xlsx', 'xls', 'csv', 'tsv', 'ods', 'fods'].includes(ext)) {
    return [{ id: 0, name: 'Sheet1' }];
  }
  return [];
});

// 是否展示底栏工作表 Tab 条
const shouldShowSheetBar = computed<boolean>(() => {
  if (props.showSheetBar === false) return false;
  return resolvedSheets.value.length > 0;
});

// 计算容器样式
const containerStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height;
  const w = typeof props.width === 'number' ? `${props.width}px` : props.width;
  return {
    height: h,
    width: w,
  };
});

// 规范化文件来源对象: Blob 自动包装为带文件名的 File
const normalizedFile = computed<File | Blob | undefined>(() => {
  if (resolvedFile.value) return resolvedFile.value;
  if (!props.file) return undefined;
  if (props.file instanceof File) return props.file;
  if (props.file instanceof Blob && typeof File !== 'undefined') {
    const name = computedFileName.value.includes('.')
      ? computedFileName.value
      : `${computedFileName.value}.${computedFileType.value || 'bin'}`;
    return new File([props.file], name, { type: props.file.type });
  }
  return props.file;
});

// 获取用于记忆阅读状态的唯一标识
function getStorageKey(): unknown {
  return resolveViewStateKey({
    file: props.file || resolvedFile.value,
    url: props.url,
    fileName: computedFileName.value,
  });
}

// 计算当前生效的三级弹性资产基地址
const effectiveAssetBaseUrl = computed<string>(() => {
  return resolveThreeTierAssetBaseUrl({ localOverride: props.assetBaseUrl });
});

// 计算当前生效的动态预设列表 (去重合并全局预设与局部预设)
const effectivePresets = computed<FileViewerPreset[]>(() => {
  return resolvePresets(props.preset);
});

// 计算根据基地址自动生成的各重型内核 options
const tieredAssetOptions = computed(() => {
  return createTieredAssetOptions(effectiveAssetBaseUrl.value);
});

// 计算传递给底层渲染器的 options
const mergedOptions = computed(() => {
  // 聚合各动态预设中的默认 options
  const presetOptions = effectivePresets.value.reduce<Record<string, unknown>>((acc, p) => {
    if (p.options) {
      return { ...acc, ...p.options };
    }
    return acc;
  }, {});

  return {
    theme: resolvedTheme.value,
    styleIsolation: (props.options?.styleIsolation as string) || 'none',
    toolbar: false,
    ...tieredAssetOptions.value,
    ...presetOptions,
    ...(currentPassword.value ? { password: currentPassword.value } : {}),
    ...props.options,
  };
});

// 错误信息展示计算
const errorMessage = computed<string>(() => {
  if (!loadError.value) return '';
  if (loadError.value instanceof BusinessException) {
    return loadError.value.msg || loadError.value.message || '业务接口异常';
  }
  if (loadError.value instanceof Error) {
    return loadError.value.message;
  }
  return '文档预览加载失败';
});

const errorTraceId = computed<string>(() => {
  if (loadError.value instanceof BusinessException && loadError.value.traceId) {
    return loadError.value.traceId;
  }
  return '';
});

// 保存当前阅读状态至 WeakMap / LRU
function captureAndSaveViewState(): void {
  if (!props.preserveViewState) return;
  const key = getStorageKey();
  if (!key) return;

  const inner = innerFileViewerRef.value;
  const innerState = inner?.getViewState ? inner.getViewState() : null;
  const scrollContainer = inner?.getScrollContainer ? inner.getScrollContainer() : null;

  saveViewStateHistory(key, {
    page: currentPage.value,
    sheet: currentSheet.value,
    zoomScale: zoomScale.value,
    rotation: rotationDegree.value,
    scroll: scrollContainer
      ? { top: scrollContainer.scrollTop, left: scrollContainer.scrollLeft }
      : undefined,
    viewState: innerState || undefined,
  });
}

// 恢复历史阅读状态
async function restoreSavedViewState(): Promise<void> {
  if (!props.preserveViewState) return;
  const key = getStorageKey();
  if (!key) return;

  const saved = restoreViewStateHistory(key);
  if (!saved) return;

  if (typeof saved.zoomScale === 'number') {
    zoomScale.value = saved.zoomScale;
  }
  if (typeof saved.rotation === 'number') {
    rotationDegree.value = saved.rotation;
  }
  if (typeof saved.page === 'number' && saved.page > 0) {
    currentPage.value = saved.page;
    inputPage.value = saved.page;
  }
  if (saved.sheet !== undefined) {
    currentSheet.value = saved.sheet;
  }

  await nextTick();
  const inner = innerFileViewerRef.value;
  if (inner) {
    if (saved.viewState && inner.applyViewState) {
      try {
        await inner.applyViewState(saved.viewState);
      } catch {
        // 忽略底层不支持的状态应用
      }
    }
    if (saved.scroll && inner.getScrollContainer) {
      const scrollEl = inner.getScrollContainer();
      if (scrollEl) {
        if (saved.scroll.top !== undefined) scrollEl.scrollTop = saved.scroll.top;
        if (saved.scroll.left !== undefined) scrollEl.scrollLeft = saved.scroll.left;
      }
    }
  }
}

// 判断当前声明的目标格式是否为非 JSON（用于本地 Blob 双态错误识别防误伤）
function isNonJsonTarget(): boolean {
  if (props.fileType) {
    const clean = props.fileType.trim().toLowerCase().replace(/^\./, '');
    return clean.length > 0 && clean !== 'json';
  }
  const candidateName = props.fileName || (props.file instanceof File ? props.file.name : '');
  const dotIdx = candidateName.lastIndexOf('.');
  if (dotIdx >= 0) {
    const ext = candidateName.slice(dotIdx + 1).toLowerCase();
    return ext.length > 0 && ext !== 'json';
  }
  return false;
}

// 判断当前声明的目标格式是否为 PDF（用于上游渲染器静默吞异常时的前置预检）
function isPdfTarget(): boolean {
  if (props.fileType) {
    return props.fileType.trim().toLowerCase().replace(/^\./, '') === 'pdf';
  }
  const candidateName = props.fileName || (props.file instanceof File ? props.file.name : '');
  const dotIdx = candidateName.lastIndexOf('.');
  return dotIdx >= 0 && candidateName.slice(dotIdx + 1).toLowerCase() === 'pdf';
}

// 轻量预检 PDF 头部损坏与 /Encrypt 加密标记（仅读取头尾切片，规避大文件全量读入）
async function precheckPdfBlob(blob: Blob): Promise<'corrupted' | 'encrypted' | null> {
  if (blob.size <= 0) return 'corrupted';
  const headSlice = blob.slice(0, Math.min(blob.size, 32 * 1024));
  const headText = await headSlice.text();
  if (!headText.slice(0, 1024).includes('%PDF-')) {
    return 'corrupted';
  }
  if (!currentPassword.value) {
    const tailStart = Math.max(0, blob.size - 64 * 1024);
    const tailText = tailStart === 0 ? headText : await blob.slice(tailStart, blob.size).text();
    const combined = tailStart === 0 ? headText : `${headText}\n${tailText}`;
    if (/\/Encrypt\s+\d+\s+\d+\s+R\b/.test(combined) || /\/Filter\s*\/Standard\b/.test(combined)) {
      return 'encrypted';
    }
  }
  return null;
}

// 异步加载与类型嗅探流程
async function loadSource(preserveForce = false) {
  const currentSeq = ++loadSeq;
  if (activeAbortController) {
    if (typeof activeAbortController.abort === 'function') {
      activeAbortController.abort();
    }
    activeAbortController = null;
  }
  releaseObjectUrl();

  resolvedFile.value = undefined;
  resolvedFileName.value = '';
  resolvedFileType.value = '';
  loadError.value = null;
  currentDiagnostic.value = null;
  isLoading.value = true;
  zoomScale.value = 1;
  rotationDegree.value = 0;
  internalTocList.value = [];
  detectedSheets.value = [];
  isSizeGuarded.value = false;
  if (!preserveForce) {
    isForceRendered.value = false;
  }
  currentFileSize.value = 0;
  downloadProgress.value = {
    loaded: 0,
    total: undefined,
    percent: 0,
    speed: 0,
    formattedSpeed: '0 KB/s',
    formattedLoaded: '0 B',
    formattedTotal: '未知大小',
  };

  // 本地文件模式
  if (props.file) {
    if (props.file instanceof Blob) {
      currentFileSize.value = props.file.size;
      const limit = parseSizeLimit(props.maxSize);
      if (!isForceRendered.value && isFileSizeExceeded(props.file.size, limit)) {
        isSizeGuarded.value = true;
        isLoading.value = false;
        emit('size-guard', { size: props.file.size, maxSize: limit });
        return;
      }

      // ADR-0004 本地双态错误识别：当目标格式明确非 JSON 但 Blob MIME 为 application/json 时拦截错误帧
      const mimeType = (props.file.type || '').toLowerCase();
      if (mimeType.includes('application/json') && isNonJsonTarget()) {
        try {
          const text = await props.file.text();
          if (currentSeq !== loadSeq || isUnmounted) return;
          const payload = JSON.parse(text) as {
            code?: number | string;
            msg?: string;
            message?: string;
            traceId?: string;
          } | null;
          if (
            payload &&
            typeof payload === 'object' &&
            ('code' in payload || 'msg' in payload || 'message' in payload)
          ) {
            const bizCode = Number(payload.code) || 400;
            const bizMsg = payload.msg || payload.message || '文件流业务异常';
            handleError(new BusinessException(bizCode, bizMsg, payload.traceId));
            return;
          }
        } catch {
          // 非合法 JSON 文本时继续按常规二进制流处理
        }
        if (currentSeq !== loadSeq || isUnmounted) return;
      }

      if (isPdfTarget()) {
        try {
          const pdfIssue = await precheckPdfBlob(props.file);
          if (currentSeq !== loadSeq || isUnmounted) return;
          if (pdfIssue === 'corrupted') {
            handleError(new Error('Invalid PDF structure: missing %PDF- header'));
            return;
          }
          if (pdfIssue === 'encrypted') {
            handleError(new Error('Password required to decrypt encrypted PDF'));
            return;
          }
        } catch {
          // 忽略切片读取异常，交由底层渲染器兜底
        }
        if (currentSeq !== loadSeq || isUnmounted) return;
      }

      try {
        const slice = props.file.slice(0, 2048);
        const buf = await slice.arrayBuffer();
        if (currentSeq !== loadSeq || isUnmounted) return;
        const detected = detectFileType({
          explicitType: props.fileType,
          fileName: props.fileName || (props.file instanceof File ? props.file.name : undefined),
          buffer: buf,
        });
        if (detected) {
          resolvedFileType.value = detected;
        }
      } catch {
        // 忽略嗅探异常
      }
    }
    if (currentSeq !== loadSeq || isUnmounted) return;
    isLoading.value = false;
    return;
  }

  // 远程 URL 模式
  if (props.url) {
    const isHttpUrl = /^(?:https?:\/\/|\/)/i.test(props.url);
    if (!isHttpUrl) {
      isLoading.value = false;
      return;
    }

    const limit = parseSizeLimit(props.maxSize);
    const controller = new AbortController();
    activeAbortController = controller;
    try {
      const result = await fetchRemoteFileStream(props.url, {
        signal: controller.signal,
        fileName: props.fileName,
        fileType: props.fileType,
        headers: props.headers,
        auth: props.auth,
        maxSizeBytes: isForceRendered.value ? undefined : limit,
        onProgress: progress => {
          if (currentSeq !== loadSeq || isUnmounted) return;
          downloadProgress.value = progress;
          if (progress.total) {
            currentFileSize.value = progress.total;
          } else if (progress.loaded) {
            currentFileSize.value = progress.loaded;
          }
          emit('progress', progress);
        },
      });

      if (currentSeq !== loadSeq || isUnmounted) {
        if (result.objectUrl && typeof URL !== 'undefined') {
          URL.revokeObjectURL(result.objectUrl);
        }
        return;
      }

      resolvedFile.value = result.file;
      resolvedFileName.value = result.fileName;
      resolvedFileType.value = result.fileType;
      createdObjectUrl.value = result.objectUrl;
      currentFileSize.value = result.file.size;

      if (!isForceRendered.value && isFileSizeExceeded(result.file.size, limit)) {
        isSizeGuarded.value = true;
        isLoading.value = false;
        emit('size-guard', { size: result.file.size, maxSize: limit });
        return;
      }

      isLoading.value = false;
    } catch (err: unknown) {
      if (currentSeq !== loadSeq || isUnmounted) {
        return;
      }
      if (err instanceof FileSizeExceededError) {
        currentFileSize.value = err.size;
        isSizeGuarded.value = true;
        isLoading.value = false;
        emit('size-guard', { size: err.size, maxSize: err.maxSize });
        return;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      handleError(err);
    }
    return;
  }

  isLoading.value = false;
}

/**
 * 解除 SizeGuard 拦截并强制渲染大文件。
 */
function forceRender(): void {
  isForceRendered.value = true;
  isSizeGuarded.value = false;
  if (!props.file && !resolvedFile.value && props.url) {
    void loadSource(true);
  }
}

// 外部受控密码属性同步
watch(
  () => props.password,
  newPwd => {
    currentPassword.value = newPwd || '';
  },
);

// 切换新文件源时重置密码与诊断状态，避免旧文档异常残留
watch(
  () => [props.url, props.file],
  () => {
    isPasswordRequired.value = false;
    passwordErrorMessage.value = '';
    passwordInputVal.value = '';
    currentPassword.value = props.password || '';
    currentDiagnostic.value = null;
  },
);

// 监听文件来源变化
watch(
  () => [props.url, props.file, reloadKey.value],
  () => {
    void loadSource();
  },
  { immediate: true },
);

// 监听外部受控页码变化
watch(
  () => props.page,
  newPage => {
    if (newPage !== undefined && newPage !== currentPage.value) {
      setPage(newPage);
    }
  },
);

// 监听外部受控工作表变化
watch(
  () => props.sheet,
  newSheet => {
    if (newSheet !== undefined && newSheet !== currentSheet.value) {
      setSheet(newSheet);
    }
  },
);

function applyWatermark(): void {
  if (watermarkInstance) {
    watermarkInstance.destroy();
    watermarkInstance = null;
  }
  const container = containerRef.value;
  if (!container) return;

  const normalized = normalizeWatermark(props.watermark);
  if (normalized) {
    watermarkInstance = createWatermarkOverlay(container, normalized);
  }
}

onMounted(() => {
  const container = containerRef.value;
  if (container) {
    dlpController = setupDlpProtection(container, () => ({
      downloadable: props.downloadable,
      printable: props.printable,
      copyable: props.copyable,
      contextMenu: props.contextMenu,
    }));
    applyWatermark();
  }
});

watch(
  () => props.watermark,
  () => {
    applyWatermark();
  },
  { deep: true },
);

watch(
  () => [props.downloadable, props.printable, props.copyable, props.contextMenu],
  () => {
    dlpController?.update();
  },
);

onUnmounted(() => {
  isUnmounted = true;
  loadSeq++;
  captureAndSaveViewState();
  if (tocScanTimer !== null) {
    clearTimeout(tocScanTimer);
    tocScanTimer = null;
  }
  for (const [timerId, blobUrl] of pendingRevokeTimers.entries()) {
    clearTimeout(timerId);
    if (typeof URL !== 'undefined') {
      URL.revokeObjectURL(blobUrl);
    }
  }
  pendingRevokeTimers.clear();
  if (activeAbortController) {
    if (typeof activeAbortController.abort === 'function') {
      activeAbortController.abort();
    }
    activeAbortController = null;
  }
  releaseObjectUrl();
  if (watermarkInstance) {
    watermarkInstance.destroy();
    watermarkInstance = null;
  }
  if (dlpController) {
    dlpController.destroy();
    dlpController = null;
  }
});

// 底层加载成功回调
async function handleLoadComplete() {
  isLoading.value = false;
  loadError.value = null;
  isDecrypting.value = false;

  // 密码解密成功恢复
  if (isPasswordRequired.value) {
    isPasswordRequired.value = false;
    passwordErrorMessage.value = '';
    emit('password-success');
  }
  currentDiagnostic.value = null;

  // 1. 尝试收集目录大纲 (底层 API 优先，DOM 深度扫描兜底)
  await updateDocumentAnchors();

  // 2. 自动恢复阅读历史
  await restoreSavedViewState();

  emit('load', {
    fileName: computedFileName.value,
    fileType: computedFileType.value,
  });
}

function handleError(err: unknown) {
  if (err instanceof Error && err.name === 'AbortError') {
    return;
  }
  if (isUnmounted) {
    return;
  }
  isLoading.value = false;
  isDecrypting.value = false;
  loadError.value = err;

  const diag = diagnoseFileViewerError(err, {
    fileName: computedFileName.value,
    fileType: computedFileType.value,
    url: props.url,
  });
  currentDiagnostic.value = diag;

  if (diag.needsPassword) {
    isPasswordRequired.value = true;
    if (currentPassword.value) {
      passwordErrorMessage.value = '密码不正确，请重新输入';
    }
    emit('password-error', err);
  }

  emit('error', err);
  emit('diagnostic', diag);
}

/**
 * 原地提交密码进行解密重试。
 */
async function submitPassword(pwd: string): Promise<boolean> {
  if (!pwd) {
    passwordErrorMessage.value = '请输入文档访问密码';
    return false;
  }
  isDecrypting.value = true;
  passwordErrorMessage.value = '';
  currentPassword.value = pwd;
  emit('password-submit', pwd);

  retry();
  return true;
}

function handleUnloadComplete(event?: { reason?: string }) {
  captureAndSaveViewState();
  emit('unload', { reason: event?.reason });
}

// 监听底层 view-state-change 事件
function handleViewStateChange(change: unknown) {
  if (!change || typeof change !== 'object') return;
  const rawState =
    (change as { state?: Record<string, unknown> }).state || (change as Record<string, unknown>);
  emit('view-state-change', rawState);

  // 1. 页码同步
  if (typeof rawState.page === 'number' && rawState.page > 0) {
    if (currentPage.value !== rawState.page) {
      currentPage.value = rawState.page;
      inputPage.value = rawState.page;
      emit('update:page', rawState.page);
      emit('page-change', rawState.page, pageCount.value);
    }
  }
  if (typeof rawState.pageCount === 'number' && rawState.pageCount > 0) {
    pageCount.value = rawState.pageCount;
  }

  // 2. 工作表同步
  if (rawState.spreadsheet && typeof rawState.spreadsheet === 'object') {
    const sp = rawState.spreadsheet as { sheetId?: number };
    if (sp.sheetId !== undefined && sp.sheetId !== currentSheet.value) {
      currentSheet.value = sp.sheetId;
      const matched = resolvedSheets.value.find(s => s.id === sp.sheetId);
      emit('update:sheet', sp.sheetId);
      emit('sheet-change', sp.sheetId, matched?.name);
    }
  }

  // 3. 记忆当前状态
  captureAndSaveViewState();
}

// 页码受控控制
async function setPage(targetPage: number): Promise<boolean> {
  const bounded = Math.max(1, targetPage);
  if (bounded > pageCount.value) {
    pageCount.value = bounded;
  }
  currentPage.value = bounded;
  inputPage.value = bounded;
  emit('update:page', bounded);
  emit('page-change', bounded, pageCount.value);

  const inner = innerFileViewerRef.value;
  if (inner?.applyViewState) {
    try {
      await inner.applyViewState({ page: bounded });
    } catch {
      // 忽略不支持
    }
  }
  captureAndSaveViewState();
  return true;
}

function prevPage(): Promise<boolean> {
  if (currentPage.value <= 1) return Promise.resolve(false);
  return setPage(currentPage.value - 1);
}

function nextPage(): Promise<boolean> {
  return setPage(currentPage.value + 1);
}

function handlePageInputSubmit(): void {
  const num = Number(inputPage.value);
  if (!Number.isNaN(num) && num > 0) {
    setPage(num);
  } else {
    inputPage.value = currentPage.value;
  }
}

// 工作表受控控制
async function setSheet(sheetIdOrName: number | string): Promise<boolean> {
  currentSheet.value = sheetIdOrName;
  const matched = resolvedSheets.value.find(
    s => s.id === sheetIdOrName || s.name === sheetIdOrName,
  );
  const sheetName = matched ? matched.name : String(sheetIdOrName);
  emit('update:sheet', sheetIdOrName);
  emit('sheet-change', sheetIdOrName, sheetName);

  const inner = innerFileViewerRef.value;
  if (inner?.applyViewState) {
    try {
      const sheetId = typeof sheetIdOrName === 'number' ? sheetIdOrName : matched?.id;
      if (typeof sheetId === 'number') {
        await inner.applyViewState({ spreadsheet: { sheetId } });
      }
    } catch {
      // 容错兜底
    }
  }
  captureAndSaveViewState();
  return true;
}

// 目录大纲控制
function toggleToc(open?: boolean): void {
  isTocOpen.value = open !== undefined ? open : !isTocOpen.value;
  emit('update:toc-open', isTocOpen.value);
}

function openToc(): void {
  toggleToc(true);
}

function closeToc(): void {
  toggleToc(false);
}

async function updateDocumentAnchors(): Promise<void> {
  if (tocScanTimer !== null) {
    clearTimeout(tocScanTimer);
    tocScanTimer = null;
  }
  await nextTick();
  if (isUnmounted) return;
  const container = containerRef.value;
  if (!container) return;

  let headings = extractDocumentHeadings(container);
  if (headings.length === 0) {
    await new Promise<void>(resolve => {
      tocScanTimer = setTimeout(() => {
        tocScanTimer = null;
        resolve();
      }, 80);
    });
    if (isUnmounted || !containerRef.value) return;
    headings = extractDocumentHeadings(containerRef.value);
  }
  internalTocList.value = headings;
  emit('toc-change', headings);
}

async function scrollToAnchor(anchor: FileViewerDocumentAnchor | string): Promise<boolean> {
  if (typeof anchor === 'object' && anchor !== null && anchor.page) {
    await setPage(anchor.page);
  }
  const inner = innerFileViewerRef.value;
  let success = false;
  if (inner?.scrollToAnchor) {
    try {
      success = await inner.scrollToAnchor(anchor);
    } catch {
      success = false;
    }
  }

  // 若底层未成功滚动，尝试在 DOM 容器中查找锚点并平滑滚动
  if (!success) {
    const anchorId = typeof anchor === 'string' ? anchor : anchor.id;
    if (anchorId) {
      const container = containerRef.value;
      const targetEl = container?.querySelector<HTMLElement>(`#${CSS.escape(anchorId)}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        success = true;
      }
    }
  }

  return success;
}

// 缩放与旋转控制
function zoomIn() {
  zoomScale.value = Math.min(zoomScale.value + 0.15, 3.0);
  innerFileViewerRef.value?.zoomIn?.();
  captureAndSaveViewState();
}

function zoomOut() {
  zoomScale.value = Math.max(zoomScale.value - 0.15, 0.4);
  innerFileViewerRef.value?.zoomOut?.();
  captureAndSaveViewState();
}

function resetZoom() {
  zoomScale.value = 1.0;
  innerFileViewerRef.value?.resetZoom?.();
  captureAndSaveViewState();
}

function rotate() {
  rotationDegree.value = (rotationDegree.value + 90) % 360;
  innerFileViewerRef.value?.rotate?.();
  captureAndSaveViewState();
}

function download() {
  if (props.downloadable === false) {
    return;
  }
  const fileToDownload = normalizedFile.value;
  if (fileToDownload instanceof Blob && typeof window !== 'undefined') {
    const blobUrl = URL.createObjectURL(fileToDownload);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = computedFileName.value;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // 延迟释放临时 Blob URL，防止异步下载启动前地址被过早撤销
    const timerId = setTimeout(() => {
      pendingRevokeTimers.delete(timerId);
      URL.revokeObjectURL(blobUrl);
    }, 1000);
    pendingRevokeTimers.set(timerId, blobUrl);
    return;
  }
  if (props.url && typeof window !== 'undefined') {
    const a = document.createElement('a');
    a.href = props.url;
    a.download = computedFileName.value;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

function print() {
  if (props.printable === false) {
    return;
  }
  if (typeof window !== 'undefined') {
    window.print();
  }
}

function retry() {
  reloadKey.value++;
}

defineExpose<AtengFileViewerExpose>({
  zoomIn,
  zoomOut,
  resetZoom,
  rotate,
  download,
  print,
  retry,
  forceRender,
  isSizeGuarded: () => isSizeGuarded.value,
  getProgress: () => downloadProgress.value,
  getFileSize: () => currentFileSize.value,
  getDiagnostic: () => currentDiagnostic.value,
  submitPassword,
  isPasswordRequired: () => isPasswordRequired.value,
  getFileName: () => computedFileName.value,
  getFileType: () => computedFileType.value,
  getPage: () => currentPage.value,
  getPageCount: () => pageCount.value,
  setPage,
  prevPage,
  nextPage,
  getSheet: () => currentSheet.value,
  getSheets: () => resolvedSheets.value,
  setSheet,
  getTocList: () => resolvedTocList.value,
  isTocOpen: () => isTocOpen.value,
  toggleToc,
  openToc,
  closeToc,
  scrollToAnchor,
  handleLoadComplete,
  getAssetBaseUrl: () => effectiveAssetBaseUrl.value,
  getPresets: () => effectivePresets.value,
  getViewState: () => innerFileViewerRef.value?.getViewState?.() || null,
  applyViewState: state =>
    innerFileViewerRef.value?.applyViewState?.(state) || Promise.resolve(null),
});
</script>

<template>
  <div
    ref="containerRef"
    class="at-file-viewer"
    :class="[
      customClass,
      `at-file-viewer--theme-${theme}`,
      `at-file-viewer--theme-${resolvedTheme}`,
      { 'is-dark': resolvedTheme === 'dark' },
    ]"
    :style="containerStyle"
  >
    <!-- 顶部操作栏 -->
    <header v-if="showToolbar" class="at-file-viewer__toolbar">
      <slot
        name="toolbar"
        :file-name="computedFileName"
        :file-type="computedFileType"
        :page="currentPage"
        :page-count="pageCount"
        :prev-page="prevPage"
        :next-page="nextPage"
        :set-page="setPage"
        :sheet="currentSheet"
        :sheets="resolvedSheets"
        :set-sheet="setSheet"
        :is-toc-open="isTocOpen"
        :toggle-toc="toggleToc"
        :zoom-in="zoomIn"
        :zoom-out="zoomOut"
        :rotate="rotate"
        :download="download"
        :print="print"
        :retry="retry"
        :downloadable="downloadable"
        :printable="printable"
      >
        <div class="at-file-viewer__meta">
          <button
            v-if="showToc"
            type="button"
            class="at-file-viewer__btn at-file-viewer__toc-btn"
            :class="{ 'is-active': isTocOpen }"
            title="文档目录大纲"
            aria-label="文档目录大纲"
            @click="toggleToc()"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="15" y2="12"></line>
              <line x1="3" y1="18" x2="18" y2="18"></line>
            </svg>
          </button>
          <span class="at-file-viewer__badge">{{ computedFileType.toUpperCase() || 'FILE' }}</span>
          <span class="at-file-viewer__filename" :title="computedFileName">{{
            computedFileName
          }}</span>
        </div>

        <!-- 中部受控翻页控制器 (在有多页或分页属性时展示) -->
        <div v-if="pageCount > 1 || page !== undefined" class="at-file-viewer__pagination">
          <button
            type="button"
            class="at-file-viewer__btn at-file-viewer__page-btn"
            :disabled="currentPage <= 1"
            title="上一页"
            aria-label="上一页"
            @click="prevPage"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
          <div class="at-file-viewer__page-indicator">
            <input
              v-model.number="inputPage"
              type="number"
              class="at-file-viewer__page-input"
              aria-label="当前页码"
              :min="1"
              :max="pageCount"
              @blur="handlePageInputSubmit"
              @keyup.enter="handlePageInputSubmit"
            />
            <span class="at-file-viewer__page-total">/ {{ pageCount }}</span>
          </div>
          <button
            type="button"
            class="at-file-viewer__btn at-file-viewer__page-btn"
            :disabled="currentPage >= pageCount"
            title="下一页"
            aria-label="下一页"
            @click="nextPage"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>

        <div class="at-file-viewer__actions">
          <button
            type="button"
            class="at-file-viewer__btn"
            title="放大"
            aria-label="放大"
            @click="zoomIn"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="11" y1="8" x2="11" y2="14"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
          </button>
          <button
            type="button"
            class="at-file-viewer__btn"
            title="缩小"
            aria-label="缩小"
            @click="zoomOut"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
          </button>
          <button
            type="button"
            class="at-file-viewer__btn"
            title="重置缩放"
            aria-label="重置缩放"
            @click="resetZoom"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <path d="M15 3h6v6"></path>
              <path d="M9 21H3v-6"></path>
              <path d="M21 3l-7 7"></path>
              <path d="M3 21l7-7"></path>
            </svg>
          </button>
          <button
            type="button"
            class="at-file-viewer__btn"
            title="旋转"
            aria-label="旋转"
            @click="rotate"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"></path>
            </svg>
          </button>
          <button
            v-if="printable"
            type="button"
            class="at-file-viewer__btn"
            title="打印文档"
            aria-label="打印文档"
            @click="print"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <polyline points="6 9 6 2 18 2 18 9"></polyline>
              <path
                d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"
              ></path>
              <rect x="6" y="14" width="12" height="8"></rect>
            </svg>
          </button>
          <button
            type="button"
            class="at-file-viewer__btn"
            title="刷新重试"
            aria-label="刷新重试"
            @click="retry"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
          </button>
          <button
            v-if="downloadable"
            type="button"
            class="at-file-viewer__btn at-file-viewer__btn--primary"
            title="下载原文件"
            aria-label="下载原文件"
            @click="download"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>
        </div>
      </slot>
    </header>

    <!-- 主工作区 (包含抽屉与渲染主体) -->
    <div class="at-file-viewer__workspace">
      <!-- 目录大纲 (TOC) 侧边抽屉 -->
      <transition name="at-fv-slide">
        <aside v-if="isTocOpen" class="at-file-viewer__toc-drawer">
          <slot
            name="toc"
            :anchors="resolvedTocList"
            :scroll-to-anchor="scrollToAnchor"
            :close-toc="closeToc"
          >
            <div class="at-file-viewer__toc-header">
              <div class="at-file-viewer__toc-title">
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  stroke="currentColor"
                  fill="none"
                  stroke-width="2"
                >
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="12" x2="15" y2="12"></line>
                  <line x1="3" y1="18" x2="18" y2="18"></line>
                </svg>
                <span>目录大纲</span>
                <span class="at-file-viewer__toc-count">({{ resolvedTocList.length }})</span>
              </div>
              <button
                type="button"
                class="at-file-viewer__btn at-file-viewer__toc-close"
                title="关闭目录"
                aria-label="关闭目录"
                @click="closeToc"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  stroke="currentColor"
                  fill="none"
                  stroke-width="2"
                >
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div class="at-file-viewer__toc-content">
              <ul v-if="resolvedTocList.length > 0" class="at-file-viewer__toc-list">
                <li
                  v-for="(anchor, idx) in resolvedTocList"
                  :key="anchor.id || idx"
                  class="at-file-viewer__toc-item"
                  :class="`at-file-viewer__toc-item--level-${anchor.level || 1}`"
                  :style="{ paddingLeft: `${Math.max(0, ((anchor.level || 1) - 1) * 14) + 10}px` }"
                  role="button"
                  tabindex="0"
                  @click="scrollToAnchor(anchor)"
                  @keydown.enter="scrollToAnchor(anchor)"
                  @keydown.space.prevent="scrollToAnchor(anchor)"
                >
                  <span class="at-file-viewer__toc-bullet" aria-hidden="true"></span>
                  <span class="at-file-viewer__toc-label" :title="anchor.label || anchor.text">{{
                    anchor.label || anchor.text || `章节 ${idx + 1}`
                  }}</span>
                  <span v-if="anchor.page" class="at-file-viewer__toc-page"
                    >P{{ anchor.page }}</span
                  >
                </li>
              </ul>
              <div v-else class="at-file-viewer__toc-empty">
                <span>当前文档未设置大纲标题</span>
              </div>
            </div>
          </slot>
        </aside>
      </transition>

      <!-- 主渲染容器 -->
      <main class="at-file-viewer__body">
        <!-- 加载中遮罩 (平滑淡入淡出过渡，避免瞬切闪烁) -->
        <Transition name="at-fv-fade">
          <div v-if="isLoading" class="at-file-viewer__loading" role="status" aria-live="polite">
            <slot
              name="loading"
              :percent="downloadProgress.percent"
              :loaded="downloadProgress.loaded"
              :total="downloadProgress.total"
              :speed="downloadProgress.speed"
              :formatted-loaded="downloadProgress.formattedLoaded"
              :formatted-total="downloadProgress.formattedTotal"
              :formatted-speed="downloadProgress.formattedSpeed"
            >
              <div class="at-file-viewer__spinner" aria-hidden="true"></div>
              <span class="at-file-viewer__loading-text">正在解析并渲染文档...</span>
              <div v-if="downloadProgress.percent > 0" class="at-file-viewer__progress-wrapper">
                <div class="at-file-viewer__progress-bar">
                  <div
                    class="at-file-viewer__progress-inner"
                    :style="{ width: `${downloadProgress.percent}%` }"
                  ></div>
                </div>
                <div class="at-file-viewer__progress-info">
                  <span class="at-file-viewer__progress-percent"
                    >{{ downloadProgress.percent }}%</span
                  >
                  <span class="at-file-viewer__progress-size">
                    ({{ downloadProgress.formattedLoaded }} / {{ downloadProgress.formattedTotal }})
                  </span>
                  <span v-if="downloadProgress.speed > 0" class="at-file-viewer__progress-speed">
                    {{ downloadProgress.formattedSpeed }}
                  </span>
                </div>
              </div>
            </slot>
          </div>
        </Transition>

        <!-- 大文件防崩护栏 (SizeGuard) 拦截卡片 -->
        <div v-if="isSizeGuarded" class="at-file-viewer__size-guard">
          <slot
            name="sizeGuard"
            :size="currentFileSize"
            :max-size="parseSizeLimit(maxSize)"
            :formatted-size="formatFileSize(currentFileSize)"
            :formatted-max-size="formatFileSize(parseSizeLimit(maxSize))"
            :force-render="forceRender"
            :download="download"
          >
            <div class="at-file-viewer__size-guard-card">
              <svg
                viewBox="0 0 24 24"
                width="48"
                height="48"
                stroke="#e6a23c"
                fill="none"
                stroke-width="2"
              >
                <path
                  d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
                ></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <h3 class="at-file-viewer__size-guard-title">大文件解析预警 (SizeGuard)</h3>
              <p class="at-file-viewer__size-guard-desc">
                当前文档大小为 <strong>{{ formatFileSize(currentFileSize) }}</strong
                >，已超出设定的安全预览阈值 ({{ formatFileSize(parseSizeLimit(maxSize)) }})。<br />
                直接在浏览器渲染该文件可能引发内存膨胀、页面卡顿或标签页崩溃，建议直接下载原文件阅读。
              </p>
              <div class="at-file-viewer__size-guard-actions">
                <button
                  v-if="downloadable"
                  type="button"
                  class="at-file-viewer__btn at-file-viewer__btn--primary at-file-viewer__size-guard-btn"
                  @click="download"
                >
                  立即下载原文件
                </button>
                <button
                  type="button"
                  class="at-file-viewer__btn at-file-viewer__size-guard-btn at-file-viewer__size-guard-btn--warning"
                  @click="forceRender"
                >
                  仍要尝试渲染
                </button>
              </div>
            </div>
          </slot>
        </div>

        <!-- 加密文档原地密码输入重试交互卡片 (#137) -->
        <div v-if="isPasswordRequired" class="at-file-viewer__password-overlay">
          <slot
            name="password"
            :submit-password="submitPassword"
            :is-decrypting="isDecrypting"
            :error-message="passwordErrorMessage"
            :download="download"
          >
            <div class="at-file-viewer__password-card">
              <div class="at-file-viewer__password-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="36"
                  height="36"
                  stroke="#d97706"
                  fill="none"
                  stroke-width="2"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </div>
              <h3 class="at-file-viewer__password-title">文档受密码保护</h3>
              <p class="at-file-viewer__password-desc">
                该文档已设置安全访问密码，请输入密码后进行原地解密阅读。
              </p>
              <div class="at-file-viewer__password-form">
                <div class="at-file-viewer__password-input-wrapper">
                  <input
                    v-model="passwordInputVal"
                    :type="showPasswordText ? 'text' : 'password'"
                    class="at-file-viewer__password-input"
                    placeholder="请输入文档解密密码"
                    aria-label="文档解密密码"
                    :disabled="isDecrypting"
                    @keyup.enter="submitPassword(passwordInputVal)"
                  />
                  <button
                    type="button"
                    class="at-file-viewer__password-eye-btn"
                    :title="showPasswordText ? '隐藏密码' : '显示密码'"
                    aria-label="切换密码明暗文显示"
                    @click="showPasswordText = !showPasswordText"
                  >
                    <svg
                      v-if="showPasswordText"
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      stroke="currentColor"
                      fill="none"
                      stroke-width="2"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    <svg
                      v-else
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      stroke="currentColor"
                      fill="none"
                      stroke-width="2"
                    >
                      <path
                        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
                      ></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  </button>
                </div>
                <p v-if="passwordErrorMessage" class="at-file-viewer__password-err">
                  {{ passwordErrorMessage }}
                </p>
                <div class="at-file-viewer__password-actions">
                  <button
                    type="button"
                    class="at-file-viewer__btn at-file-viewer__btn--primary at-file-viewer__password-submit-btn"
                    :disabled="isDecrypting || !passwordInputVal"
                    @click="submitPassword(passwordInputVal)"
                  >
                    <span v-if="isDecrypting" class="at-file-viewer__inline-spinner"></span>
                    <span>{{ isDecrypting ? '正在解密...' : '解密并阅读' }}</span>
                  </button>
                  <button
                    v-if="downloadable"
                    type="button"
                    class="at-file-viewer__btn at-file-viewer__password-download-btn"
                    @click="download"
                  >
                    下载原文件
                  </button>
                </div>
              </div>
            </div>
          </slot>
        </div>

        <!-- 结构化异常诊断卡片 (#137) -->
        <div v-if="loadError && !isPasswordRequired" class="at-file-viewer__error">
          <slot
            name="error"
            :diagnostic="currentDiagnostic || diagnoseFileViewerError(loadError)"
            :error="loadError"
            :retry="retry"
            :download="download"
          >
            <div
              class="at-file-viewer__diag-card"
              :class="`at-file-viewer__diag-card--${(currentDiagnostic?.category || 'CORRUPTED').toLowerCase().replace('_', '-')}`"
            >
              <div class="at-file-viewer__diag-header">
                <span class="at-file-viewer__diag-badge">
                  {{ currentDiagnostic?.category || 'ERROR' }}
                </span>
                <span class="at-file-viewer__diag-title">{{
                  currentDiagnostic?.title || '文档预览失败'
                }}</span>
              </div>
              <p class="at-file-viewer__diag-msg">
                {{ currentDiagnostic?.message || errorMessage }}
              </p>
              <div v-if="currentDiagnostic?.suggestion" class="at-file-viewer__diag-suggestion">
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  stroke="currentColor"
                  fill="none"
                  stroke-width="2"
                >
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
                <span>{{ currentDiagnostic.suggestion }}</span>
              </div>
              <p
                v-if="currentDiagnostic?.traceId || errorTraceId"
                class="at-file-viewer__error-trace"
              >
                TraceId: {{ currentDiagnostic?.traceId || errorTraceId }}
              </p>
              <div class="at-file-viewer__error-actions">
                <button
                  v-if="currentDiagnostic?.canRetry !== false"
                  type="button"
                  class="at-file-viewer__error-btn"
                  @click="retry"
                >
                  重试加载
                </button>
                <button
                  v-if="downloadable"
                  type="button"
                  class="at-file-viewer__error-btn at-file-viewer__error-btn--primary"
                  @click="download"
                >
                  下载原文件
                </button>
              </div>
            </div>
          </slot>
        </div>

        <!-- 底层多格式渲染引擎 -->
        <div
          v-if="
            (url || file || resolvedFile) && !loadError && !isSizeGuarded && !isPasswordRequired
          "
          :key="reloadKey"
          class="at-file-viewer__engine"
          :style="{
            transform: `rotate(${rotationDegree}deg) scale(${zoomScale})`,
            transformOrigin: 'center center',
            transition: 'transform 0.2s ease',
          }"
        >
          <FileViewer
            ref="innerFileViewerRef"
            :file="normalizedFile"
            :options="mergedOptions"
            @load-complete="handleLoadComplete"
            @error="handleError"
            @unload-complete="handleUnloadComplete"
            @view-state-change="handleViewStateChange"
          />
        </div>

        <!-- 空状态 -->
        <div
          v-else-if="!loadError && !isLoading && !isSizeGuarded && !isPasswordRequired"
          class="at-file-viewer__empty"
        >
          <p>暂无文件输入</p>
        </div>
      </main>
    </div>

    <!-- Excel 等多工作表底栏 Tab 切换条 -->
    <footer v-if="shouldShowSheetBar" class="at-file-viewer__sheet-bar">
      <slot name="sheetBar" :sheet="currentSheet" :sheets="resolvedSheets" :set-sheet="setSheet">
        <div class="at-file-viewer__sheet-tabs" role="tablist">
          <button
            v-for="sheetItem in resolvedSheets"
            :key="sheetItem.id"
            type="button"
            class="at-file-viewer__sheet-tab"
            :class="{
              'is-active': currentSheet === sheetItem.id || currentSheet === sheetItem.name,
            }"
            role="tab"
            :aria-selected="currentSheet === sheetItem.id || currentSheet === sheetItem.name"
            @click="setSheet(sheetItem.id)"
          >
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              stroke="currentColor"
              fill="none"
              stroke-width="2"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="3" y1="9" x2="21" y2="9"></line>
              <line x1="9" y1="21" x2="9" y2="9"></line>
            </svg>
            <span class="at-file-viewer__sheet-name">{{ sheetItem.name }}</span>
          </button>
        </div>
      </slot>
    </footer>
  </div>
</template>

<style scoped>
.at-file-viewer {
  --at-fv-bg: #ffffff;
  --at-fv-paper-bg: #ffffff;
  --at-fv-surface: #ffffff;
  --at-fv-surface-subtle: #f8fafc;
  --at-fv-border: #e4e7ed;
  --at-fv-border-strong: #cbd5e1;
  --at-fv-toolbar-bg: #f8fafc;
  --at-fv-body-bg: #e2e8f0;
  --at-fv-overlay-bg: rgba(255, 255, 255, 0.92);
  --at-fv-text: #1e293b;
  --at-fv-text-secondary: #334155;
  --at-fv-text-subtle: #475569;
  --at-fv-text-muted: #64748b;
  --at-fv-text-faint: #94a3b8;
  --at-fv-btn-hover-bg: #e2e8f0;
  --at-fv-badge-bg: #e2e8f0;
  --at-fv-badge-color: #475569;
  --at-fv-accent: #2563eb;
  --at-fv-accent-soft: #e0e7ff;
  --at-fv-accent-text: #4338ca;
  --at-fv-btn-primary-bg: #3b82f6;
  --at-fv-btn-primary-hover-bg: #2563eb;
  --at-fv-input-bg: #ffffff;
  --at-fv-warning-bg: #fffbeb;
  --at-fv-warning-border: #fde68a;
  --at-fv-warning-text: #b45309;
  --at-fv-warning-hover-bg: #fef3c7;
  --at-fv-danger-bg: #fef2f2;
  --at-fv-danger-text: #dc2626;
  --at-fv-info-bg: #e0f2fe;
  --at-fv-info-text: #0369a1;
  --at-fv-purple-bg: #ede9fe;
  --at-fv-purple-text: #6d28d9;
  --at-fv-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.06), 0 8px 10px -6px rgba(0, 0, 0, 0.03);
  --file-viewer-render-surface-background: transparent;

  display: flex;
  flex-direction: column;
  position: relative;
  background-color: var(--at-fv-bg);
  color: var(--at-fv-text);
  border: 1px solid var(--at-fv-border);
  border-radius: 8px;
  overflow: hidden;
  box-sizing: border-box;
}

.at-file-viewer--no-copy {
  user-select: none !important;
  -webkit-user-select: none !important;
}

@media print {
  .at-file-viewer--no-print {
    display: none !important;
  }
}

.at-file-viewer__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 6px 12px;
  background-color: var(--at-fv-toolbar-bg);
  border-bottom: 1px solid var(--at-fv-border);
  min-height: 44px;
  box-sizing: border-box;
  gap: 8px;
  flex-shrink: 0;
}

.at-file-viewer__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 160px;
}

.at-file-viewer__badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background-color: var(--at-fv-badge-bg);
  color: var(--at-fv-badge-color);
  letter-spacing: 0.5px;
  flex-shrink: 0;
}

.at-file-viewer__filename {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-fv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}

.at-file-viewer__pagination {
  display: flex;
  align-items: center;
  gap: 4px;
  background-color: var(--at-fv-surface);
  border: 1px solid var(--at-fv-border);
  padding: 2px 6px;
  border-radius: 6px;
  flex-shrink: 0;
}

.at-file-viewer__btn.at-file-viewer__page-btn {
  padding: 2px 4px;
  height: 24px;
  width: 24px;
}

.at-file-viewer__page-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--at-fv-text-muted);
}

.at-file-viewer__page-input {
  width: 38px;
  height: 22px;
  text-align: center;
  border: 1px solid var(--at-fv-border-strong);
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  background-color: var(--at-fv-input-bg);
  color: var(--at-fv-text);
  padding: 0;
}

.at-file-viewer__page-input:focus {
  outline: none;
  border-color: var(--at-fv-accent);
}

.at-file-viewer__page-total {
  font-size: 12px;
  color: var(--at-fv-text-muted);
  user-select: none;
}

.at-file-viewer__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  flex-shrink: 0;
  justify-content: flex-end;
}

.at-file-viewer__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 6px;
  background-color: transparent;
  color: var(--at-fv-text-subtle);
  cursor: pointer;
  transition:
    background-color 0.15s ease-in-out,
    color 0.15s ease-in-out,
    border-color 0.15s ease-in-out;
  box-sizing: border-box;
  flex-shrink: 0;
}

.at-file-viewer__btn:hover:not(:disabled) {
  background-color: var(--at-fv-btn-hover-bg);
  color: var(--at-fv-text);
}

.at-file-viewer__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.at-file-viewer__btn.is-active {
  background-color: var(--at-fv-accent-soft);
  color: var(--at-fv-accent-text);
}

.at-file-viewer__btn--primary {
  background-color: var(--at-fv-btn-primary-bg);
  color: #ffffff;
}

.at-file-viewer__btn--primary:hover:not(:disabled) {
  background-color: var(--at-fv-btn-primary-hover-bg);
  color: #ffffff;
}

@media (max-width: 640px) {
  .at-file-viewer__toolbar {
    padding: 6px 8px;
    gap: 6px;
  }

  .at-file-viewer__meta {
    flex: 1 1 100%;
  }

  .at-file-viewer__actions {
    width: 100%;
    justify-content: flex-start;
  }

  .at-file-viewer__btn {
    height: 28px;
    padding: 0 6px;
  }
}

.at-file-viewer__workspace {
  display: flex;
  flex: 1;
  position: relative;
  min-height: 0;
  overflow: hidden;
}

.at-file-viewer__toc-drawer {
  width: 260px;
  max-width: 75%;
  height: 100%;
  background-color: var(--at-fv-surface);
  border-right: 1px solid var(--at-fv-border);
  display: flex;
  flex-direction: column;
  z-index: 20;
  box-shadow: 2px 0 8px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
}

.at-file-viewer__toc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--at-fv-border);
  background-color: var(--at-fv-surface-subtle);
}

.at-file-viewer__toc-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--at-fv-text-secondary);
}

.at-file-viewer__toc-count {
  font-size: 12px;
  color: var(--at-fv-text-faint);
  font-weight: 400;
}

.at-file-viewer__btn.at-file-viewer__toc-close {
  height: 24px;
  width: 24px;
  padding: 0;
}

.at-file-viewer__toc-content {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.at-file-viewer__toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.at-file-viewer__toc-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--at-fv-text-secondary);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
  user-select: none;
}

.at-file-viewer__toc-item:hover,
.at-file-viewer__toc-item:focus-visible {
  background-color: var(--at-fv-btn-hover-bg);
  color: var(--at-fv-accent);
  outline: none;
}

.at-file-viewer__toc-bullet {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: var(--at-fv-text-faint);
  flex-shrink: 0;
  transition:
    background-color 0.15s ease,
    transform 0.15s ease;
}

.at-file-viewer__toc-item:hover .at-file-viewer__toc-bullet {
  background-color: var(--at-fv-accent);
  transform: scale(1.3);
}

.at-file-viewer__toc-item--level-1 {
  font-weight: 600;
  color: var(--at-fv-text);
}

.at-file-viewer__toc-item--level-1 .at-file-viewer__toc-bullet {
  width: 6px;
  height: 6px;
  background-color: var(--at-fv-accent);
}

.at-file-viewer__toc-item--level-2 {
  font-weight: 500;
  color: var(--at-fv-text-secondary);
}

.at-file-viewer__toc-item--level-3 {
  font-weight: 400;
  color: var(--at-fv-text-subtle);
}

.at-file-viewer__toc-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.at-file-viewer__toc-page {
  font-size: 11px;
  color: var(--at-fv-text-faint);
  font-weight: 500;
  margin-left: 4px;
  flex-shrink: 0;
}

.at-file-viewer__toc-empty {
  padding: 32px 16px;
  text-align: center;
  color: var(--at-fv-text-faint);
  font-size: 13px;
}

.at-fv-slide-enter-active,
.at-fv-slide-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease;
}

.at-fv-slide-enter-from,
.at-fv-slide-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}

.at-file-viewer__body {
  position: relative;
  flex: 1;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--at-fv-body-bg, #e2e8f0);
  min-height: 200px;
}

/* 淡入淡出过渡，避免加载遮罩与渲染内容瞬切闪烁 */
.at-fv-fade-enter-active,
.at-fv-fade-leave-active {
  transition: opacity 0.2s ease;
}

.at-fv-fade-enter-from,
.at-fv-fade-leave-to {
  opacity: 0;
}

/* 隐藏底层自带的冗余 loading 遮罩，消除内外双重 loading 竞争导致的白屏闪烁 */
.at-file-viewer__body :deep(.state-panel.loading-panel),
.at-file-viewer__body :deep(.loading-visual) {
  display: none !important;
}

/* 1. 将第三方 fit-viewer / wrapper / stage 的灰色背景全部透明化，融入工作台衬底 */
.at-file-viewer__body :deep(.docx-fit-viewer),
.at-file-viewer__body :deep(.docx-wrapper),
.at-file-viewer__body :deep(.viewer-stage),
.at-file-viewer__body :deep(.file-render-host),
.at-file-viewer__body :deep(.file-render-shadow-target),
.at-file-viewer__body :deep(.file-viewer-vue3-shadow-mount) {
  background: transparent !important;
  background-color: transparent !important;
}

/* 2. 外部 docx-wrapper 增加居中上下外边距，提供舒适的实体文档阅读舞台 */
.at-file-viewer__body :deep(.docx-wrapper) {
  padding: 32px 16px !important;
}

/* 3. 中间各页 frame 透明化 */
.at-file-viewer__body :deep(.docx-page-frame),
.at-file-viewer__body :deep(.docx-flow-frame) {
  background: transparent !important;
  background-color: transparent !important;
  padding: 0 !important;
  margin-bottom: 24px !important;
}

/* 4. 纸张核心实体化：遵循主题变量底色、清晰的纸张边缘微边框与环境光高阶立体投影 */
.at-file-viewer__body :deep(section.docx),
.at-file-viewer__body :deep(.docx) {
  background-color: var(--at-fv-paper-bg, #ffffff) !important;
  box-shadow:
    0 4px 20px -2px rgba(15, 23, 42, 0.12),
    0 2px 8px -1px rgba(15, 23, 42, 0.06),
    0 0 0 1px rgba(15, 23, 42, 0.06) !important;
  border-radius: 4px !important;
  margin: 0 auto !important;
  transition: box-shadow 0.2s ease;
}

.at-file-viewer__body :deep(section.docx:hover),
.at-file-viewer__body :deep(.docx:hover) {
  box-shadow:
    0 10px 25px -4px rgba(15, 23, 42, 0.16),
    0 4px 10px -2px rgba(15, 23, 42, 0.08),
    0 0 0 1px rgba(15, 23, 42, 0.08) !important;
}

/* 5. 暗黑模式下，纸张保持柔和护眼实体质感，深邃立体投影 */
.at-file-viewer--theme-dark .at-file-viewer__body :deep(section.docx),
.at-file-viewer--theme-dark .at-file-viewer__body :deep(.docx) {
  box-shadow:
    0 8px 24px -2px rgba(0, 0, 0, 0.6),
    0 0 0 1px rgba(255, 255, 255, 0.1) !important;
}

.at-file-viewer__loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: var(--at-fv-overlay-bg);
  backdrop-filter: blur(2px);
  z-index: 10;
  gap: 12px;
}

.at-file-viewer__spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--at-fv-border);
  border-top-color: var(--at-fv-accent);
  border-radius: 50%;
  animation: at-fv-spin 0.8s linear infinite;
}

@keyframes at-fv-spin {
  to {
    transform: rotate(360deg);
  }
}

.at-file-viewer__loading-text {
  font-size: 13px;
  color: var(--at-fv-text-muted);
  font-weight: 500;
}

.at-file-viewer__progress-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: min(240px, 85%);
  margin-top: 4px;
}

.at-file-viewer__progress-bar {
  width: 100%;
  height: 6px;
  background-color: var(--at-fv-border);
  border-radius: 9999px;
  overflow: hidden;
}

.at-file-viewer__progress-inner {
  height: 100%;
  background-color: var(--at-fv-accent);
  border-radius: 9999px;
  transition: width 0.15s ease;
}

.at-file-viewer__progress-info {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--at-fv-text-muted);
  font-variant-numeric: tabular-nums;
}

.at-file-viewer__progress-percent {
  font-weight: 600;
  color: var(--at-fv-text);
}

.at-file-viewer__progress-speed {
  color: var(--at-fv-accent);
}

/* SizeGuard 防崩护栏警告卡片 */
.at-file-viewer__size-guard {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  background-color: var(--at-fv-overlay-bg);
  backdrop-filter: blur(4px);
  z-index: 20;
  padding: 20px;
  box-sizing: border-box;
}

.at-file-viewer__size-guard-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 460px;
  margin: auto;
  padding: 28px 20px;
  background-color: var(--at-fv-surface);
  border: 1px solid var(--at-fv-border);
  border-radius: 12px;
  box-shadow: var(--at-fv-shadow);
  text-align: center;
  box-sizing: border-box;
}

.at-file-viewer__size-guard-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--at-fv-text);
  margin: 16px 0 8px;
}

.at-file-viewer__size-guard-desc {
  font-size: 13px;
  line-height: 1.6;
  color: var(--at-fv-text-muted);
  margin: 0 0 20px;
}

.at-file-viewer__size-guard-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.at-file-viewer__size-guard-btn {
  padding: 8px 16px;
  font-size: 13px;
  border-radius: 6px;
  cursor: pointer;
}

.at-file-viewer__size-guard-btn--warning {
  background-color: var(--at-fv-warning-bg);
  border-color: var(--at-fv-warning-border);
  color: var(--at-fv-warning-text);
}

.at-file-viewer__size-guard-btn--warning:hover:not(:disabled) {
  background-color: var(--at-fv-warning-hover-bg);
  border-color: var(--at-fv-warning-border);
}

.at-file-viewer__error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  background-color: var(--at-fv-overlay-bg);
  z-index: 10;
  padding: 20px;
  text-align: center;
  box-sizing: border-box;
}

/* 密码输入浮层卡片 (#137) */
.at-file-viewer__password-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  background-color: var(--at-fv-overlay-bg);
  backdrop-filter: blur(4px);
  z-index: 25;
  padding: 20px;
  box-sizing: border-box;
}

.at-file-viewer__password-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 420px;
  margin: auto;
  padding: 28px 24px;
  background-color: var(--at-fv-surface);
  border: 1px solid var(--at-fv-border);
  border-radius: 12px;
  box-shadow: var(--at-fv-shadow);
  text-align: center;
  box-sizing: border-box;
}

.at-file-viewer__password-icon {
  margin-bottom: 8px;
}

.at-file-viewer__password-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--at-fv-text);
  margin: 8px 0;
}

.at-file-viewer__password-desc {
  font-size: 13px;
  color: var(--at-fv-text-muted);
  margin: 0 0 20px;
  line-height: 1.5;
}

.at-file-viewer__password-form {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.at-file-viewer__password-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.at-file-viewer__password-input {
  width: 100%;
  height: 38px;
  padding: 0 36px 0 12px;
  border: 1px solid var(--at-fv-border-strong);
  border-radius: 6px;
  font-size: 13px;
  background-color: var(--at-fv-input-bg);
  color: var(--at-fv-text);
  outline: none;
  box-sizing: border-box;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.at-file-viewer__password-input:focus {
  border-color: var(--at-fv-accent);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.at-file-viewer__password-eye-btn {
  position: absolute;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  color: var(--at-fv-text-faint);
  border-radius: 4px;
  transition: color 0.15s ease;
}

.at-file-viewer__password-eye-btn:hover {
  color: var(--at-fv-text-subtle);
}

.at-file-viewer__password-err {
  font-size: 12px;
  color: var(--at-fv-danger-text);
  margin: -4px 0 0;
  text-align: left;
}

.at-file-viewer__password-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 6px;
}

.at-file-viewer__password-submit-btn {
  height: 36px;
  padding: 0 18px;
}

.at-file-viewer__password-download-btn {
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--at-fv-border-strong);
  background-color: var(--at-fv-surface);
  color: var(--at-fv-text-subtle);
}

.at-file-viewer__password-download-btn:hover:not(:disabled) {
  background-color: var(--at-fv-surface-subtle);
}

.at-file-viewer__inline-spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid #ffffff;
  border-top-color: transparent;
  border-radius: 50%;
  animation: at-fv-spin 0.6s linear infinite;
  margin-right: 6px;
}

/* 结构化诊断卡片 (#137) */
.at-file-viewer__diag-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 520px;
  margin: auto;
  padding: 24px 20px;
  background-color: var(--at-fv-surface);
  border: 1px solid var(--at-fv-border);
  border-radius: 12px;
  box-shadow: var(--at-fv-shadow);
  box-sizing: border-box;
}

.at-file-viewer__diag-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-bottom: 10px;
}

.at-file-viewer__diag-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  text-transform: uppercase;
  background-color: var(--at-fv-badge-bg);
  color: var(--at-fv-badge-color);
}

.at-file-viewer__diag-card--encrypted .at-file-viewer__diag-badge {
  background-color: var(--at-fv-warning-bg);
  color: var(--at-fv-warning-text);
}

.at-file-viewer__diag-card--legacy-binary .at-file-viewer__diag-badge {
  background-color: var(--at-fv-info-bg);
  color: var(--at-fv-info-text);
}

.at-file-viewer__diag-card--network-cors .at-file-viewer__diag-badge {
  background-color: var(--at-fv-purple-bg);
  color: var(--at-fv-purple-text);
}

.at-file-viewer__diag-card--business-error .at-file-viewer__diag-badge,
.at-file-viewer__diag-card--corrupted .at-file-viewer__diag-badge {
  background-color: var(--at-fv-danger-bg);
  color: var(--at-fv-danger-text);
}

.at-file-viewer__diag-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--at-fv-text);
}

.at-file-viewer__diag-msg {
  font-size: 13px;
  color: var(--at-fv-text-subtle);
  line-height: 1.5;
  margin: 0 0 12px;
  max-width: 460px;
  word-break: break-word;
}

.at-file-viewer__diag-suggestion {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  background-color: var(--at-fv-surface-subtle);
  border: 1px dashed var(--at-fv-border-strong);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--at-fv-text-muted);
  margin-bottom: 16px;
  text-align: left;
  line-height: 1.4;
}

.at-file-viewer__diag-suggestion svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--at-fv-accent);
}

.at-file-viewer__error-msg {
  font-size: 14px;
  color: var(--at-fv-text);
  font-weight: 600;
  margin: 12px 0 4px;
  max-width: 480px;
}

.at-file-viewer__error-trace {
  font-size: 11px;
  color: var(--at-fv-text-faint);
  font-family: monospace;
  margin: 0 0 16px;
  word-break: break-all;
}

.at-file-viewer__error-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.at-file-viewer__error-btn {
  padding: 6px 14px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  border: 1px solid var(--at-fv-border-strong);
  background-color: var(--at-fv-surface);
  color: var(--at-fv-text-secondary);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.at-file-viewer__error-btn:hover {
  background-color: var(--at-fv-surface-subtle);
  border-color: var(--at-fv-text-faint);
}

.at-file-viewer__error-btn--primary {
  background-color: var(--at-fv-btn-primary-bg);
  border-color: var(--at-fv-btn-primary-bg);
  color: #ffffff;
}

.at-file-viewer__error-btn--primary:hover {
  background-color: var(--at-fv-btn-primary-hover-bg);
  border-color: var(--at-fv-btn-primary-hover-bg);
}

.at-file-viewer__engine {
  width: 100%;
  height: 100%;
  overflow: auto;
}

.at-file-viewer__engine :deep(.file-viewer) {
  height: 100%;
  width: 100%;
}

.at-file-viewer__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--at-fv-text-faint);
  font-size: 14px;
}

/* 底栏工作表 Tab 条 */
.at-file-viewer__sheet-bar {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  background-color: var(--at-fv-toolbar-bg);
  border-top: 1px solid var(--at-fv-border);
  min-height: 36px;
  box-sizing: border-box;
  flex-shrink: 0;
}

.at-file-viewer__sheet-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  max-width: 100%;
  scrollbar-width: thin;
}

.at-file-viewer__sheet-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 12px;
  border: 1px solid var(--at-fv-border-strong);
  border-radius: 4px;
  background-color: var(--at-fv-surface);
  color: var(--at-fv-text-subtle);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
  white-space: nowrap;
}

.at-file-viewer__sheet-tab:hover {
  background-color: var(--at-fv-btn-hover-bg);
  color: var(--at-fv-text);
}

.at-file-viewer__sheet-tab.is-active {
  background-color: var(--at-fv-accent);
  border-color: var(--at-fv-accent);
  color: #ffffff;
  font-weight: 600;
}

.at-file-viewer.is-dark,
.at-file-viewer--theme-dark {
  --at-fv-bg: #0f172a;
  --at-fv-paper-bg: #1e293b;
  --at-fv-surface: #1e293b;
  --at-fv-surface-subtle: #0f172a;
  --at-fv-border: #334155;
  --at-fv-border-strong: #475569;
  --at-fv-toolbar-bg: #1e293b;
  --at-fv-body-bg: #0b1120;
  --at-fv-overlay-bg: rgba(15, 23, 42, 0.9);
  --at-fv-text: #f1f5f9;
  --at-fv-text-secondary: #e2e8f0;
  --at-fv-text-subtle: #cbd5e1;
  --at-fv-text-muted: #94a3b8;
  --at-fv-text-faint: #64748b;
  --at-fv-btn-hover-bg: #334155;
  --at-fv-badge-bg: #334155;
  --at-fv-badge-color: #e2e8f0;
  --at-fv-accent: #60a5fa;
  --at-fv-accent-soft: rgba(96, 165, 250, 0.2);
  --at-fv-accent-text: #93c5fd;
  --at-fv-btn-primary-bg: #2563eb;
  --at-fv-btn-primary-hover-bg: #3b82f6;
  --at-fv-input-bg: #0f172a;
  --at-fv-warning-bg: rgba(217, 119, 6, 0.18);
  --at-fv-warning-border: rgba(251, 191, 36, 0.45);
  --at-fv-warning-text: #fcd34d;
  --at-fv-warning-hover-bg: rgba(217, 119, 6, 0.28);
  --at-fv-danger-bg: rgba(220, 38, 38, 0.2);
  --at-fv-danger-text: #fca5a5;
  --at-fv-info-bg: rgba(2, 132, 199, 0.22);
  --at-fv-info-text: #7dd3fc;
  --at-fv-purple-bg: rgba(124, 58, 237, 0.22);
  --at-fv-purple-text: #c4b5fd;
  --at-fv-shadow: 0 12px 28px -6px rgba(0, 0, 0, 0.55);
  --file-viewer-render-surface-background: transparent;
}

@media (max-width: 640px) {
  .at-file-viewer__size-guard,
  .at-file-viewer__error,
  .at-file-viewer__password-overlay {
    padding: 12px;
  }

  .at-file-viewer__size-guard-card,
  .at-file-viewer__password-card,
  .at-file-viewer__diag-card {
    padding: 18px 14px;
  }

  .at-file-viewer__password-desc {
    margin: 0 0 12px;
  }
}
</style>
