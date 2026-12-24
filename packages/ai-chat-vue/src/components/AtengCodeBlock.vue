<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 代码块展示组件。
 *
 * 具备语言标牌、行号切换、自动换行、长代码折叠、单文件下载、一键复制与 Prism.js 语法高亮，
 * 同时支持默认插槽反转嵌入 Monaco Editor。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, onUnmounted, ref } from 'vue';
import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-go';
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconHash,
  IconWrapText,
  IconChevronDown,
} from './icons';

interface Props {
  /** 编程语言 */
  language?: string;
  /** 代码原始内容 */
  code: string;
  /** 可选文件名标牌 */
  filename?: string;
  /** 是否处于流式生成状态 */
  isStreaming?: boolean;
  /** 默认是否开启行号展示（默认 false） */
  defaultLineNumbers?: boolean;
  /** 默认是否开启自动折行（默认 false） */
  defaultWrap?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  language: 'text',
  filename: '',
  isStreaming: false,
  defaultLineNumbers: false,
  defaultWrap: false,
});

defineSlots<{
  default?: (props: { language: string; code: string; isStreaming?: boolean }) => unknown;
}>();

const isCopied = ref(false);
const showLineNumbers = ref(props.defaultLineNumbers);
const wordWrap = ref(props.defaultWrap);
const isCollapsed = ref(false);

let copyTimer: ReturnType<typeof setTimeout> | null = null;
const revokeTimers = new Set<ReturnType<typeof setTimeout>>();

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const normalizedLanguage = computed(() => {
  const raw = (props.language || '').toLowerCase().trim();
  if (raw === 'js' || raw === 'javascript') return 'javascript';
  if (raw === 'ts' || raw === 'typescript') return 'typescript';
  if (raw === 'py' || raw === 'python') return 'python';
  if (raw === 'sh' || raw === 'shell' || raw === 'bash') return 'bash';
  if (raw === 'md' || raw === 'markdown') return 'markdown';
  if (raw === 'yml' || raw === 'yaml') return 'yaml';
  return raw || 'text';
});

const lineCount = computed(() => {
  if (!props.code) return 0;
  return props.code.replace(/\n$/, '').split('\n').length;
});

const isCollapsible = computed(() => lineCount.value > 18);

const lineNumbers = computed<number[]>(() =>
  Array.from({ length: lineCount.value }, (_, index) => index + 1),
);

const highlightedCode = computed(() => {
  const lang = normalizedLanguage.value;
  if (Prism.languages[lang]) {
    try {
      return Prism.highlight(props.code, Prism.languages[lang], lang);
    } catch {
      return escapeHtml(props.code);
    }
  }
  return escapeHtml(props.code);
});

const EXTENSION_MAP: Record<string, string> = {
  typescript: 'ts',
  javascript: 'js',
  python: 'py',
  bash: 'sh',
  markdown: 'md',
  yaml: 'yml',
  json: 'json',
  sql: 'sql',
  java: 'java',
  go: 'go',
  html: 'html',
  css: 'css',
  vue: 'vue',
  svg: 'svg',
};

async function handleCopy(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(props.code);
    } else if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = props.code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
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
}

function handleDownload(): void {
  if (
    typeof window === 'undefined' ||
    !window.URL?.createObjectURL ||
    typeof document === 'undefined'
  ) {
    return;
  }
  const ext = EXTENSION_MAP[normalizedLanguage.value] || 'txt';
  const fileName = props.filename || `snippet.${ext}`;
  const blob = new Blob([props.code], { type: 'text/plain;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  const timer = setTimeout(() => {
    window.URL.revokeObjectURL(url);
    revokeTimers.delete(timer);
  }, 1500);
  revokeTimers.add(timer);
}

onUnmounted(() => {
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
  for (const timer of revokeTimers) {
    clearTimeout(timer);
  }
  revokeTimers.clear();
});

defineExpose({
  copy: handleCopy,
  download: handleDownload,
  showLineNumbers,
  wordWrap,
  isCollapsed,
});
</script>

<template>
  <!-- eslint-disable vue/no-v-html -->
  <div class="at-ai-chat__code-block">
    <div class="at-ai-chat__code-header">
      <div class="at-ai-chat__code-header-left">
        <span class="at-ai-chat__code-dots" aria-hidden="true">
          <i class="at-ai-chat__code-dot at-ai-chat__code-dot--red" />
          <i class="at-ai-chat__code-dot at-ai-chat__code-dot--yellow" />
          <i class="at-ai-chat__code-dot at-ai-chat__code-dot--green" />
        </span>
        <span class="at-ai-chat__code-lang">{{ normalizedLanguage }}</span>
        <span v-if="props.filename" class="at-ai-chat__code-filename">{{ props.filename }}</span>
        <span v-if="lineCount > 0" class="at-ai-chat__code-lines">{{ lineCount }} 行</span>
      </div>

      <div class="at-ai-chat__code-actions">
        <button
          type="button"
          class="at-ai-chat__code-tool-btn"
          :class="{ 'is-active': showLineNumbers }"
          title="切换行号"
          aria-label="切换行号"
          @click="showLineNumbers = !showLineNumbers"
        >
          <IconHash />
        </button>

        <button
          type="button"
          class="at-ai-chat__code-tool-btn"
          :class="{ 'is-active': wordWrap }"
          title="切换自动折行"
          aria-label="切换自动折行"
          @click="wordWrap = !wordWrap"
        >
          <IconWrapText />
        </button>

        <button
          v-if="isCollapsible"
          type="button"
          class="at-ai-chat__code-tool-btn"
          :title="isCollapsed ? '展开代码块' : '折叠代码块'"
          :aria-label="isCollapsed ? '展开代码块' : '折叠代码块'"
          @click="isCollapsed = !isCollapsed"
        >
          <IconChevronDown
            class="at-ai-chat__code-collapse-icon"
            :class="{ 'is-collapsed': isCollapsed }"
          />
        </button>

        <button
          type="button"
          class="at-ai-chat__code-tool-btn"
          title="下载代码片段"
          aria-label="下载代码片段"
          @click="handleDownload"
        >
          <IconDownload />
        </button>

        <button
          type="button"
          class="at-ai-chat__code-copy"
          :aria-label="isCopied ? '已复制' : '复制代码'"
          @click="handleCopy"
        >
          <component :is="isCopied ? IconCheck : IconCopy" class="at-ai-chat__code-copy-icon" />
          <span class="at-ai-chat__code-copy-text">{{ isCopied ? '已复制' : '复制' }}</span>
        </button>
      </div>
    </div>

    <div v-show="!isCollapsed" class="at-ai-chat__code-body">
      <slot :language="normalizedLanguage" :code="props.code" :is-streaming="props.isStreaming">
        <div
          class="at-ai-chat__code-scroll"
          :class="{ 'is-wrap': wordWrap, 'has-line-numbers': showLineNumbers }"
        >
          <div v-if="showLineNumbers" class="at-ai-chat__code-gutter" aria-hidden="true">
            <span v-for="n in lineNumbers" :key="n" class="at-ai-chat__code-gutter-line">{{
              n
            }}</span>
          </div>
          <pre
            class="at-ai-chat__code-pre"
            :class="{ 'is-wrap': wordWrap }"
          ><code :class="`language-${normalizedLanguage}`" v-html="highlightedCode" /></pre>
        </div>
      </slot>
    </div>
  </div>
</template>
