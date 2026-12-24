# @atengk/barcode-vue 条码、艺术二维码与动态扫码套件

> 面向现代 Web 应用、仓储物流（WMS/TMS）、零售收银、智能制造与标签单据套打的工业级条码、艺术二维码与动态扫码基础设施，纯 Vue 3 驱动，归属于四层洋葱拓扑之 L2 专用能力/领域扩展层，并提供零一维码与扫码依赖的轻量纯二维码子路径 `@atengk/barcode-vue/qrcode`。

---

## 0. 特性与公共 API 全景速查矩阵

| API 分类           | 导出符号 / 名称                                                                                                                    | 出口子路径       | 契约形态         | 核心职责与业务能力                                                                       | 源码位置                                                                                     |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :--------------- | :--------------- | :--------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **表现容器组件**   | `AtengBarcode`                                                                                                                     | `.`              | SFC 组件         | 一维条码表现容器，SVG/Canvas 双模渲染、前置校验防崩溃、文本分组排版与降级 `#error` 插槽  | [`src/components/AtengBarcode.vue`](./src/components/AtengBarcode.vue)                       |
| **表现容器组件**   | `AtengQRCode`                                                                                                                      | `.` / `./qrcode` | SFC 组件         | 艺术二维码容器，6 大企业主题预设、Logo 自动升阶、协议/CORS 守卫与 Retina DPR 自适应      | [`src/components/AtengQRCode.vue`](./src/components/AtengQRCode.vue)                         |
| **表现容器组件**   | `AtengCodeScanner`                                                                                                                 | `.`              | SFC 组件         | 摄像头与本地图像扫码容器，动态懒加载引擎、自适应取景框、拖拽/粘贴解码与蜂鸣震动反馈      | [`src/components/AtengCodeScanner.vue`](./src/components/AtengCodeScanner.vue)               |
| **表现容器组件**   | `AtengCodeScannerModal`                                                                                                            | `.`              | SFC 组件         | 轻量脱壳扫码弹窗，纯原生 CSS 变量 + Teleport，支持 `Esc` 关闭、焦点管理与扫码自愈关闭    | [`src/components/AtengCodeScannerModal.vue`](./src/components/AtengCodeScannerModal.vue)     |
| **无头状态机**     | `useBarcode`                                                                                                                       | `.`              | Composable       | 一维条码无头状态机，提供离线校验、SVG/Canvas 绘制调度、失效残图清理与数值防卫            | [`src/composables/useBarcode.ts`](./src/composables/useBarcode.ts)                           |
| **无头状态机**     | `useQRCode`                                                                                                                        | `.` / `./qrcode` | Composable       | 艺术二维码无头状态机，代际序号防异步竞态、`update(newOptions)` 增量合并与作用域自动清理  | [`src/composables/useQRCode.ts`](./src/composables/useQRCode.ts)                             |
| **无头状态机**     | `useCodeScanner`                                                                                                                   | `.`              | Composable       | 摄像头与文件解码无头状态机，启动竞态防御、后台自动暂停、`decodeFile` 异常 DOM 确定性清理 | [`src/composables/useCodeScanner.ts`](./src/composables/useCodeScanner.ts)                   |
| **无头状态机**     | `useHardwareScanner`                                                                                                               | `.`              | Composable       | 物理手持扫码枪无头监听器，支持 `MaybeRefOrGetter` 动态配置、脉冲聚类与表单防污染守卫     | [`src/composables/useHardwareScanner.ts`](./src/composables/useHardwareScanner.ts)           |
| **校验与计算工具** | `validateBarcode`                                                                                                                  | `.`              | Function         | 离线格式前置校验（EAN/UPC/ITF/MSI/CODE128/CODE39/Pharmacode/Codabar）                    | [`src/utils/validator.ts`](./src/utils/validator.ts)                                         |
| **校验与计算工具** | `computeBarcodeCheckDigit`                                                                                                         | `.`              | Function         | 计算 GS1 模 10 加权校验位（支持 `EAN13` / `EAN8` / `UPC` / `ITF14`）                     | [`src/utils/validator.ts`](./src/utils/validator.ts)                                         |
| **展示格式化管道** | `formatEan13`                                                                                                                      | `.`              | Function         | 将 EAN-13 格式化为标准 `1-6-6` 展示结构                                                  | [`src/utils/formatter.ts`](./src/utils/formatter.ts)                                         |
| **展示格式化管道** | `formatItf14`                                                                                                                      | `.`              | Function         | 将 ITF-14 外箱码格式化为 `1-2-5-5-1` 展示结构                                            | [`src/utils/formatter.ts`](./src/utils/formatter.ts)                                         |
| **展示格式化管道** | `formatCode128Grouped`                                                                                                             | `.`              | Function         | 将通用一维码按指定步长分块加空格展示                                                     | [`src/utils/formatter.ts`](./src/utils/formatter.ts)                                         |
| **展示格式化管道** | `formatIsbn`                                                                                                                       | `.`              | Function         | 将 13 位图书条码格式化为标准 `ISBN-13` 结构                                              | [`src/utils/formatter.ts`](./src/utils/formatter.ts)                                         |
| **预设与安全守卫** | `QR_CODE_PRESETS` / `resolveQRCodePreset`                                                                                          | `.` / `./qrcode` | Const / Fn       | 六大企业级预设字典与深拷贝合并管道（内置原型链危险键拦截）                               | [`src/constants/presets.ts`](./src/constants/presets.ts)                                     |
| **预设与安全守卫** | `elevateErrorCorrectionLevel`                                                                                                      | `.` / `./qrcode` | Function         | 含 Logo 时将容错等级由 `L`/`M` 自动保底提升至 `Q`（非法值兜底防越界）                    | [`src/utils/corsGuard.ts`](./src/utils/corsGuard.ts)                                         |
| **预设与安全守卫** | `clampLogoSize`                                                                                                                    | `.` / `./qrcode` | Function         | 限制 Logo 比例在安全区间（默认 `0.25`，上限 `0.30`，防御 `NaN`/`Infinity`）              | [`src/utils/corsGuard.ts`](./src/utils/corsGuard.ts)                                         |
| **预设与安全守卫** | `loadSafeImage`                                                                                                                    | `.` / `./qrcode` | Function         | 图片协议白名单、恶意 SVG 嗅探、加载超时保护与 CORS 跨域预检                              | [`src/utils/corsGuard.ts`](./src/utils/corsGuard.ts)                                         |
| **图像导出工具链** | `exportBarcodeAsImage` / `downloadBarcodeImage`                                                                                    | `.`              | Function         | 一维条码导出为 PNG/JPEG/SVG/Blob 及安全文件名下载（延迟回收临时 Blob URL）               | [`src/utils/export.ts`](./src/utils/export.ts)                                               |
| **图像导出工具链** | `exportQRCodeAsImage` / `downloadQRCodeImage`                                                                                      | `.` / `./qrcode` | Function         | 二维码导出为 PNG/JPEG/SVG/Blob 及安全文件名下载（参数越界钳制与句柄清理）                | [`src/utils/exportQRCode.ts`](./src/utils/exportQRCode.ts)                                   |
| **引擎加载与构型** | `loadHtml5Qrcode` / `resolveFormatsForScanMode` / `resolveAdaptiveQrBox`                                                           | `.`              | Function         | 按需懒加载 `html5-qrcode`（失败清缓存支持重试）、算法集收敛与最小 50px 取景框计算        | [`src/utils/scannerLoader.ts`](./src/utils/scannerLoader.ts)                                 |
| **引擎测试桩**     | `setScannerEngineMock` / `resetScannerEngineMock`                                                                                  | `.`              | Function         | 供离线 Vitest 单测注入/还原模拟扫码引擎                                                  | [`src/utils/scannerLoader.ts`](./src/utils/scannerLoader.ts)                                 |
| **原生音震反馈**   | `playScanBeep` / `triggerVibrate` / `playSuccessFeedback`                                                                          | `.`              | Function         | 纯 Web Audio 动态合成 880Hz 蜂鸣（参数钳制）与设备震动回馈                               | [`src/utils/audioFeedback.ts`](./src/utils/audioFeedback.ts)                                 |
| **音震测试桩**     | `setAudioContextMock` / `resetAudioContextMock`                                                                                    | `.`              | Function         | 供离线 Vitest 单测注入/还原模拟 `AudioContext`                                           | [`src/utils/audioFeedback.ts`](./src/utils/audioFeedback.ts)                                 |
| **靶向接收指令**   | `vHardwareScannerReceiver`                                                                                                         | `.`              | Directive        | 支持布尔值动态启停的物理扫码枪定向接收指令，自动剔除失效断连节点                         | [`src/directives/vHardwareScannerReceiver.ts`](./src/directives/vHardwareScannerReceiver.ts) |
| **靶向辅助门面**   | `registerReceiver` / `unregisterReceiver` / `isReceiverElement` / `dispatchCodeToReceivers`                                        | `.`              | Function         | 管理靶向输入框集合并派发原生 `input` / `change` 事件                                     | [`src/directives/vHardwareScannerReceiver.ts`](./src/directives/vHardwareScannerReceiver.ts) |
| **核心类型契约**   | `BarcodeFormat` / `BarcodeRenderOptions` / `BarcodeValidationResult` / `BarcodeExportFormat`                                       | `.`              | Type / Interface | 一维条码格式、渲染配置、校验结果与导出类型联合                                           | [`src/types.ts`](./src/types.ts)                                                             |
| **核心类型契约**   | `QRCodePreset` / `QRCodeOptions` / `ExportQRCodeOptions` / `SafeImageResult`                                                       | `.` / `./qrcode` | Type / Interface | 艺术二维码预设、配置、导出与安全加载结果契约                                             | [`src/types/qrcode.ts`](./src/types/qrcode.ts)                                               |
| **核心类型契约**   | `ScanMode` / `ScannerInteractionMode` / `ScanResult` / `StartScanOptions` / `AtengCodeScannerProps` / `AtengCodeScannerModalProps` | `.`              | Type / Interface | 摄像头扫码与脱壳弹窗强类型契约                                                           | [`src/types/scanner.ts`](./src/types/scanner.ts)                                             |
| **核心类型契约**   | `HardwareScannerOptions` / `UseHardwareScannerReturn` / `HardwareScannerReceiverDirective`                                         | `.`              | Type / Interface | 物理扫码枪无头配置、返回值与指令契约                                                     | [`src/types/hardware.ts`](./src/types/hardware.ts)                                           |

