<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 独立产物工作台侧边栏组件。
 *
 * 遵循 L2 零 Element Plus 依赖纯净律，100% 纯原生 CSS 变量驱动，
 * 支持版本不可变演进回溯、三模（Preview/Code/Diff）切换、内置纯 TS 行级 LCS Diff、
 * Markdown/HTML/SVG 实时预览、拖拽调节宽度、Escape 快捷关闭、窄屏抽屉自适应与 Monaco Diff 插槽反转。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import type {
  AtengArtifactSidebarProps,
  AtengArtifactSidebarEmits,
  ArtifactMode,
  ArtifactVersion,
} from '../types';
import { computeLineDiff, type LineDiffResult } from '../utils/lineDiff';
import AtengCodeBlock from './AtengCodeBlock.vue';
import AtengMarkdownRenderer from './AtengMarkdownRenderer.vue';
import {
  IconFileCode,
  IconEye,
  IconGitDiff,
  IconCopy,
  IconCheck,
  IconDownload,
  IconMaximize,
  IconMinimize,
  IconX,
} from './icons';

const props = withDefaults(defineProps<AtengArtifactSidebarProps>(), {
  visible: true,
  initialMode: 'code',
  width: 560,
  minWidth: 360,
  maxWidth: 960,
  breakpoint: 768,
});

const emit = defineEmits<AtengArtifactSidebarEmits>();

defineSlots<{
  header?: (props: {
    artifact: AtengArtifactSidebarProps['artifact'];
    activeVersion: number;
    mode: ArtifactMode;
  }) => unknown;
  preview?: (props: { code: string; language: string }) => unknown;
  code?: (props: { code: string; language: string }) => unknown;
  diff?: (props: {
    originalCode: string;
    modifiedCode: string;
    language: string;
    originalVersion: number;
    modifiedVersion: number;
  }) => unknown;
}>();

const currentMode = ref<ArtifactMode>(props.initialMode);
const isMaximized = ref(false);
const sidebarWidth = ref(props.width);
const isCopied = ref(false);
const isMobile = ref(false);
const showChangedOnly = ref(false);

let copyTimer: ReturnType<typeof setTimeout> | null = null;
const revokeTimers = new Set<ReturnType<typeof setTimeout>>();

// 视口与响应式监听
const checkMobile = (): void => {
  if (typeof window !== 'undefined') {
    isMobile.value = window.innerWidth < (props.breakpoint || 768);
  }
};

const onDocumentKeydown = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && props.visible) {
    handleClose();
  }
};

onMounted(() => {
  checkMobile();
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', checkMobile);
    window.addEventListener('keydown', onDocumentKeydown);
  }
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', checkMobile);
    window.removeEventListener('keydown', onDocumentKeydown);
    cleanupDragListeners();
  }
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
  for (const timer of revokeTimers) {
    clearTimeout(timer);
  }
  revokeTimers.clear();
});

// 当前激活选中的版本序号（1-indexed）
const selectedVersion = computed<number>({
  get: () => {
    if (props.activeVersion !== undefined) {
      return props.activeVersion;
    }
    if (props.artifact && props.artifact.versions.length > 0) {
      const last = props.artifact.versions[props.artifact.versions.length - 1];
      return last ? last.version : 1;
    }
    return 1;
  },
  set: val => {
    emit('update:activeVersion', val);
    emit('versionChange', val);
  },
});

// 当前版本实体
const currentVersionItem = computed<ArtifactVersion | null>(() => {
  if (!props.artifact || props.artifact.versions.length === 0) {
    return null;
  }
  const found = props.artifact.versions.find(v => v.version === selectedVersion.value);
  if (found) {
    return found;
  }
  const last = props.artifact.versions[props.artifact.versions.length - 1];
  return last ?? null;
});

// 上一版本实体（用于 Diff 对比）
const previousVersionItem = computed<ArtifactVersion | null>(() => {
  if (!props.artifact || props.artifact.versions.length === 0) {
    return null;
  }
  const currentIndex = props.artifact.versions.findIndex(v => v.version === selectedVersion.value);
  if (currentIndex > 0) {
    return props.artifact.versions[currentIndex - 1] ?? null;
  }
  return null;
});

