/**
 * AtengFieldDiffTable 轻量结构化字段变更对比表格组件类型契约定义。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { ShallowRef } from 'vue';
import type { TableInstance } from 'element-plus';

/**
 * 字段变更动作类型枚举（对齐后端审计日志通用契约）。
 */
export type FieldDiffChangeType = 'ADDED' | 'UPDATED' | 'REMOVED' | 'UNCHANGED' | 'REDACTED';

/**
 * 字段变更对比视图布局模式。
 * - `'split'`：标准四列视图（字段名 | 变更动作 | 变更前 | 变更后）
 * - `'inline'`：紧凑三列视图（字段名 | 变更动作 | 变更内容，单格内对照）
 */
export type FieldDiffLayout = 'split' | 'inline';

/**
 * 超长文本展开交互模式。
 * - `'inline'`：就地展开与收起完整文本（默认）
 * - `'dialog'`：弹窗对照查看变更前/变更后完整文本（自动美化合法 JSON）
 */
export type FieldDiffExpandMode = 'inline' | 'dialog';

/**
 * 字段对比侧别标识。
 */
export type FieldDiffSide = 'old' | 'new';

/**
 * 展示值允许的基础原始类型。
 */
export type FieldDiffDisplayValue = string | number | boolean | null | undefined;

/**
 * 变更动作 Tag 视觉语义类型。
 */
export type FieldDiffTagType = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'redacted';

/**
 * 变更动作标签展示配置元数据。
 */
export interface FieldDiffActionMeta {
  /**
   * 动作标签展示文案。
   */
  label: string;

  /**
   * 动作标签语义样式类型。
   */
  tagType: FieldDiffTagType;
}

/**
 * 单条结构化字段变更记录契约。
 */
export interface FieldDiffItem {
  /**
   * 字段唯一键名（如 `'username'`、`'roleIds'`）。
   */
  fieldName: string;

  /**
   * 字段中文展示名称（缺省时回退展示 `fieldName`）。
   */
  fieldLabel?: string;

  /**
   * 字段变更动作类型。
   */
  changeType: FieldDiffChangeType;

  /**
   * 变更前展示值。
   */
  oldDisplayValue?: FieldDiffDisplayValue;

  /**
   * 变更后展示值。
   */
  newDisplayValue?: FieldDiffDisplayValue;

  /**
   * 可选变更前原始值（仅在非脱敏/非受保护状态下用于完整复制或全文美化对照）。
   */
  oldRawValue?: unknown;

  /**
   * 可选变更后原始值（仅在非脱敏/非受保护状态下用于完整复制或全文美化对照）。
   */
  newRawValue?: unknown;

  /**
   * 集合字段新增项列表（展示为 `+ 项` 标签芯片）。
   */
  addedItems?: readonly string[];

  /**
   * 集合字段移除项列表（展示为 `- 项` 标签芯片）。
   */
  removedItems?: readonly string[];

  /**
   * 是否属于脱敏/受保护展示。为 `true` 时附加锁盾标识并强制禁用复制能力。
   */
  masked?: boolean;

  /**
   * 服务端返回前是否已做截断处理。为 `true` 时展示“已截断”提示徽标。
   */
  truncated?: boolean;

  /**
   * 字段附加审计说明或备注。
   */
  description?: string;
}

/**
 * 变更记录汇总计数统计。
 */
export interface FieldDiffSummary {
  /**
   * 总字段数。
   */
  total: number;

  /**
   * 实际发生变更（含脱敏保护变更，排除 `UNCHANGED`）的字段数。
   */
  changed: number;

  /**
   * 新增字段数。
   */
  added: number;

  /**
   * 修改字段数。
   */
  updated: number;

  /**
   * 移除字段数。
   */
  removed: number;

  /**
   * 未变更字段数。
   */
  unchanged: number;

  /**
   * 脱敏保护变更字段数。
   */
  redacted: number;
}

/**
 * 单元格值复制成功事件载荷。
 */
export interface FieldDiffCopyPayload {
  /**
   * 字段键名。
   */
  fieldName: string;

  /**
   * 字段展示名称。
   */
  fieldLabel: string;

  /**
   * 被复制的对比侧别（`'old'` 或 `'new'`）。
   */
  side: FieldDiffSide;

  /**
   * 实际写入剪贴板的文本内容。
   */
  text: string;

  /**
   * 对应的原始字段变更条目。
   */
  item: FieldDiffItem;
}

/**
 * 行超长内容展开/收起状态变化载荷。
 */
export interface FieldDiffExpandChangePayload {
  /**
   * 字段键名。
   */
  fieldName: string;

  /**
   * 当前是否处于展开（或弹窗打开）状态。
   */
  expanded: boolean;

  /**
   * 展开交互模式。
   */
  mode: FieldDiffExpandMode;

  /**
   * 对应的原始字段变更条目。
   */
  item: FieldDiffItem;
}

