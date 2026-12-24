<script setup lang="ts">
/**
 * AtIcon 内部零依赖线性 SVG 图标渲染器。
 *
 * 通过结构化图元列表声明式渲染 SVG，彻底免除 v-html 安全风险与 ESLint 告警。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { computed } from 'vue';
import { ICON_PRIMITIVES, type SvgPrimitive } from './icons';

interface Props {
  name?: string;
  filled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  name: 'logo',
  filled: false,
});

const primitives = computed<SvgPrimitive[]>(() => {
  return ICON_PRIMITIVES[props.name] ?? ICON_PRIMITIVES.logo ?? [];
});
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    :fill="filled ? 'currentColor' : 'none'"
    :stroke="filled ? 'none' : 'currentColor'"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <component :is="item.tag" v-for="(item, idx) in primitives" :key="idx" v-bind="item.attrs" />
  </svg>
</template>
