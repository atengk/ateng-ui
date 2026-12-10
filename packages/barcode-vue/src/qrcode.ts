/**
 * @atengk/barcode-vue 轻量纯二维码子路径公开出口（`@atengk/barcode-vue/qrcode`）。
 *
 * 物理剥离一维条码（`jsbarcode`）与摄像头扫码（`html5-qrcode`）重依赖，
 * 仅导出纯二维码生成组件、响应式状态机、主题预设、CORS 守卫、图像导出工具与 TypeScript 类型契约。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import './style/index.css';

// 二维码核心组件
export { default as AtengQRCode } from './components/AtengQRCode.vue';

// 二维码无头状态机 Hook
export { useQRCode } from './composables/useQRCode';
export type { UseQRCodeOptions } from './composables/useQRCode';

// 二维码主题预设与导出工具
export { QR_CODE_PRESETS, resolveQRCodePreset } from './constants/presets';
export { exportQRCodeAsImage, downloadQRCodeImage } from './utils/exportQRCode';

// 二维码 Logo 容错提升与 CORS 跨域防污损守卫
export { elevateErrorCorrectionLevel, clampLogoSize, loadSafeImage } from './utils/corsGuard';

// 二维码类型契约
export type {
  QRCodePreset,
  QRCodeExportFormat,
  QRCodeDotsOptions,
  QRCodeCornersSquareOptions,
  QRCodeCornersDotOptions,
  QRCodeBackgroundOptions,
  QRCodeImageOptions,
  QRCodeEncodingOptions,
  QRCodeOptions,
  ExportQRCodeOptions,
  DownloadQRCodeOptions,
  UseQRCodeReturn,
  SafeImageResult,
  DotType,
  CornerDotType,
  CornerSquareType,
  FileExtension,
  GradientType,
  DrawType,
  ShapeType,
  ErrorCorrectionLevel,
  Mode,
  TypeNumber,
  Gradient,
} from './types/qrcode';
