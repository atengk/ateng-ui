# @atengk/cropper-vue 图片裁剪与图像处理扩展模块

> 面向现代 Web 应用与企业级前端系统的图片裁剪、物理圆形 Alpha 切片、防伪水印与智能体积压缩扩展基础设施（四层洋葱拓扑之 L2 专用能力扩展层），基于 `cropperjs 1.6.x` 封装无头状态机与零 UI 库耦合的脱壳组件套件。

---

## 0. 特性与公共 API 全景速查矩阵

| API 标识                       | 类别            | 运行环境 / 契约   | 核心职责与设计特性                                                                                      |
| :----------------------------- | :-------------- | :---------------- | :------------------------------------------------------------------------------------------------------ |
| **`AtengCropper`**             | Vue 组件        | L2 画布容器       | 多源输入（`src`/`source`）、自由/固定比例、双向翻转、调平、`ResizeObserver` 自愈与多轨导出              |
| **`AtengCropperModal`**        | Vue 组件        | L2 脱壳模态弹窗   | 原生 `<Teleport>` 弹窗、完整 ARIA/焦点管理、拖拽防闪烁、剪贴板粘贴、rAF 节流预览与内联错误提示          |
| **`AtengCropperPreview`**      | Vue 组件        | L2 多规格预览视口 | 支持 `sizes`（默认 `[128, 64, 32]`）、圆形/矩形遮罩与棋盘格 Alpha 透明底实时预览                        |
| **`useCropper`**               | Composable      | L2 无头状态机     | `shallowRef` 代理 `cropperjs`，提供只读响应式几何状态、单次渲染 `exportResult` 与自动 Blob URL 回收     |
| **`BlobUrlGuard`**             | Class / 守卫    | 资源生命周期治理  | 接管 `Blob`/`File` 创建的临时 Object URL，暴露活跃/累计创建/累计销毁计数，外部 URL 防误杀               |
| **`CanvasTaintGuard`**         | Class / 守卫    | 安全异常转译      | 捕获 Canvas 跨域 `SecurityError`，转译为标准因果异常 `BusinessException(40301)`                         |
| **`clipCircleCanvas`**         | Function / 工具 | 离屏 Canvas       | `ctx.arc() + ctx.clip()` 物理剔除四角底色生成真实透明通道；非有限/零尺寸画布安全原样返回                |
| **`WatermarkEngine`**          | Class / 工具    | 离屏 Canvas       | 倾斜防伪文字水印离屏合成，支持 `fontFamily`/`gapX`/`gapY`/`repeat` 与正步长下限防死循环                 |
| **`applyWatermark`**           | Function / 工具 | 离屏 Canvas       | `WatermarkEngine.apply` 便捷函数封装                                                                    |
| **`ImageCompressionPipeline`** | Class / 工具    | 离屏 Canvas       | 4096 像素尺寸护栏、JPEG/WebP 质量二分逼近与 0.85 步进降采样压缩管道（返回 `{ blob, canvas, quality }`） |
| **`compressCanvas`**           | Function / 工具 | 离屏 Canvas       | `ImageCompressionPipeline.compress` 便捷函数封装（直接返回 `Promise<Blob>`）                            |
| **`ClipboardReceiver`**        | Class / 工具    | DOM / 剪贴板      | 从 `ClipboardEvent` 中嗅探提取首张 `image/*` 位图 `File`，无匹配安全返回 `null`                         |
| **`CropperResult`**            | TypeScript 接口 | 数据契约          | 导出结果载荷：`{ blob, file, dataUrl, data, cropBoxData }`                                              |

---

## 1. 模块定位与 pnpm 坐标

`@atengk/cropper-vue` 遵循 `ateng-ui` 四层洋葱拓扑，归属于 **L2 专用能力扩展层**：

- **单向依赖律**：`@atengk/element-plus (L3)` → **`@atengk/cropper-vue (L2)`** → `@atengk/vue (L1)` → `@atengk/core (L0)`；
- **零 UI 库耦合**：弹窗采用原生 Vue `<Teleport>` 与 `--at-cropper-*` CSS 变量实现，内置明暗双模与移动端断点，不依赖 Element Plus 或任何第三方 UI 库；
- **Tree-Shaking 与构建**：`package.json` 声明 `"sideEffects": ["*.css"]`，输出 ESM、CJS 与 DTS。

