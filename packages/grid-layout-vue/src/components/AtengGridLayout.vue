<script setup lang="ts" generic="T = Record<string, unknown>">
/**
 * @atengk/grid-layout-vue 网格布局顶层统领容器。
 *
 * 遵循 ADR-0045，挂载 GridStack 10.x 引擎，维护双向 JSON 布局数据流与原子更新互斥锁。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import {
  computed,
  inject,
  nextTick,
  onActivated,
  onMounted,
  onUnmounted,
  provide,
  ref,
  watch,
} from 'vue';
import { GridStack, type DDDragInOpt, type GridStackNode, type GridStackOptions } from 'gridstack';
import { GRID_LAYOUT_KEY, SCALE_BOX_KEY, resolveResponsiveColumns } from '../constants';
import { useGridLayout } from '../composables/useGridLayout';
import type {
  GridLayoutItem,
  GridResponsiveBreakpoints,
  ScaleRatioValue,
  UseGridLayoutReturn,
} from '../types';
import { ensureGridColumnStyles } from '../utils/columnStyles';
import { generateGridItemId, parseDropPayload, queryGridItemEl } from '../utils/gridDom';
import {
  buildLayoutSyncSignature,
  patchGridScaleTransform,
  patchWidgetScaleTransform,
  resolveEffectiveScale,
} from '../utils/scaleTransform';

const props = withDefaults(
  defineProps<{
    /** 响应式双向绑定的布局数据数组 */
    layout?: GridLayoutItem<T>[];
    /** 栅格总列数 (默认 12) */
    column?: number;
    /** 网格行高 (默认 '80px') */
    cellHeight?: number | string;
    /** 间隙尺寸 (默认 10) */
    margin?: number | string;
    /** 是否开启自由浮动 (默认 false，即开启垂直重力紧凑) */
    float?: boolean;
    /** 是否处于编辑态 (默认 false，运行态禁用拖拽缩放) */
    editable?: boolean;
    /** 是否展示纯 CSS 背景参考网格虚线 (默认 false) */
    showGridLines?: boolean;
    /** 拖拽手柄选择器 */
    handle?: string;
    /** 是否开启容器尺寸响应式断点 (默认 false) */
    responsive?: boolean;
    /** 响应式断点映射配置 */
    breakpoints?: GridResponsiveBreakpoints;
    /** 外部可拖入网格的元素选择器 (默认 '.at-grid-palette-item, .at-grid-drag-in-source, [data-drag-in]') */
    dragIn?: string;
    /** 外部拖入选项配置 */
    dragInOptions?: DDDragInOpt;
    /** 是否允许整张卡片任意位置拖拽 (默认 false，即必须通过 handle 手柄拖拽，保护卡片内部点击与文本选中) */
    draggableEntireItem?: boolean;
    /** 外部自定义控制器 (可选，双向驱动) */
    controller?: UseGridLayoutReturn<T>;
    /** 缩放容器中网格坐标系修正比例（默认自动消费父级 AtengScaleBox 注入的缩放比） */
    scaleRatio?: ScaleRatioValue;
    /** 底层透传的原生 GridStack 选项 */
    gridOptions?: GridStackOptions;
  }>(),
  {
    layout: () => [],
    column: 12,
    cellHeight: '80px',
    margin: 10,
    float: false,
    editable: false,
    showGridLines: false,
    handle: '.at-grid-drag-handle, .at-grid-item__header',
    responsive: false,
    breakpoints: undefined,
    dragIn: '.at-grid-palette-item, .at-grid-drag-in-source, [data-drag-in]',
    dragInOptions: () => ({
      handle: '.at-grid-palette-item__content, .at-grid-palette-item, .at-grid-drag-in-source',
      helper: 'clone',
      appendTo: 'body',
    }),
    draggableEntireItem: false,
    controller: undefined,
    scaleRatio: undefined,
    gridOptions: () => ({}),
  },
);

