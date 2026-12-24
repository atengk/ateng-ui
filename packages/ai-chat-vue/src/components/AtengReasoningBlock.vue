<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 深度思考过程折叠展示组件。
 *
 * 支持思考中骨架屏脉冲动效、实时秒级跳表计时、一键复制思考过程、自动折叠与随时展开查阅。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, watch, onUnmounted } from 'vue';
import type { ReasoningContent } from '../types';
import { IconBrain, IconChevronDown, IconCopy, IconCheck } from './icons';

interface Props {
  /**
   * 思考过程领域实体。
   */
  reasoning?: ReasoningContent;

  /**
   * 标题提示文案。
   */
  title?: string;

  /**
   * 受控是否折叠状态。
   */
  collapsed?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  reasoning: undefined,
  title: '深度思考过程',
  collapsed: undefined,
});

const emit = defineEmits<{
  (e: 'update:collapsed', value: boolean): void;
  (e: 'toggle', value: boolean): void;
}>();

defineSlots<{
  title?: () => unknown;
  content?: (props: { text: string }) => unknown;
}>();

// 内部折叠状态（优先遵循 props.collapsed，其次遵循 props.reasoning?.collapsed）
const internalCollapsed = ref<boolean>(props.collapsed ?? props.reasoning?.collapsed ?? false);

watch(
  () => props.collapsed,
  val => {
    if (val !== undefined && val !== internalCollapsed.value) {
      internalCollapsed.value = val;
    }
  },
);

watch(
  () => props.reasoning?.collapsed,
  val => {
    if (val !== undefined && props.collapsed === undefined) {
      internalCollapsed.value = val;
    }
  },
);

const isCollapsed = computed(() => internalCollapsed.value);

const toggleCollapse = (): void => {
  const nextVal = !internalCollapsed.value;
  internalCollapsed.value = nextVal;
  emit('update:collapsed', nextVal);
  emit('toggle', nextVal);
};

// 思考中实时计时器（即使网络分块间隔较长也能保持秒表平滑跳动）
const liveElapsedMs = ref<number>(props.reasoning?.elapsedMs ?? 0);
let tickTimer: ReturnType<typeof setInterval> | null = null;
let streamStartedAt = 0;

const stopTickTimer = (): void => {
  if (tickTimer !== null) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
};

watch(
  () => props.reasoning?.isStreaming,
  streaming => {
    if (streaming) {
      const base = props.reasoning?.elapsedMs ?? 0;
      liveElapsedMs.value = base;
      streamStartedAt = Date.now() - base;
      stopTickTimer();
      tickTimer = setInterval(() => {
        liveElapsedMs.value = Math.max(
          props.reasoning?.elapsedMs ?? 0,
          Date.now() - streamStartedAt,
        );
      }, 100);
    } else {
      stopTickTimer();
      if (props.reasoning?.elapsedMs !== undefined) {
        liveElapsedMs.value = props.reasoning.elapsedMs;
      }
    }
  },
  { immediate: true },
);

watch(
  () => props.reasoning?.elapsedMs,
  val => {
    if (typeof val === 'number') {
      liveElapsedMs.value = Math.max(val, props.reasoning?.isStreaming ? liveElapsedMs.value : val);
    }
  },
);

const timerText = computed(() => {
  const r = props.reasoning;
  if (!r) return '';

  if (r.isStreaming) {
    const ms = Math.max(r.elapsedMs ?? 0, liveElapsedMs.value);
    if (ms > 0) {
      return `正在思考中 (${(ms / 1000).toFixed(1)}s)...`;
    }
    return '正在思考中...';
  }

  if (r.elapsedMs && r.elapsedMs > 0) {
    return `已深度思考 ${(r.elapsedMs / 1000).toFixed(1)} 秒`;
  }
  return '思考完成';
});

// 一键复制思考内容
const isCopied = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | null = null;

const handleCopyReasoning = async (): Promise<void> => {
  const text = props.reasoning?.text;
  if (!text) return;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    }
    isCopied.value = true;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      isCopied.value = false;
      copyTimer = null;
    }, 2000);
  } catch {
    // 忽略剪贴板异常
  }
};

onUnmounted(() => {
  stopTickTimer();
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
});

defineExpose({
  toggleCollapse,
  isCollapsed,
});
</script>

<template>
  <div
    v-if="props.reasoning"
    class="at-ai-chat__reasoning"
    :class="{ 'is-streaming': props.reasoning.isStreaming }"
  >
    <!-- 思考栏头部 -->
    <div
      class="at-ai-chat__reasoning-header"
      role="button"
      tabindex="0"
      :aria-expanded="!isCollapsed"
      @click="toggleCollapse"
      @keydown.enter.space.prevent="toggleCollapse"
    >
      <div class="at-ai-chat__reasoning-title-group">
        <span class="at-ai-chat__reasoning-icon" aria-hidden="true">
          <IconBrain />
        </span>
        <span class="at-ai-chat__reasoning-title">
          <slot name="title">{{ props.title }}</slot>
        </span>
        <span v-if="timerText" class="at-ai-chat__reasoning-timer">
          <span
            v-if="props.reasoning.isStreaming"
            class="at-ai-chat__reasoning-pulse-dot"
            aria-hidden="true"
          />
          {{ timerText }}
        </span>
      </div>

      <div class="at-ai-chat__reasoning-header-right">
        <button
          v-if="props.reasoning.text"
          type="button"
          class="at-ai-chat__reasoning-copy"
          :title="isCopied ? '已复制思考过程' : '复制思考过程'"
          aria-label="复制思考过程"
          @click.stop="handleCopyReasoning"
        >
          <IconCheck v-if="isCopied" />
          <IconCopy v-else />
        </button>

        <span
          class="at-ai-chat__reasoning-arrow"
          :class="{ 'at-ai-chat__reasoning-arrow--expanded': !isCollapsed }"
        >
          <IconChevronDown />
        </span>
      </div>
    </div>

    <!-- 思考展开正文 -->
    <div v-if="!isCollapsed" class="at-ai-chat__reasoning-body">
      <!-- 思考中骨架屏动效（尚未产生首批思考字符） -->
      <div
        v-if="props.reasoning.isStreaming && !props.reasoning.text"
        class="at-ai-chat__reasoning-skeleton"
        aria-label="思考中骨架屏"
      >
        <div class="at-ai-chat__reasoning-skeleton-line" />
        <div class="at-ai-chat__reasoning-skeleton-line" />
        <div class="at-ai-chat__reasoning-skeleton-line" />
      </div>

      <!-- 思考正文纯文本 -->
      <slot v-else name="content" :text="props.reasoning.text">
        <div class="at-ai-chat__reasoning-content">
          <span>{{ props.reasoning.text }}</span>
          <span v-if="props.reasoning.isStreaming" class="at-ai-chat__cursor" aria-hidden="true" />
        </div>
      </slot>
    </div>
  </div>
</template>