### 1.1 安装与样式引入

```bash
pnpm add @atengk/cropper-vue cropperjs
```

```ts
import { createApp } from 'vue';
import App from './App.vue';
import '@atengk/cropper-vue/style.css';

createApp(App).mount('#app');
```

---

## 2. 核心架构与设计不变量

```mermaid
flowchart TD
    UI["业务页面 / L3 UI 层"] --> Modal["AtengCropperModal (Teleport 脱壳弹窗)"]
    UI --> Cropper["AtengCropper (容器与 ResizeObserver)"]
    Modal --> Cropper
    Modal --> Preview["AtengCropperPreview (多规格预览)"]
    Cropper --> Composable["useCropper (无头状态机)"]
    Composable --> Guards["BlobUrlGuard / CanvasTaintGuard"]
    Composable --> Utils["clipCircleCanvas / WatermarkEngine / ImageCompressionPipeline"]
    Modal --> Clip["ClipboardReceiver"]
    Guards --> Core["@atengk/core (BusinessException)"]
```

1. **物理圆形透明切片**：`shape="circle"` 且 `clipCircle !== false` 时，导出管线自动调用 `clipCircleCanvas` 剔除四角底色，并强制将 `image/jpeg` 收敛为 `image/png`（若显式指定 `image/webp` 则保留 `image/webp`），确保透明度不丢失；
2. **单次绘制导出一致性**：`exportResult` 只执行一次裁剪、圆形切片、水印与压缩管线，直接复用同一份压缩产物生成 `blob`、`file` 与 `dataUrl`，避免重复渲染耗时与结果偏差；
3. **确定性句柄清理**：`useCropper.replace()` 在切换新源时立即回收上一轮内部创建的临时 `blob:` URL，在 `onScopeDispose` / `destroy()` 中释放全部受管句柄；文件名导出前移除路径分隔符与控制字符；
4. **数值边界与非阻塞防御**：`zoom`/`zoomTo`/`rotate`/`rotateTo` 拒绝 `NaN`/`Infinity`；水印引擎强制正步长下限（`stepX >= 60`、`stepY >= 40`）防死循环；压缩管道对非有限质量/尺寸参数安全钳制。

---

## 3. 基础画布与无头响应式状态机

### 3.1 AtengCropper 基础容器

#### 1. TypeScript 契约

```ts
export type CropperSource = string | Blob | File | null | undefined;
export type CropperShape = 'rect' | 'circle';
export type CropperDragMode = 'crop' | 'move' | 'none';
export type CropperViewMode = 0 | 1 | 2 | 3;
export type CropperPreset = 'avatar' | 'banner' | 'product' | 'id-card' | 'free';

export interface CropperResult {
  blob: Blob;
  file: File;
  dataUrl: string;
  data: CropperCropData;
  cropBoxData: CropperBoxData;
}

export interface AtengCropperExpose {
  ready: Readonly<Ref<boolean>>;
  loading: Readonly<Ref<boolean>>;
  data: Readonly<Ref<CropperCropData>>;
  cropBoxData: Readonly<Ref<CropperBoxData>>;
  zoomRatio: Readonly<Ref<number>>;
  rotateAngle: Readonly<Ref<number>>;
  zoom: (ratio: number) => void;
  zoomTo: (ratio: number) => void;
  rotate: (degree: number) => void;
  rotateTo: (degree: number) => void;
  flipX: () => void;
  flipY: () => void;
  setAspectRatio: (aspectRatio: number) => void;
  setDragMode: (mode: CropperDragMode) => void;
  replace: (source: CropperSource) => Promise<void>;
  reset: () => void;
  clear: () => void;
  resize: () => void;
  exportBlob: (options?: CropperExportOptions) => Promise<Blob>;
  exportFile: (fileName?: string, options?: CropperExportOptions) => Promise<File>;
  exportDataUrl: (options?: CropperExportOptions) => string;
  exportCanvas: (options?: CropperExportOptions) => HTMLCanvasElement;
  getCroppedCanvas: (options?: CropperExportOptions) => HTMLCanvasElement;
  exportResult: (
    fileNameOrOptions?: string | CropperExportOptions,
    options?: CropperExportOptions,
  ) => Promise<CropperResult>;
  destroy: () => void;
  getData: () => CropperCropData;
  getCropBoxData: () => CropperBoxData;
}
```

