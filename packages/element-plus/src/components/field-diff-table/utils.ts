/**
 * AtengFieldDiffTable 结构化字段变更数据归一化、脱敏保护与长文本处理纯 TS 工具箱。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type {
  FieldDiffActionMeta,
  FieldDiffChangeType,
  FieldDiffDisplayValue,
  FieldDiffItem,
  FieldDiffSummary,
} from './types';

/**
 * 默认变更动作标签与语义类型映射表。
 */
export const DEFAULT_ACTION_MAP: Readonly<Record<FieldDiffChangeType, FieldDiffActionMeta>> = {
  ADDED: { label: '新增', tagType: 'success' },
  UPDATED: { label: '修改', tagType: 'warning' },
  REMOVED: { label: '移除', tagType: 'danger' },
  UNCHANGED: { label: '未变更', tagType: 'info' },
  REDACTED: { label: '脱敏保护', tagType: 'redacted' },
};

const VALID_CHANGE_TYPES: ReadonlySet<string> = new Set<FieldDiffChangeType>([
  'ADDED',
  'UPDATED',
  'REMOVED',
  'UNCHANGED',
  'REDACTED',
]);

/**
 * 内部归一化后的单条字段变更模型。
 */
export interface NormalizedFieldDiffItem {
  rowKey: string;
  fieldName: string;
  fieldLabel: string;
  showSubtitle: boolean;
  changeType: FieldDiffChangeType;
  isChanged: boolean;
  isRedacted: boolean;
  isMasked: boolean;
  truncated: boolean;
  oldDisplayText: string;
  newDisplayText: string;
  oldCopyText: string;
  newCopyText: string;
  addedItems: readonly string[];
  removedItems: readonly string[];
  description: string;
  raw: FieldDiffItem;
}

/**
 * 将外部传入的变更动作类型容错归一化为标准枚举值。
 */
export function normalizeChangeType(value: unknown): FieldDiffChangeType {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (VALID_CHANGE_TYPES.has(upper)) {
      return upper as FieldDiffChangeType;
    }
  }
  return 'UPDATED';
}

/**
 * 清洗集合标签数组，非法输入保底返回空数组 `[]`。
 */
export function sanitizeChipItems(items: unknown): readonly string[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }
  const result: string[] = [];
  for (const entry of items) {
    if (entry === null || entry === undefined) {
      continue;
    }
    const text = String(entry).trim();
    if (text.length > 0) {
      result.push(text);
    }
  }
  return result;
}

/**
 * 将展示字段值归一化为字符串，空值返回空串。
 */
export function formatDisplayValue(value: FieldDiffDisplayValue | unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return String(value);
  }
}

/**
 * 将任意原始值转换为便于复制或全文对比的字符串。
 */
export function formatRawValueForText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  try {
    return JSON.stringify(value, null, 2) ?? '';
  } catch {
    return String(value);
  }
}

function resolveSideCopyText(
  rawValue: unknown,
  displayText: string,
  chips: readonly string[],
): string {
  if (rawValue !== undefined && rawValue !== null) {
    const rawText = formatRawValueForText(rawValue);
    if (rawText !== '') {
      return rawText;
    }
  }
  if (displayText !== '') {
    return displayText;
  }
  if (chips.length > 0) {
    return chips.join(', ');
  }
  return '';
}

/**
 * 规范化结构化字段变更列表，空或非法输入保底返回 `[]`。
 */