const originalCode = computed<string>(() => previousVersionItem.value?.code ?? '');
const modifiedCode = computed<string>(() => currentVersionItem.value?.code ?? '');
const originalVersionNum = computed<number>(() => previousVersionItem.value?.version ?? 0);

const isMarkdownArtifact = computed<boolean>(() => {
  const lang = (props.artifact?.language || '').toLowerCase();
  return lang === 'markdown' || lang === 'md' || props.artifact?.type === 'markdown';
});

const isSandboxHtmlArtifact = computed<boolean>(() => {
  const lang = (props.artifact?.language || '').toLowerCase();
  return (
    lang === 'html' ||
    lang === 'svg' ||
    props.artifact?.type === 'html' ||
    props.artifact?.type === 'svg'
  );
});

// 纯 TS 行级 LCS 差异计算（内置零依赖 Diff 降级渲染）
const lineDiffResult = computed<LineDiffResult>(() =>
  computeLineDiff(originalCode.value, modifiedCode.value),
);

const visibleDiffRows = computed(() => {
  if (!showChangedOnly.value) {
    return lineDiffResult.value.rows;
  }
  return lineDiffResult.value.rows.filter(row => row.type !== 'equal');
});

const sidebarInlineStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {};
  if (!isMaximized.value && !isMobile.value) {
    style.width = `${sidebarWidth.value}px`;
  }
  return style;
});

const setMode = (mode: ArtifactMode): void => {
  currentMode.value = mode;
  emit('modeChange', mode);
};

const toggleMaximize = (): void => {
  isMaximized.value = !isMaximized.value;
};

const handleClose = (): void => {
  emit('update:visible', false);
  emit('close');
};

const copyCode = async (): Promise<void> => {
  const code = currentVersionItem.value?.code;
  if (!code) return;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
    }
    isCopied.value = true;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      isCopied.value = false;
      copyTimer = null;
    }, 2000);
  } catch {
    // 忽略异常
  }
};

const FILE_EXT_MAP: Record<string, string> = {
  vue: 'vue',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  javascript: 'js',
  js: 'js',
  jsx: 'jsx',
  html: 'html',
  css: 'css',
  scss: 'scss',
  json: 'json',
  markdown: 'md',
  md: 'md',
  python: 'py',
  py: 'py',
  java: 'java',
  go: 'go',
  rust: 'rs',
  sql: 'sql',
  yaml: 'yml',
  yml: 'yml',
  bash: 'sh',
  shell: 'sh',
  svg: 'svg',
  xml: 'xml',
};

const downloadFile = (): void => {
  if (
    !props.artifact ||
    !currentVersionItem.value ||
    typeof window === 'undefined' ||
    typeof document === 'undefined'
  ) {
    return;
  }
  const code = currentVersionItem.value.code;
  const lang = (props.artifact.language || 'txt').toLowerCase();
  const ext = FILE_EXT_MAP[lang] || 'txt';
  const fileName = `${props.artifact.identifier || 'artifact'}_v${selectedVersion.value}.${ext}`;

  try {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    const timer = setTimeout(() => {
      URL.revokeObjectURL(url);
      revokeTimers.delete(timer);
    }, 1500);
    revokeTimers.add(timer);
  } catch {
    // 忽略异常
  }
};

// 拖拽宽度调节
let startX = 0;
let startWidth = 0;

const onMouseDownResizer = (e: MouseEvent): void => {
  if (isMobile.value || isMaximized.value) return;
  startX = e.clientX;
  startWidth = sidebarWidth.value;

  window.addEventListener('mousemove', onMouseMoveResizer);
  window.addEventListener('mouseup', onMouseUpResizer);
  document.body.style.userSelect = 'none';
  document.body.style.cursor = 'col-resize';
};

const onMouseMoveResizer = (e: MouseEvent): void => {
  const deltaX = startX - e.clientX;
  const newWidth = Math.max(
    props.minWidth ?? 360,
    Math.min(props.maxWidth ?? 960, startWidth + deltaX),
  );
  sidebarWidth.value = newWidth;
};

const onMouseUpResizer = (): void => {
  cleanupDragListeners();
};