const emit = defineEmits<{
  (e: 'update:layout', layout: GridLayoutItem<T>[]): void;
  (e: 'change', layout: GridLayoutItem<T>[]): void;
  (e: 'dragstart', id: string | number): void;
  (e: 'dragstop', id: string | number): void;
  (e: 'resizestart', id: string | number): void;
  (e: 'resizestop', id: string | number): void;
  (e: 'breakpointChange', payload: { width: number; column: number }): void;
  (e: 'dropItem', item: GridLayoutItem<T>): void;
  (e: 'maximize', id: string | number): void;
  (e: 'restore', id: string | number): void;
  (e: 'collapse', id: string | number): void;
  (e: 'expand', id: string | number): void;
}>();

const containerRef = ref<HTMLElement | null>(null);
let isPointerInside = false;
let lastSyncedSignature = buildLayoutSyncSignature(props.layout);

const syncGridNodes = async (incomingList: GridLayoutItem<T>[]): Promise<void> => {
  const activeIds = new Set(incomingList.map(item => String(item.id)));
  isInternalUpdating.value = true;
  try {
    await nextTick();
    const grid = gridInstance.value;
    const containerEl = containerRef.value;
    if (!grid || !containerEl) {
      return;
    }

    grid.batchUpdate(true);
    try {
      for (const existingNode of [...grid.engine.nodes]) {
        const nodeId = existingNode.id;
        if (nodeId !== undefined && !activeIds.has(String(nodeId)) && existingNode.el) {
          grid.removeWidget(existingNode.el, false, false);
        }
      }

      for (const item of incomingList) {
        const el = queryGridItemEl(containerEl, item.id);
        if (!el) {
          continue;
        }

        const node = (el as unknown as { gridstackNode?: GridStackNode }).gridstackNode;
        if (!node) {
          grid.makeWidget(el);
        }

        const isLocked = Boolean(item.locked || item.static);
        const safeW =
          typeof item.w === 'number' && Number.isFinite(item.w) && item.w > 0
            ? Math.min(Math.floor(item.w), Math.max(1, currentColumn.value))
            : 1;
        const safeH =
          typeof item.h === 'number' && Number.isFinite(item.h) && item.h > 0
            ? Math.min(Math.floor(item.h), 1000)
            : 1;
        const safeX =
          typeof item.x === 'number' && Number.isFinite(item.x) && item.x >= 0
            ? Math.min(Math.floor(item.x), Math.max(0, currentColumn.value - safeW))
            : undefined;
        const safeY =
          typeof item.y === 'number' && Number.isFinite(item.y) && item.y >= 0
            ? Math.min(Math.floor(item.y), 1000)
            : undefined;

        grid.update(el, {
          x: safeX,
          y: safeY,
          w: safeW,
          h: safeH,
          minW: item.minW,
          minH: item.minH,
          maxW: item.maxW,
          maxH: item.maxH,
          locked: isLocked,
          noResize: Boolean(item.noResize || isLocked),
          noMove: Boolean(item.noMove || isLocked),
        });
        patchWidgetScaleTransform(el, getEffectiveScale);
      }
    } finally {
      grid.batchUpdate(false);
    }
  } finally {
    await nextTick();
    isInternalUpdating.value = false;
  }
};

const handleControllerMutate = (nextLayout: GridLayoutItem<T>[]): void => {
  const nextSignature = buildLayoutSyncSignature(nextLayout);
  if (nextSignature === lastSyncedSignature) {
    return;
  }
  lastSyncedSignature = nextSignature;
  emit('update:layout', nextLayout);
  emit('change', nextLayout);
  void syncGridNodes(nextLayout);
};

const internalController =
  props.controller ??
  useGridLayout<T>({
    initialLayout: props.layout,
    column: props.column,
    cellHeight: props.cellHeight,
    float: props.float,
    editable: props.editable,
    showGridLines: props.showGridLines,
    handle: props.handle,
    gridOptions: props.gridOptions,
    onLayoutMutate: handleControllerMutate,
  });

