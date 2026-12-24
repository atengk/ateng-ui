/**
 * @atengk/grid-layout-vue 网格 DOM 查询、安全 ID 生成与载荷清洗工具。
 *
 * 集中收敛属性选择器转义、原型链污染字段过滤与加密随机 ID 兜底，消除重复逻辑。
 *
 * @author Ateng
 * @since 2026-12-24
 */

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * 判断对象键名是否属于可能触发原型链污染的危险属性。
 *
 * @param key 属性键名
 * @returns 是否为危险键名
 */
export function hasDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * 对普通对象执行浅层安全拷贝并剔除原型链危险键名。
 *
 * @param source 源对象
 * @returns 安全对象副本
 */
export function stripDangerousKeys(source: Record<string, unknown>): Record<string, unknown> {
  const safeObj: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (!hasDangerousKey(key)) {
      safeObj[key] = source[key];
    }
  }
  return safeObj;
}

/**
 * 对外部拖入节点序列化的 JSON 载荷做安全解析（递归剔除原型链危险键）。
 *
 * @param value 已解析的 JSON 值
 * @returns 净化后的值
 */
function sanitizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(item => sanitizeJsonValue(item));
  }
  if (value && typeof value === 'object') {
    const safeRecord: Record<string, unknown> = {};
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!hasDangerousKey(key)) {
        safeRecord[key] = sanitizeJsonValue(record[key]);
      }
    }
    return safeRecord;
  }
  return value;
}

/**
 * 从外部拖入的 DOM 节点提取并安全解析 `data-payload` JSON 字符串。
 *
 * @param el 拖入后的 DOM 节点
 * @returns 安全解析后的业务载荷，缺失或语法错误时返回 undefined
 */
export function parseDropPayload(el: HTMLElement): unknown {
  const payloadStr =
    el.getAttribute('data-payload') ||
    el.querySelector('[data-payload]')?.getAttribute('data-payload');
  if (!payloadStr) {
    return undefined;
  }
  try {
    return sanitizeJsonValue(JSON.parse(payloadStr));
  } catch {
    return undefined;
  }
}

/**
 * 安全转义 CSS 属性选择器中的 `gs-id` 值，防止特殊字符导致 `querySelector` 抛错。
 *
 * @param value 待转义的字符串
 * @returns 转义后的安全属性值
 */
export function escapeAttrValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * 在指定根节点下按 `gs-id` 安全查找对应网格项 DOM 元素。
 *
 * @param root 查询根容器
 * @param id 网格项唯一标识
 * @returns 匹配的元素或 null
 */
export function queryGridItemEl(
  root: ParentNode | null | undefined,
  id: string | number,
): HTMLElement | null {
  if (!root) {
    return null;
  }
  const targetId = String(id);
  const escapedId = escapeAttrValue(targetId);
  try {
    const matched = root.querySelector(`[gs-id="${escapedId}"]`) as HTMLElement | null;
    if (matched && matched.getAttribute('gs-id') === targetId) {
      return matched;
    }
  } catch {
    // 回退至精确属性遍历，兼容特殊字符与轻量 DOM 实现
  }
  const candidates = root.querySelectorAll('[gs-id]');
  for (const candidate of candidates) {
    if (candidate.getAttribute('gs-id') === targetId) {
      return candidate as HTMLElement;
    }
  }
  return null;
}

/**
 * 生成短随机唯一网格项 ID（优先使用 Web Crypto `randomUUID`）。
 *
 * @param prefix ID 前缀（默认 'grid-item'）
 * @returns 唯一网格项标识
 */
export function generateGridItemId(prefix = 'grid-item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