---

## 1. 模块定位与 pnpm 坐标

- **包名与子路径出口**：`@atengk/barcode-vue`（全量出口 `.`）、`@atengk/barcode-vue/qrcode`（轻量纯二维码出口，剥离 `jsbarcode` 与 `html5-qrcode`）、`@atengk/barcode-vue/style.css`（双模 Design Tokens 样式）。
- **构建基线**：Vue `>=3.5.0`，TypeScript `^5.6.3`（Strict Mode），Vite `6.x` 库模式双模输出 ESM + CJS + DTS。
- **拓扑层级**：**L2 专用能力/领域扩展层**，向下依赖 `@atengk/core` 与 `@atengk/vue`，严禁逆向依赖 `@atengk/element-plus`。
- **安装命令**：

```bash
# 全量使用（含一维条码与摄像头扫码）
pnpm add @atengk/barcode-vue jsbarcode html5-qrcode

# 仅使用纯二维码子路径 @atengk/barcode-vue/qrcode（零额外 peer 依赖）
pnpm add @atengk/barcode-vue
```

- **Peer Dependencies 契约**（与 `package.json` 一致）：

```json
{
  "peerDependencies": {
    "html5-qrcode": "^2.3.8",
    "jsbarcode": "^3.11.6",
    "vue": ">=3.5.0"
  },
  "peerDependenciesMeta": {
    "html5-qrcode": { "optional": true },
    "jsbarcode": { "optional": true }
  }
}
```

