<script setup lang="ts">
/**
 * @atengk/ai-chat-vue Mermaid 架构流程图按需渲染组件。
 *
 * 采用原生 import('mermaid') 异步动态按需加载（未启用场景 0 字节打入产物），
 * 内置流式竞态序号防护、明暗主题自动跟随、安全等级 'strict'、图表/源码切换、缩放与 SVG 导出。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { onMounted, onUnmounted, ref, watch } from 'vue';
import {
  IconCheck,
  IconCode,
  IconCopy,
  IconDownload,
  IconEye,
  IconZoomIn,
  IconZoomOut,
} from './icons';

interface Props {
  /** Mermaid 图表定义代码 */
  code: string;
  /** 是否处于流式生成中（流式阶段避免不完整语法闪烁报错） */
  isStreaming?: boolean;
  /** 可选主题覆盖；未传时自动跟随 html.dark / data-theme */
  theme?: 'default' | 'dark' | 'forest' | 'neutral';
}

const props = withDefaults(defineProps<Props>(), {
  isStreaming: false,
  theme: undefined,
});

const svgContent = ref('');
const isLoading = ref(true);
const error = ref<string | null>(null);
const viewMode = ref<'diagram' | 'source'>('diagram');
const zoom = ref(100);
const isCopied = ref(false);

let instanceSeq = 0;
let renderSeq = 0;
let isUnmounted = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let copyTimer: ReturnType<typeof setTimeout> | null = null;
let themeObserver: MutationObserver | null = null;
const revokeTimers = new Set<ReturnType<typeof setTimeout>>();

function detectDarkTheme(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const root = document.documentElement;
  return root.classList.contains('dark') || root.getAttribute('data-theme') === 'dark';
}

const isDarkMode = ref<boolean>(detectDarkTheme());

function resolveMermaidTheme(): 'default' | 'dark' | 'forest' | 'neutral' {
  if (props.theme) {
    return props.theme;
  }
  return isDarkMode.value ? 'dark' : 'default';
}

function generateDiagramId(): string {
  return `at-mermaid-${Date.now().toString(36)}-${++instanceSeq}`;
}

async function renderDiagram(): Promise<void> {
  const source = props.code ? props.code.trim() : '';
  const currentSeq = ++renderSeq;

  if (!source) {
    svgContent.value = '';
    isLoading.value = false;
    error.value = null;
    return;
  }

  isLoading.value = true;
  error.value = null;

  try {
    // 动态按需加载 mermaid，未启用场景 0 字节打入主包
    const mermaidModule = await import('mermaid');
    if (isUnmounted || currentSeq !== renderSeq) {
      return;
    }

    const mermaid = (mermaidModule.default || mermaidModule) as unknown as {
      initialize: (config: Record<string, unknown>) => void;
      render: (id: string, text: string) => Promise<{ svg: string }>;
    };

    mermaid.initialize({
      startOnLoad: false,
      theme: resolveMermaidTheme(),
      securityLevel: 'strict',
    });

    const id = generateDiagramId();
    const result = await mermaid.render(id, source);
    if (isUnmounted || currentSeq !== renderSeq) {
      return;
    }

    svgContent.value = result.svg;
    error.value = null;
  } catch (err: unknown) {
    if (isUnmounted || currentSeq !== renderSeq) {
      return;
    }
    // 若仍处于流式增量接收中，保持轻量构建态等待语法闭合，不闪烁红错
    if (props.isStreaming) {
      isLoading.value = true;
      error.value = null;
      return;
    }
    error.value = err instanceof Error ? err.message : String(err);
    svgContent.value = '';
  } finally {
    if (!isUnmounted && currentSeq === renderSeq && (!props.isStreaming || svgContent.value)) {
      isLoading.value = false;
    }
  }
}

function scheduleRender(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (props.isStreaming) {
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void renderDiagram();
    }, 180);
  } else {
    void renderDiagram();
  }
}

watch(
  [() => props.code, () => props.isStreaming, () => props.theme, isDarkMode],
  () => {
    scheduleRender();
  },
  { immediate: true },
);

const zoomOut = (): void => {
  zoom.value = Math.max(50, zoom.value - 15);
};

const zoomIn = (): void => {
  zoom.value = Math.min(200, zoom.value + 15);
};

const resetZoom = (): void => {
  zoom.value = 100;
};

const handleCopySource = async (): Promise<void> => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(props.code);
    }
    isCopied.value = true;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      isCopied.value = false;
      copyTimer = null;
    }, 2000);
  } catch {
    // 忽略剪贴板写入异常
  }
};

