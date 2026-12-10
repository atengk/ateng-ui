/**
 * @atengk/grid-layout-vue 轻量只读运行态与大屏缩放子路径出口（`@atengk/grid-layout-vue/readonly`）。
 *
 * 物理零引入 `gridstack` 运行时及主样式表，仅导出基于纯原生 CSS Grid 的只读渲染器、
 * 固定分辨率等比缩放容器、纯 TS 清洗与断点工具及对应 TypeScript 类型契约。
 *
 * @author Ateng
 * @since 2026-12-10
 */

// 导出轻量只读渲染与大屏等比缩放组件
export { default as AtengScaleBox } from './components/AtengScaleBox.vue';
export { default as AtengGridReadonlyRenderer } from './components/AtengGridReadonlyRenderer.vue';

// 导出无头上下文消费 Hooks
export { useScaleBox } from './composables/useScaleBox';
export { useGridItem } from './composables/useGridItem';

// 导出纯 TS 算法工具
export { findFirstAvailableSlot } from './utils/autoPosition';
export { sanitizeLayout } from './utils/sanitizer';

// 导出常量与依赖注入键
export {
  SCALE_BOX_KEY,
  GRID_ITEM_KEY,
  DEFAULT_BREAKPOINTS,
  DEFAULT_RESPONSIVE_COLUMNS,
  resolveResponsiveColumns,
  CSS_PREFIX,
} from './constants';

// 导出强类型接口（零 gridstack 依赖）
export type {
  GridItemContext,
  GridLayoutItem,
  GridReadonlyAlignMode,
  GridResponsiveBreakpoints,
  ScaleBoxChangePayload,
  ScaleBoxContext,
  ScaleBoxMode,
  ScaleRatioValue,
} from './types/readonly';
