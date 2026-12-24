# sample-barcode-vue 条码、艺术二维码与扫码自验展厅

> 专注于演示与自验 `@atengk/barcode-vue` 核心特性在真实工业与企业业务场景下的开箱使用、响应式交互与硬件协同闭环。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3015`
- **启动方式**：
  ```bash
  pnpm --filter sample-barcode-vue dev
  ```
- 启动后浏览器访问：`http://localhost:3015`（支持通过 URL Hash 直达指定看板，如 `http://localhost:3015/#/print-synergy-modal`）

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置离线自洽条码/二维码数据、真实二维码 Canvas 样本图、Web Audio 动态合成蜂鸣与脉冲模拟发生器，无需启动外部后端服务即可体验全部交互与跑通测试；
- **Local 真实网关模式**：复制 `.env.example` 为 `.env.local` 并修改 `VITE_API_BASE_URL`，重启开发服务即可直连真实业务网关（该文件已被 Git 忽略）。

---

## 3. 核心场景看板与交互路由表

| 场景分类                 | 场景看板组件 / 路由路径                                  | 核心可视化交互操作                                                                                        | 验证重点                                                                                     |
| :----------------------- | :------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **1. 一维条码与容错**    | `BarcodeBasicView.vue`<br>`#/barcode-basic`              | 切换 CODE128/EAN/UPC/ITF/MSI/Pharmacode/Codabar，体验校验位一键修复、双模渲染与异常输入拦截               | `validateBarcode`、`computeBarcodeCheckDigit`、残图清理与 `#error` 降级插槽                  |
| **2. 工业排版与防错**    | `BarcodeTypographyView.vue`<br>`#/barcode-typography`    | 切换 1-6-6/包装分段/4位分组/ISBN-13 模板、对齐与静区，导出 PNG/JPEG/SVG 并回显尺寸                        | `formatEan13`、`formatItf14`、`formatCode128Grouped`、`formatIsbn` 与 `exportBarcodeAsImage` |
| **3. 艺术二维码预设**    | `QRCodePresetsView.vue`<br>`#/qrcode-presets`            | 切换 6 大企业预设、方/圆构型、Retina DPR 适配与可选覆写开关，支持六联矩阵一键对比与无损导出               | `QR_CODE_PRESETS`、`useQRCode`、高分屏缩放适配与 SVG/PNG/JPEG 导出                           |
| **4. Logo 护栏与防污损** | `QRCodeLogoGuardView.vue`<br>`#/qrcode-logo-guard`       | 测试安全 SVG Logo、无 CORS 跨域图片与 `javascript:` 危险协议拦截，调节容错自动提升与保护圈比例            | `loadSafeImage` 协议白名单、`elevateErrorCorrectionLevel`、`clampLogoSize` 与 `#logo` 插槽   |
| **5. 摄像头扫码构型**    | `CameraScannerView.vue`<br>`#/camera-scanner`            | 按需启停摄像头、切换 2.8:1 狭长/1:1 方框模式、往返翻转前后镜头与离线脉冲模拟                              | `useCodeScanner`、`loadHtml5Qrcode` 动态懒加载、`flipCamera` 状态同步与无设备空安全降级      |
| **6. 图像解码与流水线**  | `ContinuousAndFilesView.vue`<br>`#/continuous-and-files` | 将真实渲染的样本二维码导出 PNG 后送入 `decodeFile` 解码，实测同码冷却拦截与异码放行、880Hz 蜂鸣           | `decodeFile` 异常 DOM 清理、滑窗去重逻辑与 Web Audio 原生蜂鸣反馈                            |
| **7. 物理扫码枪防污染**  | `HardwareScannerView.vue`<br>`#/hardware-scanner`        | 实时切换防污染守卫、阈值与冷却窗口，派发 12ms 扫码脉冲与 120ms 慢速打字对比靶向注入与表单保护             | `useHardwareScanner` 响应式 `MaybeRefOrGetter` 配置与 `vHardwareScannerReceiver` 动态启停    |
| **8. 扫码弹窗与套打**    | `PrintSynergyModalView.vue`<br>`#/print-synergy-modal`   | 打开支持 `Esc` 与 ARIA 语义的脱壳扫码弹窗入队，联动 `@atengk/print-vue` `v-print` 预览纯矢量 2 列标签套打 | `AtengCodeScannerModal` Teleport 隔离与 `<AtengQRCode type="svg" />` 矢量打印协同            |

---

## 4. 全真自动化回归命令

```bash
pnpm run format:check && \
pnpm --filter @atengk/barcode-vue --filter sample-barcode-vue typecheck && \
pnpm --filter @atengk/barcode-vue --filter sample-barcode-vue lint && \
pnpm --filter @atengk/barcode-vue --filter sample-barcode-vue test && \
pnpm --filter @atengk/barcode-vue --filter sample-barcode-vue build
```

> 详细原理机制、Props/Options 接口清单与生产边界，请参阅核心子包文档：[@atengk/barcode-vue README](../../packages/barcode-vue/README.md)。