const gridInstance = internalController.gridInstance;
const isInternalUpdating = internalController.isInternalUpdating;
const currentColumn = internalController.currentColumn;
const currentCellHeight = internalController.cellHeight;

const scaleBoxContext = inject(SCALE_BOX_KEY, null);
const effectiveScale = computed(() => resolveEffectiveScale(props.scaleRatio, scaleBoxContext));
const getEffectiveScale = () => effectiveScale.value;

let resizeObserver: ResizeObserver | null = null;
let lastContainerWidth = 0;
let attachedPointerContainer: HTMLElement | null = null;

/**
 * 手动唤醒网格尺寸自愈 (特别用于隐藏 Tab 重新显示或弹窗展开)。
 */
const wakeUp = (): void => {
  if (gridInstance.value) {
    const grid = gridInstance.value as unknown as {
      onParentResize?: () => void;
      _updateStyles?: (force?: boolean) => void;
    };
    if (typeof grid._updateStyles === 'function') {
      grid._updateStyles(false);
    }
    if (typeof grid.onParentResize === 'function') {
      grid.onParentResize();
    }
  }
};

const updateResponsiveLayout = (width: number): void => {
  if (width <= 0) {
    return;
  }
  const targetCol = resolveResponsiveColumns(width, props.breakpoints, props.column);
  if (targetCol !== currentColumn.value) {
    currentColumn.value = targetCol;
    if (gridInstance.value) {
      gridInstance.value.column(targetCol);
    }
    emit('breakpointChange', { width, column: targetCol });
  }
};

const setupResizeObserver = (): void => {
  if (typeof ResizeObserver === 'undefined' || !containerRef.value) {
    return;
  }
  if (!props.responsive && !props.breakpoints) {
    return;
  }

  resizeObserver = new ResizeObserver(entries => {
    for (const entry of entries) {
      const w = entry.contentRect.width;

      // 1. TabWakeupHealing: 监听从 0 隐藏尺寸唤醒至正尺寸
      if (w > 0 && lastContainerWidth <= 0) {
        wakeUp();
      }
      lastContainerWidth = w;

      // 2. 响应式列断点适配
      updateResponsiveLayout(w);
    }
  });

  resizeObserver.observe(containerRef.value);
};

onActivated(() => {
  nextTick(() => {
    wakeUp();
  });
});

// 向上提供全局网格上下文
provide(
  GRID_LAYOUT_KEY,
  internalController as unknown as UseGridLayoutReturn<Record<string, unknown>>,
);

/**
 * 监听 GridStack 节点坐标与尺寸变更。
 */
const handleGridChange = (_event: Event, nodes: GridStackNode[]): void => {
  if (isInternalUpdating.value || !Array.isArray(nodes) || nodes.length === 0) {
    return;
  }

  isInternalUpdating.value = true;
  const currentList = Array.isArray(props.layout) ? props.layout : [];

  const nextLayout = currentList.map(item => {
    const matched = nodes.find(n => String(n.id) === String(item.id));
    if (matched) {
      return {
        ...item,
        x: matched.x,
        y: matched.y,
        w: matched.w,
        h: matched.h,
      };
    }
    return item;
  });

  lastSyncedSignature = buildLayoutSyncSignature(nextLayout);
  if (!props.controller) {
    internalController.setLayout(nextLayout);
  }
  emit('update:layout', nextLayout);
  emit('change', nextLayout);

  nextTick(() => {
    isInternalUpdating.value = false;
  });
};

