<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 高保真 Markdown 渲染核心组件。
 *
 * 结合 MarkdownPipeline 解析流式分块、KaTeX 数学公式、行内 RAG 引用角标、
 * 语法高亮代码块与动态懒加载 Mermaid 架构图，提供按需条件透传的 #code-block 插槽反转。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, useSlots } from 'vue';
import { MarkdownPipeline } from '../pipeline/MarkdownPipeline';
import AtengCodeBlock from './AtengCodeBlock.vue';
import AtengMermaidBlock from './AtengMermaidBlock.vue';

interface Props {
  /** 待解析渲染的 Markdown 内容 */
  content: string;
  /** 是否处于流式生成状态 */
  isStreaming?: boolean;
  /** 允许渲染为行内可点击角标的有效 RAG 引用序号列表 */
  citationIndices?: number[];
}

const props = withDefaults(defineProps<Props>(), {
  isStreaming: false,
  citationIndices: () => [],
});

const emit = defineEmits<{
  /** 用户点击正文中的行内 RAG 引用角标（如 [1]）时派发 */
  (e: 'citationBadgeClick', citationIndex: number): void;
}>();

const slots = useSlots();

defineSlots<{
  'code-block'?: (props: { language: string; code: string; isStreaming?: boolean }) => unknown;
}>();

const pipeline = new MarkdownPipeline();

const chunks = computed(() =>
  pipeline.parseChunks(
    props.content,
    props.citationIndices && props.citationIndices.length > 0
      ? { citationIndices: props.citationIndices }
      : undefined,
  ),
);

const onHtmlClick = (e: MouseEvent): void => {
  const target = e.target as HTMLElement | null;
  const badgeBtn = target?.closest?.('.at-ai-chat__inline-citation') as HTMLElement | null;
  if (!badgeBtn) {
    return;
  }
  const rawIdx = badgeBtn.getAttribute('data-citation-index');
  if (rawIdx) {
    const parsed = Number(rawIdx);
    if (Number.isFinite(parsed)) {
      emit('citationBadgeClick', parsed);
    }
  }
};
</script>

<template>
  <!-- eslint-disable vue/no-v-html -->
  <div class="at-ai-chat__markdown">
    <template v-for="chunk in chunks" :key="chunk.id">
      <div
        v-if="chunk.type === 'html'"
        class="at-ai-chat__markdown-html"
        @click="onHtmlClick"
        v-html="chunk.html"
      />
      <AtengMermaidBlock
        v-else-if="chunk.type === 'mermaid'"
        :code="chunk.code || ''"
        :is-streaming="props.isStreaming"
      />
      <AtengCodeBlock
        v-else-if="chunk.type === 'code'"
        :language="chunk.language || 'text'"
        :code="chunk.code || ''"
        :is-streaming="props.isStreaming"
      >
        <template v-if="slots['code-block']" #default="slotProps">
          <slot name="code-block" v-bind="slotProps" />
        </template>
      </AtengCodeBlock>
    </template>
  </div>
</template>