const cleanupDragListeners = (): void => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', onMouseMoveResizer);
    window.removeEventListener('mouseup', onMouseUpResizer);
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }
};

defineExpose({
  setMode,
  copyCode,
  downloadFile,
  close: handleClose,
  currentMode,
});
</script>

<template>
  <div v-if="props.visible" class="at-artifact-sidebar-root">
    <!-- 移动端背景遮罩 -->
    <div
      v-if="isMobile"
      class="at-artifact-sidebar__overlay"
      aria-hidden="true"
      @click="handleClose"
    />

    <!-- 侧边栏主体容器 -->
    <aside
      class="at-artifact-sidebar"
      :class="{
        'at-artifact-sidebar--mobile': isMobile,
        'at-artifact-sidebar--maximized': isMaximized,
      }"
      :style="sidebarInlineStyle"
    >
      <!-- 拖拽把手 (仅在桌面端且非最大化时有效) -->
      <div
        v-if="!isMobile && !isMaximized"
        class="at-artifact-sidebar__resizer"
        title="按住拖拽调节宽度"
        @mousedown="onMouseDownResizer"
      />

      <!-- 顶栏工具区 -->
      <header class="at-artifact-sidebar__header">
        <slot
          name="header"
          :artifact="props.artifact"
          :active-version="selectedVersion"
          :mode="currentMode"
        >
          <!-- 产物元数据 -->
          <div class="at-artifact-sidebar__title-box">
            <span class="at-artifact-sidebar__icon-badge" aria-hidden="true">
              <IconFileCode />
            </span>
            <div class="at-artifact-sidebar__title-text" :title="props.artifact?.title">
              {{ props.artifact?.title || '独立产物工作台' }}
            </div>
            <span v-if="props.artifact" class="at-artifact-sidebar__lang-pill">
              {{ (props.artifact.language || 'code').toUpperCase() }}
            </span>
          </div>

          <!-- 版本切换器 -->
          <div
            v-if="props.artifact && props.artifact.versions.length > 0"
            class="at-artifact-sidebar__version-box"
          >
            <select
              v-model.number="selectedVersion"
              class="at-artifact-sidebar__version-select"
              aria-label="选择产物版本"
            >
              <option v-for="v in props.artifact.versions" :key="v.version" :value="v.version">
                v{{ v.version }} {{ v.summary ? `(${v.summary})` : '' }}
              </option>
            </select>
          </div>

          <!-- 模式切换 Tab -->
          <div class="at-artifact-sidebar__mode-group" role="tablist" aria-label="产物视图切换">
            <button
              type="button"
              role="tab"
              :aria-selected="currentMode === 'preview'"
              class="at-artifact-sidebar__tab-btn"
              :class="{ 'at-artifact-sidebar__tab-btn--active': currentMode === 'preview' }"
              data-mode="preview"
              @click="setMode('preview')"
            >
              <IconEye />
              <span>预览</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="currentMode === 'code'"
              class="at-artifact-sidebar__tab-btn"
              :class="{ 'at-artifact-sidebar__tab-btn--active': currentMode === 'code' }"
              data-mode="code"
              @click="setMode('code')"
            >
              <IconFileCode />
              <span>源码</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="currentMode === 'diff'"
              class="at-artifact-sidebar__tab-btn"
              :class="{ 'at-artifact-sidebar__tab-btn--active': currentMode === 'diff' }"
              data-mode="diff"
              @click="setMode('diff')"
            >
              <IconGitDiff />
              <span>比对</span>
            </button>
          </div>

          <!-- 动作操作组 -->
          <div class="at-artifact-sidebar__actions">
            <button
              type="button"
              class="at-artifact-sidebar__action-btn"
              :title="isCopied ? '已复制！' : '复制代码'"
              aria-label="复制代码"
              @click="copyCode"
            >
              <IconCheck v-if="isCopied" class="at-artifact-sidebar__check-icon" />
              <IconCopy v-else />
            </button>
            <button
              type="button"
              class="at-artifact-sidebar__action-btn"
              title="下载文件"
              aria-label="下载文件"
              @click="downloadFile"
            >
              <IconDownload />
            </button>
            <button
              v-if="!isMobile"
              type="button"
              class="at-artifact-sidebar__action-btn"
              :title="isMaximized ? '还原窗口' : '全屏最大化'"
              :aria-label="isMaximized ? '还原窗口' : '全屏最大化'"
              @click="toggleMaximize"
            >
              <IconMinimize v-if="isMaximized" />
              <IconMaximize v-else />
            </button>
            <button
              type="button"
              class="at-artifact-sidebar__action-btn at-artifact-sidebar__close-btn"
              title="关闭侧边栏 (Esc)"
              aria-label="关闭侧边栏"
              @click="handleClose"
            >
              <IconX />
            </button>
          </div>
        </slot>
      </header>

      <!-- 视图内容区域 -->
      <main class="at-artifact-sidebar__body">
        <template v-if="props.artifact && currentVersionItem">
          <!-- 1. Preview 视图 -->
          <div v-show="currentMode === 'preview'" class="at-artifact-sidebar__preview-container">
            <slot
              name="preview"
              :code="currentVersionItem.code"
              :language="props.artifact.language"
            >
              <!-- HTML / SVG 原生独立安全预览沙箱 -->
              <iframe
                v-if="isSandboxHtmlArtifact"
                class="at-artifact-sidebar__iframe"
                sandbox="allow-scripts"
                title="产物沙箱预览"
                :srcdoc="currentVersionItem.code"
              />
              <!-- Markdown 原生高保真渲染预览 -->
              <div v-else-if="isMarkdownArtifact" class="at-artifact-sidebar__md-preview">
                <AtengMarkdownRenderer :content="currentVersionItem.code" />
              </div>
              <div v-else class="at-artifact-sidebar__preview-fallback">
                <div class="at-artifact-sidebar__fallback-notice">
                  当前语言 ({{ props.artifact.language }})
                  暂不支持内联渲染沙箱，展示格式化源码预览：
                </div>
                <AtengCodeBlock
                  :code="currentVersionItem.code"
                  :language="props.artifact.language"
                  :default-line-numbers="true"
                />
              </div>
            </slot>
          </div>

          <!-- 2. Code 源码视图 -->
          <div v-show="currentMode === 'code'" class="at-artifact-sidebar__code-container">
            <slot name="code" :code="currentVersionItem.code" :language="props.artifact.language">
              <div class="at-artifact-sidebar__code-wrap">
                <AtengCodeBlock
                  :code="currentVersionItem.code"
                  :language="props.artifact.language"
                  :default-line-numbers="true"
                />
              </div>
            </slot>
          </div>

          <!-- 3. Diff 比对视图 -->
          <div v-show="currentMode === 'diff'" class="at-artifact-sidebar__diff-container">
            <slot
              name="diff"
              :original-code="originalCode"
              :modified-code="modifiedCode"
              :language="props.artifact.language"
              :original-version="originalVersionNum"
              :modified-version="selectedVersion"
            >
              <!-- 内置纯 TS 行级 LCS Diff 高亮视图 -->
              <div class="at-artifact-sidebar__lcs-diff">
                <div class="at-artifact-sidebar__diff-summary">
                  <div class="at-artifact-sidebar__diff-versions">
                    <span class="at-artifact-sidebar__diff-pill">
                      {{ originalVersionNum > 0 ? `v${originalVersionNum}` : '空白基线' }} → v{{
                        selectedVersion
                      }}
                    </span>
                    <span
                      class="at-artifact-sidebar__diff-stat at-artifact-sidebar__diff-stat--add"
                    >
                      +{{ lineDiffResult.added }}
                    </span>
                    <span
                      class="at-artifact-sidebar__diff-stat at-artifact-sidebar__diff-stat--del"
                    >
                      -{{ lineDiffResult.removed }}
                    </span>
                  </div>
                  <button
                    type="button"
                    class="at-artifact-sidebar__diff-filter-btn"
                    :class="{ 'is-active': showChangedOnly }"
                    @click="showChangedOnly = !showChangedOnly"
                  >
                    {{ showChangedOnly ? '显示全部行' : '仅看变更行' }}
                  </button>
                </div>

                <div v-if="visibleDiffRows.length === 0" class="at-artifact-sidebar__diff-empty">
                  两个版本之间无代码差异
                </div>

                <div
                  v-else
                  class="at-artifact-sidebar__diff-table"
                  role="region"
                  aria-label="行级差异比对"
                >
                  <div
                    v-for="(row, idx) in visibleDiffRows"
                    :key="idx"
                    class="at-artifact-sidebar__diff-row"
                    :class="`at-artifact-sidebar__diff-row--${row.type}`"
                  >
                    <span class="at-artifact-sidebar__diff-ln">{{ row.oldLineNumber ?? '' }}</span>
                    <span class="at-artifact-sidebar__diff-ln">{{ row.newLineNumber ?? '' }}</span>
                    <span class="at-artifact-sidebar__diff-sign" aria-hidden="true">
                      {{ row.type === 'insert' ? '+' : row.type === 'delete' ? '-' : ' ' }}
                    </span>
                    <span class="at-artifact-sidebar__diff-code">{{ row.content || ' ' }}</span>
                  </div>
                </div>
              </div>
            </slot>
          </div>
        </template>

        <!-- 空状态 -->
        <div v-else class="at-artifact-sidebar__empty">
          <IconFileCode class="at-artifact-sidebar__empty-icon" />
          <p>当前暂无可展示的产物内容</p>
        </div>
      </main>
    </aside>
  </div>
