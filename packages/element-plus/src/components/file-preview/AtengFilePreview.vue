<script setup lang="ts">
/**
 * AtengFilePreview 多格式文件在线预览门户组件。
 *
 * 采用原生 HTML5 与轻量容器（零重型 pdfjs 等依赖），
 * 支持图片灯箱、原生 PDF 内嵌、音视频播放、代码文本联动（复用 AtengCodeView）与未知格式降级下载。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { ref, computed, watch, onUnmounted } from 'vue';
import { ElDialog, ElImage, ElButton, ElEmpty } from 'element-plus';
import { AtengCodeView, type CodeViewLanguage } from '../code-view';
import { detectFileType, extractExtension } from './utils';
import type {
  AtengFilePreviewProps,
  AtengFilePreviewEmits,
  AtengFilePreviewSlots,
  AtengFilePreviewExpose,
  PreviewFileType,
} from './types';

defineOptions({
  name: 'AtengFilePreview',
});

const props = withDefaults(defineProps<AtengFilePreviewProps>(), {
  url: '',
  file: undefined,
  content: '',
  name: '',
  fileType: 'auto',
  mode: 'inline',
  visible: false,
  title: '',
  dialogWidth: '80%',
  height: '520px',
  downloadable: true,
  customClass: '',
});

const emit = defineEmits<AtengFilePreviewEmits>();
defineSlots<AtengFilePreviewSlots>();

// 计算有效文件名
const computedFileName = computed<string>(() => {
  if (props.name) return props.name;
  if (props.file instanceof File) return props.file.name;
  if (props.url) {
    const clean = (props.url.split('?')[0] ?? '').split('#')[0] ?? '';
    const slashIdx = clean.lastIndexOf('/');
    if (slashIdx >= 0) return clean.slice(slashIdx + 1);
  }
  return 'unknown_file';
});

// 计算探测出的文件类型
const detectedType = computed<PreviewFileType>(() => {
  if (props.fileType !== 'auto') {
    return props.fileType;
  }
  const mime = props.file instanceof Blob ? props.file.type : undefined;
  return detectFileType(computedFileName.value || props.url, mime);
});

// 本地 Blob URL 缓存
const objectUrl = ref<string>('');
const isLocalBlob = ref<boolean>(false);

/**
 * 校验外部资源 URL 安全性，拦截 javascript: / vbscript: / data:text/html 等危险协议。
 */
function isSafeResourceUrl(raw: string, allowDataImage: boolean): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return false;
  }

  // 允许常见相对路径，拒绝协议相对路径 //
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return true;
  }

  // 仅图片预览允许安全图片 Data URI
  if (allowDataImage) {
    const lower = trimmed.toLowerCase();
    if (
      /^data:image\/(?:png|jpe?g|gif|webp|bmp|avif|svg\+xml)(?:;charset=[^;,]+)?(?:;base64|;utf8)?,/i.test(
        lower,
      )
    ) {
      return true;
    }
  }

  // 显式协议白名单
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return (
        parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'blob:'
      );
    } catch {
      return false;
    }
  }

  // 无协议头的普通相对文件名路径（如 assets/demo.png）
  return true;
}

// 生成或解析资源访问 URL
function resolveResourceUrl(): void {
  // 释放前序 ObjectURL 防内存泄漏
  if (objectUrl.value && isLocalBlob.value && typeof URL !== 'undefined') {
    URL.revokeObjectURL(objectUrl.value);
    objectUrl.value = '';
    isLocalBlob.value = false;
  }

  if (typeof URL !== 'undefined' && props.file instanceof Blob) {
    objectUrl.value = URL.createObjectURL(props.file);
    isLocalBlob.value = true;
  } else if (props.url) {
    const allowDataImage = detectedType.value === 'image';
    objectUrl.value = isSafeResourceUrl(props.url, allowDataImage) ? props.url.trim() : '';
    isLocalBlob.value = false;
  } else if (
    props.content &&
    (detectedType.value === 'image' || detectedType.value === 'pdf') &&
    typeof URL !== 'undefined' &&
    typeof Blob !== 'undefined'
  ) {
    const isSvg =
      detectedType.value === 'image' &&
      (computedFileName.value.endsWith('.svg') || props.content.trim().startsWith('<svg'));
    const mime = isSvg ? 'image/svg+xml;charset=utf-8' : 'application/pdf';
    const blob = new Blob([props.content], { type: mime });
    objectUrl.value = URL.createObjectURL(blob);
    isLocalBlob.value = true;
  }
}