---

## 2. 核心架构与设计不变量

```mermaid
flowchart TD
    subgraph L3["L3 业务应用与展厅 (sample-barcode-vue)"]
        APP["WMS 出入库 / 商品零售 / 标签套打看板"]
    end

    subgraph L2["L2 领域扩展层 (@atengk/barcode-vue)"]
        BAR["AtengBarcode + useBarcode"]
        QR["AtengQRCode + useQRCode (./qrcode)"]
        SCAN["AtengCodeScanner + useCodeScanner"]
        MODAL["AtengCodeScannerModal (Teleport + Esc)"]
        HW["useHardwareScanner + vHardwareScannerReceiver"]
    end

    subgraph Drivers["底层渲染与硬件驱动"]
        JSB["jsbarcode (optional peer)"]
        QRS["qr-code-styling (builtin)"]
        H5Q["html5-qrcode (动态 import 懒加载)"]
        WAUDIO["Web Audio API (880Hz 原生合成)"]
    end

    APP --> L2
    BAR --> JSB
    QR --> QRS
    SCAN --> H5Q
    SCAN --> WAUDIO
    MODAL --> SCAN
    HW --> WAUDIO
```

### 核心设计不变量

1. **前置离线防崩溃与残图清理**：一维条码渲染前经 `validateBarcode()` 拦截空值、非字符串、越界字符及错误校验位，并在失败时清理 SVG/Canvas 旧图，杜绝“旧有效条码残留 + 新报错状态”并存。
2. **协议白名单、超时防挂起与 Canvas 防污损**：`loadSafeImage()` 强制拒绝 `javascript:`、`vbscript:`、非图片 `data:` 及包含 `<script>`/`on*=` 的 SVG DataURL；远程图片预检带 `crossOrigin="anonymous"` 与 `8000ms` 超时保护。
3. **异步竞态代际丢弃**：`useQRCode` 与 `useCodeScanner` 均通过递增代际序号与卸载标志丢弃过期异步回调，杜绝先发后至覆盖状态或卸载后仍开启摄像头灯。
4. **物理介质高对比静区保护**：在暗黑模式下组件遮罩与弹窗自动切换深色 Tokens，而条码/二维码物理画布默认维持白底静区 `--at-qrcode-surface` / `--at-barcode-surface`，确保真机扫码枪高识别率。
5. **确定性资源释放**：临时离线 `decodeFile` 容器置于 `finally` 清理；导出下载的 `Blob URL` 延迟 `100ms` 回收；事件监听、脉冲高亮定时器与 `visibilitychange` 句柄在卸载时 100% 释放。