export function normalizeFieldDiffItems(
  items?: readonly FieldDiffItem[],
): NormalizedFieldDiffItem[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  const seenRowKeys = new Set<string>();
  const normalized: NormalizedFieldDiffItem[] = [];

  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    if (!raw || typeof raw !== 'object') {
      continue;
    }

    const rawFieldName = typeof raw.fieldName === 'string' ? raw.fieldName.trim() : '';
    const fieldName = rawFieldName || `field_${i}`;
    const rawFieldLabel = typeof raw.fieldLabel === 'string' ? raw.fieldLabel.trim() : '';
    const fieldLabel = rawFieldLabel || fieldName;
    const showSubtitle = Boolean(rawFieldLabel && rawFieldName && rawFieldLabel !== rawFieldName);

    const rowKey = seenRowKeys.has(fieldName) ? `${fieldName}__${i}` : fieldName;
    seenRowKeys.add(rowKey);

    const changeType = normalizeChangeType(raw.changeType);
    const isRedacted = changeType === 'REDACTED';
    const isMasked = Boolean(raw.masked) || isRedacted;
    const isChanged = changeType !== 'UNCHANGED';

    const addedItems = sanitizeChipItems(raw.addedItems);
    const removedItems = sanitizeChipItems(raw.removedItems);
    const oldDisplayText = formatDisplayValue(raw.oldDisplayValue);
    const newDisplayText = formatDisplayValue(raw.newDisplayValue);

    // 审计脱敏安全红线：脱敏或受保护字段严禁暴露或提取原始值到复制缓冲区
    const oldCopyText =
      isMasked || isRedacted
        ? ''
        : resolveSideCopyText(raw.oldRawValue, oldDisplayText, removedItems);
    const newCopyText =
      isMasked || isRedacted
        ? ''
        : resolveSideCopyText(raw.newRawValue, newDisplayText, addedItems);

    normalized.push({
      rowKey,
      fieldName,
      fieldLabel,
      showSubtitle,
      changeType,
      isChanged,
      isRedacted,
      isMasked,
      truncated: Boolean(raw.truncated),
      oldDisplayText,
      newDisplayText,
      oldCopyText,
      newCopyText,
      addedItems,
      removedItems,
      description: typeof raw.description === 'string' ? raw.description.trim() : '',
      raw,
    });
  }

  return normalized;
}

/**
 * 解析合并变更动作 Tag 的最终文案与样式类型。
 */
export function resolveActionMeta(
  changeType: FieldDiffChangeType,
  actionMap?: Partial<Record<FieldDiffChangeType, Partial<FieldDiffActionMeta>>>,
): FieldDiffActionMeta {
  const base = DEFAULT_ACTION_MAP[changeType];
  const custom = actionMap?.[changeType];
  const label =
    typeof custom?.label === 'string' && custom.label.trim() ? custom.label.trim() : base.label;
  return {
    label,
    tagType: custom?.tagType ?? base.tagType,
  };
}

/**
 * 计算字段变更统计摘要。
 */
export function computeDiffSummary(items: readonly NormalizedFieldDiffItem[]): FieldDiffSummary {
  let added = 0;
  let updated = 0;
  let removed = 0;
  let unchanged = 0;
  let redacted = 0;

  for (const item of items) {
    switch (item.changeType) {
      case 'ADDED':
        added++;
        break;
      case 'UPDATED':
        updated++;
        break;
      case 'REMOVED':
        removed++;
        break;
      case 'UNCHANGED':
        unchanged++;
        break;
      case 'REDACTED':
        redacted++;
        break;
    }
  }

  const total = items.length;
  return {
    total,
    changed: total - unchanged,
    added,
    updated,
    removed,
    unchanged,
    redacted,
  };
}

/**
 * 判断文本是否满足超长折叠触发条件。
 */
export function shouldCollapseText(
  text: string,
  collapseLength: number,
  collapseLines: number,
): boolean {
  if (!text) {
    return false;
  }
  if (collapseLength > 0 && text.length > collapseLength) {
    return true;
  }
  if (collapseLines > 0 && text.split(/\r?\n/).length > collapseLines) {
    return true;
  }
  return false;
}

/**
 * 生成截断折叠后的预览摘要文本。
 */
export function buildCollapsedPreview(
  text: string,
  collapseLength: number,
  collapseLines: number,
): string {
  if (!text) {
    return '';
  }

  let preview = text;
  let isTruncated = false;

  if (collapseLines > 0) {
    const lines = text.split(/\r?\n/);
    if (lines.length > collapseLines) {
      preview = lines.slice(0, collapseLines).join('\n');
      isTruncated = true;
    }
  }

  if (collapseLength > 0 && preview.length > collapseLength) {
    preview = preview.slice(0, collapseLength);
    isTruncated = true;
  }

  return isTruncated ? `${preview}…` : preview;
}

/**
 * 格式化全文对照弹窗中的文本（非脱敏时优先原始值，并对合法 JSON 自动缩进美化）。
 */
export function formatDialogPreviewText(
  rawValue: unknown,
  displayText: string,
  emptyValueText: string,
  isProtected: boolean,
  redactedText: string,
): string {
  if (isProtected) {
    return displayText || redactedText;
  }
  const rawText =
    rawValue !== undefined && rawValue !== null ? formatRawValueForText(rawValue) : '';
  const candidate = rawText || displayText;
  if (!candidate) {
    return emptyValueText;
  }
  const trimmed = candidate.trim();
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return candidate;
    }
  }
  return candidate;
}