</template>

<style scoped>
.at-artifact-sidebar-root {
  display: flex;
  height: 100%;
  max-width: 100%;
}

.at-artifact-sidebar {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-width: 100%;
  background-color: var(--at-chat-bg);
  border: 1px solid var(--at-chat-border);
  border-radius: var(--at-chat-radius-lg, 12px);
  box-sizing: border-box;
  position: relative;
  z-index: 20;
  overflow: hidden;
  transition: width 0.05s ease;
}

.at-artifact-sidebar--maximized {
  position: fixed;
  inset: 16px;
  width: auto;
  height: auto;
  z-index: 1000;
  box-shadow: var(--at-chat-shadow-lg);
}

.at-artifact-sidebar--mobile {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: 100vw;
  border-radius: 0;
  border: none;
  z-index: 1000;
  box-shadow: var(--at-chat-shadow-lg);
}

.at-artifact-sidebar__overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(2px);
  z-index: 999;
}

.at-artifact-sidebar__resizer {
  position: absolute;
  top: 0;
  left: -4px;
  width: 8px;
  height: 100%;
  cursor: col-resize;
  z-index: 25;
  transition: background-color 0.2s;
}

.at-artifact-sidebar__resizer:hover {
  background-color: var(--at-chat-primary);
}

.at-artifact-sidebar__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-surface);
  gap: 10px;
  flex-wrap: wrap;
}

