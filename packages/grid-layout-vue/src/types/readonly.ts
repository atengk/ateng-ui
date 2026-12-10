/**
 * @atengk/grid-layout-vue 轻量只读渲染与等比缩放容器类型契约（零 gridstack 依赖）。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import type { Ref } from 'vue';

/**
 * 网格布局项泛型接口。
 */
export interface GridLayoutItem<T = Record<string, unknown>> {
  /** 布局项唯一标识符 (主键) */
  id: string | number;
  /** 网格 X 坐标 (列索引，从 0 开始；缺省或 autoPosition 时由引擎自动寻空) */
  x?: number;
  /** 网格 Y 坐标 (行索引，从 0 开始；缺省或 autoPosition 时由引擎自动寻空) */
  y?: number;
  /** 网格宽度跨度 (占据的列数，默认 1) */
  w?: number;
  /** 网格高度跨度 (占据的行数，默认 1) */
  h?: number;
  /** 最小允许宽度跨度 */
  minW?: number;
  /** 最小允许高度跨度 */
  minH?: number;
  /** 最大允许宽度跨度 */
  maxW?: number;
  /** 最大允许高度跨度 */
  maxH?: number;
  /** 是否锁定位置与尺寸 (禁止任何移动与缩放) */
  locked?: boolean;
  /** 是否禁止调整尺寸 */
  noResize?: boolean;
  /** 是否禁止拖拽移动 */
  noMove?: boolean;
  /** 是否标记为静态项 (脱离拖拽计算，但参与碰撞阻挡) */
  static?: boolean;
  /** 是否开启自动寻找空位插入 (当 x, y 缺省或为 true 时生效) */
  autoPosition?: boolean;
  /** 业务自定义强类型载荷数据 */
  data?: T;
}

/**
 * 响应式多列断点映射配置。
 */
export interface GridResponsiveBreakpoints {
  /** 超小屏断点 (默认 < 576px，列数 1) */
  xs?: number;
  /** 小屏断点 (默认 < 768px，列数 2) */
  sm?: number;
  /** 中屏断点 (默认 < 992px，列数 6) */
  md?: number;
  /** 大屏断点 (默认 >= 1200px，列数 12) */
  lg?: number;
}

/**
 * GridItemContext 依赖注入契约。
 */
export interface GridItemContext<T = Record<string, unknown>> {
  /** 当前项数据 */
  item: Ref<GridLayoutItem<T>>;
  /** 是否正在拖拽中 */
  isDragging: Ref<boolean>;
  /** 是否正在调整尺寸中 */
  isResizing: Ref<boolean>;
  /** 是否处于锁定态 */
  isLocked: Ref<boolean>;
  /** 是否处于全视口最大化聚焦状态 */
  isMaximized: Ref<boolean>;
  /** 是否处于手风琴折叠状态 */
  isCollapsed: Ref<boolean>;
  /** 像素宽度 */
  pixelWidth: Ref<number>;
  /** 像素高度 */
  pixelHeight: Ref<number>;
  /** 尺寸变动防抖订阅回调 (返回注销函数) */
  onResize: (cb: (size: { width: number; height: number }) => void) => () => void;
  /** 往返切换当前卡片最大化聚焦 */
  toggleMaximize: () => void;
  /** 往返切换当前卡片手风琴折叠 */
  toggleCollapse: () => void;
  /** 最大化聚焦当前卡片 */
  maximize: () => void;
  /** 还原当前卡片至原始尺寸 */
  restore: () => void;
  /** 折叠当前卡片 */
  collapse: () => void;
  /** 展开当前卡片 */
  expand: () => void;
}

/**
 * AtengScaleBox 缩放模式枚举。
 * - 'fit': 等比缩放居中完整展示（留边）
 * - 'width': 按宽度等比铺满并支持垂直滚动
 * - 'fill': 宽高双向各自缩放铺满容器
 */
export type ScaleBoxMode = 'fit' | 'width' | 'fill';

/**
 * 缩放比例入参类型（支持单值等比或 X/Y 轴独立缩放）。
 */
export type ScaleRatioValue = number | { x: number; y: number };

/**
 * AtengScaleBox 缩放变化事件载荷。
 */
export interface ScaleBoxChangePayload {
  /** 当前综合等比缩放因子（'fill' 模式下取 min(scaleX, scaleY)） */
  scale: number;
  /** X 轴实时缩放因子 */
  scaleX: number;
  /** Y 轴实时缩放因子 */
  scaleY: number;
  /** 外层视口实时像素宽度 */
  containerWidth: number;
  /** 外层视口实时像素高度 */
  containerHeight: number;
}

/**
 * AtengScaleBox 向下游组件透出的只读缩放上下文契约。
 */
export interface ScaleBoxContext {
  /** 当前综合等比缩放因子 */
  scale: Readonly<Ref<number>>;
  /** X 轴实时缩放因子 */
  scaleX: Readonly<Ref<number>>;
  /** Y 轴实时缩放因子 */
  scaleY: Readonly<Ref<number>>;
  /** 设计基准宽度 */
  width: Readonly<Ref<number>>;
  /** 设计基准高度 */
  height: Readonly<Ref<number>>;
  /** 外层视口实时像素宽度 */
  containerWidth: Readonly<Ref<number>>;
  /** 外层视口实时像素高度 */
  containerHeight: Readonly<Ref<number>>;
  /** 当前生效缩放模式 */
  mode: Readonly<Ref<ScaleBoxMode>>;
  /** 是否禁用缩放 */
  disabled: Readonly<Ref<boolean>>;
  /** 手动重新测算容器与缩放矩阵 */
  refresh: () => void;
}

/**
 * 只读渲染器网格对齐模型：
 * - 'gridstack': 与 AtengGridLayout (GridStack margin 模型) 保持子像素级严格对齐
 * - 'css-grid': 纯原生 CSS Grid 单倍 gap + rowHeight 渲染模型
 */
export type GridReadonlyAlignMode = 'gridstack' | 'css-grid';
