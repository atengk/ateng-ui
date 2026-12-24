# @atengk/print-vue 企业级打印调度与单据排版扩展套件

> 面向现代 Web 应用与企业级系统的高保真单据排版、多驱动静默打印调度、长表格分页防撕裂、批量并发队列、安全沙箱净化与 C-Lodop 硬件直连基础设施，归属于系统四层洋葱拓扑之 **L2 专用能力/领域扩展层 (Extension Layer)**。遵循“纯 Vue 3 驱动、SPI 插件化可替换驱动、零具体 UI 依赖、明暗双模 Design Tokens 隔离与确定性生命周期治理”设计哲学，开箱提供物理纸张排版容器、毫米网格标尺、4 大企业高频单据预设、矢量电子印章、预印套打校准器以及 HTML/CSS/URL 安全净化管道。

---

## 0. 特性与公共 API 全景速查矩阵

| 特性分类       | 特性名称             | 核心门面 / 组件 / Hook / 工具 | 关键参数 / Props / Options                                                        | 核心行为与业务价值说明                                                                                             | 锚定验证源头 (*Test / Sample)                                                                                                                          |
| :------------- | :------------------- | :---------------------------- | :-------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **排版容器**   | 物理单据排版容器     | `<AtengPrintSheet />`         | `preset, width, height, orientation, padding, scale, showShadow, autoPaginate`    | 绑定 ISO 纸张（A4/A5/热敏卷纸/连续针式），支持毫米微调偏移、`ResizeObserver` 与 `onActivated` 唤醒重算分页         | [AtengPrintSheet.test.ts](./test/AtengPrintSheet.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)     |
| **排版容器**   | 物理毫米网格标尺     | `<AtengPrintRuler />`         | `width, height, scale, rulerThickness, showCrosshair, gridLines`                  | 1:1 毫米刻度可视化，实时捕获鼠标坐标十字准星与 10mm 辅助网格，工作台色阶跟随暗黑模式自动切换                       | [AtengPrintRuler.test.ts](./test/AtengPrintRuler.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)     |
| **排版容器**   | 声明式强制分页符     | `<AtengPrintBreak />`         | 无入参（`aria-hidden="true"`）                                                    | 声明式断页占位符，编译为 CSS `break-after: page`，在多联存根或多页单据中强制硬换页                                 | [AtengPrintBreak.test.ts](./test/AtengPrintBreak.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)     |
| **单据预设**   | 销售物资结算发票     | `<AtengInvoiceSheet />`       | `title, orderNo, date, customer, seller, items, remarks, showSeal`                | 规范出库与销售结算凭证，支持数值容错、自动计算人民币大写金额与电子印章叠加                                         | [presets.test.ts](./test/presets.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)                     |
| **单据预设**   | 商业热敏连续小票     | `<AtengReceiptSheet />`       | `widthPreset: 'receipt-58' \| 'receipt-80', storeName, items, discount, barcode`  | 58mm/80mm 热敏收银排版，支持品名流水、优惠立减、支付方式、取餐编号与锯齿撕纸线                                     | [presets.test.ts](./test/presets.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)                     |
| **单据预设**   | 快递物流电子面单     | `<AtengWaybillSheet />`       | `expressName, trackingNo, routingCode, packageHub, sender, receiver, codAmount`   | 标准快递面单排版，大字三段码分拣标识、条码扫码区、收寄件人网格与运费/代收信息                                      | [presets.test.ts](./test/presets.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)                     |
| **单据预设**   | 仓储物料货架标签     | `<AtengLabelSheet />`         | `materialName, materialCode, spec, batchNo, location, qrValue, sizePreset`        | 紧凑型热敏物料标签（`small` 40×30 / `medium` 60×40 / `large` 80×50mm），语义化二维码标定块                         | [presets.test.ts](./test/presets.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)                     |
| **格式工具**   | 人民币大写金额转换   | `digitUppercase(n)`           | `n: number \| string -> string`                                                   | 按“分”整数统一四舍五入（修复 `12.999` 进位为“壹拾叁元整”），防御 `NaN`/`Infinity` 非法入参，零依赖                 | [enhancements.test.ts](./test/enhancements.test.ts) / [StandardSheetsView.vue](../../apps/sample-print-vue/src/views/StandardSheetsView.vue)           |
| **安全工具**   | 打印沙箱净化工具集   | `escapeHtml` / `isSafeUrl`    | `sanitizeStyleText`, `sanitizePrintHtml`                                          | 拦截 `</style>` 闭合逃逸、`<script>`/`<iframe>`/`on*=` 事件注入与 `javascript:`/`vbscript:` 危险协议               | [enhancements.test.ts](./test/enhancements.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)                 |
| **走纸校准**   | 矢量防伪电子印章     | `<AtengPrintSeal />`          | `type: 'svg' \| 'image', src, company, title, code, size, color, rotate, opacity` | SVG 环形文字与图片双模，采用 Vue 3.5 `useId()` 防多实例 ID 冲突，`image` 模式校验 `isSafeUrl(src, true)`           | [enhancements.test.ts](./test/enhancements.test.ts) / [LodopTerminalView.vue](../../apps/sample-print-vue/src/views/LodopTerminalView.vue)             |
| **走纸校准**   | 预印套打走纸校准器   | `<AtengPrintCalibrator />`    | `printerName, v-model:offsetX, v-model:offsetY, step, min, max, autoSave`         | 按打印机隔离持久化偏移量，恢复时执行 `Number.isFinite` 与 `[min, max]` 钳制，控制面板跟随暗黑模式                  | [enhancements.test.ts](./test/enhancements.test.ts) / [LodopTerminalView.vue](../../apps/sample-print-vue/src/views/LodopTerminalView.vue)             |
| **无头状态机** | 统一打印编排门面     | `usePrint(defaultOptions?)`   | `-> { isPrinting, error, queueStatus, batchProgress, print, exportPdf, ... }`     | 统一调度无头 iframe、按需懒加载 PDF/Lodop 驱动与并发队列；导出 `pauseBatch`/`resumeBatch`/`cancelBatch`            | [usePrint.test.ts](./test/usePrint.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)                         |
| **无头状态机** | C-Lodop 硬件状态机   | `useLodop(driverOptions?)`    | `-> { isServiceAvailable, isDetecting, printers, channelBindings, ... }`          | 端口探针嗅探、打印机枚举、业务通道绑定/解绑与 `printWithChannel` 路由打印及离线自动降级                            | [useLodop.test.ts](./test/useLodop.test.ts) / [LodopTerminalView.vue](../../apps/sample-print-vue/src/views/LodopTerminalView.vue)                     |
| **声明式指令** | 一键极速打印指令     | `v-print`                     | `v-print="string \| HTMLElement \| (PrintOptions & { target? })"`                 | 支持动态 `updated` 热更新绑定参数，卸载 `unmounted` 时确定性移除点击监听与挂载引用                                 | [enhancements.test.ts](./test/enhancements.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)                 |
| **声明式指令** | 行块防截断保护指令   | `v-print-no-split`            | 无入参                                                                            | 为表格行 `tr` 或签字/汇总块标记 `data-print-no-split="true"` 与 `break-inside: avoid`，防止跨页拦腰截断            | [vPrintNoSplit.test.ts](./test/vPrintNoSplit.test.ts) / [PaginationView.vue](../../apps/sample-print-vue/src/views/PaginationView.vue)                 |
| **驱动引擎**   | 无头 iframe 静默驱动 | `BrowserIframeDriver`         | `print(target, options?)`                                                         | `taskName` 转义、HTML 目标净化、`<select>` 选中态 `selected` 同步、`finally` 回收资源与兜底定时器及 `onafterprint` | [enhancements.test.ts](./test/enhancements.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)                 |
| **驱动引擎**   | PDF 光栅化导出驱动   | `PdfExportDriver`             | `exportPdf(target, options?)`（独立子路径 `@atengk/print-vue/pdf`）               | 按需动态加载 `jspdf` 与 `html2canvas`，逐页切片合成 PDF 并主动清零离屏 Canvas 显存                                 | [PdfExportDriver.test.ts](./test/PdfExportDriver.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)           |
| **驱动引擎**   | C-Lodop 硬件驱动     | `LodopDriver`                 | `print(target, options?)`（独立子路径 `@atengk/print-vue/lodop`）                 | 探测 `8443/8000/18000` 端口并在 `finally` 回收超时定时器，支持连续打孔纸走纸协议与离线平滑降级                     | [enhancements.test.ts](./test/enhancements.test.ts) / [LodopTerminalView.vue](../../apps/sample-print-vue/src/views/LodopTerminalView.vue)             |
| **底层核心**   | 样式保真抓取器       | `StyleHarvester`              | `StyleHarvester.harvest(options?)`                                                | 克隆宿主 `<style>` 与 `<link rel="stylesheet">`，对 `extraCss` 执行 `escapeHtml`/`isSafeUrl`/`sanitizeStyleText`   | [enhancements.test.ts](./test/enhancements.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)                 |
| **底层核心**   | 动态长表格分页引擎   | `PaginationEngine`            | `PaginationEngine.paginate(container, options)`                                   | 物理高度度量切片，续页自动复制 `colgroup` 与 `thead`，并将 `tfoot` 汇总行保留在表格最后所在页末尾                  | [enhancements.test.ts](./test/enhancements.test.ts) / [PaginationView.vue](../../apps/sample-print-vue/src/views/PaginationView.vue)                   |
| **底层核心**   | 批量并发限流调度器   | `PrintQueueCoordinator`       | `printBatch(items, renderFn, options?)`                                           | 工作协程池受控并发限流、暂停/恢复/取消、错误隔离与精确进度百分比回调                                               | [PrintQueueCoordinator.test.ts](./test/PrintQueueCoordinator.test.ts) / [BatchQueueView.vue](../../apps/sample-print-vue/src/views/BatchQueueView.vue) |
| **底层核心**   | 硬件打印机管理器     | `PrinterManager`              | `getPrinters(), bindChannel(), unbindChannel(), loadPreferences()`                | 枚举设备保底返回 `[]`，拦截 `__proto__`/`constructor`/`prototype` 危险键与非对象数组输入                           | [enhancements.test.ts](./test/enhancements.test.ts) / [LodopTerminalView.vue](../../apps/sample-print-vue/src/views/LodopTerminalView.vue)             |
| **异常体系**   | 打印异常与因果链     | `PrintException`              | `message, code: PrintErrorCode, context?, cause?`                                 | 携带错误码枚举、目标/驱动上下文与原始 `cause` 异常链，与 UI 弹窗彻底解耦                                           | [PrintException.test.ts](./test/PrintException.test.ts) / [DriverDebugView.vue](../../apps/sample-print-vue/src/views/DriverDebugView.vue)             |
| **插件安装**   | Vue 插件注册器       | `install(app)`                | `app: App`                                                                        | 显式注册全量 9 个组件与 `v-print`、`v-print-no-split` 指令，顶层零全局自注册副作用                                 | [presets.test.ts](./test/presets.test.ts) / [main.ts](../../apps/sample-print-vue/src/main.ts)                                                         |