.at-artifact-sidebar__title-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 120px;
}

.at-artifact-sidebar__icon-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--at-chat-primary);
}

.at-artifact-sidebar__title-text {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-chat-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 180px;
}

.at-artifact-sidebar__lang-pill {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: var(--at-chat-radius-sm, 4px);
  background-color: var(--at-chat-surface-elevated);
  color: var(--at-chat-text-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.at-artifact-sidebar__version-box {
  display: flex;
  align-items: center;
}

.at-artifact-sidebar__version-select {
  padding: 4px 8px;
  font-size: 12px;
  border-radius: var(--at-chat-radius-sm, 6px);
  border: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-bg);
  color: var(--at-chat-text);
  cursor: pointer;
  outline: none;
}

.at-artifact-sidebar__version-select:focus {
  border-color: var(--at-chat-primary);
}

.at-artifact-sidebar__mode-group {
  display: flex;
  background-color: var(--at-chat-surface-elevated);
  padding: 2px;
  border-radius: var(--at-chat-radius-md, 8px);
  gap: 2px;
}

.at-artifact-sidebar__tab-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  font-size: 12px;
  border: none;
  background: transparent;
  color: var(--at-chat-text-secondary);
  border-radius: var(--at-chat-radius-sm, 6px);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.at-artifact-sidebar__tab-btn:hover {
  color: var(--at-chat-text);
}

.at-artifact-sidebar__tab-btn--active {
  background-color: var(--at-chat-bg);
  color: var(--at-chat-primary);
  font-weight: 600;
  box-shadow: var(--at-chat-shadow-xs);
}

.at-artifact-sidebar__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.at-artifact-sidebar__action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--at-chat-radius-sm, 6px);
  border: none;
  background: transparent;
  color: var(--at-chat-text-secondary);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.at-artifact-sidebar__action-btn:hover {
  background-color: var(--at-chat-hover-bg);
  color: var(--at-chat-text);
}