onMounted(() => {
  if (!containerRef.value) {
    return;
  }

  const effectiveHandle = props.draggableEntireItem ? undefined : props.handle;

  const options: GridStackOptions = {
    column: props.column,
    cellHeight: props.cellHeight,
    margin: props.margin,
    float: props.float,
    staticGrid: !props.editable,
    handle: effectiveHandle,
    animate: true,
    // 默认将动态样式表挂载至 document.head，避免 KeepAlive 失活/重激活丢失 CSS 规则导致卡片高度塌陷
    styleInHead: true,
    ...props.gridOptions,
  };

  ensureGridColumnStyles(currentColumn.value);
  const grid = GridStack.init(options, containerRef.value);
  gridInstance.value = grid;
  patchGridScaleTransform(grid, getEffectiveScale);

  if (props.dragIn && typeof GridStack.setupDragIn === 'function') {
    GridStack.setupDragIn(props.dragIn, props.dragInOptions);
  }

  setupResizeObserver();

  grid.on('added', (_event: Event, items: GridStackNode[]) => {
    if (Array.isArray(items)) {
      for (const node of items) {
        if (node.el) {
          patchWidgetScaleTransform(node.el, getEffectiveScale);
        }
      }
    }
  });

  grid.on('change', (event: Event, items: GridStackNode[]) => {
    handleGridChange(event, items);
  });

  grid.on('dropped', (_event: Event, _prevNode: GridStackNode, newNode: GridStackNode) => {
    if (!newNode) {
      return;
    }

    const parsedData = newNode.el ? parseDropPayload(newNode.el) : undefined;

    const newId = newNode.id || generateGridItemId();

    const newItem: GridLayoutItem<T> = {
      id: newId,
      x: newNode.x,
      y: newNode.y,
      w: newNode.w ?? 1,
      h: newNode.h ?? 1,
      minW: newNode.minW,
      minH: newNode.minH,
      maxW: newNode.maxW,
      maxH: newNode.maxH,
      data: parsedData as T,
    };

    if (newNode.el) {
      grid.removeWidget(newNode.el, true, false);
    }

    const currentList = Array.isArray(props.layout) ? [...props.layout] : [];
    const nextList = [...currentList, newItem];
    lastSyncedSignature = buildLayoutSyncSignature(nextList);
    if (!props.controller) {
      internalController.setLayout(nextList);
      internalController.recordSnapshot();
    }
    emit('update:layout', nextList);
    emit('change', nextList);
    emit('dropItem', newItem);
  });

  grid.on('dragstart', (_event: Event, el: HTMLElement) => {
    const id = el.getAttribute('gs-id');
    internalController.activeDraggingId.value = id;
    if (id) {
      emit('dragstart', id);
    }
  });

  grid.on('dragstop', (_event: Event, el: HTMLElement) => {
    internalController.activeDraggingId.value = null;
    const id = el.getAttribute('gs-id');
    if (id) {
      emit('dragstop', id);
    }
    internalController.recordSnapshot();
  });

  grid.on('resizestart', (_event: Event, el: HTMLElement) => {
    const id = el.getAttribute('gs-id');
    internalController.activeResizingId.value = id;
    if (id) {
      emit('resizestart', id);
    }
  });

  grid.on('resizestop', (_event: Event, el: HTMLElement) => {
    internalController.activeResizingId.value = null;
    const id = el.getAttribute('gs-id');
    if (id) {
      emit('resizestop', id);
    }
    internalController.recordSnapshot();
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeyDown);
  }
  attachedPointerContainer = containerRef.value;
  attachedPointerContainer.addEventListener('mousedown', handleContainerPointerDown, true);
  attachedPointerContainer.addEventListener('pointerenter', handlePointerEnter);
  attachedPointerContainer.addEventListener('pointerleave', handlePointerLeave);
});

const handlePointerEnter = (): void => {
  isPointerInside = true;
};

const handlePointerLeave = (): void => {
  isPointerInside = false;
};

const handleContainerPointerDown = (): void => {
  isPointerInside = true;
  if (gridInstance.value) {
    patchGridScaleTransform(gridInstance.value, getEffectiveScale);
  }
};

