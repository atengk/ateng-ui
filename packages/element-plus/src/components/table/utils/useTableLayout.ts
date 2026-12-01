/**
 * AtengTable 容器宽度响应式监测与表格高度自适应组合式函数。
 *
 * @author Ateng
 * @since 2026-11-26
 */

import {
  ref,
  computed,
  watch,
  nextTick,
  inject,
  onMounted,
  onUnmounted,
  onActivated,
  onDeactivated,
  type Ref,
  type ComputedRef,
} from 'vue';
import { ATENG_PRO_LAYOUT_KEY } from '../../pro-layout/context';
import { PAGE_CONTAINER_INJECTION_KEY } from '../../page-container/types';
import type { TableSurface, TableAutoHeightMode } from '../types';

export interface UseTableLayoutOptions {
  /** 根容器 DOM 引用 */
  tableRootRef: Ref<HTMLElement | null>;
  /** 顶部检索表单容器 DOM 引用 */
  tableQueryRef?: Ref<HTMLElement | null>;
  /** 工具栏容器 DOM 引用 */
  tableToolbarRef?: Ref<HTMLElement | null>;
  /** 表格表面卡片 DOM 引用 */
  tableSurfaceRef: Ref<HTMLElement | null>;
  /** 表格主体区 DOM 引用 */
  tableMainRef: Ref<HTMLElement | null>;
  /** 分页容器 DOM 引用 */
  paginationContainerRef: Ref<HTMLElement | null>;
  /** 表格高度自适应配置 */
  autoHeight: ComputedRef<boolean | number>;
  /** 表格高度自适应模式 */
  autoHeightMode: ComputedRef<TableAutoHeightMode>;
  /** 是否开启窄容器响应式分页 */
  responsivePagination: ComputedRef<boolean>;
  /** 分页区是否处于显示状态 */
  shouldShowPagination: ComputedRef<boolean>;
  /** 表面外观模式 */
  surface: ComputedRef<TableSurface>;
  /** 是否处于全屏模式 */
  isFullscreen: ComputedRef<boolean>;
  /** 激活校准或布局同步完成后的附加回调 */
  onLayoutUpdated?: () => void;
}

export interface UseTableLayoutResult {
  /** 根容器实时宽度（px） */
  tableContainerWidth: Ref<number | undefined>;
  /** 计算后的表格动态高度（px） */
  calculatedHeight: Ref<number | undefined>;
  /** 调度在下一帧 DOM 同步后平滑重算可用高度 */
  scheduleAutoHeightUpdate: (onUpdated?: () => void) => void;
  /** 立即执行一次可见性保护下的视口高度重算 */
  recalculateAutoHeight: () => void;
}

/**
 * 判断表格高度自适应配置是否处于启用状态（数字 0 亦视为启用并预留 0px）。
 *
 * @param val autoHeight 配置值
 * @returns 是否启用高度自适应
 */
export function isAutoHeightEnabled(val: boolean | number | undefined): boolean {
  if (typeof val === 'number') {
    return Number.isFinite(val);
  }
  return Boolean(val);
}

/**
 * 收集位于目标根容器之前的所有同级兄弟元素，用于感知表格上方横幅/提示条尺寸变化。
 */
function getPrecedingSiblingElements(rootEl: HTMLElement | null): HTMLElement[] {
  const siblings: HTMLElement[] = [];
  let prev = rootEl?.previousElementSibling ?? null;
  while (prev) {
    if (typeof HTMLElement === 'undefined' || prev instanceof HTMLElement) {
      siblings.push(prev as HTMLElement);
    }
    prev = prev.previousElementSibling;
  }
  return siblings;
}

/**
 * 统一管理 AtengTable 根容器宽度探测与视口剩余高度计算。
 *
 * @param options 容器引用与响应式配置
 * @returns 容器宽度、计算高度引用与重算控制函数
 */