const handleDownloadSvg = (): void => {
  if (
    !svgContent.value ||
    typeof window === 'undefined' ||
    !window.URL?.createObjectURL ||
    typeof document === 'undefined'
  ) {
    return;
  }
  const blob = new Blob([svgContent.value], { type: 'image/svg+xml;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `diagram-${Date.now()}.svg`;
  a.click();
  const timer = setTimeout(() => {
    window.URL.revokeObjectURL(url);
    revokeTimers.delete(timer);
  }, 1500);
  revokeTimers.add(timer);
};

onMounted(() => {
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      const nextDark = detectDarkTheme();
      if (nextDark !== isDarkMode.value) {
        isDarkMode.value = nextDark;
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
  }
});

onUnmounted(() => {
  isUnmounted = true;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
  if (themeObserver) {
    themeObserver.disconnect();
    themeObserver = null;
  }
  for (const timer of revokeTimers) {
    clearTimeout(timer);
  }
  revokeTimers.clear();
});

defineExpose({
  viewMode,
  zoom,
  resetZoom,
  rerender: renderDiagram,
});
</script>

<template>
  <!-- eslint-disable vue/no-v-html -->
  <div class="at-ai-chat__mermaid-block">
    <div class="at-ai-chat__mermaid-header">
      <span class="at-ai-chat__mermaid-badge">Mermaid 架构图</span>

      <div class="at-ai-chat__mermaid-actions">
        <div class="at-ai-chat__mermaid-mode-group">
          <button
            type="button"
            class="at-ai-chat__mermaid-btn"
            :class="{ 'is-active': viewMode === 'diagram' }"
            title="图表视图"
            @click="viewMode = 'diagram'"
          >
            <IconEye />
            <span>图表</span>
          </button>
          <button
            type="button"
            class="at-ai-chat__mermaid-btn"
            :class="{ 'is-active': viewMode === 'source' }"
            title="源码视图"
            @click="viewMode = 'source'"
          >
            <IconCode />
            <span>源码</span>
          </button>
        </div>

        <template v-if="viewMode === 'diagram' && svgContent && !error">
          <button
            type="button"
            class="at-ai-chat__mermaid-btn"
            title="缩小"
            aria-label="缩小图表"
            @click="zoomOut"
          >
            <IconZoomOut />
          </button>
          <button
            type="button"
            class="at-ai-chat__mermaid-btn at-ai-chat__mermaid-zoom-label"
            title="重置缩放"
            @click="resetZoom"
          >
            {{ zoom }}%
          </button>
          <button
            type="button"
            class="at-ai-chat__mermaid-btn"
            title="放大"
            aria-label="放大图表"
            @click="zoomIn"
          >
            <IconZoomIn />
          </button>
          <button
            type="button"
            class="at-ai-chat__mermaid-btn"
            title="下载 SVG"
            aria-label="下载 SVG"
            @click="handleDownloadSvg"
          >
            <IconDownload />
          </button>
        </template>

        <button
          type="button"
          class="at-ai-chat__mermaid-btn"
          :title="isCopied ? '已复制 Mermaid 源码' : '复制 Mermaid 源码'"
          @click="handleCopySource"
        >
          <component :is="isCopied ? IconCheck : IconCopy" />
        </button>
      </div>
    </div>

    <div class="at-ai-chat__mermaid-body">
      <pre
        v-if="viewMode === 'source'"
        class="at-ai-chat__code-pre"
      ><code>{{ props.code }}</code></pre>
      <div v-else-if="isLoading" class="at-ai-chat__mermaid-loading">
        <span class="at-ai-chat__mermaid-spinner" aria-hidden="true" />
        <span>{{ props.isStreaming ? '正在流式构建架构图...' : '正在渲染架构图...' }}</span>
      </div>
      <div v-else-if="error" class="at-ai-chat__mermaid-error">
        <div class="at-ai-chat__mermaid-error-title">Mermaid 图表解析失败</div>
        <div class="at-ai-chat__mermaid-error-detail">{{ error }}</div>
        <pre class="at-ai-chat__code-pre"><code>{{ props.code }}</code></pre>
      </div>
      <div
        v-else
        class="at-ai-chat__mermaid-svg"
        :style="{ '--at-mermaid-scale': zoom / 100 }"
        v-html="svgContent"
      />
    </div>
  </div>
</template>