---

## 3. 一维条码生成、校验与排版管道

### 3.1 契约类型与核心 Props

```ts
export type BarcodeFormat =
  | 'CODE128'
  | 'CODE128A'
  | 'CODE128B'
  | 'CODE128C'
  | 'EAN13'
  | 'EAN8'
  | 'EAN5'
  | 'EAN2'
  | 'UPC'
  | 'UPCE'
  | 'CODE39'
  | 'ITF14'
  | 'ITF'
  | 'MSI'
  | 'MSI10'
  | 'MSI11'
  | 'MSI1010'
  | 'MSI1110'
  | 'pharmacode'
  | 'codabar';

export type BarcodeExportFormat = 'png' | 'jpeg' | 'svg' | 'blob';

export interface BarcodeExportOptions {
  /** 导出图片背景填充色，默认 '#ffffff' */
  background?: string;
  /** 缩放倍率（钳制至 [0.5, 8]），默认 DPR 或 2 */
  scale?: number;
  /** JPEG 质量（钳制至 [0.1, 1]），默认 0.95 */
  quality?: number;
  /** 默认下载文件名（不含扩展名），默认 'barcode' */
  fileName?: string;
}
```

### 3.2 离线防崩溃、GS1 校验位修正与分组导出实战

```vue
<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  AtengBarcode,
  computeBarcodeCheckDigit,
  formatEan13,
  type BarcodeFormat,
} from '@atengk/barcode-vue';

const barcodeRef = ref<InstanceType<typeof AtengBarcode> | null>(null);
const codeValue = ref('6901234567892');
const codeFormat = ref<BarcodeFormat>('EAN13');

const suggestedFixed = computed(() => {
  const digit = computeBarcodeCheckDigit(codeValue.value, 'EAN13');
  return digit === null ? null : `${codeValue.value.slice(0, 12)}${digit}`;
});

const exportPng = async () => {
  await barcodeRef.value?.download('png', 'ean13-label');
};
</script>

<template>
  <AtengBarcode
    ref="barcodeRef"
    :value="codeValue"
    :format="codeFormat"
    render-type="svg"
    :width="2"
    :height="90"
    :margin="12"
    :format-text="formatEan13"
  >
    <template #error="{ message, value }">
      <div role="alert">
        格式拦截：{{ message }}（输入：{{ value }}，建议：{{ suggestedFixed }}）
      </div>
    </template>
  </AtengBarcode>
  <button type="button" @click="exportPng">下载 PNG</button>
</template>
```

### 3.3 机制与边界说明