---

## 1. 模块定位与 pnpm 坐标

`@atengk/print-vue` 归属于 `ateng-ui` 基础设施套件的 **L2 专用能力/领域扩展层 (Extension Layer)**，专注于企业级多驱动静默打印调度与精准单据排版。

- **npm 坐标**：`@atengk/print-vue`（独立子路径 `@atengk/print-vue/pdf`、`@atengk/print-vue/lodop` 与样式入口 `@atengk/print-vue/style.css`）
- **源码工程**：`packages/print-vue`
- **自验展厅**：`apps/sample-print-vue`（端口 `3014`）
- **拓扑依赖**：依赖 `@atengk/core` (L0) 与 `@atengk/vue` (L1)，严格与具体 UI 表现库解耦；Element Plus 仅在 `apps/sample-print-vue` 消费；
- **peerDependencies 契约**：要求 `vue: ^3.5.0`。

### 安装依赖

```bash
pnpm add @atengk/print-vue @atengk/core @atengk/vue vue
```

---

## 2. 核心架构与设计不变量

### 2.1 四层洋葱拓扑位置

```mermaid
flowchart TD
    subgraph L3["L3 表现与高阶组件层 (UI & Suite Layer)"]
        EP["@atengk/element-plus (业务页面 / Admin 后台)"]
        SAMPLE["sample-print-vue (1:1 独立自验展厅 Port:3014)"]
    end

    subgraph L2["L2 专用能力/领域扩展层 (Extension Layer)"]
        PRINT["@atengk/print-vue (单据排版 / 安全净化 / 多驱动调度)"]
    end

    subgraph L1["L1 无头响应式层 (Headless Layer)"]
        VUE["@atengk/vue (Vue 3 无头 Composables)"]
    end

    subgraph L0["L0 纯原生核心底座 (Core Layer)"]
        CORE["@atengk/core (BusinessException / 工具库)"]
    end

    SAMPLE --> PRINT
    EP --> PRINT
    PRINT --> VUE
    PRINT --> CORE
    VUE --> CORE
```

