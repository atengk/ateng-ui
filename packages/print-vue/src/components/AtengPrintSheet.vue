<script setup lang="ts">
/**
 * 物理纸张排版统领容器组件。
 *
 * 负责定义标准物理纸张预设（A4/A5/热敏小票/连续针式多联单）、视口仿真缩放、
 * 注入 @media print 样式隔离、提供物理页边距管控，并在隐藏容器/KeepAlive 唤醒后自动重算分页。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onMounted, onActivated, onUnmounted, watch, nextTick } from 'vue';
import {
  type ResolvedPaperDimensions,
  resolvePaperDimensions,
  mmToPx,
  parseLengthToPx,
} from '../types/paper';
import type { AtengPrintSheetProps } from '../types/components';
import { usePrint } from '../composables/usePrint';
import type { PrintOptions } from '../types';
import { PaginationEngine, getElementHeight, type PageSlice } from '../services/PaginationEngine';

const props = withDefaults(defineProps<AtengPrintSheetProps>(), {
  preset: 'a4',
  width: undefined,
  height: undefined,
  orientation: 'portrait',
  padding: '10mm',
  scale: 1,
  showShadow: true,
  autoPaginate: false,
  offsetX: 0,
  offsetY: 0,
});

const wrapperRef = ref<HTMLElement | null>(null);
const sheetRef = ref<HTMLElement | null>(null);
const sourceRef = ref<HTMLElement | null>(null);
const headerMeasureRef = ref<HTMLElement | null>(null);
const footerMeasureRef = ref<HTMLElement | null>(null);

const totalPages = ref(1);
const paginatedPages = ref<PageSlice[]>([]);
const pageMountPoints = new Map<number, HTMLElement>();

/** 解析后的纸张物理尺寸 */
const dimensions = computed<ResolvedPaperDimensions>(() => {
  return resolvePaperDimensions(props.preset, props.width, props.height, props.orientation);
});

/** 解析后的物理内边距 */
const resolvedPadding = computed(() => {
  if (typeof props.padding === 'number') {
    return `${props.padding}mm`;
  }
  return props.padding || '10mm';
});

/** 纸张单页样式对象 */
const sheetStyle = computed(() => {
  const dx = props.offsetX || 0;
  const dy = props.offsetY || 0;
  const hasOffset = dx !== 0 || dy !== 0;

  let transformStr = '';
  if (hasOffset) {
    transformStr += `translate(${dx}mm, ${dy}mm) `;
  }
  if (props.scale !== 1) {
    transformStr += `scale(${props.scale}) `;
  }

  return {
    width: dimensions.value.width,
    minHeight: dimensions.value.height,
    padding: resolvedPadding.value,
    transform: transformStr.trim() || undefined,
    transformOrigin: 'top center',
  };
});

/** 注册并挂载每页的切片内容 */
const setPageMountPoint = (el: HTMLElement | null, pageIndex: number) => {
  if (el) {
    pageMountPoints.set(pageIndex, el);
    const pageData = paginatedPages.value.find(p => p.pageIndex === pageIndex);
    if (pageData) {
      el.innerHTML = '';
      pageData.elements.forEach(node => {
        el.appendChild(node.cloneNode(true));
      });
    }
  } else {
    pageMountPoints.delete(pageIndex);
  }
};

/** 执行动态长单据分页计算 */
const runPagination = () => {
  if (!props.autoPaginate || !sourceRef.value) return;

  const pageHeightPx = dimensions.value.heightMm > 0 ? mmToPx(dimensions.value.heightMm) : 1122.5;
  const paddingTopPx = parseLengthToPx(resolvedPadding.value, mmToPx(10));
  const paddingBottomPx = paddingTopPx;

  let headerHeight = 0;
  if (headerMeasureRef.value) {
    headerHeight = getElementHeight(headerMeasureRef.value);
  }
  let footerHeight = 0;
  if (footerMeasureRef.value) {
    footerHeight = getElementHeight(footerMeasureRef.value);
  }

  const result = PaginationEngine.paginate(sourceRef.value, {
    pageHeight: pageHeightPx,
    paddingTop: paddingTopPx,
    paddingBottom: paddingBottomPx,
    headerHeight,
    footerHeight,
  });

  totalPages.value = result.totalPages;
  paginatedPages.value = result.pages;

  nextTick(() => {
    result.pages.forEach(page => {
      const mountPoint = pageMountPoints.get(page.pageIndex);
      if (mountPoint) {
        mountPoint.innerHTML = '';
        page.elements.forEach(node => {
          mountPoint.appendChild(node.cloneNode(true));
        });
      }
    });
  });
};