/**
 * 分列模式单元格自定义插槽作用域。
 */
export interface FieldDiffCellSlotScope {
  /**
   * 原始字段变更条目。
   */
  item: FieldDiffItem;

  /**
   * 当前侧归一化展示文本。
   */
  value: string;

  /**
   * 触发当前侧受保护安全复制的方法。
   */
  copy: () => Promise<boolean>;

  /**
   * 当前条目是否处于脱敏保护态。
   */
  isMasked: boolean;

  /**
   * 当前条目是否为 `REDACTED` 保护变更。
   */
  isRedacted: boolean;

  /**
   * 当前行索引。
   */
  rowIndex: number;
}

/**
 * 紧凑同格模式单元格自定义插槽作用域。
 */
export interface FieldDiffInlineSlotScope {
  /**
   * 原始字段变更条目。
   */
  item: FieldDiffItem;

  /**
   * 变更前归一化展示文本。
   */
  oldValue: string;

  /**
   * 变更后归一化展示文本。
   */
  newValue: string;

  /**
   * 复制变更前文本方法（脱敏态自动阻断返回 `false`）。
   */
  copyOld: () => Promise<boolean>;

  /**
   * 复制变更后文本方法（脱敏态自动阻断返回 `false`）。
   */
  copyNew: () => Promise<boolean>;

  /**
   * 当前条目是否处于脱敏保护态。
   */
  isMasked: boolean;

  /**
   * 当前条目是否为 `REDACTED` 保护变更。
   */
  isRedacted: boolean;

  /**
   * 当前行索引。
   */
  rowIndex: number;
}

/**
 * 顶部工具条插槽作用域。
 */
export interface FieldDiffToolbarSlotScope {
  /**
   * 全量字段统计摘要。
   */
  summary: FieldDiffSummary;

  /**
   * 当前是否仅展示变更字段。
   */
  onlyChanged: boolean;

  /**
   * 当前视图布局模式。
   */
  layout: FieldDiffLayout;

  /**
   * 切换“仅看变更字段”状态方法。
   */
  toggleOnlyChanged: (value?: boolean) => void;

  /**
   * 切换对比视图布局方法。
   */
  setLayout: (layout: FieldDiffLayout) => void;
}

/**
 * 空状态插槽作用域。
 */
export interface FieldDiffEmptySlotScope {
  /**
   * 是否因开启“仅看变更字段”导致当前无可见行。
   */
  isFiltered: boolean;

  /**
   * 原始条目总数。
   */
  totalCount: number;

  /**
   * 一键恢复展示全部字段的方法。
   */
  resetFilter: () => void;
}

/**
 * AtengFieldDiffTable 组件属性契约。
 */
export interface AtengFieldDiffTableProps {
  /**
   * 结构化字段变更条目列表。
   * @default []
   */
  items?: readonly FieldDiffItem[];

  /**
   * 表格布局模式（支持 `v-model:layout` 与非受控自管）。
   * @default 'split'
   */
  layout?: FieldDiffLayout;

  /**
   * 是否仅看发生变更的字段（保留 `REDACTED`，支持 `v-model:onlyChanged`）。
   * @default false
   */
  onlyChanged?: boolean;

  /**
   * 是否展示顶部轻量工具条。
   * @default true
   */
  showToolbar?: boolean;

  /**
   * 是否在工具条左侧展示变更统计摘要。
   * @default true
   */
  showSummary?: boolean;

  /**
   * 是否展示“仅看变更字段”过滤开关。
   * @default true
   */
  showOnlyChangedToggle?: boolean;

  /**
   * 是否在工具条右侧显示布局切换开关（分列 / 紧凑）。
   * @default false
   */
  showLayoutToggle?: boolean;

  /**
   * 当 `fieldLabel` 与 `fieldName` 不同时，是否在字段名下方显示等宽 `fieldName` 副标题。
   * @default true
   */
  showFieldName?: boolean;

  /**
   * 是否允许非脱敏非空值一键复制。
   * @default true
   */
  copyable?: boolean;

  /**
   * 超长文本展开交互模式。
   * @default 'inline'
   */
  expandMode?: FieldDiffExpandMode;

  /**
   * 触发文本折叠的字符长度阈值。
   * @default 120
   */
  collapseLength?: number;

  /**
   * 触发文本折叠的最大换行行数阈值。
   * @default 3
   */
  collapseLines?: number;

  /**
   * 集合差集芯片默认最多展示数量，超出部分折叠为 `+N 项`。
   * @default 8
   */
  maxVisibleChips?: number;

  /**
   * 自定义变更动作标签文案或样式映射覆写。
   */
  actionMap?: Partial<Record<FieldDiffChangeType, Partial<FieldDiffActionMeta>>>;

  /**
   * 源数据列表为空时的兜底描述文案。
   * @default '暂无字段变更记录'
   */
  emptyText?: string;