### 2.2 多驱动可替换 SPI 与按需懒加载架构

```mermaid
flowchart LR
    A["业务单据视图 / DOM 容器"] --> B["usePrint() / v-print 门面"]
    B --> C{"驱动路由器 (Driver Router)"}
    C -->|"driver: 'browser' (默认同步)"| D["BrowserIframeDriver (沙箱 iframe / 表单克隆 / HTML 净化)"]
    C -->|"driver: 'pdf' (按需懒加载)"| E["PdfExportDriver (逐页光栅化切片 / Canvas 显存释放)"]
    C -->|"driver: 'lodop' (按需懒加载)"| F["LodopDriver (C-Lodop 硬件直连 / 连续走纸)"]
    F -.->|"离线 fallbackToBrowser: true"| D
```

---

## 3. 单据排版容器与毫米网格套件

### 3.1 物理单据排版纸张容器 `<AtengPrintSheet />` 与标尺 `<AtengPrintRuler />`

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface AtengPrintSheetProps {
  /** 纸张尺寸预设（默认 'a4'） */
  preset?: PaperPreset;
  /** 自定义纸张物理宽度（纯数值毫米或带单位字符串如 '210mm'） */
  width?: number | string;
  /** 自定义纸张物理高度（纯数值毫米、'auto' 或带单位字符串如 '297mm'） */
  height?: number | string;
  /** 纸张物理方向（'portrait' 纵向，'landscape' 横向，默认 'portrait'） */
  orientation?: PaperOrientation;
  /** 单据物理页边距（默认 '10mm'） */
  padding?: number | string;
  /** 屏幕视口预览缩放倍率（默认 1） */
  scale?: number;
  /** 预览态是否显示纸张边缘立体阴影（默认 true） */
  showShadow?: boolean;
  /** 是否开启长单据动态自动分页引擎（默认 false） */
  autoPaginate?: boolean;
  /** 套打 X 轴毫米级水平偏移（默认 0） */
  offsetX?: number;
  /** 套打 Y 轴毫米级垂直偏移（默认 0） */
  offsetY?: number;
}

