/**
 * @atengk/grid-layout-vue 顶层导出入口。
 *
 * 遵循 ADR-0045 与工业级六件套规范，纯声明式具名导出全部组件、状态机与 TypeScript 契约。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { App, Plugin } from 'vue';
import AtengGridLayout from './components/AtengGridLayout.vue';
import AtengGridItem from './components/AtengGridItem.vue';
import AtengGridPaletteItem from './components/AtengGridPaletteItem.vue';
import AtengScaleBox from './components/AtengScaleBox.vue';
import AtengGridReadonlyRenderer from './components/AtengGridReadonlyRenderer.vue';
import { vGridDragIn } from './directives/vGridDragIn';

// 样式引入
import './style/index.css';

// 导出组件
export {
  AtengGridLayout,
  AtengGridItem,
  AtengGridPaletteItem,
  AtengScaleBox,
  AtengGridReadonlyRenderer,
};

// 导出指令
export { vGridDragIn };
export type { GridDragInBindingValue } from './directives/vGridDragIn';

// 导出算法工具函数
export { findFirstAvailableSlot } from './utils/autoPosition';
export { sanitizeLayout } from './utils/sanitizer';

// 导出无头状态机
export { useGridLayout } from './composables/useGridLayout';
export { useGridItem } from './composables/useGridItem';
export { useScaleBox } from './composables/useScaleBox';

// 导出常量与注入键
export {
  GRID_LAYOUT_KEY,
  GRID_ITEM_KEY,
  SCALE_BOX_KEY,
  DEFAULT_BREAKPOINTS,
  DEFAULT_RESPONSIVE_COLUMNS,
  resolveResponsiveColumns,
  CSS_PREFIX,
} from './constants';

// 导出强类型接口
export type {
  GridLayoutItem,
  GridResponsiveBreakpoints,
  GridReadonlyAlignMode,
  ScaleBoxMode,
  ScaleRatioValue,
  ScaleBoxChangePayload,
  ScaleBoxContext,
  UseGridLayoutOptions,
  UseGridLayoutReturn,
  GridItemContext,
} from './types';

/**
 * Vue 插件安装器。
 */
export const AtengGridLayoutPlugin: Plugin = {
  install(app: App): void {
    app.component('AtengGridLayout', AtengGridLayout);
    app.component('AtengGridItem', AtengGridItem);
    app.component('AtengGridPaletteItem', AtengGridPaletteItem);
    app.component('AtengScaleBox', AtengScaleBox);
    app.component('AtengGridReadonlyRenderer', AtengGridReadonlyRenderer);
    app.directive('grid-drag-in', vGridDragIn);
    app.directive('gridDragIn', vGridDragIn);
  },
};

export default AtengGridLayoutPlugin;
