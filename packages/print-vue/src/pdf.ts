/**
 * @atengk/print-vue 独立 PDF 矢量导出子路径入口（`@atengk/print-vue/pdf`）。
 *
 * 按需单独引入纯前端逐页切片 PDF 导出驱动及相关契约，避免主入口静态打包重型依赖。
 *
 * @author Ateng
 * @since 2026-12-16
 */

export { PdfExportDriver } from './drivers/PdfExportDriver';
export { PrintException, PrintErrorCode } from './errors/PrintException';
export type { PrintExceptionContext } from './errors/PrintException';
export type { PrintDriver, PrintOptions, PdfExportOptions } from './types';
export type { PaperPreset, PaperOrientation, ResolvedPaperDimensions } from './types/paper';
