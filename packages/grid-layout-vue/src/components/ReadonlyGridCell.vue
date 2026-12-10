<script setup lang="ts" generic="T = Record<string, unknown>">
/**
 * @atengk/grid-layout-vue 零 gridstack 依赖只读栅格单元包装器。
 *
 * 为每个只读栅格卡片提供原生 ResizeObserver 像素测量与 GRID_ITEM_KEY 上下文注入，
 * 使现有基于 useGridItem() 的图表与业务卡片无需改造即可直接在只读态复用。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { computed, onMounted, onUnmounted, provide, ref, toRef, type CSSProperties } from 'vue';
import { GRID_ITEM_KEY } from '../constants';
import type { GridItemContext, GridLayoutItem } from '../types/readonly';

const props = defineProps<{
  /** 当前只读网格项实体 */
  item: GridLayoutItem<T>;
  /** 项在当前列表中的索引 */
  index: number;
}>();

const emit = defineEmits<{
  (e: 'resize', size: { width: number; height: number }): void;
}>();

const cellRef = ref<HTMLElement | null>(null);
const itemRef = toRef(props, 'item');
const pixelWidth = ref(0);
const pixelHeight = ref(0);
const isDragging = ref(false);
const isResizing = ref(false);
const isLocked = computed(() => true);
const isMaximized = ref(false);
const isCollapsed = ref(false);

const resizeCallbacks = new Set<(size: { width: number; height: number }) => void>();
let observer: ResizeObserver | null = null;

const onResize = (cb: (size: { width: number; height: number }) => void): (() => void) => {
  resizeCallbacks.add(cb);
  if (pixelWidth.value > 0 && pixelHeight.value > 0) {
    cb({ width: pixelWidth.value, height: pixelHeight.value });
  }
  return () => {
    resizeCallbacks.delete(cb);
  };
};

const notifyResize = (width: number, height: number): void => {
  pixelWidth.value = width;
  pixelHeight.value = height;
  emit('resize', { width, height });
  for (const cb of resizeCallbacks) {
    try {
      cb({ width, height });
    } catch (err) {
      console.error('Readonly grid cell onResize callback error:', err);
    }
  }
};

const noop = (): void => {};

provide(GRID_ITEM_KEY, {
  item: itemRef,
  isDragging,
  isResizing,
  isLocked,
  isMaximized,
  isCollapsed,
  pixelWidth,
  pixelHeight,
  onResize,
  toggleMaximize: noop,
  toggleCollapse: noop,
  maximize: noop,
  restore: noop,
  collapse: noop,
  expand: noop,
} as unknown as GridItemContext<Record<string, unknown>>);

const cellStyle = computed<CSSProperties>(() => {
  const x = Math.max(0, Math.floor(props.item.x ?? 0));
  const y = Math.max(0, Math.floor(props.item.y ?? 0));
  const w = Math.max(1, Math.floor(props.item.w ?? 1));
  const h = Math.max(1, Math.floor(props.item.h ?? 1));

  return {
    gridColumn: `${x + 1} / span ${w}`,
    gridRow: `${y + 1} / span ${h}`,
    position: 'relative',
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
    boxSizing: 'border-box',
    borderRadius: 'var(--at-grid-border-radius, 8px)',
  };
});

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && cellRef.value) {
    observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w > 0 && h > 0) {
        notifyResize(w, h);
      }
    });
    observer.observe(cellRef.value);
  }
});

onUnmounted(() => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  resizeCallbacks.clear();
});
</script>

<template>
  <div
    ref="cellRef"
    class="at-grid-readonly-item"
    :data-grid-id="String(item.id)"
    :style="cellStyle"
  >
    <slot
      :item="item"
      :index="index"
      :pixel-width="pixelWidth"
      :pixel-height="pixelHeight"
      :width="pixelWidth"
      :height="pixelHeight"
    />
  </div>
</template>

<style scoped>
.at-grid-readonly-item {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
}
</style>