export interface AtengPrintRulerProps {
  /** 测量目标宽度（默认 210） */
  width?: number | string;
  /** 测量目标高度（默认 297） */
  height?: number | string;
  /** 缩放倍率（默认 1） */
  scale?: number;
  /** 标尺厚度（px，默认 24） */
  rulerThickness?: number;
  /** 是否开启鼠标十字交叉参考线（默认 true） */
  showCrosshair?: boolean;
  /** 是否显示 10mm 背景网格辅助线（默认 false） */
  gridLines?: boolean;
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengPrintSheet,
  AtengPrintRuler,
  AtengPrintBreak,
  usePrint,
  type PaperPreset,
  type PaperOrientation,
} from '@atengk/print-vue';

const preset = ref<PaperPreset>('a4');
const orientation = ref<PaperOrientation>('portrait');
const scale = ref(0.85);
const { isPrinting, print } = usePrint();

const triggerPrint = async () => {
  await print('#standard-sheet-preview');
};
</script>

<template>
  <button :disabled="isPrinting" @click="triggerPrint">打印当前单据</button>

  <AtengPrintRuler :scale="scale" :show-crosshair="true" :grid-lines="false">
    <AtengPrintSheet
      id="standard-sheet-preview"
      :preset="preset"
      :orientation="orientation"
      padding="12mm"
      :scale="scale"
    >
      <template #default="{ pageIndex, totalPages, dimensions }">
        <div>尺寸: {{ dimensions.width }} × {{ dimensions.height }}</div>
        <AtengPrintBreak />
        <div>第 {{ pageIndex }} 页 / 共 {{ totalPages }} 页</div>
      </template>
    </AtengPrintSheet>
  </AtengPrintRuler>
</template>
```

#### ③ 核心机制与生产边界防御

1. **隐藏 Tab 与 `<KeepAlive>` 唤醒自愈**：`AtengPrintSheet` 内置 `ResizeObserver` 监测容器宽度从 `0` 恢复至正值，并在 `onActivated` 生命周期触发 `runPagination()`，避免隐藏面板挂载时测得 `offsetHeight === 0` 导致 100 行长单据塌陷为 1 页；
2. **动态开关与节流清理**：`MutationObserver` 变更监听采用 `16ms` 防抖节流；动态切换 `autoPaginate` 为 `false` 或组件 `onUnmounted` 时对称断开全部 Observers 并清理定时器与离屏引用；
3. **明暗双模介质隔离**：工作台、标尺与网格跟随 `html.dark` 切换为深色低眩光令牌，物理纸张本身保持白底黑字高对比度仿真，并彻底清除全部 `!important`。

---

## 4. 企业高频单据预设与财务大写套件

### 4.1 4 大企业高频单据与人民币大写转换

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface InvoiceItem {
  name: string;
  spec?: string;
  unit: string;
  qty: number;
  price: number;
  taxRate?: number;
  amount?: number;
  remark?: string;
}

export interface AtengInvoiceSheetProps {
  title?: string;
  orderNo?: string;
  date?: string;
  customer?: string;
  seller?: string;
  warehouse?: string;
  items?: InvoiceItem[];
  remarks?: string;
  operator?: string;
  auditor?: string;
  receiver?: string;
  showSeal?: boolean;
  sealCompany?: string;
  sealTitle?: string;
  sealCode?: string;
}

export interface AtengReceiptSheetProps {
  widthPreset?: 'receipt-58' | 'receipt-80';
  storeName?: string;
  orderNo?: string;
  cashier?: string;
  time?: string;
  items?: Array<{ name: string; qty: number; price: number; amount?: number }>;
  totalAmount?: number;
  discount?: number;
  paymentMethod?: string;
  barcode?: string;
  footerMessage?: string;
}

export interface AtengWaybillSheetProps {
  expressName?: string;
  trackingNo?: string;
  routingCode?: string;
  packageHub?: string;
  sender?: { name: string; phone: string; region?: string; address: string; company?: string };
  receiver?: { name: string; phone: string; region?: string; address: string; company?: string };
  cargoName?: string;
  weight?: number | string;
  itemCount?: number;
  freightType?: string;
  codAmount?: number;
}

export interface AtengLabelSheetProps {
  materialName?: string;
  materialCode?: string;
  spec?: string;
  batchNo?: string;
  location?: string;
  unit?: string;
  date?: string;
  qrValue?: string;
  sizePreset?: 'small' | 'medium' | 'large';
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import {
  AtengInvoiceSheet,
  AtengReceiptSheet,
  AtengWaybillSheet,
  AtengLabelSheet,
  digitUppercase,
} from '@atengk/print-vue';

const uppercaseText = digitUppercase(12.999); // "壹拾叁元整"
</script>

<template>
  <AtengInvoiceSheet :show-seal="true" />
  <AtengReceiptSheet width-preset="receipt-80" />
  <AtengWaybillSheet />
  <AtengLabelSheet size-preset="large" />
  <p>{{ uppercaseText }}</p>
</template>
```

#### ③ 核心机制与生产边界防御