  /**
   * 开启仅看变更后全部未变更时的兜底描述文案。
   * @default '当前无发生变更的字段'
   */
  filteredEmptyText?: string;

  /**
   * 单侧空值展示占位文本。
   * @default '--'
   */
  emptyValueText?: string;

  /**
   * 脱敏或加密保护字段值空时的默认占位文本。
   * @default '已脱敏保护'
   */
  redactedText?: string;

  /**
   * 服务端已截断标识徽标文案。
   * @default '已截断'
   */
  truncatedText?: string;

  /**
   * 仅看变更过滤开关文案。
   * @default '仅看变更字段'
   */
  onlyChangedLabel?: string;

  /**
   * 表格是否显示纵向边框。
   * @default true
   */
  border?: boolean;

  /**
   * 表格是否显示斑马纹。
   * @default false
   */
  stripe?: boolean;

  /**
   * 表格尺寸。
   * @default 'default'
   */
  size?: 'large' | 'default' | 'small';

  /**
   * 表格主体最大高度（透传至 `ElTable` `max-height`）。
   */
  maxHeight?: string | number;

  /**
   * 字段名列标题。
   * @default '字段名'
   */
  fieldColumnLabel?: string;

  /**
   * 变更动作列标题。
   * @default '变更动作'
   */
  actionColumnLabel?: string;

  /**
   * 变更前列标题（`split` 模式）。
   * @default '变更前'
   */
  oldColumnLabel?: string;

  /**
   * 变更后列标题（`split` 模式）。
   * @default '变更后'
   */
  newColumnLabel?: string;

  /**
   * 变更内容列标题（`inline` 模式）。
   * @default '变更内容'
   */
  inlineColumnLabel?: string;

  /**
   * 字段名列宽度。
   * @default 180
   */
  fieldColumnWidth?: string | number;

  /**
   * 变更动作列宽度。
   * @default 110
   */
  actionColumnWidth?: string | number;

  /**
   * 全文对照弹窗宽度（`expandMode="dialog"`）。
   * @default '760px'
   */
  dialogWidth?: string | number;

  /**
   * 全文对照弹窗是否挂载至 `body` 根节点。
   * @default true
   */
  appendDialogToBody?: boolean;

  /**
   * 根节点自定义附加样式类名。
   * @default ''
   */
  customClass?: string;
}

/**
 * AtengFieldDiffTable 事件契约。
 */
export interface AtengFieldDiffTableEmits {
  (e: 'update:onlyChanged', value: boolean): void;
  (e: 'update:layout', value: FieldDiffLayout): void;
  (e: 'copy', payload: FieldDiffCopyPayload): void;
  (e: 'copy-error', error: unknown): void;
  (e: 'expand-change', payload: FieldDiffExpandChangePayload): void;
}

/**
 * AtengFieldDiffTable 插槽契约。
 */
export interface AtengFieldDiffTableSlots {
  toolbar?: (scope: FieldDiffToolbarSlotScope) => unknown;
  'toolbar-extra'?: (scope: FieldDiffToolbarSlotScope) => unknown;
  field?: (scope: { item: FieldDiffItem; rowIndex: number }) => unknown;
  action?: (scope: { item: FieldDiffItem; meta: FieldDiffActionMeta; rowIndex: number }) => unknown;
  'old-value'?: (scope: FieldDiffCellSlotScope) => unknown;
  'new-value'?: (scope: FieldDiffCellSlotScope) => unknown;
  'inline-value'?: (scope: FieldDiffInlineSlotScope) => unknown;
  empty?: (scope: FieldDiffEmptySlotScope) => unknown;
}

/**
 * AtengFieldDiffTable 实例暴露契约。
 */
export interface AtengFieldDiffTableExpose {
  /**
   * 编程式复制指定字段的变更前或变更后文本（脱敏保护或空值返回 `false`）。
   */
  copyValue: (fieldName: string, side?: FieldDiffSide) => Promise<boolean>;

  /**
   * 展开指定字段行的超长文本与溢出芯片。
   */
  expandRow: (fieldName: string) => boolean;

  /**
   * 收起指定字段行的超长文本与溢出芯片。
   */
  collapseRow: (fieldName: string) => boolean;

  /**
   * 展开全部字段行。
   */
  expandAll: () => void;

  /**
   * 收起全部字段行。
   */
  collapseAll: () => void;

  /**
   * 打开指定字段的全文对照弹窗。
   */
  openDetailDialog: (fieldName: string) => boolean;

  /**
   * 关闭当前全文对照弹窗。
   */
  closeDetailDialog: () => void;

  /**
   * 获取当前过滤后可见的字段变更条目列表（空列表保底返回 `[]`）。
   */
  getVisibleItems: () => FieldDiffItem[];

  /**
   * 底层 ElTable 组件实例引用。
   */
  tableRef: ShallowRef<TableInstance | null>;
}