const isEditableShortcutTarget = (): boolean => {
  const el = containerRef.value;
  if (!el || el.getClientRects().length === 0) {
    return false;
  }
  const active = document.activeElement;
  if (active && el.contains(active)) {
    return true;
  }
  if (isPointerInside) {
    return true;
  }
  // 无明确聚焦或悬停时，仅在页面内唯一可见可编辑网格时响应全局快捷键，杜绝多实例串扰
  if (!active || active === document.body || active === document.documentElement) {
    const visibleEditableGrids = Array.from(
      document.querySelectorAll('.at-grid-layout--editable'),
    ).filter(node => node.getClientRects().length > 0);
    return visibleEditableGrids.length === 1 && visibleEditableGrids[0] === el;
  }
  return false;
};

const handleKeyDown = (e: KeyboardEvent): void => {
  if (e.isComposing) {
    return;
  }
  const targetEl = e.target as HTMLElement | null;
  const targetTag = targetEl?.tagName?.toLowerCase();
  if (
    targetTag === 'input' ||
    targetTag === 'textarea' ||
    targetTag === 'select' ||
    targetEl?.isContentEditable
  ) {
    return;
  }

  if (e.key === 'Escape' && internalController.maximizedId.value !== null) {
    if (isEditableShortcutTarget()) {
      e.preventDefault();
      internalController.restore();
    }
    return;
  }

  if (!props.editable || !isEditableShortcutTarget()) {
    return;
  }

  const isCtrlOrMeta = e.ctrlKey || e.metaKey;
  if (!isCtrlOrMeta) {
    return;
  }

  const key = e.key.toLowerCase();
  if (key === 'z' && !e.shiftKey) {
    e.preventDefault();
    internalController.undo();
  } else if ((key === 'z' && e.shiftKey) || key === 'y') {
    e.preventDefault();
    internalController.redo();
  }
};

onUnmounted(() => {
  attachedPointerContainer?.removeEventListener('mousedown', handleContainerPointerDown, true);
  attachedPointerContainer?.removeEventListener('pointerenter', handlePointerEnter);
  attachedPointerContainer?.removeEventListener('pointerleave', handlePointerLeave);
  attachedPointerContainer = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeyDown);
  }
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (gridInstance.value) {
    // 依据 ADR-0045，严格保留 DOM 节点让 Vue 自行安全卸载，杜绝 double-unmount 崩溃
    gridInstance.value.destroy(false);
    gridInstance.value = null;
  }
});

// 监听外部 props.layout 异步替换或几何变更并静默增量重对齐 GridStack
watch(
  () => buildLayoutSyncSignature(props.layout),
  async newSignature => {
    if (newSignature === lastSyncedSignature) {
      return;
    }
    lastSyncedSignature = newSignature;

    const incomingList = Array.isArray(props.layout) ? props.layout : [];
    if (!props.controller) {
      internalController.setLayout(incomingList);
    }

    const activeIds = new Set(incomingList.map(item => String(item.id)));
    if (internalController.maximizedId.value !== null) {
      const maxIdStr = String(internalController.maximizedId.value);
      if (!activeIds.has(maxIdStr)) {
        internalController.maximizedId.value = null;
      } else {
        const matched = incomingList.find(item => String(item.id) === maxIdStr);
        if (matched && (matched.x !== 0 || matched.y !== 0 || matched.w !== currentColumn.value)) {
          internalController.maximizedId.value = null;
        }
      }
    }

    for (const collapsedId of Array.from(internalController.collapsedIds.value)) {
      if (!activeIds.has(String(collapsedId))) {
        const nextSet = new Set(internalController.collapsedIds.value);
        nextSet.delete(String(collapsedId));
        internalController.collapsedIds.value = nextSet;
      }
    }

    await syncGridNodes(incomingList);
  },
);

// 监听缩放比变更并实时刷新网格及节点坐标系矫正
watch(effectiveScale, () => {
  if (gridInstance.value) {
    patchGridScaleTransform(gridInstance.value, getEffectiveScale);
  }
});

