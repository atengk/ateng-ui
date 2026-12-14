/**
 * AtengExcelExport 导出回执识别与辅助工具函数。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { AsyncExportReceipt } from './types';

/**
 * 判断 action 返回结果是否为异步导出任务回执（要求显式包含非空 taskId）。
 *
 * @param value action 返回值
 * @returns 若属于有效异步任务回执返回 true，否则返回 false
 */
export function isAsyncExportReceipt(value: unknown): value is AsyncExportReceipt {
  if (
    !value ||
    typeof value !== 'object' ||
    (typeof Blob !== 'undefined' && value instanceof Blob)
  ) {
    return false;
  }

  const record = value as Record<string, unknown>;
  if (record.async === false) {
    return false;
  }

  const taskId = record.taskId;
  if (typeof taskId === 'string') {
    return taskId.trim().length > 0;
  }
  return typeof taskId === 'number' && Number.isFinite(taskId);
}
