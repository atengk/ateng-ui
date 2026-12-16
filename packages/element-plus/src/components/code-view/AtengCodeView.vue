<script setup lang="ts">
/**
 * AtengCodeView 源码与数据高亮查看器组件。
 *
 * 采用纯原生正则分词与成对括号折叠算法（零外部重型依赖），
 * 支持 JSON/SQL/JS/HTML 语法着色、行号侧边栏、代码块树形折叠、一键复制与明暗主题双模。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { ref, computed, onBeforeUnmount } from 'vue';
import { ElTooltip, ElMessage } from 'element-plus';
import { tokenizeLine, tokensToHtml, type HighlightToken } from './highlight';
import { TokenSegments } from '../shared/TokenSegments';
import { useCodeFolding } from './useCodeFolding';
import { writeClipboard } from '../../directives/copy';
import type {
  AtengCodeViewProps,
  AtengCodeViewEmits,
  AtengCodeViewSlots,
  AtengCodeViewExpose,
} from './types';

defineOptions({
  name: 'AtengCodeView',
});

const props = withDefaults(defineProps<AtengCodeViewProps>(), {
  language: 'json',
  theme: 'dark',
  lineNumbers: true,
  copyable: true,
  wordWrap: true,
  height: undefined,
  maxHeight: undefined,
  title: '',
  showHeader: true,
  indent: 2,
  collapsible: true,
  defaultCollapsed: false,
  customClass: '',
});

const emit = defineEmits<AtengCodeViewEmits>();
defineSlots<AtengCodeViewSlots>();

// 1. 复制状态与定时器
const isCopied = ref<boolean>(false);
let copiedTimer: ReturnType<typeof setTimeout> | null = null;

onBeforeUnmount(() => {
  if (copiedTimer) {
    clearTimeout(copiedTimer);
    copiedTimer = null;
  }
});

// 2. 格式化代码文本
const rawCode = computed<string>(() => {
  if (props.code === null || props.code === undefined) {
    return '';
  }
  if (typeof props.code === 'object') {
    try {
      return JSON.stringify(props.code, null, props.indent);
    } catch {
      return String(props.code);
    }
  }
  const str = String(props.code);
  // 如果语言是 JSON 且传入的是单行压缩 JSON 字符串，尝试自动美化
  if (props.language === 'json') {
    try {
      const parsed = JSON.parse(str);
      return JSON.stringify(parsed, null, props.indent);
    } catch {
      return str;
    }
  }
  return str;
});

// 3. 切分行
const lines = computed<string[]>(() => {
  if (!rawCode.value) {
    return [];
  }
  return rawCode.value.split('\n');
});

const lineCount = computed<number>(() => lines.value.length);

// 4. 每行结构化分词与 HTML 视图兼容映射
const tokenizedLines = computed<HighlightToken[][]>(() => {
  return lines.value.map(line => tokenizeLine(line, props.language));
});

const highlightedLines = computed<string[]>(() => {
  return lines.value.map((line, index) =>
    line ? tokensToHtml(tokenizedLines.value[index] ?? []) : '&nbsp;',
  );
});

// 5. 折叠逻辑外抽状态机
const {
  foldRanges,
  collapsedLines,
  visibleLines,
  isAllFolded,
  toggleFold,
  foldAll,
  unfoldAll,
  toggleAllFolds,
} = useCodeFolding(lines, highlightedLines, props, emit);

// 6. 复制逻辑
async function copy(): Promise<boolean> {
  const text = rawCode.value;
  try {
    await writeClipboard(text);
    isCopied.value = true;
    if (copiedTimer) clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      isCopied.value = false;
    }, 2000);
    emit('copy', text);
    return true;
  } catch {
    ElMessage.error('复制失败');
    return false;
  }
}

// 7. 容器高度行内样式与网格行轨道声明
const containerStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.height) {
    style.height = typeof props.height === 'number' ? `${props.height}px` : props.height;
  }
  if (props.maxHeight) {
    style.maxHeight =
      typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight;
  }
  return style;
});

const linesStyle = computed(() => {
  const digits = Math.max(2, String(Math.max(1, lineCount.value)).length);
  return {
    '--at-code-digits': String(digits),
  };
});

defineExpose<AtengCodeViewExpose>({
  copy,
  getRawCode: () => rawCode.value,
  lineCount: lineCount.value,
  foldAll,
  unfoldAll,
  toggleFold,
  getCollapsedLines: () => Array.from(collapsedLines.value),
});
</script>

<template>
  <div
    :class="['at-code-view', `at-code-view--${theme}`, wordWrap && 'is-word-wrap', customClass]"
    :style="containerStyle"
  >
    <!-- 顶部 Header 标题栏 -->
    <div v-if="showHeader" class="at-code-view__header">
      <slot name="header" :language="language" :line-count="lineCount">
        <div class="at-code-view__info">
          <span class="at-code-view__icon" aria-hidden="true">
            <svg
              v-if="language === 'html' || language === 'xml'"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="16 18 22 12 16 6" />
              <polyline points="8 6 2 12 8 18" />
            </svg>
            <svg
              v-else-if="language === 'sql' || language === 'text'"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="4 17 10 11 4 5" />
              <line x1="12" x2="20" y1="19" y2="19" />
            </svg>
            <svg
              v-else
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
              <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
            </svg>
          </span>
          <span class="at-code-view__title">{{ title || language.toUpperCase() }}</span>
          <span class="at-code-view__badge">{{ lineCount }} lines</span>
        </div>
      </slot>

      <!-- 右侧操作区 -->
      <div class="at-code-view__actions">
        <slot
          name="actions"
          :copy="copy"
          :fold-all="foldAll"
          :unfold-all="unfoldAll"
          :is-all-folded="isAllFolded"
        >
          <button
            v-if="collapsible && foldRanges.length > 0"
            type="button"
            class="at-code-view__btn"
            :title="isAllFolded ? '展开全部代码块' : '折叠全部代码块'"
            @click="toggleAllFolds"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="7 20 12 15 17 20" />
              <polyline points="7 4 12 9 17 4" />
            </svg>
            <span>{{ isAllFolded ? '展开全部' : '折叠全部' }}</span>
          </button>

          <ElTooltip :content="isCopied ? '已复制！' : '复制代码'" placement="top">
            <button
              v-if="copyable"
              type="button"
              class="at-code-view__btn"
              :class="{ 'is-copied': isCopied }"
              @click="copy"
            >
              <span v-if="isCopied" class="icon-copied">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>已复制</span>
              </span>
              <span v-else class="icon-copy">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
                <span>复制</span>
              </span>
            </button>
          </ElTooltip>
        </slot>
      </div>
    </div>

    <!-- 源码滚动渲染主体 -->
    <div class="at-code-view__body">
      <div
        class="at-code-view__lines"
        :class="{ 'has-line-numbers': lineNumbers }"
        :style="linesStyle"
      >
        <!-- 顶部 10px 内边距占位行，保持行号栏与代码区顶沿齐平 -->
        <div class="at-code-view__row at-code-view__row--spacer" aria-hidden="true">
          <div v-if="lineNumbers" class="at-code-view__gutter at-code-view__gutter--spacer">
            <div class="at-code-view__line-no-inner">
              <span class="line-number" />
              <span v-if="collapsible" class="fold-spacer" />
            </div>
          </div>
          <div class="at-code-view__content-spacer" />
        </div>

        <!-- 行号与代码成对同行渲染，确保软换行时行高严格同步 -->
        <div v-for="item in visibleLines" :key="item.lineIndex" class="at-code-view__row">
          <div v-if="lineNumbers" class="at-code-view__gutter at-code-view__line-no">
            <div class="at-code-view__line-no-inner">
              <span class="line-number">{{ item.lineNo }}</span>
              <button
                v-if="collapsible && item.isFoldable"
                type="button"
                class="fold-btn"
                :title="item.isFolded ? '点击展开' : '点击折叠'"
                @click="toggleFold(item.lineIndex)"
              >
                {{ item.isFolded ? '▶' : '▼' }}
              </button>
              <span v-else-if="collapsible" class="fold-spacer" />
            </div>
          </div>

          <div class="at-code-view__line">
            <TokenSegments :segments="tokenizedLines[item.lineIndex] ?? []" />
            <span
              v-if="item.isFolded && item.placeholder"
              class="at-code-view__fold-marker"
              title="点击展开代码块"
              @click="toggleFold(item.lineIndex)"
            >
              {{ item.placeholder }}
            </span>
          </div>
        </div>

        <!-- 底部弹性填充行，确保短代码定高时行号背景与分割线贯穿到底部 -->
        <div class="at-code-view__row at-code-view__row--filler" aria-hidden="true">
          <div v-if="lineNumbers" class="at-code-view__gutter at-code-view__gutter--filler">
            <div class="at-code-view__line-no-inner">
              <span class="line-number" />
              <span v-if="collapsible" class="fold-spacer" />
            </div>
          </div>
          <div class="at-code-view__content-filler" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./style.scss"></style>