1. **按“分”整数统一四舍五入**：`digitUppercase` 以 `Math.round(Math.abs(numVal) * 100)` 统一计算角分进位，彻底避免浮点边界（如 `12.999`）误产出“壹拾角”，并对 `NaN`/`Infinity` 保底返回 `'零元整'`；
2. **纸张尺寸非法值防御**：`resolvePaperDimensions` 对自定义宽高校验 `Number.isFinite && > 0`，防止非法数值污染 `@page` 与 CSS 样式。

---

## 5. 防伪印章与预印套打走纸校准套件

### 5.1 矢量电子印章 `<AtengPrintSeal />` 与校准器 `<AtengPrintCalibrator />`

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface AtengPrintSealProps {
  /** 渲染模式：'svg' 纯矢量 / 'image' 图片贴图（默认 'svg'） */
  type?: 'svg' | 'image';
  /** 印章图片 URL（仅在 type='image' 时生效，经过 isSafeUrl 校验） */
  src?: string;
  /** 单位/公司全称 */
  company?: string;
  /** 职能名称 */
  title?: string;
  /** 防伪编码或税号 */
  code?: string;
  /** 中心图标（'star' | 'none'，默认 'star'） */
  centerIcon?: 'star' | 'none';
  /** 直径尺寸（默认 120） */
  size?: number | string;
  /** 印泥颜色（默认 '#dc2626'） */
  color?: string;
  /** 旋转角度 deg（默认 -12） */
  rotate?: number;
  /** 印泥透明度（默认 0.85） */
  opacity?: number;
  /** 定位方式（默认 'absolute'） */
  position?: 'absolute' | 'relative' | 'static';
  top?: string | number;
  right?: string | number;
  bottom?: string | number;
  left?: string | number;
  zIndex?: number;
}

export interface AtengPrintCalibratorProps {
  /** 绑定的目标打印机名称，用于持久化隔离 */
  printerName?: string;
  /** 水平校准偏移（mm，默认 0） */
  offsetX?: number;
  /** 垂直校准偏移（mm，默认 0） */
  offsetY?: number;
  /** 调节步长（mm，默认 0.5） */
  step?: number;
  /** 最小允许偏移（mm，默认 -20） */
  min?: number;
  /** 最大允许偏移（mm，默认 20） */
  max?: number;
  /** 是否自动持久化到 localStorage（默认 true） */
  autoSave?: boolean;
  /** localStorage 键前缀（默认 'ateng_print_calibration_'） */
  storageKeyPrefix?: string;
  /** 是否展示十字标尺测试卡片（默认 true） */
  showTestCard?: boolean;
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengPrintSeal, AtengPrintCalibrator } from '@atengk/print-vue';

const calibratorX = ref(0);
const calibratorY = ref(0);
</script>

<template>
  <AtengPrintSeal
    company="上海智能工业机器人制造中心"
    title="发货核准专用章"
    code="91310115MA1H234567"
    :rotate="-14"
    :size="104"
    bottom="14px"
    right="34px"
  />

  <AtengPrintCalibrator
    v-model:offset-x="calibratorX"
    v-model:offset-y="calibratorY"
    printer-name="DASCOM DS-620"
  />
</template>
```

#### ③ 核心机制与生产边界防御

1. **多实例与 SSR 安全**：`AtengPrintSeal` 采用 Vue 3.5 原生 `useId()` 生成 `<path>` 唯一锚点，防止同页多枚印章 `<textPath>` 互相覆盖；`image` 模式拦截 `javascript:` 与 `data:text/html` 等非法协议并回退为纯矢量印章；
2. **存储恢复钳制防御**：`AtengPrintCalibrator` 读取 `localStorage` 偏移量时严格检验 `Number.isFinite` 并钳制在 `[min, max]` 区间，避免被脏数据撑破套打纸面。

---

## 6. 多驱动 SPI 引擎、样式抓捕与安全净化

### 6.1 统一打印调度 `usePrint`、`v-print` 与 `StyleHarvester`

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface PrintOptions {
  /** 驱动名称：'browser' / 'pdf' / 'lodop' 或自定义扩展名 */
  driver?: 'browser' | 'pdf' | 'lodop' | string;
  /** 目标物理打印机设备名称 */
  printer?: string;
  /** 打印份数（默认 1） */
  copies?: number;
  /** 纸张方向（'portrait' | 'landscape'） */
  orientation?: 'portrait' | 'landscape';
  /** 纸张预设 */
  preset?: PaperPreset;
  /** 自定义纸张物理宽度 */
  paperWidth?: number | string;
  /** 自定义纸张物理高度 */
  paperHeight?: number | string;
  /** 打印任务名称（写入 iframe title 前经 escapeHtml 转义） */
  taskName?: string;
  /** 是否开启长单据动态分页 */
  autoPaginate?: boolean;
  /** 额外追加注入打印环境的 CSS 规则或外链 URL 列表 */
  extraCss?: string | string[];
  /** 硬件驱动离线时是否平滑降级至浏览器打印 */
  fallbackToBrowser?: boolean;
  onProgress?: (progress: PrintProgress) => void;
  onSuccess?: () => void;
  onError?: (error: PrintException) => void;
  onFallback?: (reason: string) => void;
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import { computed, ref } from 'vue';
import { usePrint, vPrint, sanitizeStyleText, type PrintBindingValue } from '@atengk/print-vue';

const { isPrinting, print, exportPdf } = usePrint();
const customCss = ref('.invoice-sheet { border: 2px dashed #0284c7; }');

const printBinding = computed<PrintBindingValue>(() => ({
  target: '#demo-invoice-sheet',
  taskName: '出库发货单',
  extraCss: customCss.value,
}));

const sanitizedPreview = computed(() => sanitizeStyleText(customCss.value));

const handlePrint = async () => {
  await print('#demo-invoice-sheet', {
    taskName: '出库发货单',
    extraCss: customCss.value,
  });
};

const handleExport = async () => {
  const blob = await exportPdf('#demo-invoice-sheet', {
    filename: '出库发货单.pdf',
    download: true,
    scale: 2,
  });
  return blob;
};
</script>

<template>
  <button :disabled="isPrinting" @click="handlePrint">Hook 调用 print()</button>
  <button v-print="printBinding">对象指令 v-print</button>
  <button @click="handleExport">导出 PDF</button>
  <code>{{ sanitizedPreview }}</code>
  <div id="demo-invoice-sheet">单据正文</div>
</template>
```