export function useTableLayout(options: UseTableLayoutOptions): UseTableLayoutResult {
  const tableContainerWidth = ref<number | undefined>(undefined);
  const calculatedHeight = ref<number | undefined>(undefined);

  const isAutoHeightActive = computed<boolean>(() => isAutoHeightEnabled(options.autoHeight.value));
  const isViewportAutoHeightActive = computed<boolean>(
    () => isAutoHeightActive.value && options.autoHeightMode.value !== 'fill',
  );
  const isFillAutoHeightActive = computed<boolean>(
    () => isAutoHeightActive.value && options.autoHeightMode.value === 'fill',
  );

  // 弱注入外层布局总线与页面容器总线，感知顶栏/页签/最大化引发的顶部坐标偏移
  const proLayoutContext = inject(ATENG_PRO_LAYOUT_KEY, null);
  const pageContainerContext = inject(PAGE_CONTAINER_INJECTION_KEY, null);

  let rootResizeObserver: ResizeObserver | null = null;
  let auxResizeObserver: ResizeObserver | null = null;
  let siblingResizeObserver: ResizeObserver | null = null;
  let parentMutationObserver: MutationObserver | null = null;

  let isDeactivated = false;
  let wasDeactivated = false;
  let isUnmounted = false;
  let windowListenerAttached = false;
  let pendingMicrotaskUpdate = false;
  const pendingUpdateCallbacks: Array<() => void> = [];

  /**
   * 精确判定元素是否处于不可见状态（<KeepAlive> 失活、脱离文档或自身/祖先 display: none）。
   * 不使用 offsetParent === null（避免误伤 position: fixed 全屏态）及零宽高判定（兼容无布局单测）。
   */
  function isElementHidden(el: HTMLElement): boolean {
    if (isDeactivated || !el.isConnected) {
      return true;
    }
    if (typeof window === 'undefined') {
      return false;
    }
    let current: HTMLElement | null = el;
    while (current) {
      if (window.getComputedStyle(current)?.display === 'none') {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  }

  function updateAutoHeight(): void {
    const autoHeightVal = options.autoHeight.value;
    if (!isViewportAutoHeightActive.value || typeof window === 'undefined' || isUnmounted) {
      return;
    }
    const anchorEl = options.tableMainRef.value ?? options.tableRootRef.value;
    if (!anchorEl || isElementHidden(anchorEl)) {
      return;
    }

    const anchorRect = anchorEl.getBoundingClientRect();
    const bottomOffset = typeof autoHeightVal === 'number' ? Math.max(0, autoHeightVal) : 32;
    const paginationHeight =
      options.shouldShowPagination.value && options.paginationContainerRef.value
        ? Math.ceil(options.paginationContainerRef.value.getBoundingClientRect().height)
        : 0;

    let surfaceBottomPadding = 0;
    let surfaceBottomBorder = 0;
    if (options.surface.value !== 'plain' && !options.isFullscreen.value) {
      const surfaceStyle = options.tableSurfaceRef.value
        ? window.getComputedStyle(options.tableSurfaceRef.value)
        : null;
      const rawPadding = surfaceStyle?.paddingBottom ?? '';
      const parsedPadding = parseFloat(rawPadding);
      surfaceBottomPadding =
        rawPadding !== '' && Number.isFinite(parsedPadding) ? parsedPadding : 16;

      if (surfaceStyle?.borderBottomStyle !== 'none') {
        const rawBorder = surfaceStyle?.borderBottomWidth ?? '';
        const parsedBorder = parseFloat(rawBorder);
        surfaceBottomBorder = rawBorder !== '' && Number.isFinite(parsedBorder) ? parsedBorder : 0;
      }
    }

    const availableHeight = Math.max(
      150,
      Math.floor(
        window.innerHeight -
          anchorRect.top -
          paginationHeight -
          surfaceBottomPadding -
          surfaceBottomBorder -
          bottomOffset,
      ),
    );
    calculatedHeight.value = availableHeight;
  }

  function scheduleAutoHeightUpdate(onUpdated?: () => void): void {
    if (!isAutoHeightActive.value || isUnmounted) {
      return;
    }
    if (onUpdated) {
      pendingUpdateCallbacks.push(onUpdated);
    }
    if (pendingMicrotaskUpdate) {
      return;
    }
    pendingMicrotaskUpdate = true;
    nextTick(() => {
      pendingMicrotaskUpdate = false;
      const callbacks = pendingUpdateCallbacks.splice(0);
      if (isUnmounted || isDeactivated) {
        return;
      }
      if (isViewportAutoHeightActive.value) {
        updateAutoHeight();
      }
      for (const callback of callbacks) {
        callback();
      }
    });
  }

  function attachAutoHeightWindowListener(): void {
    if (typeof window !== 'undefined' && !windowListenerAttached) {
      window.addEventListener('resize', updateAutoHeight);
      windowListenerAttached = true;
    }
  }

  function detachAutoHeightWindowListener(): void {
    if (typeof window !== 'undefined' && windowListenerAttached) {
      window.removeEventListener('resize', updateAutoHeight);
      windowListenerAttached = false;
    }
    calculatedHeight.value = undefined;
  }

  function disconnectObserver<T extends { disconnect: () => void }>(observer: T | null): null {
    observer?.disconnect();
    return null;
  }

  function syncRootResizeObserver(): void {
    if (typeof window === 'undefined' || typeof ResizeObserver === 'undefined') {
      return;
    }
    const needsObserver = isViewportAutoHeightActive.value || options.responsivePagination.value;
    if (!needsObserver) {
      rootResizeObserver = disconnectObserver(rootResizeObserver);
      return;
    }
    if (!rootResizeObserver && options.tableRootRef.value) {
      rootResizeObserver = new ResizeObserver(entries => {
        for (const entry of entries) {
          const width = entry.contentRect?.width || (entry.target as HTMLElement).clientWidth;
          if (typeof width === 'number' && width > 0) {
            tableContainerWidth.value = width;
          }
        }
        if (isViewportAutoHeightActive.value) {
          updateAutoHeight();
        }
      });
      rootResizeObserver.observe(options.tableRootRef.value);
    }
  }

  function syncAuxResizeObserver(): void {
    if (typeof window === 'undefined' || typeof ResizeObserver === 'undefined') {
      return;
    }
    auxResizeObserver = disconnectObserver(auxResizeObserver);
    if (!isViewportAutoHeightActive.value) {
      return;
    }
    const targets = [
      options.tableQueryRef?.value,
      options.tableToolbarRef?.value,
      options.paginationContainerRef.value,
    ].filter((el): el is HTMLElement => Boolean(el));

    if (targets.length === 0) {
      return;
    }
    auxResizeObserver = new ResizeObserver(() => {
      if (isViewportAutoHeightActive.value) {
        updateAutoHeight();
      }
    });
    for (const target of targets) {
      auxResizeObserver.observe(target);
    }
  }

  function syncSiblingResizeObserver(): void {
    if (typeof window === 'undefined' || typeof ResizeObserver === 'undefined') {
      return;
    }
    siblingResizeObserver = disconnectObserver(siblingResizeObserver);
    if (!isViewportAutoHeightActive.value) {
      return;
    }
    const siblings = getPrecedingSiblingElements(options.tableRootRef.value);
    if (siblings.length === 0) {
      return;
    }
    siblingResizeObserver = new ResizeObserver(() => {
      if (isViewportAutoHeightActive.value) {
        updateAutoHeight();
      }
    });
    for (const sibling of siblings) {
      siblingResizeObserver.observe(sibling);
    }
  }

  function syncParentMutationObserver(): void {
    if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') {
      return;
    }
    parentMutationObserver = disconnectObserver(parentMutationObserver);
    if (!isViewportAutoHeightActive.value) {
      return;
    }
    const parentEl = options.tableRootRef.value?.parentElement;
    if (!parentEl) {
      return;
    }
    parentMutationObserver = new MutationObserver(() => {
      if (!isViewportAutoHeightActive.value || isUnmounted || isDeactivated) {
        return;
      }
      syncSiblingResizeObserver();
      scheduleAutoHeightUpdate();
    });
    parentMutationObserver.observe(parentEl, { childList: true });
  }

  function syncViewportObserversAndCalculate(): void {
    syncAuxResizeObserver();
    syncSiblingResizeObserver();
    syncParentMutationObserver();
    updateAutoHeight();
  }

  function teardownViewportListeners(): void {
    detachAutoHeightWindowListener();
    auxResizeObserver = disconnectObserver(auxResizeObserver);
    siblingResizeObserver = disconnectObserver(siblingResizeObserver);
    parentMutationObserver = disconnectObserver(parentMutationObserver);
    syncRootResizeObserver();
  }

  onMounted(() => {
    if (options.tableRootRef.value && options.tableRootRef.value.clientWidth > 0) {
      tableContainerWidth.value = options.tableRootRef.value.clientWidth;
    }
    syncRootResizeObserver();
    if (isViewportAutoHeightActive.value) {
      attachAutoHeightWindowListener();
      nextTick(() => {
        if (!isUnmounted && !isDeactivated && isViewportAutoHeightActive.value) {
          syncViewportObserversAndCalculate();
        }
      });
    }
  });

  onDeactivated(() => {
    isDeactivated = true;
    wasDeactivated = true;
  });

  onActivated(() => {
    isDeactivated = false;
    if (isViewportAutoHeightActive.value) {
      if (wasDeactivated) {
        wasDeactivated = false;
        syncRootResizeObserver();
        attachAutoHeightWindowListener();
        nextTick(() => {
          if (!isUnmounted && !isDeactivated && isViewportAutoHeightActive.value) {
            syncAuxResizeObserver();
            syncSiblingResizeObserver();
            syncParentMutationObserver();
            updateAutoHeight();
            options.onLayoutUpdated?.();
          }
        });
      } else {
        scheduleAutoHeightUpdate(options.onLayoutUpdated);
      }
    } else if (isFillAutoHeightActive.value) {
      wasDeactivated = false;
      nextTick(() => {
        if (!isUnmounted && !isDeactivated) {
          options.onLayoutUpdated?.();
        }
      });
    } else {
      wasDeactivated = false;
    }
  });

  onUnmounted(() => {
    isUnmounted = true;
    pendingUpdateCallbacks.length = 0;
    detachAutoHeightWindowListener();
    rootResizeObserver = disconnectObserver(rootResizeObserver);
    auxResizeObserver = disconnectObserver(auxResizeObserver);
    siblingResizeObserver = disconnectObserver(siblingResizeObserver);
    parentMutationObserver = disconnectObserver(parentMutationObserver);
  });

  watch([isViewportAutoHeightActive, options.autoHeight], ([viewportActive]) => {
    if (viewportActive) {
      syncRootResizeObserver();
      attachAutoHeightWindowListener();
      nextTick(() => {
        if (!isUnmounted && !isDeactivated && isViewportAutoHeightActive.value) {
          syncViewportObserversAndCalculate();
        }
      });
    } else {
      teardownViewportListeners();
    }
  });

  watch(options.responsivePagination, () => {
    syncRootResizeObserver();
  });

  watch(
    [
      options.shouldShowPagination,
      options.surface,
      options.isFullscreen,
      () => options.tableQueryRef?.value,
      () => options.tableToolbarRef?.value,
      () => options.paginationContainerRef.value,
    ],
    () => {
      if (isViewportAutoHeightActive.value) {
        nextTick(() => {
          if (!isUnmounted && !isDeactivated && isViewportAutoHeightActive.value) {
            syncAuxResizeObserver();
            updateAutoHeight();
          }
        });
      }
    },
  );

  // 监听布局与页面容器上下文变动引发的顶部偏移变化（同 tick 微任务合并调度）
  watch(
    [
      () => proLayoutContext?.headerHeight?.value,
      () => proLayoutContext?.tabsHeight?.value,
      () => proLayoutContext?.isMaximized?.value,
      () => proLayoutContext?.layout?.value,
      () => proLayoutContext?.isMobile?.value,
      () => pageContainerContext?.fitViewport?.value,
    ],
    () => {
      if (isViewportAutoHeightActive.value) {
        scheduleAutoHeightUpdate();
      }
    },
  );

  return {
    tableContainerWidth,
    calculatedHeight,
    scheduleAutoHeightUpdate,
    recalculateAutoHeight: updateAutoHeight,
  };
}