- `AtengBarcode` 暴露 `#error="{ message, value }"` 作用域插槽与 `rendered` / `error` 事件，并通过 `defineExpose` 暴露 `render`、`isValid`、`errorMessage`、`getElement`、`exportAsImage`、`download`。
- `exportBarcodeAsImage(target, format, options)` 返回 `Promise<string | Blob>`；`downloadBarcodeImage` 会自动清洗非法路径字符并延迟 `100ms` 释放临时 `Blob URL`。
- 组件内置 `onActivated` 钩子，配合 `<KeepAlive>` 往返切换后可自动重绘恢复。

---

## 4. 艺术二维码、企业预设与 Logo 安全护栏

### 4.1 契约类型与核心 Props

```ts
export type QRCodePreset =
  'standard' | 'industrial' | 'tech-blue' | 'elegant-dots' | 'classy' | 'minimal-fluid';

export interface AtengQRCodeProps {
  /** 二维码内容字符串 */
  value: string;
  /** 企业级主题预设，默认 'standard' */
  preset?: QRCodePreset;
  /** 渲染内核：'canvas'（默认）或 'svg' */
  type?: 'canvas' | 'svg';
  /** 逻辑宽度（px），默认 200 */
  width?: number;
  /** 逻辑高度（px），默认 200 */
  height?: number;
  /** 外边距，默认 0 */
  margin?: number;
  /** 构型：'square'（默认）或 'circle' */
  shape?: 'square' | 'circle';
  /** 高分屏 DPR 自适应（上限 4x），默认 true */
  autoDpr?: boolean;
  /** 中心 Logo 地址（与 logo 等价） */
  image?: string;
  logo?: string;
  /** 含 Logo 时是否自动将 L/M 容错提升至 Q，默认 true */
  autoElevateErrorCorrection?: boolean;
  /** Logo 保护边距（px），默认 4 */
  logoMargin?: number;
  /** Logo 占比（最大钳制至 0.30），默认 0.25 */
  logoSize?: number;
}
```

### 4.2 轻量纯二维码子路径与安全 Logo 实战

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengQRCode, type QRCodePreset } from '@atengk/barcode-vue/qrcode';

const qrRef = ref<InstanceType<typeof AtengQRCode> | null>(null);
const preset = ref<QRCodePreset>('tech-blue');
const logoUrl = ref(
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%232563eb"/></svg>',
);

const handleLogoError = (err: Error) => {
  console.warn('安全守卫已拦截异常 Logo:', err.message);
};

const handleDownload = async () => {
  await qrRef.value?.download({ filename: 'sku-qrcode', format: 'png' });
};
</script>

<template>
  <AtengQRCode
    ref="qrRef"
    value="https://github.com/atengk/ateng-ui"
    :preset="preset"
    type="canvas"
    :width="220"
    :height="220"
    :margin="4"
    :logo="logoUrl"
    :logo-size="0.24"
    :qr-options="{ errorCorrectionLevel: 'L' }"
    @logo-error="handleLogoError"
  />
  <button type="button" @click="handleDownload">导出 PNG</button>
</template>
```

### 4.3 机制与边界说明

- `resolveQRCodePreset()` 通过 `Object.hasOwn` 查表并在深度合并中跳过 `__proto__`、`constructor`、`prototype`，杜绝原型链污染。
- `useQRCode` 的 `update(newOptions)` 支持增量覆写配置并即时重绘；若后续清空 `logo`，显式清空底层 `image` 防止旧图残留。
- `type` 在 `canvas` 与 `svg` 间动态切换时自动重建实例，避免双节点并存。

---

## 5. 摄像头扫码、本地解码与脱壳弹窗

### 5.1 契约类型与核心 Props

```ts
export type ScanMode = 'qr-code' | 'barcode' | 'all';
export type ScannerFacingMode = 'environment' | 'user';
export type ScannerInteractionMode = 'single' | 'continuous';

export interface ScanResult {
  text: string;
  format?: string;
  rawResult?: unknown;
}