#### ③ 核心机制与生产边界防御

1. **沙箱全链路净化**：`StyleHarvester` 对 `extraCss` 的外链 `href` 执行 `isSafeUrl` + `escapeHtml` 校验，对内联 CSS 执行 `sanitizeStyleText` 阻止 `</style>` 标签逃逸；`BrowserIframeDriver` 与 `LodopDriver` 均通过 `sanitizePrintHtml` 剔除 `<script>`、`<iframe>`、`on*=` 事件属性与危险协议；
2. **`<select>` 克隆与定时器确定性清理**：`BrowserIframeDriver` 克隆节点时逐项同步 `option.selected` 与 `selected` 特性，防止 `outerHTML` 序列化丢失选中值；`waitForResources` 与 `triggerPrint` 在 `finally`/cleanup 中统一清除所有 `setTimeout` 与 `onafterprint` 并移除隐藏 iframe。

---

## 7. 长单据动态分页防撕裂截断引擎

### 7.1 `PaginationEngine` 与 `v-print-no-split`

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface PaginationOptions {
  /** 单页物理可用高度（px） */
  pageHeight: number;
  /** 单页物理宽度（px，可选） */
  pageWidth?: number;
  /** 上内边距（px，默认 0） */
  paddingTop?: number;
  /** 下内边距（px，默认 0） */
  paddingBottom?: number;
  /** 页眉插槽高度（px，默认 0） */
  headerHeight?: number;
  /** 页脚插槽高度（px，默认 0） */
  footerHeight?: number;
  /** 容差像素（默认 0.5） */
  tolerancePx?: number;
}

export interface PageSlice {
  pageIndex: number;
  totalPages: number;
  elements: HTMLElement[];
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengPrintSheet, vPrintNoSplit } from '@atengk/print-vue';

const rows = ref(
  Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    name: `微型无刷直流伺服电机 #${i + 1}`,
    amount: (i + 1) * 185,
  })),
);
</script>