// 监听响应式配置热切换
watch([() => props.responsive, () => props.breakpoints], ([newResponsive, newBreakpoints]) => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (newResponsive || newBreakpoints) {
    setupResizeObserver();
  }
});

// 监听可编辑态热切换
watch(
  () => props.editable,
  val => {
    if (gridInstance.value) {
      gridInstance.value.setStatic(!val);
    }
  },
);

// 监听浮动模式热切换
watch(
  () => props.float,
  val => {
    if (gridInstance.value) {
      gridInstance.value.float(val);
      if (!val) {
        internalController.tidyLayout();
      }
    }
  },
);

// 监听列数切换并幂等补齐非 12 列（如 24 列）CSS 规则
watch(
  currentColumn,
  col => {
    ensureGridColumnStyles(col);
  },
  { immediate: true },
);

watch(
  () => props.column,
  val => {
    if (val && !props.responsive && !props.breakpoints) {
      internalController.setColumn(val);
    }
  },
);

// 监听行高切换
watch(
  () => props.cellHeight,
  val => {
    if (val) {
      internalController.setCellHeight(val);
    }
  },
);

// 监听最大化卡片状态变更并触发事件
watch(
  () => internalController.maximizedId.value,
  (newId, oldId) => {
    if (newId !== null) {
      emit('maximize', newId);
    } else if (oldId !== null) {
      emit('restore', oldId);
    }
  },
);

const gridStyle = computed(() => {
  const heightVal =
    typeof currentCellHeight.value === 'number'
      ? `${currentCellHeight.value}px`
      : currentCellHeight.value === 'auto'
        ? '80px'
        : String(currentCellHeight.value);
  return {
    '--at-grid-columns': String(currentColumn.value),
    '--at-grid-cell-height': heightVal,
  };
});

defineExpose({
  grid: gridInstance,
  controller: internalController,
  container: containerRef,
  currentColumn,
  cellHeight: currentCellHeight,
  effectiveScale,
  maximizedId: internalController.maximizedId,
  collapsedIds: internalController.collapsedIds,
  maximize: internalController.maximize,
  restore: internalController.restore,
  toggleMaximize: internalController.toggleMaximize,
  collapse: internalController.collapse,
  expand: internalController.expand,
  toggleCollapse: internalController.toggleCollapse,
  isMaximized: internalController.isMaximized,
  isCollapsed: internalController.isCollapsed,
  setColumn: internalController.setColumn,
  setCellHeight: internalController.setCellHeight,
  setFloat: internalController.setFloat,
  setEditable: internalController.setEditable,
  setShowGridLines: internalController.setShowGridLines,
  tidy: internalController.tidyLayout,
  tidyLayout: internalController.tidyLayout,
  wakeUp,
  refresh: wakeUp,
  undo: internalController.undo,
  redo: internalController.redo,
  canUndo: internalController.canUndo,
  canRedo: internalController.canRedo,
  recordSnapshot: internalController.recordSnapshot,
  clearHistory: internalController.clearHistory,
  saveToStorage: internalController.saveToStorage,
  loadFromStorage: internalController.loadFromStorage,
  setLayout: internalController.setLayout,
  addItem: internalController.addItem,
  removeItem: internalController.removeItem,
  updateItem: internalController.updateItem,
  resetLayout: internalController.resetLayout,
});
</script>

<template>
  <div
    ref="containerRef"
    class="grid-stack at-grid-layout"
    :class="{
      'at-grid-layout--grid-lines': showGridLines,
      'at-grid-layout--editable': editable,
    }"
    :style="gridStyle"
    role="region"
    tabindex="-1"
  >
    <slot />
  </div>
</template>

<style scoped>
.at-grid-layout {
  position: relative;
  width: 100%;
  box-sizing: border-box;
}
</style>
