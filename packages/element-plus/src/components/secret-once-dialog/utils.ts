/**
 * AtengSecretOnceDialog 凭据规范化与平台安全剪贴板工具。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { SecretOnceItem } from './types';

/**
 * 规范化后的一次性凭据展示实体。
 */
export interface NormalizedSecretOnceItem {
  key: string;
  label: string;
  lines: readonly string[];
  copyText: string;
  maskedText: string;
  isMultiline: boolean;
  masked: boolean;
  copyable: boolean;
  description: string;
}

/**
 * 规范化外部传入的凭据列表，非法或空数组保底返回空数组 `[]`。
 */
export function normalizeSecretOnceItems(
  items?: readonly SecretOnceItem[],
): NormalizedSecretOnceItem[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  const normalized: NormalizedSecretOnceItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const label = typeof raw.label === 'string' ? raw.label.trim() : '';
    const key =
      typeof raw.key === 'string' && raw.key.trim().length > 0 ? raw.key.trim() : `secret_${i}`;
    const lines: string[] = Array.isArray(raw.value)
      ? (raw.value as readonly unknown[])
          .map(v => (v === null || v === undefined ? '' : String(v)))
          .filter(Boolean)
      : raw.value === null || raw.value === undefined
        ? []
        : [String(raw.value)];
    const copyText = lines.join('\n');
    const isMultiline = lines.length > 1 || copyText.includes('\n');
    const maskedText = isMultiline ? lines.map(() => '••••••••').join('\n') : '••••••••••••••••';

    normalized.push({
      key,
      label: label || `凭据 ${i + 1}`,
      lines,
      copyText,
      maskedText,
      isMultiline,
      masked: Boolean(raw.masked),
      copyable: raw.copyable !== false,
      description: typeof raw.description === 'string' ? raw.description.trim() : '',
    });
  }

  return normalized;
}

/**
 * 构建凭据初始可见性映射表。
 */
export function buildRevealedMap(
  items: readonly NormalizedSecretOnceItem[],
  previousMap?: Record<string, boolean>,
): Record<string, boolean> {
  const nextMap: Record<string, boolean> = {};
  for (const item of items) {
    nextMap[item.key] = previousMap ? (previousMap[item.key] ?? !item.masked) : !item.masked;
  }
  return nextMap;
}

/**
 * 将多条可复制凭据格式化为一键复制汇总文本。
 */
export function formatSecretOnceBundle(items: readonly NormalizedSecretOnceItem[]): string {
  const parts: string[] = [];
  for (const item of items) {
    if (!item.copyable || !item.copyText) {
      continue;
    }
    parts.push(
      item.isMultiline ? `${item.label}:\n${item.copyText}` : `${item.label}: ${item.copyText}`,
    );
  }
  return parts.join('\n');
}

/**
 * 尽力清空剪贴板中的一次性敏感内容（无权限或不支持时静默降级）。
 */
export async function clearClipboardBestEffort(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText('');
    return true;
  } catch {
    return false;
  }
}