.at-artifact-sidebar__check-icon {
  color: var(--at-chat-success);
}

.at-artifact-sidebar__close-btn:hover {
  background-color: var(--at-chat-danger-bg);
  color: var(--at-chat-danger);
}

.at-artifact-sidebar__body {
  flex: 1;
  overflow: auto;
  position: relative;
  background-color: var(--at-chat-bg);
  min-height: 0;
}

.at-artifact-sidebar__preview-container,
.at-artifact-sidebar__code-container,
.at-artifact-sidebar__diff-container {
  height: 100%;
  box-sizing: border-box;
}

.at-artifact-sidebar__code-wrap,
.at-artifact-sidebar__md-preview,
.at-artifact-sidebar__preview-fallback {
  padding: 14px;
}

.at-artifact-sidebar__iframe {
  width: 100%;
  height: 100%;
  min-height: 440px;
  border: none;
  background-color: #ffffff;
}

.at-artifact-sidebar__fallback-notice {
  font-size: 12px;
  color: var(--at-chat-text-secondary);
  margin-bottom: 10px;
}

/* 内置纯 TS 行级 LCS Diff 视图 */
.at-artifact-sidebar__lcs-diff {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.at-artifact-sidebar__diff-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-surface);
  flex-wrap: wrap;
}

.at-artifact-sidebar__diff-versions {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.at-artifact-sidebar__diff-pill {
  padding: 2px 8px;
  border-radius: var(--at-chat-radius-full, 9999px);
  background-color: var(--at-chat-surface-elevated);
  color: var(--at-chat-text-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
}

.at-artifact-sidebar__diff-stat {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
}

.at-artifact-sidebar__diff-stat--add {
  color: var(--at-chat-success);
}

.at-artifact-sidebar__diff-stat--del {
  color: var(--at-chat-danger);
}

.at-artifact-sidebar__diff-filter-btn {
  padding: 3px 10px;
  border-radius: var(--at-chat-radius-sm, 6px);
  border: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-bg);
  color: var(--at-chat-text-secondary);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.at-artifact-sidebar__diff-filter-btn:hover,
.at-artifact-sidebar__diff-filter-btn.is-active {
  border-color: var(--at-chat-primary);
  color: var(--at-chat-primary);
  background-color: var(--at-chat-primary-soft);
}

.at-artifact-sidebar__diff-table {
  flex: 1;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
}

.at-artifact-sidebar__diff-row {
  display: grid;
  grid-template-columns: 38px 38px 20px 1fr;
  padding: 1px 10px 1px 4px;
  white-space: pre;
}

.at-artifact-sidebar__diff-row--insert {
  background-color: var(--at-chat-diff-add-bg);
  color: var(--at-chat-diff-add-text);
}

.at-artifact-sidebar__diff-row--delete {
  background-color: var(--at-chat-diff-del-bg);
  color: var(--at-chat-diff-del-text);
}

.at-artifact-sidebar__diff-row--equal {
  color: var(--at-chat-text-secondary);
}

.at-artifact-sidebar__diff-ln {
  text-align: right;
  padding-right: 8px;
  color: var(--at-chat-text-muted);
  user-select: none;
  opacity: 0.75;
}

.at-artifact-sidebar__diff-sign {
  text-align: center;
  font-weight: 700;
  user-select: none;
}

.at-artifact-sidebar__diff-code {
  overflow-x: visible;
}

.at-artifact-sidebar__diff-empty {
  padding: 32px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--at-chat-text-muted);
}

.at-artifact-sidebar__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--at-chat-text-muted);
  font-size: 13px;
  gap: 12px;
}

.at-artifact-sidebar__empty-icon {
  width: 40px;
  height: 40px;
  opacity: 0.5;
}
</style>
