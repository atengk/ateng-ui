/**
 * @atengk/form-designer-vue 控件节点通用识别与选项读取辅助工具。
 *
 * 遵循 ADR-0044 规约，收敛子表单类型兼容识别（subform / sub-form）与选项唯一写入/兼容回退读取逻辑，
 * 避免设计与运行层重复分叉判断。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { DataSourceOption } from '../datasource/types';
import type { FormWidget } from '../types';

/**
 * 归一化控件类型短名（剥离 el- 前缀并将兼容别名收敛至规范短名）。
 *
 * @param type 控件原始类型标识
 */
export function normalizeWidgetShortType(type: string | undefined): string {
  if (!type) {
    return '';
  }
  const lower = type.trim();
  if (lower === 'sub-form') {
    return 'subform';
  }
  if (lower === 'upload' || lower === 'el-upload') {
    return 'chunk-upload';
  }
  if (lower.startsWith('el-')) {
    return lower.slice(3);
  }
  return lower;
}

/**
 * 判断控件（或容器图元）是否为明细子表单容器（DataContainer）。
 * 同时兼容规范短名 `'subform'`、历史别名 `'sub-form'` 以及 `isCollection` / `containerType === 'data'`。
 *
 * @param widget 目标控件或图元描述
 */
export function isSubFormWidget(
  widget: Pick<FormWidget, 'type' | 'isCollection' | 'containerType'> | null | undefined,
): boolean {
  if (!widget) {
    return false;
  }
  return Boolean(
    widget.type === 'subform' ||
    widget.type === 'sub-form' ||
    widget.isCollection ||
    widget.containerType === 'data',
  );
}

/**
 * 支持静态选项与动态数据源配置的控件类型集合。
 */
export const OPTION_WIDGET_TYPES = new Set<string>([
  'select',
  'el-select',
  'radio',
  'el-radio',
  'checkbox',
  'el-checkbox',
  'checkbox-group',
  'el-checkbox-group',
  'cascader',
  'el-cascader',
  'transfer',
  'el-transfer',
]);

/**
 * 判断控件类型是否支持选项列表与数据源配置。
 *
 * @param type 控件类型标识
 */
export function isOptionWidgetType(type: string | undefined): boolean {
  if (!type) {
    return false;
  }
  return OPTION_WIDGET_TYPES.has(type);
}

/**
 * 将未知静态选项项安全规范化为标准 DataSourceOption。
 */
function normalizeOptionList(rawList: unknown[]): DataSourceOption[] {
  const result: DataSourceOption[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const record = item as Record<string, unknown>;
    const normalized: DataSourceOption = {
      label: String(record.label ?? record.value ?? ''),
      value: record.value,
      disabled: Boolean(record.disabled),
    };
    if (Array.isArray(record.children) && record.children.length > 0) {
      normalized.children = normalizeOptionList(record.children);
    }
    result.push(normalized);
  }
  return result;
}

/**
 * 统一读取控件的静态候选选项列表。
 * 优先级：`widget.props.options`（主路径） > `widget.options`（旧版顶层兼容回退） > `[]`。
 *
 * @param widget 目标控件 AST
 */
export function getWidgetOptions(
  widget: Pick<FormWidget, 'props' | 'options'> | null | undefined,
): DataSourceOption[] {
  if (!widget) {
    return [];
  }
  if (widget.props && Array.isArray(widget.props.options)) {
    return normalizeOptionList(widget.props.options);
  }
  if (Array.isArray(widget.options)) {
    return normalizeOptionList(widget.options);
  }
  return [];
}
