<script setup lang="ts" generic="T = Record<string, unknown>">
/**
 * @atengk/grid-layout-vue 零 gridstack 依赖只读网格渲染器组件。
 *
 * 100% 基于纯原生 CSS Grid 渲染同构 GridLayoutItem<T>[] 布局配置，
 * 默认采用 'gridstack' 像素对齐几何模型（padding: m, gap: 2m, track: cellHeight - 2m），
 * 并支持切换为纯 CSS Grid 模式、容器查询断点及 ResizeObserver 尺寸透传。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { computed, onMounted, onUnmounted, ref, useSlots, watch, type CSSProperties } from 'vue';
import { resolveResponsiveColumns } from '../constants';
import type {
  GridLayoutItem,
  GridReadonlyAlignMode,
  GridResponsiveBreakpoints,
} from '../types/readonly';
import { findFirstAvailableSlot } from '../utils/autoPosition';
import { sanitizeLayout } from '../utils/sanitizer';
import ReadonlyGridCell from './ReadonlyGridCell.vue';

const props = withDefaults(
  defineProps<{
    /** 与 AtengGridLayout 同构的布局数据集合 */
    layout?: GridLayoutItem<T>[];
    /** 栅格总列数（主 Prop，默认 12） */
    column?: number;
    /** 栅格总列数可选别名 */
    columns?: number;
    /** 网格行高（主 Prop，默认 80） */
    cellHeight?: number | string;
    /** 网格行高可选别名 */
    rowHeight?: number | string;
    /** 网格半间距/外边距（主 Prop，默认 10，gridstack 模式下项间净间距为 2 * margin） */
    margin?: number | string;
    /** 网格间距可选别名（gridstack 模式下等价项间净间距 2 * margin；css-grid 模式下直接作用于 gap） */
    gap?: number | string;
    /** 网格几何对齐模型（默认 'gridstack' 实现与编辑态像素级对齐） */
    alignMode?: GridReadonlyAlignMode;
    /** 是否启用容器宽度响应式断点 */
    responsive?: boolean;
    /** 容器宽度响应式断点配置 */
    breakpoints?: GridResponsiveBreakpoints;
    /** 是否自动清洗越界与重叠坐标（默认 true） */
    sanitize?: boolean;
  }>(),
  {
    layout: () => [],
    column: undefined,
    columns: undefined,
    cellHeight: undefined,
    rowHeight: undefined,
    margin: undefined,
    gap: undefined,
    alignMode: 'gridstack',
    responsive: false,
    breakpoints: undefined,
    sanitize: true,
  },
);

const slots = useSlots();
const containerRef = ref<HTMLElement | null>(null);
const containerWidth = ref(0);

const parsePixelValue = (value: number | string | undefined, fallback: number): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.endsWith('px') || /^\d+(\.\d+)?$/.test(trimmed)) {
      const parsed = Number.parseFloat(trimmed);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
  }
  return fallback;
};

const baseColumn = computed(() => Math.max(1, Math.floor(props.column ?? props.columns ?? 12)));

const currentColumn = computed(() => {
  if ((props.responsive || props.breakpoints) && containerWidth.value > 0) {
    return resolveResponsiveColumns(containerWidth.value, props.breakpoints, baseColumn.value);
  }
  return baseColumn.value;
});

const resolvedLayout = computed<GridLayoutItem<T>[]>(() => {
  const rawList = Array.isArray(props.layout) ? props.layout : [];
  if (rawList.length === 0) {
    return [];
  }

  if (props.sanitize) {
    return sanitizeLayout<T>(rawList, currentColumn.value);
  }

  const placed: GridLayoutItem<T>[] = [];
  for (const item of rawList) {
    const isValidId =
      item &&
      ((typeof item.id === 'string' && item.id.trim() !== '') ||
        (typeof item.id === 'number' && Number.isFinite(item.id)));
    if (!isValidId) {
      continue;
    }
    const rawW = Number(item.w);
    const rawH = Number(item.h);
    const w = Math.max(
      1,
      Math.min(Number.isFinite(rawW) && rawW > 0 ? Math.floor(rawW) : 1, currentColumn.value),
    );
    const h = Math.max(1, Number.isFinite(rawH) && rawH > 0 ? Math.floor(rawH) : 1);
    const rawX = Number(item.x);
    const rawY = Number(item.y);
    let x = Number.isFinite(rawX) ? Math.floor(rawX) : undefined;
    let y = Number.isFinite(rawY) ? Math.floor(rawY) : undefined;
    if (x === undefined || y === undefined || x < 0 || y < 0 || item.autoPosition) {
      const slot = findFirstAvailableSlot(placed, w, h, currentColumn.value);
      x = slot.x;
      y = slot.y;
    } else if (x + w > currentColumn.value) {
      x = Math.max(0, currentColumn.value - w);
    }
    placed.push({ ...item, x, y, w, h });
  }
  return placed;
});

const gridStyle = computed<CSSProperties>(() => {
  const rowPx = Math.max(1, parsePixelValue(props.cellHeight ?? props.rowHeight, 80));

  if (props.alignMode === 'css-grid') {
    const gapPx = Math.max(0, parsePixelValue(props.gap ?? props.margin, 12));
    return {
      display: 'grid',
      gridTemplateColumns: `repeat(${currentColumn.value}, minmax(0, 1fr))`,
      gridAutoRows: `${rowPx}px`,
      gap: `${gapPx}px`,
      padding: '0px',
      width: '100%',
      boxSizing: 'border-box',
    };
  }

  let marginPx = 10;
  let gapPx = 20;
  if (props.margin !== undefined) {
    marginPx = Math.max(0, parsePixelValue(props.margin, 10));
    gapPx = marginPx * 2;
  } else if (props.gap !== undefined) {
    gapPx = Math.max(0, parsePixelValue(props.gap, 20));
    marginPx = gapPx / 2;
  }

  const trackPx = Math.max(1, rowPx - gapPx);
  return {
    display: 'grid',
    gridTemplateColumns: `repeat(${currentColumn.value}, minmax(0, 1fr))`,
    gridAutoRows: `${trackPx}px`,
    gap: `${gapPx}px`,
    padding: `${marginPx}px`,
    width: '100%',
    boxSizing: 'border-box',
  };
});

let observer: ResizeObserver | null = null;

const setupObserver = (): void => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  if (!props.responsive && !props.breakpoints) {
    return;
  }
  if (typeof ResizeObserver !== 'undefined' && containerRef.value) {
    observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        containerWidth.value = Math.round(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.value);
  }
};

onMounted(() => {
  if (containerRef.value && containerRef.value.clientWidth > 0) {
    containerWidth.value = Math.round(containerRef.value.clientWidth);
  }
  setupObserver();
});

watch([() => props.responsive, () => props.breakpoints], () => {
  setupObserver();
});

onUnmounted(() => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
});

defineExpose({
  container: containerRef,
  currentColumn,
  resolvedLayout,
});
</script>

<template>
  <div ref="containerRef" class="at-grid-readonly" role="region" :style="gridStyle">
    <slot v-if="resolvedLayout.length === 0" name="empty" />
    <template v-else>
      <ReadonlyGridCell
        v-for="(item, index) in resolvedLayout"
        :key="item.id"
        :item="item"
        :index="index"
      >
        <template #default="cellScope">
          <slot v-if="slots.default" v-bind="cellScope" />
          <slot v-else-if="slots.item" name="item" v-bind="cellScope" />
        </template>
      </ReadonlyGridCell>
    </template>
  </div>
</template>

<style scoped>
.at-grid-readonly {
  display: grid;
  width: 100%;
  box-sizing: border-box;
}
</style>