watch(
  () => [props.url, props.file, props.content, props.visible],
  () => {
    if (props.mode === 'dialog' && !props.visible) {
      if (objectUrl.value && isLocalBlob.value && typeof URL !== 'undefined') {
        URL.revokeObjectURL(objectUrl.value);
        objectUrl.value = '';
        isLocalBlob.value = false;
      }
      return;
    }
    resolveResourceUrl();
  },
  { immediate: true },
);

onUnmounted(() => {
  if (objectUrl.value && isLocalBlob.value && typeof URL !== 'undefined') {
    URL.revokeObjectURL(objectUrl.value);
  }
});

// 计算最终目标 URL
const currentUrl = computed<string>(() => objectUrl.value);

// 计算文本代码语言类型
const codeLanguage = computed<CodeViewLanguage>(() => {
  const ext = extractExtension(computedFileName.value);
  if (ext === 'json') return 'json';
  if (ext === 'sql') return 'sql';
  if (ext === 'js' || ext === 'jsx') return 'javascript';
  if (ext === 'ts' || ext === 'tsx') return 'typescript';
  if (ext === 'html' || ext === 'xml') return 'html';
  return 'text';
});

// 文本内容
const textContent = computed<string>(() => {
  return props.content || '';
});

// 触发下载
function download(): void {
  if (typeof document === 'undefined') return;
  const url = currentUrl.value;
  const filename = computedFileName.value || 'download';
  if (!url || !isSafeResourceUrl(url, detectedType.value === 'image')) return;

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  emit('download', filename);
}

// 弹窗关闭
function handleDialogClose(): void {
  if (
    props.mode === 'dialog' &&
    objectUrl.value &&
    isLocalBlob.value &&
    typeof URL !== 'undefined'
  ) {
    URL.revokeObjectURL(objectUrl.value);
    objectUrl.value = '';
    isLocalBlob.value = false;
  }
  emit('update:visible', false);
  emit('close');
}

defineExpose<AtengFilePreviewExpose>({
  download,
  detectedType,
});
</script>

<template>
  <div :class="['at-file-preview', customClass]">
    <!-- 内嵌模式 -->
    <template v-if="mode === 'inline'">
      <div
        class="at-file-preview__container"
        :style="{ height: typeof height === 'number' ? `${height}px` : height }"
      >
        <!-- 1. 图片预览 -->
        <template v-if="detectedType === 'image'">
          <div class="at-file-preview__image-wrapper">
            <ElImage
              :src="currentUrl"
              fit="contain"
              :preview-src-list="[currentUrl]"
              preview-teleported
              class="at-file-preview__image"
            />
            <div class="at-file-preview__image-hint">
              <span>🔍 点击开启全屏高清灯箱与缩放旋转</span>
            </div>
          </div>
        </template>

        <!-- 2. 原生 PDF 预览 -->
        <template v-else-if="detectedType === 'pdf'">
          <iframe
            v-if="currentUrl"
            :src="currentUrl"
            class="at-file-preview__pdf-frame"
            title="PDF Preview"
          />
          <div v-else class="at-file-preview__unsupported">
            <ElEmpty description="资源地址无效或存在安全风险，已拦截预览" />
          </div>
        </template>

        <!-- 3. 原生视频播放 -->
        <template v-else-if="detectedType === 'video'">
          <div class="at-file-preview__media-wrapper">
            <video
              :src="currentUrl"
              controls
              playsinline
              preload="metadata"
              class="at-file-preview__video"
            />
          </div>
        </template>

        <!-- 4. 原生音频播放 -->
        <template v-else-if="detectedType === 'audio'">
          <div class="at-file-preview__audio-wrapper">
            <div class="audio-disc">🎵</div>
            <div class="audio-title">{{ computedFileName }}</div>
            <audio :src="currentUrl" controls class="at-file-preview__audio" />
          </div>
        </template>

        <!-- 5. 源码与文本数据高亮预览 (复用 AtengCodeView) -->
        <template v-else-if="detectedType === 'code' || detectedType === 'text'">
          <div class="at-file-preview__code-wrapper">
            <AtengCodeView
              :code="textContent || currentUrl"
              :language="codeLanguage"
              height="100%"
            />
          </div>
        </template>

        <!-- 6. 未知类型降级处理 -->
        <template v-else>
          <slot
            name="unsupported"
            :filename="computedFileName"
            :url="currentUrl"
            :download="download"
          >
            <div class="at-file-preview__unsupported">
              <ElEmpty description="该文件格式暂不支持在线直接渲染">
                <div class="unsupported-box">
                  <p class="file-name">文件名：{{ computedFileName }}</p>
                  <ElButton v-if="downloadable && currentUrl" type="primary" @click="download">
                    下载文件到本地
                  </ElButton>
                </div>
              </ElEmpty>
            </div>
          </slot>
        </template>
      </div>
    </template>

    <!-- 弹窗模式 -->
    <template v-else>
      <ElDialog
        :model-value="visible"
        :title="title || computedFileName || '文件在线预览'"
        :width="dialogWidth"
        append-to-body
        destroy-on-close
        class="at-file-preview__dialog"
        @close="handleDialogClose"
      >
        <div class="at-file-preview__dialog-body">
          <!-- 递归复用自身内嵌视图，直接传递用户配置的高度与解析后的地址 -->
          <AtengFilePreview
            v-if="visible"
            mode="inline"
            :url="currentUrl"
            :content="content"
            :name="computedFileName"
            :file-type="fileType"
            :downloadable="false"
            :height="height"
          >
            <template v-if="$slots.unsupported" #unsupported="slotScope">
              <slot name="unsupported" v-bind="slotScope" />
            </template>
          </AtengFilePreview>
        </div>

        <template #footer>
          <div class="at-file-preview__dialog-footer">
            <ElButton @click="handleDialogClose">关闭</ElButton>
            <ElButton v-if="downloadable && currentUrl" type="primary" @click="download">
              下载文件
            </ElButton>
          </div>
        </template>
      </ElDialog>
    </template>
  </div>