<template>
  <AtengPrintSheet preset="a4" :auto-paginate="true" padding="12mm">
    <template #header="{ pageIndex, totalPages }">
      <div>物料采购出入库结算单（第 {{ pageIndex }} / {{ totalPages }} 页）</div>
    </template>

    <table>
      <thead>
        <tr>
          <th>序号</th>
          <th>物料名称</th>
          <th>金额</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id" v-print-no-split>
          <td>{{ row.id }}</td>
          <td>{{ row.name }}</td>
          <td>¥{{ row.amount.toFixed(2) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3">表尾汇总（仅保留于表格最后所在页）</td>
        </tr>
      </tfoot>
    </table>
  </AtengPrintSheet>
</template>
```

#### ③ 核心机制与生产边界防御

1. **续页表头复用与表尾汇总归位**：跨页切片时为每一页表格自动克隆 `colgroup` 与 `thead`；原始 `tfoot` 汇总行仅在遇到该表最后一行时附加至末页，杜绝汇总行丢失或每页重复打印；
2. **行块防撕裂保护**：`TR` 元素及标记 `v-print-no-split` 的汇总/签字卡片整块度量高度，剩余空间不足时整块推至下一页起始。

---

## 8. 批量任务受控并发队列调度

### 8.1 `PrintQueueCoordinator` 与 `usePrint().printBatch`

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface PrintProgress {
  /** 当前已完成数量 */
  current: number;
  /** 总单据数量 */
  total: number;
  /** 执行进度百分比（0 ~ 100） */
  percentage: number;
  /** 成功数量 */
  successCount: number;
  /** 失败数量 */
  failedCount: number;
}

export type BatchPrintProgress = PrintProgress;

export interface BatchPrintOptions extends PrintOptions {
  /** 最大并发执行数（默认 1） */
  concurrency?: number;
  /** 单项失败时是否继续执行（默认 true） */
  continueOnError?: boolean;
  /** 相邻任务间隔缓冲延迟（ms，默认 0） */
  delayBetweenTasks?: number;
  /** 进度更新回调 */
  onProgress?: (progress: BatchPrintProgress) => void;
  /** 状态流转回调 */
  onStatusChange?: (status: BatchPrintStatus) => void;
  /** 自定义单项执行器 */
  executeItem?: (
    target: HTMLElement | string,
    item: unknown,
    index: number,
    options?: PrintOptions,
  ) => Promise<void>;
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import { usePrint } from '@atengk/print-vue';

const { queueStatus, batchProgress, printBatch, pauseBatch, resumeBatch, cancelBatch } = usePrint();

const runBatch = async (orders: Array<{ id: number; orderNo: string }>) => {
  const failedIds = new Set<number>();
  const result = await printBatch(
    orders,
    async order => {
      if (order.id === 5) {
        failedIds.add(order.id);
        throw new Error(`模拟故障: ${order.orderNo}`);
      }
      return `<div>${order.orderNo}</div>`;
    },
    {
      concurrency: 2,
      delayBetweenTasks: 30,
      continueOnError: true,
      executeItem: async (_target, item) => {
        const order = item as { id: number };
        if (failedIds.has(order.id)) return;
        await new Promise(resolve => setTimeout(resolve, 60));
      },
    },
  );
  return result;
};
</script>

<template>
  <div>
    <span>状态: {{ queueStatus }} | 进度: {{ batchProgress.percentage }}%</span>
    <button @click="pauseBatch">暂停</button>
    <button @click="resumeBatch">恢复</button>
    <button @click="cancelBatch">取消</button>
  </div>
</template>
```

#### ③ 核心机制与生产边界防御

1. **精确故障集合追踪**：并发调度下完成顺序非严格递增，业务侧应在 `renderFn` 抛错分支通过 `Set` 精确记录失败单据 ID，严禁按 `id <= progress.current` 推测失败状态；
2. **防重入与卸载取消**：队列运行或暂停期间禁止重复启动；组件卸载时应主动调用 `cancelBatch()` 释放未开始的任务。

---

## 9. C-Lodop 硬件直连与连续走纸打孔控制

### 9.1 `useLodop`、`LodopDriver` 与 `PrinterManager`

#### ① 本节专属 TypeScript 契约与配置

```ts
export interface UseLodopReturn {
  /** C-Lodop 本地服务当前是否在线 */
  isServiceAvailable: Ref<boolean>;
  /** 是否正在执行端口探针探测 */
  isDetecting: Ref<boolean>;
  /** 当前可用物理打印机列表 */
  printers: Ref<string[]>;
  /** 业务通道绑定的打印机映射快照 */
  channelBindings: Ref<Record<string, string>>;
  /** 主动探测 C-Lodop 本地服务状态 */
  detectService: (timeoutMs?: number) => Promise<boolean>;
  /** 刷新并获取物理打印机列表 */
  refreshPrinters: () => Promise<string[]>;
  /** 将业务通道绑定至目标打印机 */
  bindChannel: (channel: string, printerName: string) => void;
  /** 解绑业务通道 */
  unbindChannel: (channel: string) => void;
  /** 获取业务通道对应的打印机名称 */
  getChannelPrinter: (channel: string) => string | undefined;
  /** 按业务通道执行打印 */
  printWithChannel: (
    channel: string,
    target: HTMLElement | string,
    options?: PrintOptions,
  ) => Promise<void>;
  /** 底层 LodopDriver 实例 */
  driver: LodopDriver;
  /** 打印机管理器实例 */
  printerManager: PrinterManager;
}
```

#### ② 面向实战的业务 Vue SFC 代码示例

```vue
<script setup lang="ts">
import { useLodop } from '@atengk/print-vue';

const {
  isServiceAvailable,
  printers,
  channelBindings,
  detectService,
  bindChannel,
  printWithChannel,
} = useLodop({ timeoutMs: 1000 });

const handlePrint = async () => {
  await detectService();
  if (printers.value[0]) {
    bindChannel('continuous', printers.value[0]);
  }
  await printWithChannel('continuous', '#continuous-sheet-preview', {
    preset: 'continuous-241-140',
    copies: 1,
    fallbackToBrowser: true,
  });
};
</script>

<template>
  <div>
    <span>{{ isServiceAvailable ? '在线已就绪' : '服务离线' }}</span>
    <span>{{ channelBindings.continuous || '未绑定' }}</span>
    <button @click="handlePrint">派发连续打孔单</button>
  </div>
</template>
```

#### ③ 核心机制与生产边界防御

1. **探针定时器确定性清理**：`LodopDriver.probeService` 探测 `8443/8000/18000` 端口时在 `finally` 块中释放 `AbortController` 对应 `setTimeout`，避免连续失败探测造成句柄堆积；
2. **原型链安全持久化**：`PrinterManager` 读写 `localStorage` 通道映射时拦截 `__proto__`/`constructor`/`prototype` 并拒绝数组或非字符串值，集合查询失败统一保底返回 `[]`。

---

## 10. 生产环境避坑与生命周期/性能治理指南

1. **隐藏容器挂载导致的分页失真**：在 `<el-tabs>` 或 `<KeepAlive>` 内使用 `<AtengPrintSheet auto-paginate>` 时，依赖组件内置 `ResizeObserver` 与 `onActivated` 监听，待容器宽度从 `0` 恢复为正值后自动重算分页。
2. **iframe 沙箱与定时器泄漏**：`BrowserIframeDriver` 在 `onafterprint` 或兜底超时触发后立即清理 `fallbackTimer`、置空 `onafterprint` 并执行 `iframe.remove()`，避免高频打印导致内存持续攀升。
3. **高 DPI PDF 显存释放**：`PdfExportDriver` 逐页光栅化写入 PDF 后立即清零离屏 Canvas 宽高，防止多页大单据导出导致 GPU/内存峰值溢出。
4. **不可信动态 HTML/CSS 注入风险**：将用户输入拼接为打印 HTML 或传入 `extraCss` 前务必经由 `escapeHtml`、`sanitizeStyleText`、`sanitizePrintHtml` 净化；严禁绕过驱动直接向 iframe 写入未经转义的外部字符串。

---

## 11. 完整 TypeScript 接口/Props/CSS 变量速查清单

### 11.1 纸张预设与尺寸类型

```ts
export type PaperPreset =
  'a4' | 'a5' | 'receipt-80' | 'receipt-58' | 'continuous-241-140' | 'continuous-241-93';

export type PaperOrientation = 'portrait' | 'landscape';

export interface ResolvedPaperDimensions {
  width: string;
  height: string;
  widthMm: number;
  heightMm: number;
  isContinuous: boolean;
}
```

### 11.2 CSS 变量 Design Tokens

| CSS 变量名                       | 明亮模式默认值           | 暗黑模式 (`html.dark`) 行为               | 用途与语义说明              |
| :------------------------------- | :----------------------- | :---------------------------------------- | :-------------------------- |
| `--at-print-bg`                  | `#f8fafc`                | `var(--el-fill-color-darker, #141414)`    | 通用容器背景色              |
| `--at-print-workspace-bg`        | `#e2e8f0`                | `var(--el-fill-color-darker, #141414)`    | 打印预览工作台槽底色        |
| `--at-print-panel-bg`            | `#f8fafc`                | `var(--el-fill-color-light, #1d1e1f)`     | 校准面板等控制区背景色      |
| `--at-print-panel-control-bg`    | `#ffffff`                | `var(--el-bg-color, #262727)`             | 控制面板内按钮表面背景色    |
| `--at-print-panel-border`        | `#e2e8f0`                | `var(--el-border-color, #414243)`         | 控制面板边框色              |
| `--at-print-panel-text`          | `#0f172a`                | `var(--el-text-color-primary, #e5eaf3)`   | 控制面板主文字色            |
| `--at-print-panel-muted`         | `#64748b`                | `var(--el-text-color-secondary, #a3a6ad)` | 控制面板辅助说明文字色      |
| `--at-print-ruler-bg`            | `#f1f5f9`                | `var(--el-fill-color, #262727)`           | 毫米标尺带背景色            |
| `--at-print-ruler-grid`          | `rgba(100,116,139,0.16)` | `rgba(148,163,184,0.14)`                  | 10mm 辅助网格线颜色         |
| `--at-print-ruler-color`         | `#94a3b8`                | `#64748b`                                 | 标尺细/中刻度线颜色         |
| `--at-print-ruler-text`          | `#475569`                | `#cbd5e1`                                 | 标尺数字与主刻度颜色        |
| `--at-print-crosshair`           | `#ef4444`                | `#ef4444`                                 | 鼠标十字准星辅助线颜色      |
| `--at-print-paper-bg`            | `#ffffff`                | `#ffffff`（保持纸张物理白底仿真）         | 物理单据纸张底色            |
| `--at-print-paper-subtle-bg`     | `#f8fafc`                | `#f8fafc`                                 | 纸面表头/汇总弱底色         |
| `--at-print-paper-highlight-bg`  | `#f1f5f9`                | `#f1f5f9`                                 | 纸面高亮行/表尾汇总底色     |
| `--at-print-paper-border`        | `#cbd5e1`                | `#cbd5e1`                                 | 纸面表格常规边框色          |
| `--at-print-paper-border-strong` | `#0f172a`                | `#0f172a`                                 | 纸面主标题分隔线/强调边框色 |
| `--at-print-ink`                 | `#0f172a`                | `#0f172a`                                 | 纸面主墨色                  |
| `--at-print-ink-regular`         | `#334155`                | `#334155`                                 | 纸面正文墨色                |
| `--at-print-ink-secondary`       | `#475569`                | `#475569`                                 | 纸面次要标签墨色            |
| `--at-print-ink-muted`           | `#64748b`                | `#64748b`                                 | 纸面页脚/备注墨色           |
| `--at-print-accent`              | `#0284c7`                | `#0284c7`                                 | 纸面强调色与校准主按钮色    |
| `--at-print-seal-color`          | `#dc2626`                | `#dc2626`                                 | 矢量电子印章印泥朱红色      |
| `--at-print-border-color`        | `#e2e8f0`                | `var(--el-border-color, #414243)`         | 标尺外框边框色              |
| `--at-print-shadow`              | 浅色纸面立体阴影         | `0 14px 32px rgba(0, 0, 0, 0.45)`         | 纸张边缘预览立体阴影        |