#### 2. 业务 Vue SFC 示例

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengCropper, type AtengCropperExpose, type CropperResult } from '@atengk/cropper-vue';

const cropperRef = ref<AtengCropperExpose>();
const imageSrc = ref('');

async function handleExport() {
  if (!cropperRef.value) return;
  const result: CropperResult = await cropperRef.value.exportResult('banner', {
    format: 'image/jpeg',
    quality: 0.9,
  });
  console.log(result.file.name, result.data.width, result.data.height, result.blob.size);
}
</script>

<template>
  <div class="crop-workbench">
    <div class="cropper-container">
      <AtengCropper ref="cropperRef" :src="imageSrc" :aspect-ratio="16 / 9" :view-mode="1" />
    </div>
    <button type="button" @click="cropperRef?.rotate(-90)">左转 90°</button>
    <button type="button" @click="cropperRef?.flipX()">水平翻转</button>
    <button type="button" @click="handleExport">导出</button>
  </div>
</template>
```

#### 3. 核心机制说明

- **实时响应配置**：`AtengCropper` 以 getter 形式向 `useCropper` 传递配置，确保动态切换 `shape` / `aspectRatio` 立即反映到导出管道；
- **`ResizeObserver` 与 `<KeepAlive>` 自愈**：容器宽高变化超过 `2px` 或组件被 `<KeepAlive>` 重新激活时，通过 rAF 节流调用原生 `cropper.resize()` 重绘，保留用户当前缩放、旋转与选区。

---

## 4. 脱壳模态弹窗与剪贴板拾取

### 4.1 AtengCropperModal

#### 1. 事件与实例方法

- **Emits**：`update:modelValue(value: boolean)`、`confirm(result: CropperResult)`、`cancel()`、`error(error: Error)`；
- **Expose**：`close()`、`confirm()`、`reset()`；
- **预设（`CropperPreset`）**：`avatar`（1:1 圆形）、`banner`（16:9 矩形）、`product`（1:1 矩形）、`id-card`（85.6:54 矩形）、`free`（自由矩形）。

#### 2. 业务 Vue SFC 示例

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengCropperModal, type CropperResult } from '@atengk/cropper-vue';

const modalVisible = ref(false);
const avatarUrl = ref('');

function handleConfirm(result: CropperResult) {
  avatarUrl.value = result.dataUrl;
}

function handleError(err: Error) {
  console.error('裁剪导出失败:', err.message);
}
</script>

<template>
  <AtengCropperModal
    v-model="modalVisible"
    :src="avatarUrl"
    title="裁剪个人头像"
    preset="avatar"
    :clip-circle="true"
    @confirm="handleConfirm"
    @error="handleError"
  />
</template>
```

#### 3. 交互与无障碍机制

- 使用 `useId()` 生成唯一 `aria-labelledby`，声明 `role="dialog"` 与 `aria-modal="true"`，开闭时管理初始焦点与焦点击退恢复；
- 导出中自动禁用 `Escape` 与遮罩点击关闭，导出失败触发 `error` 事件并在弹窗内展示 `role="alert"` 内联提示；
- 拖拽上传采用 `dragDepth` 深度计数防子元素进出闪烁；空态支持键盘 `Enter`/`Space` 唤起文件选择器，每次选择后重置 `input.value` 支持重选同名文件；
- 实时缩略预览通过 rAF 节流按 `256×256` 上限导出，避免拖动大图卡顿。

### 4.2 ClipboardReceiver

```ts
import { ClipboardReceiver } from '@atengk/cropper-vue';

window.addEventListener('paste', (event: ClipboardEvent) => {
  const file = ClipboardReceiver.extractImage(event);
  if (file) {
    console.log(file.name, file.type, file.size);
  }
});
```

---

## 5. 物理圆形切片、水印与智能压缩

### 5.1 物理圆形透明切片 `clipCircleCanvas`

```ts
import { clipCircleCanvas } from '@atengk/cropper-vue';

const circleCanvas = clipCircleCanvas(rawCanvas);
```

