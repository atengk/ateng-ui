/**
 * @atengk/grid-layout-vue 类型契约定义。
 *
 * 遵循 ADR-0045，定义强类型泛型 GridLayoutItem<T>、配置项与状态机类型。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { GridStack, GridStackOptions } from 'gridstack';
import type { ComputedRef, Ref, ShallowRef } from 'vue';
import type { GridLayoutItem, GridResponsiveBreakpoints } from './readonly';

export type {
  GridItemContext,
  GridLayoutItem,
  GridReadonlyAlignMode,
  GridResponsiveBreakpoints,
  ScaleBoxChangePayload,
  ScaleBoxContext,
  ScaleBoxMode,
  ScaleRatioValue,
} from './readonly';

/**
 * useGridLayout 状态机初始化选项。
 */
export interface UseGridLayoutOptions<T = Record<string, unknown>> {
  /** 初始布局项集合 */
  initialLayout?: GridLayoutItem<T>[];
  /** 列数 (默认 12) */
  column?: number;
  /** 默认行高 (默认 '80px') */
  cellHeight?: number | string;
  /** 是否允许自由浮动 (默认 false，即开启垂直紧凑吸附) */
  float?: boolean;
  /** 是否处于编辑态 (默认 false，即运行态) */
  editable?: boolean;
  /** 是否展示辅助参考线 (默认 false) */
  showGridLines?: boolean;
  /** 拖拽手柄选择器 (默认 '.at-grid-drag-handle, .at-grid-item__header') */
  handle?: string;
  /** 是否开启响应式容器断点 */
  responsive?: boolean;
  /** 响应式断点配置 */
  breakpoints?: GridResponsiveBreakpoints;
  /** 底层 GridStack 原生选项透传 */
  gridOptions?: GridStackOptions;
  /** 最大历史快照步数 (默认 20) */
  maxHistory?: number;
  /** 本地持久化缓存键名 (可选) */
  storageKey?: string;
  /** 控制器主动变更布局时的通知回调（不含外部受控 setLayout 回灌） */
  onLayoutMutate?: (layout: GridLayoutItem<T>[]) => void;
}

/**
 * useGridLayout 状态机返回值接口。
 */
export interface UseGridLayoutReturn<T = Record<string, unknown>> {
  /** 响应式布局数据流 */
  layout: Ref<GridLayoutItem<T>[]>;
  /** 底层 GridStack 驱动器实例引用 */
  gridInstance: ShallowRef<GridStack | null>;
  /** 是否正在执行内部更新 (原子互斥锁) */
  isInternalUpdating: Ref<boolean>;
  /** 是否处于编辑态 */
  editable: Ref<boolean>;
  /** 是否允许自由浮动 */
  float: Ref<boolean>;
  /** 是否展示参考线 */
  showGridLines: Ref<boolean>;
  /** 当前处于拖拽中的卡片 ID (若无则为 null) */
  activeDraggingId: Ref<string | number | null>;
  /** 当前处于调整尺寸中的卡片 ID (若无则为 null) */
  activeResizingId: Ref<string | number | null>;
  /** 当前栅格列数 */
  currentColumn: Ref<number>;
  /** 当前行高配置 */
  cellHeight: Ref<number | string>;
  /** 当前处于全视口聚焦最大化的卡片 ID (若无则为 null) */
  maximizedId: Ref<string | number | null>;
  /** 当前处于高度折叠态的卡片 ID 集合 */
  collapsedIds: Ref<Set<string | number>>;
  /** 单卡片聚焦全视口最大化 */
  maximize: (id: string | number) => void;
  /** 还原最大化卡片至原始几何坐标与跨度 */
  restore: (id?: string | number) => void;
  /** 往返切换卡片最大化聚焦状态 */
  toggleMaximize: (id: string | number) => void;
  /** 手风琴收缩卡片跨度至 1 行 (垂直吸附下方卡片) */
  collapse: (id: string | number) => void;
  /** 手风琴展开卡片恢复原始高度 */
  expand: (id: string | number) => void;
  /** 往返切换手风琴高度折叠状态 */
  toggleCollapse: (id: string | number) => void;
  /** 检查卡片是否处于最大化状态 */
  isMaximized: (id: string | number) => boolean;
  /** 检查卡片是否处于折叠状态 */
  isCollapsed: (id: string | number) => boolean;
  /** 动态切换浮动模式 */
  setFloat: (val: boolean) => void;
  /** 动态切换编辑态 */
  setEditable: (val: boolean) => void;
  /** 动态切换参考线显隐 */
  setShowGridLines: (val: boolean) => void;
  /** 动态切换列数 */
  setColumn: (val: number) => void;
  /** 动态切换行高 */
  setCellHeight: (val: number | string) => void;
  /** 批量更新布局 */
  setLayout: (newLayout: GridLayoutItem<T>[]) => void;
  /** 添加布局项 */
  addItem: (item: GridLayoutItem<T>) => void;
  /** 移除布局项 */
  removeItem: (id: string | number) => void;
  /** 更新指定布局项 */
  updateItem: (id: string | number, partial: Partial<GridLayoutItem<T>>) => void;
  /** 一键规整消除空洞 */
  tidyLayout: () => void;
  /** 是否可以撤销 */
  canUndo: ComputedRef<boolean>;
  /** 是否可以重做 */
  canRedo: ComputedRef<boolean>;
  /** 撤销一步布局操作 */
  undo: () => void;
  /** 重做一步布局操作 */
  redo: () => void;
  /** 手动记录当前布局不可变快照 */
  recordSnapshot: () => void;
  /** 清空历史快照栈 */
  clearHistory: () => void;
  /** 将当前布局保存至本地存储 */
  saveToStorage: (key?: string) => void;
  /** 从本地存储安全加载恢复草稿 */
  loadFromStorage: (key?: string) => boolean;
  /** 一键重置为初始出厂预设 */
  resetLayout: () => void;
  /** 销毁实例 */
  destroy: () => void;
}