</template>

<style scoped lang="scss">
.at-file-preview {
  display: block;
  width: 100%;
  box-sizing: border-box;

  &__container {
    width: 100%;
    border-radius: 8px;
    overflow: hidden;
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-lighter);
    position: relative;
    display: flex;
    flex-direction: column;
  }

  &__image-wrapper {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    box-sizing: border-box;
    position: relative;
    // 工业级透明网格棋盘底纹（适配深浅双模，解决透明 PNG / 白底矢量 SVG 吞色与边界模糊问题）
    background-color: var(--el-fill-color-light);
    background-image:
      linear-gradient(45deg, var(--el-fill-color) 25%, transparent 25%),
      linear-gradient(-45deg, var(--el-fill-color) 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, var(--el-fill-color) 75%),
      linear-gradient(-45deg, transparent 75%, var(--el-fill-color) 75%);
    background-size: 20px 20px;
    background-position:
      0 0,
      0 10px,
      10px -10px,
      -10px 0px;
  }

  &__image {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: zoom-in;

    :deep(.el-image__inner) {
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      user-select: none;
    }
  }

  &__image-hint {
    position: absolute;
    bottom: 12px;
    right: 12px;
    padding: 5px 12px;
    font-size: 12px;
    border-radius: 4px;
    color: #fff;
    background: rgba(15, 23, 42, 0.65);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    pointer-events: none;
    opacity: 0.85;
    transition: opacity 0.2s ease;
  }

  &__image-wrapper:hover &__image-hint {
    opacity: 1;
  }

  &__pdf-frame {
    width: 100%;
    height: 100%;
    border: none;
  }

  &__code-wrapper {
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;

    :deep(.at-code-view) {
      border: none;
      border-radius: 0;
      width: 100%;
      height: 100%;
      flex: 1;
    }
  }

  &__media-wrapper {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #000;
  }

  &__video {
    width: 100%;
    height: 100%;
    object-fit: contain;
    outline: none;
  }

  &__audio-wrapper {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 30px;
    box-sizing: border-box;

    .audio-disc {
      font-size: 48px;
      animation: spin 6s linear infinite;
    }

    .audio-title {
      font-size: 14px;
      font-weight: 500;
      color: var(--el-text-color-primary);
    }
  }

  &__audio {
    width: min(500px, 90%);
    outline: none;
  }

  &__unsupported {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 30px;
    box-sizing: border-box;

    .unsupported-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;

      .file-name {
        font-size: 13px;
        color: var(--el-text-color-secondary);
        margin: 0;
      }
    }
  }

  &__dialog-body {
    width: 100%;
    box-sizing: border-box;
  }

  &__dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .at-file-preview__audio-wrapper .audio-disc {
    animation: none;
  }
}
</style>