export interface AtengCodeScannerModalProps {
  /** 显隐状态（支持 v-model），默认 false */
  modelValue?: boolean;
  /** 标题文案，默认 '扫码识别' */
  title?: string;
  /** 识别模式，默认 'all' */
  scanMode?: ScanMode;
  /** 交互模式，默认 'single' */
  interactionMode?: ScannerInteractionMode;
  /** 扫码成功后是否自动关闭，默认 true */
  autoCloseOnSuccess?: boolean;
  /** Teleport 挂载目标，默认 'body' */
  teleportTo?: string | HTMLElement;
  /** 是否允许点击遮罩关闭，默认 true */
  closeOnClickModal?: boolean;
  /** 是否允许按下 Esc 关闭，默认 true */
  closeOnPressEscape?: boolean;
  /** 最大宽度，默认 '540px' */
  width?: string | number;
  /** 弹窗打开后是否自动启动摄像头，默认 true */
  autoStart?: boolean;
}
```

### 5.2 按需启动摄像头、离线解码与脱壳弹窗实战

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengCodeScanner, AtengCodeScannerModal, type ScanResult } from '@atengk/barcode-vue';

const scannerRef = ref<InstanceType<typeof AtengCodeScanner> | null>(null);
const modalOpen = ref(false);
const lastCode = ref('');

const onScan = (result: ScanResult) => {
  lastCode.value = `${result.format ?? 'UNKNOWN'}: ${result.text}`;
};
</script>

<template>
  <AtengCodeScanner
    ref="scannerRef"
    scan-mode="barcode"
    interaction-mode="continuous"
    :duplicate-interval-ms="1500"
    :auto-start="false"
    @scan="onScan"
  />
  <button type="button" @click="scannerRef?.start()">启动采集</button>
  <button type="button" @click="scannerRef?.flipCamera()">翻转镜头</button>
  <button type="button" @click="modalOpen = true">打开扫码弹窗</button>

  <AtengCodeScannerModal
    v-model="modalOpen"
    title="仓储物料扫码登记"
    scan-mode="all"
    auto-close-on-success
    @scan="onScan"
  />
</template>
```

### 5.3 机制与边界说明

- `AtengCodeScanner` 通过内部 `activeFacingMode` 跟踪前后摄朝向，连续调用 `flipCamera()` 可在 `'environment'` 与 `'user'` 间真实往返切换；拖拽使用 `dragDepth` 计数防止经过子元素闪烁。
- `useCodeScanner.decodeFile()` 在 `finally` 中确定性清理临时离线实例与隐藏 DOM 容器；`start()` 在异步等待期间若被取消或卸载会立即停轨释放。
- `AtengCodeScannerModal` 使用 Vue 3.5 `useId()` 生成唯一 `aria-labelledby`，补齐 `role="dialog"`、`aria-modal="true"`、`Esc` 关闭、焦点归还与 `overscroll-behavior: contain` 滚动防穿透。

---

## 6. 手持物理扫码枪与表单防污染守卫

### 6.1 契约接口

```ts
export interface HardwareScannerOptions {
  /** 连续击键最大间隔判定阈值 (ms)，默认 30 */
  maxIntervalMs?: number;
  /** 条码结束判定按键数组，默认 ['Enter', 'Tab'] */
  endKeys?: string[];
  /** 有效条码最短字符长度，默认 3 */
  minLength?: number;
  /** 是否开启表单防污染守卫，默认 true */
  preventInputPollution?: boolean;
  /** 监听目标元素，默认 window */
  target?: HTMLElement | Window;
  /** 蜂鸣与震动反馈，默认 true */
  beepFeedback?: boolean;
  vibrateFeedback?: boolean;
  /** 同码冷却去重窗口 (ms)，默认 1000 */
  duplicateIntervalMs?: number;
  prefix?: string | RegExp;
  suffix?: string | RegExp;
  onScan?: (code: string) => void;
}
```

### 6.2 响应式配置与靶向指令实战

```vue
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useHardwareScanner, vHardwareScannerReceiver } from '@atengk/barcode-vue';

const guardEnabled = ref(true);
const targetBarcode = ref('');

const scannerOpts = computed(() => ({
  maxIntervalMs: 30,
  preventInputPollution: guardEnabled.value,
  onScan: (code: string) => {
    targetBarcode.value = code;
  },
}));

const { isListening, totalScannedCount } = useHardwareScanner(scannerOpts);
</script>

<template>
  <p>监听态：{{ isListening }}，累计：{{ totalScannedCount }}</p>
  <input type="text" placeholder="普通备注框（受防污染保护）" />
  <input v-model="targetBarcode" v-hardware-scanner-receiver="true" placeholder="扫码专用靶向框" />
</template>
```

### 6.3 机制与边界说明