- 仅接收 `HTMLCanvasElement` 单参数，取内切圆直径 `Math.max(1, Math.floor(Math.min(width, height)))`；非法/零尺寸直接返回原画布。

### 5.2 防伪倾斜水印 `WatermarkEngine` / `applyWatermark`

```ts
import { applyWatermark, type CropperWatermarkOptions } from '@atengk/cropper-vue';

const options: CropperWatermarkOptions = {
  text: '仅供平台实名认证使用，复印无效',
  color: 'rgba(220, 38, 38, 0.28)',
  fontSize: 18,
  fontFamily: 'sans-serif',
  rotate: -25,
  gapX: 80,
  gapY: 80,
  repeat: true,
};
const watermarkedCanvas = applyWatermark(canvas, options);
```

### 5.3 智能体积压缩 `ImageCompressionPipeline` / `compressCanvas`

```ts
import { compressCanvas, ImageCompressionPipeline } from '@atengk/cropper-vue';

// 便捷返回 Blob
const blob = await compressCanvas(canvas, {
  format: 'image/jpeg',
  maxByteSize: 300 * 1024,
  quality: 0.9,
  maxWidth: 2048,
  maxHeight: 2048,
});

// 获取包含最终画布与质量系数的完整结果
const result = await ImageCompressionPipeline.compress(canvas, {
  format: 'image/jpeg',
  maxByteSize: 300 * 1024,
});
```

- 常量：`DEFAULT_MAX_DIMENSION = 4096`、`MIN_QUALITY = 0.35`、`DOWNSCALE_STEP = 0.85`、`MIN_DIMENSION = 128`；
- 第一阶段对有损格式（`image/jpeg`、`image/webp`）执行 5 轮质量二分逼近；仍超标或为 PNG 时最多执行 8 轮等比降采样重绘。

---

## 6. 生产安全与内存治理指南

### 6.1 CanvasTaintGuard 跨域污染拦截

- 错误码常量：`CanvasTaintGuard.ERROR_CODE = 40301`；
- 提供 `isTaintError(error)`、`createTaintException(cause)`、`guard(target)`（支持函数或 `HTMLCanvasElement`）及 `guardAsync(action)`，将 `SecurityError` 转译为 `BusinessException`。

### 6.2 BlobUrlGuard 临时 URL 生命周期治理

```ts
import { BlobUrlGuard } from '@atengk/cropper-vue';

const guard = new BlobUrlGuard();
const url = guard.create(file); // 仅接受 Blob | File
console.log(guard.totalCreatedCount, guard.totalRevokedCount, guard.activeCount);
guard.revoke(url); // 外部未受管 URL 会被静默跳过，防止误杀
guard.revokeAll(); // 组件卸载时确定性清零
```

---

## 7. 完整 Props / Options / CSS 变量速查字典

### 7.1 AtengCropper Props

| 属性名             | 类型                                     | 默认值        | 说明                                   |
| :----------------- | :--------------------------------------- | :------------ | :------------------------------------- |
| `src`              | `CropperSource`                          | `undefined`   | 图片数据源（与 `source` 等价）         |
| `source`           | `CropperSource`                          | `undefined`   | 图片数据源                             |
| `aspectRatio`      | `number`                                 | `NaN`         | 裁剪宽高比（`NaN` 表示自由比例）       |
| `viewMode`         | `0 \| 1 \| 2 \| 3`                       | `1`           | 视口约束模式                           |
| `dragMode`         | `'crop' \| 'move' \| 'none'`             | `'crop'`      | 拖拽模式                               |
| `shape`            | `'rect' \| 'circle'`                     | `'rect'`      | 裁切框形状                             |
| `responsive`       | `boolean`                                | `true`        | 是否启用 `ResizeObserver` 容器尺寸自愈 |
| `crossOrigin`      | `'' \| 'anonymous' \| 'use-credentials'` | `'anonymous'` | 跨域图片凭据策略                       |
| `checkOrientation` | `boolean`                                | `true`        | 是否自动校正 EXIF 旋转                 |
| `disabled`         | `boolean`                                | `false`       | 是否禁用交互                           |
| `customClass`      | `string`                                 | `''`          | 自定义根容器类名                       |

### 7.2 AtengCropperModal 扩展 Props（继承 AtengCropperProps）