let mutationObserver: MutationObserver | null = null;
let resizeObserver: ResizeObserver | null = null;
let paginationTimer: ReturnType<typeof setTimeout> | null = null;
let lastObservedWidth = 0;

const schedulePagination = () => {
  if (paginationTimer) {
    clearTimeout(paginationTimer);
  }
  paginationTimer = setTimeout(() => {
    paginationTimer = null;
    runPagination();
  }, 16);
};

const detachObservers = () => {
  if (paginationTimer) {
    clearTimeout(paginationTimer);
    paginationTimer = null;
  }
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
};

const attachObservers = () => {
  detachObservers();
  if (!props.autoPaginate) {
    return;
  }
  if (typeof MutationObserver !== 'undefined' && sourceRef.value) {
    mutationObserver = new MutationObserver(() => {
      schedulePagination();
    });
    mutationObserver.observe(sourceRef.value, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
  // 监听隐藏 Tab / KeepAlive 容器从 0 尺寸恢复可见时自动重新测算分页
  if (typeof ResizeObserver !== 'undefined' && wrapperRef.value) {
    lastObservedWidth = wrapperRef.value.getBoundingClientRect().width;
    resizeObserver = new ResizeObserver(entries => {
      const entry = entries[0];
      const nextWidth = entry ? entry.contentRect.width : 0;
      if (nextWidth > 0 && lastObservedWidth <= 0) {
        schedulePagination();
      }
      lastObservedWidth = nextWidth;
    });
    resizeObserver.observe(wrapperRef.value);
  }
};

onMounted(() => {
  if (props.autoPaginate) {
    nextTick(() => {
      attachObservers();
      runPagination();
    });
  }
});

onActivated(() => {
  if (props.autoPaginate) {
    nextTick(() => {
      runPagination();
    });
  }
});

watch(
  () => props.autoPaginate,
  enabled => {
    nextTick(() => {
      if (enabled) {
        attachObservers();
        runPagination();
      } else {
        detachObservers();
      }
    });
  },
);

watch(
  () => [props.preset, props.width, props.height, props.orientation, props.padding],
  () => {
    if (props.autoPaginate) {
      nextTick(() => {
        runPagination();
      });
    }
  },
);

onUnmounted(() => {
  detachObservers();
  pageMountPoints.clear();
});

/** 一键直接打印当前单据容器 */
const print = async (options?: PrintOptions): Promise<void> => {
  if (!sheetRef.value) return;
  const { print: doPrint } = usePrint();
  await doPrint(sheetRef.value, options);
};

defineExpose({
  sheetRef,
  dimensions,
  totalPages,
  runPagination,
  print,
});
</script>

<template>
  <div ref="wrapperRef" class="at-print-sheet-wrapper">
    <!-- 单页模式（未开启 autoPaginate 时） -->
    <div
      v-if="!autoPaginate"
      ref="sheetRef"
      class="at-print-sheet"
      :class="{
        'at-print-sheet--shadow': showShadow,
        'at-print-sheet--continuous': dimensions.isContinuous,
        'at-print-sheet--landscape': orientation === 'landscape',
      }"
      :style="sheetStyle"
    >
      <div v-if="$slots.header" class="at-print-page__header">
        <slot name="header" :page-index="1" :total-pages="1" :dimensions="dimensions" />
      </div>
      <slot :page-index="1" :total-pages="1" :dimensions="dimensions" />
      <div v-if="$slots.footer" class="at-print-page__footer">
        <slot name="footer" :page-index="1" :total-pages="1" :dimensions="dimensions" />
      </div>
    </div>

    <!-- 动态长单据分页模式（开启 autoPaginate 时） -->
    <div v-else class="at-print-sheet-pages-wrapper">
      <!-- 离屏隐藏测量容器：供 Vue 渲染真实数据与分页引擎测量尺寸 -->
      <div
        ref="sourceRef"
        class="at-print-source-hidden"
        aria-hidden="true"
        :style="{
          width: dimensions.width,
          padding: resolvedPadding,
        }"
      >
        <slot :page-index="1" :total-pages="totalPages" :dimensions="dimensions" />
      </div>

      <!-- 页眉/页脚尺寸测量桩 -->
      <div
        v-if="$slots.header"
        ref="headerMeasureRef"
        class="at-print-measure-hidden"
        aria-hidden="true"
        :style="{ width: dimensions.width }"
      >
        <slot name="header" :page-index="1" :total-pages="totalPages" :dimensions="dimensions" />
      </div>
      <div
        v-if="$slots.footer"
        ref="footerMeasureRef"
        class="at-print-measure-hidden"
        aria-hidden="true"
        :style="{ width: dimensions.width }"
      >
        <slot name="footer" :page-index="1" :total-pages="totalPages" :dimensions="dimensions" />
      </div>

      <!-- 打印与预览目标主容器 -->
      <div ref="sheetRef" class="at-print-sheets-container">
        <div
          v-for="page in paginatedPages"
          :key="page.pageIndex"
          class="at-print-sheet at-print-page"
          :class="{
            'at-print-sheet--shadow': showShadow,
            'at-print-sheet--continuous': dimensions.isContinuous,
            'at-print-sheet--landscape': orientation === 'landscape',
          }"
          :style="sheetStyle"
          :data-page-index="page.pageIndex"
          :data-total-pages="totalPages"
        >
          <div v-if="$slots.header" class="at-print-page__header">
            <slot
              name="header"
              :page-index="page.pageIndex"
              :total-pages="totalPages"
              :dimensions="dimensions"
            />
          </div>

          <div
            :ref="el => setPageMountPoint(el as HTMLElement, page.pageIndex)"
            class="at-print-page__body"
          ></div>

          <div v-if="$slots.footer" class="at-print-page__footer">
            <slot
              name="footer"
              :page-index="page.pageIndex"
              :total-pages="totalPages"
              :dimensions="dimensions"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-print-sheet-wrapper {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  width: 100%;
  box-sizing: border-box;
}

