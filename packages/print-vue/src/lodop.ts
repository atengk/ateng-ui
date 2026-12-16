/**
 * @atengk/print-vue 独立 C-Lodop 硬件静默打印子路径入口（`@atengk/print-vue/lodop`）。
 *
 * 按需单独引入 C-Lodop 直连驱动、专用无头状态机 Hook 与物理打印机路由器。
 *
 * @author Ateng
 * @since 2026-12-16
 */

export { LodopDriver } from './drivers/LodopDriver';
export { useLodop } from './composables/useLodop';
export type { UseLodopReturn } from './composables/useLodop';
export { PrinterManager } from './services/PrinterManager';
export { PrintException, PrintErrorCode } from './errors/PrintException';
export type { PrintExceptionContext } from './errors/PrintException';
export type { PrintDriver, PrintOptions, LodopDriverOptions } from './types';