| 属性名               | 类型                    | 默认值          | 说明                                                     |
| :------------------- | :---------------------- | :-------------- | :------------------------------------------------------- |
| `modelValue`         | `boolean`               | `false`         | 弹窗显隐双向绑定                                         |
| `title`              | `string`                | `'图片裁剪'`    | 弹窗标题                                                 |
| `width`              | `string`                | `'840px'`       | 弹窗容器宽度                                             |
| `preset`             | `CropperPreset`         | `undefined`     | 场景预设（`avatar`/`banner`/`product`/`id-card`/`free`） |
| `showPreview`        | `boolean`               | `true`          | 是否显示右侧多规格实时预览面板                           |
| `previewSizes`       | `number[]`              | `[128, 64, 32]` | 预览面板尺寸列表                                         |
| `pasteable`          | `boolean`               | `true`          | 是否启用 `Ctrl+V` / `Cmd+V` 剪贴板粘贴                   |
| `fileName`           | `string`                | `undefined`     | 导出文件名（自动清洗非法字符）                           |
| `exportOptions`      | `CropperExportOptions`  | `undefined`     | 透传导出管线参数                                         |
| `confirmText`        | `string`                | `'确定'`        | 确认按钮文本                                             |
| `cancelText`         | `string`                | `'取消'`        | 取消按钮文本                                             |
| `closeOnClickModal`  | `boolean`               | `true`          | 点击遮罩是否允许关闭                                     |
| `closeOnPressEscape` | `boolean`               | `true`          | 按 `Escape` 是否允许关闭                                 |
| `teleportTo`         | `string \| HTMLElement` | `'body'`        | Teleport 挂载目标                                        |
| `clipCircle`         | `boolean`               | `true`          | 圆形模式下是否执行物理透明 Alpha 切片                    |

### 7.3 CSS 变量与 Design Tokens

| CSS 变量名                        | 浅色默认值                | 暗黑默认值                 | 说明                       |
| :-------------------------------- | :------------------------ | :------------------------- | :------------------------- |
| `--at-cropper-bg`                 | `#f8fafc`                 | `#0f172a`                  | 画布与弹窗容器背景色       |
| `--at-cropper-border-color`       | `#e2e8f0`                 | `#334155`                  | 容器与分割线边框色         |
| `--at-cropper-border-radius`      | `8px`                     | `8px`                      | 基础画布容器圆角           |
| `--at-cropper-mask-bg`            | `rgba(15, 23, 42, 0.55)`  | `rgba(0, 0, 0, 0.72)`      | 裁剪框外遮罩色             |
| `--at-cropper-view-box-outline`   | `rgba(37, 99, 235, 0.9)`  | `rgba(96, 165, 250, 0.92)` | 裁切框轮廓线高亮色         |
| `--at-cropper-point-color`        | `#2563eb`                 | `#60a5fa`                  | 拖拽手柄与主动作按钮高亮色 |
| `--at-cropper-text-color`         | `#334155`                 | `#cbd5e1`                  | 文本与工具栏图标色         |
| `--at-cropper-empty-bg`           | `#f1f5f9`                 | `#1e293b`                  | 空态与工具栏次级背景色     |
| `--at-cropper-checkerboard-light` | `#ffffff`                 | `#1e293b`                  | 透明通道棋盘格浅色块       |
| `--at-cropper-checkerboard-dark`  | `#e2e8f0`                 | `#0f172a`                  | 透明通道棋盘格深色块       |
| `--at-cropper-modal-z-index`      | `2000`                    | `2000`                     | 弹窗根容器层级             |
| `--at-cropper-modal-mask-bg`      | `rgba(15, 23, 42, 0.65)`  | `rgba(2, 6, 23, 0.78)`     | 弹窗遮罩背景色             |
| `--at-cropper-modal-radius`       | `12px`                    | `12px`                     | 弹窗容器圆角               |
| `--at-cropper-error-bg`           | `rgba(239, 68, 68, 0.08)` | `rgba(239, 68, 68, 0.16)`  | 弹窗内联错误提示背景色     |
| `--at-cropper-error-color`        | `#dc2626`                 | `#fca5a5`                  | 弹窗内联错误提示文字色     |