.at-print-sheet-pages-wrapper > .at-print-source-hidden,
.at-print-sheet-pages-wrapper > .at-print-measure-hidden {
  position: absolute;
  left: -99999px;
  top: -99999px;
  visibility: hidden;
  pointer-events: none;
  box-sizing: border-box;
}

.at-print-sheet-pages-wrapper,
.at-print-sheets-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  position: relative;
}

.at-print-sheet {
  background-color: var(--at-print-paper-bg);
  box-sizing: border-box;
  color: var(--at-print-ink);
  position: relative;
  transition: transform 0.15s ease-out;
}

.at-print-page {
  display: flex;
  flex-direction: column;
  margin-bottom: 24px;
}

.at-print-page__header {
  flex-shrink: 0;
  margin-bottom: 8px;
}

.at-print-page__body {
  flex: 1 1 auto;
}

.at-print-page__footer {
  flex-shrink: 0;
  margin-top: auto;
  padding-top: 8px;
}

.at-print-sheet--shadow {
  box-shadow: var(--at-print-shadow);
  border: 1px solid var(--at-print-paper-border);
}

@media print {
  .at-print-sheet-wrapper {
    display: block;
    width: 100%;
    margin: 0;
    padding: 0;
  }

  .at-print-sheet-pages-wrapper > .at-print-source-hidden,
  .at-print-sheet-pages-wrapper > .at-print-measure-hidden {
    display: none;
  }

  .at-print-sheet-wrapper .at-print-sheet {
    box-shadow: none;
    border: none;
    margin: 0;
    width: 100%;
    transform: none;
  }

  .at-print-sheet-wrapper .at-print-page {
    margin-bottom: 0;
    break-after: page;
    page-break-after: always;
  }

  .at-print-sheet-wrapper .at-print-page:last-child {
    break-after: auto;
    page-break-after: auto;
  }
}
</style>