- `useHardwareScanner` 入参支持 `MaybeRefOrGetter<HardwareScannerOptions | undefined>`，内部通过 `toValue()` 实时读取最新开关与阈值。
- 结束键 `Enter`/`Tab` 判定增加尾键时延检验（`interval <= Math.max(maxInterval * 2, 60)`），防止人类高速打字后停顿很久再按回车被误判。
- `vHardwareScannerReceiver` 支持传入布尔值动态注册/注销，派发前自动跳过并清理已分离（`!input.isConnected`）或只读/禁用节点。

---

## 7. 生产环境避坑与生命周期/性能治理指南

1. **打印场景优先使用 SVG 矢量**：与 `@atengk/print-vue` 协同套打时，请同时为 `<AtengBarcode render-type="svg" />` 与 `<AtengQRCode type="svg" :width="54" :height="54" />` 指定矢量形态，避免位图在热敏头下发虚拒读。
2. **暗黑模式静区对比度**：暗黑界面下请保持条码/二维码载体处于白底静区（`--at-barcode-surface` / `--at-qrcode-surface`），切勿将深色码点直接压在深色背景上。
3. **雪花 Long ID 使用 `string` 传输**：16 位以上长整型 ID 务必保持字符串传递，防止 JS 浮点精度截断。
4. **按需激活摄像头**：多 Tab 或表单页建议设置 `:auto-start="false"` 并结合 `<el-tab-pane lazy>`，避免页面初始化即抢占摄像头权限。
5. **大图离屏解码预缩放**：调用 `decodeFile` 解码手机高像素原图前建议先压缩长边至 `1200px` 左右，降低解码耗时与内存峰值。

---

## 8. 完整 CSS Design Tokens 速查清单

| 变量名                                                  | 亮色默认值                  | 暗色默认值                  | 用途说明                   |
| :------------------------------------------------------ | :-------------------------- | :-------------------------- | :------------------------- |
| `--at-barcode-bg`                                       | `transparent`               | 继承                        | 一维条码容器背景           |
| `--at-barcode-line-color`                               | `#000000`                   | 继承                        | 一维条码默认前景色         |
| `--at-barcode-surface`                                  | `#ffffff`                   | 继承                        | 一维条码静区衬底色         |
| `--at-barcode-error-bg` / `-border` / `-color`          | 柔红浅底 / 边框 / `#dc2626` | 暗红半透 / 边框 / `#fca5a5` | 校验失败降级提示配色       |
| `--at-qrcode-surface` / `--at-qrcode-bg`                | `#ffffff`                   | `#ffffff`                   | 二维码高对比白底静区       |
| `--at-qrcode-border-color`                              | `#e2e8f0`                   | `#334155`                   | 二维码外框边界色           |
| `--at-qrcode-overlay-bg`                                | `rgba(255, 255, 255, 0.88)` | `rgba(15, 23, 42, 0.88)`    | 加载/错误遮罩层背景        |
| `--at-qrcode-text-color` / `-extra-color`               | `#475569` / `#1e293b`       | `#cbd5e1` / `#e2e8f0`       | 加载文案与附加插槽文字色   |
| `--at-qrcode-error-color`                               | `#dc2626`                   | `#fca5a5`                   | 二维码渲染异常文字色       |
| `--at-qrcode-badge-bg` / `-radius`                      | `#ffffff` / `6px`           | `#0f172a` / `6px`           | 中心徽章底色与圆角         |
| `--at-code-scanner-bg` / `-radius`                      | `#0f172a` / `8px`           | 继承                        | 取景器底色与圆角           |
| `--at-code-scanner-laser-color` / `-corner-color`       | `#10b981`                   | 继承                        | 激光扫描线与定位角标高亮色 |
| `--at-code-scanner-overlay` / `-toolbar-bg`             | 深蓝半透                    | 继承                        | 遮罩与底部悬浮工具栏底色   |
| `--at-code-scanner-modal-zindex`                        | `2000`                      | 继承                        | 脱壳扫码弹窗层级           |
| `--at-code-scanner-modal-mask`                          | `rgba(15, 23, 42, 0.65)`    | `rgba(2, 6, 23, 0.78)`      | 弹窗遮罩背景               |
| `--at-code-scanner-modal-bg` / `-header-bg` / `-border` | 白 / 浅灰 / `#e2e8f0`       | `#111827` / 半透白 / 半透白 | 弹窗卡片、顶栏与描边       |
| `--at-code-scanner-modal-title-color` / `-close-color`  | `#0f172a` / `#64748b`       | `#f3f4f6` / `#9ca3af`       | 弹窗标题与关闭按钮图标色   |
