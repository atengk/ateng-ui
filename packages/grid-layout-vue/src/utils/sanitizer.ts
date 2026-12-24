/**
 * @atengk/grid-layout-vue 布局数据容灾清洗纯函数 (LayoutSanitizer)。
 *
 * 遵循 ADR-0045，清洗外部脏 JSON 布局数据：
 * 1. 过滤非法或缺失 ID 的项；
 * 2. 修正极小值 (w < 1, h < 1 兜底为 1) 与负数坐标；
 * 3. 裁剪超出栅格总列宽的超大卡片 (w > column)；
 * 4. 越界卡片 (x + w > column) 自动向左平移自愈；
 * 5. 碰撞冲突项自动寻空分配无冲突槽位。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { GridLayoutItem } from '../types';
import { findFirstAvailableSlot } from './autoPosition';
import { stripDangerousKeys } from './gridDom';

/**
 * 将未知输入解析为有限数值，否则返回 undefined（规避 Number(null)=0、Number('')=0 与 Infinity）。
 */
function toFiniteNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return undefined;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

/**
 * 检验两个网格卡片是否在二维平面发生矩形几何重叠。
 */
function isColliding(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * 清洗外部导入的脏数据布局数组。
 *
 * @param raw 未经校验的外部数据
 * @param column 当前栅格总列数 (默认 12)
 * @returns 经过清洗与碰撞自愈的合法网格数据数组
 */
export function sanitizeLayout<T = Record<string, unknown>>(
  raw: unknown,
  column: number = 12,
): GridLayoutItem<T>[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [];
  }

  const effectiveCol =
    Number.isFinite(column) && column >= 1 ? Math.max(1, Math.floor(column)) : 12;
  const sanitizedList: GridLayoutItem<T>[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      continue;
    }

    const candidate = stripDangerousKeys(item as Record<string, unknown>);
    const id = candidate.id;
    const isValidId =
      (typeof id === 'string' && id.trim() !== '') ||
      (typeof id === 'number' && Number.isFinite(id));
    if (!isValidId) {
      continue;
    }
    const idKey = String(id);
    if (seenIds.has(idKey)) {
      continue;
    }
    seenIds.add(idKey);

    // 1. 极值约束修正（保障 min <= max 且不超出总列宽）
    const parsedMinW = toFiniteNumber(candidate.minW);
    const parsedMaxW = toFiniteNumber(candidate.maxW);
    const parsedMinH = toFiniteNumber(candidate.minH);
    const parsedMaxH = toFiniteNumber(candidate.maxH);

    const minW =
      parsedMinW !== undefined
        ? Math.max(1, Math.min(Math.floor(parsedMinW), effectiveCol))
        : undefined;
    let maxW =
      parsedMaxW !== undefined
        ? Math.max(1, Math.min(Math.floor(parsedMaxW), effectiveCol))
        : undefined;
    if (minW !== undefined && maxW !== undefined && maxW < minW) {
      maxW = minW;
    }

    const minH = parsedMinH !== undefined ? Math.max(1, Math.floor(parsedMinH)) : undefined;
    let maxH = parsedMaxH !== undefined ? Math.max(1, Math.floor(parsedMaxH)) : undefined;
    if (minH !== undefined && maxH !== undefined && maxH < minH) {
      maxH = minH;
    }

    // 2. 宽高修正（保底 1，最大不超过列宽并服从极值区间）
    const parsedW = toFiniteNumber(candidate.w);
    const parsedH = toFiniteNumber(candidate.h);
    let w = Math.max(
      1,
      Math.min(parsedW === undefined || parsedW <= 0 ? 1 : Math.floor(parsedW), effectiveCol),
    );
    if (minW !== undefined) {
      w = Math.max(w, minW);
    }
    if (maxW !== undefined) {
      w = Math.min(w, maxW);
    }

    let h = Math.max(1, parsedH === undefined || parsedH <= 0 ? 1 : Math.floor(parsedH));
    if (minH !== undefined) {
      h = Math.max(h, minH);
    }
    if (maxH !== undefined) {
      h = Math.min(h, maxH);
    }

    // 3. 坐标修正与越界自愈
    const parsedX = toFiniteNumber(candidate.x);
    const parsedY = toFiniteNumber(candidate.y);
    let x = parsedX === undefined || parsedX < 0 ? undefined : Math.floor(parsedX);
    let y = parsedY === undefined || parsedY < 0 ? undefined : Math.floor(parsedY);

    if (x === undefined || y === undefined || candidate.autoPosition) {
      const slot = findFirstAvailableSlot(sanitizedList, w, h, effectiveCol);
      x = slot.x;
      y = slot.y;
    } else {
      // 检查列宽越界并平移
      if (x + w > effectiveCol) {
        x = Math.max(0, effectiveCol - w);
      }

      // 检查与已有已清洗卡片的碰撞
      const currentRect = { x, y, w, h };
      const hasConflict = sanitizedList.some(existing =>
        isColliding(currentRect, {
          x: existing.x ?? 0,
          y: existing.y ?? 0,
          w: existing.w ?? 1,
          h: existing.h ?? 1,
        }),
      );

      if (hasConflict) {
        // 发生碰撞时，自动寻空槽位安置
        const slot = findFirstAvailableSlot(sanitizedList, w, h, effectiveCol);
        x = slot.x;
        y = slot.y;
      }
    }

    const cleanItem: GridLayoutItem<T> = {
      ...candidate,
      id: id as string | number,
      x,
      y,
      w,
      h,
      minW,
      maxW,
      minH,
      maxH,
      autoPosition: false,
    } as GridLayoutItem<T>;

    sanitizedList.push(cleanItem);
  }

  return sanitizedList;
}
