# @atengk/spreadsheet-vue 在线电子表格与批量填报

> 面向现代 Web 企业级报表与批量填报场景的在线电子表格套件（四层洋葱拓扑之 **L2 专用能力扩展层**），基于 `@univerjs/presets` `1.4.x` 打造“扁平对象数组 `v-model:data`”与“工作簿快照 `v-model:snapshot`”双轨响应式状态机，100% 物理脱耦具体 UI 库（零 Element Plus 耦合），内置 `toggleDarkMode` 真暗黑跟随、原生 `setEditable` + 编辑前拦截只读锁定、0×0 视口几何自愈与 UTF-8 BOM CSV 安全导出。

---

## 0. 特性与公共 API 全景速查矩阵

| API 标识                  | 类型         | 所属领域 | 核心职责说明                                                                                |
| :------------------------ | :----------- | :------- | :------------------------------------------------------------------------------------------ |
| `AtengSpreadsheet`        | Vue SFC 组件 | 核心容器 | 电子表格核心容器，支持双轨绑定、三态模式（`full`/`compact`/`readonly`）与五大插槽           |
| `AtengSpreadsheetModal`   | Vue SFC 组件 | 弹窗扩展 | 原生 `<Teleport>` 脱壳弹窗，支持全屏切换、唯一 `aria-labelledby`、焦点管理与遮罩/Esc 控制   |
| `useSpreadsheet`          | Composable   | 状态机   | 闭包持有 Univer 实例，暴露快照/数据读写、只读锁定、暗黑切换、选区/工作表同步与确定性销毁    |
| `useSpreadsheetThemeSync` | Composable   | 样式体系 | 监听宿主 `html` 的 `class`/`data-theme`/`style` 变化与系统偏好（显式 `light` 优先）         |
| `SheetDataMapper`         | 工具类       | 数据转换 | 扁平对象数组与 Univer 二维矩阵互转，支持自动列推导与隐藏内部字段保全                        |
| `SpreadsheetExporter`     | 工具类       | 导出套件 | 零重型依赖导出带 UTF-8 BOM 的 RFC 4180 CSV 与 JSON 快照，内置 `sanitizeFilename` 文件名清洗 |
| `SpreadsheetResizeGuard`  | 工具类       | 视口治理 | 0×0 视口挂起哨兵，恢复有效尺寸后通过 rAF 节流触发重绘自愈                                   |
| `ExcelExchangeManager`    | 静态管理器   | 外部扩展 | Excel 二进制 `.xlsx` 导入导出 SPI 驱动注册与调用管理器（未注册时快速失败）                  |
| `SPREADSHEET_VUE_VERSION` | 常量字符串   | 元数据   | 当前包版本标识（`'1.2.0'`）                                                                 |

---

## 1. 模块定位与 pnpm 坐标

- **四层洋葱依赖律**：`@atengk/element-plus (L3)` → **`@atengk/spreadsheet-vue (L2)`** → `@atengk/vue (L1)` → `@atengk/core (L0)`；
- **零 UI 库耦合**：弹窗与交互控件全部采用原生 HTML + `--at-spreadsheet-*` CSS 变量实现；
- **Tree-Shaking 与构建**：`package.json` 声明 `"sideEffects": ["*.css", "*.scss"]`，输出 ESM、CJS 与 DTS。

```bash
pnpm add @atengk/spreadsheet-vue
```

```ts
import { createApp } from 'vue';
import '@atengk/spreadsheet-vue/style.css';
import App from './App.vue';

createApp(App).mount('#app');
```

---

## 2. 核心架构与设计不变量

```mermaid
flowchart LR
  subgraph Data["双轨数据绑定"]
    D1["v-model:data (SpreadsheetRecord[])"]
    D2["v-model:snapshot (SpreadsheetSnapshot)"]
  end
  subgraph Core["useSpreadsheet (L2 无头状态机)"]
    Mapper["SheetDataMapper (隐藏字段保全)"]
    Preset["UniverSheetsCorePreset (原生 toolbar/formulaBar/footer)"]
    Events["SheetValueChanged / SelectionChanged / ActiveSheetChanged / BeforeSheetEditStart"]
    Guard["SpreadsheetResizeGuard (0×0 自愈)"]
  end
  D1 <--> Mapper
  Mapper <--> Preset
  D2 <--> Preset
  Preset --> Events
  Guard --> Preset
```

1. **官方 Preset 原生分级**：`header`/`toolbar`/`formulaBar`/`footer` 直接透传至 `UniverSheetsCorePreset`，不再依赖易碎 CSS 类名或 `!important` 强行隐藏；
2. **真只读双保险锁定**：`setReadOnly(true)` 同步执行 `workbook.setEditable(false)` 并在 `BeforeSheetEditStart` 中置 `params.cancel = true`（`setSnapshot` 重建工作簿后自动重新施加）；
3. **真暗黑高对比渲染**：`setTheme('dark' | 'light')` 同时调用 `univerAPI.toggleDarkMode(...)` 与 `univerAPI.setTheme(...)`；`SheetDataMapper` 默认表头不硬编码浅色背景，避免暗黑反白文字失真；
4. **精准事件与干净脏标记**：监听 `SheetValueChanged` 而非宽泛的 `CommandExecuted`，杜绝刚加载只读报表时 `isDirty` 误报，并真实驱动 `selection` 与 `activeSheetId` 响应式更新；
5. **跨实例唯一无障碍标识**：`AtengSpreadsheetModal` 在 `<script lang="ts">` 模块级维护单调计数器生成唯一 `aria-labelledby`，并支持 `closeOnClickModal`、`closeOnPressEscape` 与 `teleportTo`。

---

## 3. 双轨数据绑定与模式分级

### 3.1 业务行对象数组 (`v-model:data`) 与隐藏字段保全

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengSpreadsheet,
  type SpreadsheetColumn,
  type SpreadsheetRecord,
} from '@atengk/spreadsheet-vue';

const columns: SpreadsheetColumn[] = [
  { key: 'employeeNo', title: '工号', width: 110, required: true },
  { key: 'name', title: '姓名', width: 120, required: true },
  { key: 'department', title: '所属部门', width: 160 },
];

const rows = ref<SpreadsheetRecord[]>([
  { _id: '1001', employeeNo: 'EMP-01', name: '张三', department: '架构中心', secretToken: 'tk_1' },
]);
</script>

<template>
  <AtengSpreadsheet v-model:data="rows" :columns="columns" mode="compact" height="420px" />
</template>
```

### 3.2 三态模式默认推导规则

| 渲染模式   | `showToolbar` 默认 | `showFormulaBar` 默认 | `showSheetBar` 默认 | `readOnly` 默认 |
| :--------- | :----------------- | :-------------------- | :------------------ | :-------------- |
| `full`     | `true`             | `true`                | `true`              | `false`         |
| `compact`  | `false`            | `true`                | `false`             | `false`         |
| `readonly` | `false`            | `false`               | `true`              | `true`          |

> 显式传入布尔 Prop（如 `:show-sheet-bar="true"`）优先级高于模式默认推导。

---

## 4. 脱壳模态弹窗与主题热跟随

### 4.1 AtengSpreadsheetModal

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengSpreadsheetModal, type SpreadsheetRecord } from '@atengk/spreadsheet-vue';

const visible = ref(false);
const rows = ref<SpreadsheetRecord[]>([{ sku: 'SKU-001', name: '标准网关', price: 1999 }]);

function handleConfirm(payload: { data: SpreadsheetRecord[] }) {
  rows.value = payload.data;
}
</script>

<template>
  <AtengSpreadsheetModal
    v-model:visible="visible"
    title="批量调价工作台"
    :data="rows"
    :close-on-click-modal="false"
    @confirm="handleConfirm"
  />
</template>
```

- 支持 `#trigger`、`#header`、`#footer`（弹窗动作区）、`#table-header`、`#table-extra`、`#table-footer`、`#loading`、`#empty` 插槽，以及 `cell-change` / `selection-change` / `sheet-activate` / `confirm` / `cancel` 事件转发。

### 4.2 useSpreadsheetThemeSync

```ts
import { ref } from 'vue';
import { useSpreadsheetThemeSync } from '@atengk/spreadsheet-vue';

const mode = ref<'auto' | 'light' | 'dark'>('auto');
const { currentResolvedTheme, destroy } = useSpreadsheetThemeSync(mode, resolved => {
  console.log('主题切换为:', resolved);
});
```

- `auto` 模式下检测顺序：`html.dark` → `true`；`html.light` / `data-theme="light"` / `style.colorScheme === 'light'` → `false`；`data-theme="dark"` / `style.colorScheme === 'dark'` → `true`；仅未显式声明时回落至 `prefers-color-scheme: dark`。

---

## 5. 轻量导出与 ExcelExchangeManager SPI

### 5.1 SpreadsheetExporter

```ts
import { SpreadsheetExporter } from '@atengk/spreadsheet-vue';

// 带 UTF-8 BOM 的防乱码 CSV 下载（内部自动清洗文件名危险字符）
SpreadsheetExporter.exportCsvFromSnapshot(snapshot, 'report.csv');

// 全量工作簿 JSON 快照下载
SpreadsheetExporter.exportJsonFromSnapshot(snapshot, 'workbook.json');

// 纯文本转换
const csv = SpreadsheetExporter.matrixToCsv(sheet.cellData);
const safeName = SpreadsheetExporter.sanitizeFilename('../a:b*.csv', 'sheet', '.csv');
```

### 5.2 ExcelExchangeManager

```ts
import {
  ExcelExchangeManager,
  type ExcelExchangeDriver,
  type SpreadsheetSnapshot,
} from '@atengk/spreadsheet-vue';

const driver: ExcelExchangeDriver = {
  async import(file: File | Blob): Promise<SpreadsheetSnapshot> {
    throw new Error(`TODO: integrate parser for ${file.size} bytes`);
  },
  async export(snapshot: SpreadsheetSnapshot, filename?: string): Promise<Blob> {
    return new Blob([JSON.stringify({ filename, snapshot })]);
  },
};

ExcelExchangeManager.registerDriver(driver);
const blob = await ExcelExchangeManager.export(snapshot, 'report.xlsx');
ExcelExchangeManager.clearDriver();
```

---

## 6. 完整 Props / Expose / CSS 变量速查字典

### 6.1 AtengSpreadsheet Props

| 属性名             | 类型                                  | 默认值         | 说明                           |
| :----------------- | :------------------------------------ | :------------- | :----------------------------- |
| `snapshot`         | `SpreadsheetSnapshot`                 | `undefined`    | Univer 工作簿快照              |
| `data`             | `SpreadsheetRecord[]`                 | `undefined`    | 扁平行对象数组                 |
| `columns`          | `SpreadsheetColumn[]`                 | `undefined`    | 列定义契约                     |
| `mode`             | `'full' \| 'compact' \| 'readonly'`   | `'full'`       | 场景交互模式                   |
| `showToolbar`      | `boolean`                             | 按 `mode` 推导 | 是否显示顶部 Ribbon 与菜单     |
| `showFormulaBar`   | `boolean`                             | 按 `mode` 推导 | 是否显示公式编辑栏             |
| `showSheetBar`     | `boolean`                             | 按 `mode` 推导 | 是否显示底部工作表栏           |
| `readOnly`         | `boolean`                             | 按 `mode` 推导 | 是否锁定只读编辑               |
| `theme`            | `'auto' \| 'light' \| 'dark'`         | `'auto'`       | 主题模式                       |
| `locale`           | `'zh-CN' \| 'en-US' \| (string & {})` | `'zh-CN'`      | 界面语言                       |
| `worker`           | `boolean \| string`                   | `false`        | 公式 Worker 脚本地址或开关     |
| `height` / `width` | `string \| number`                    | `'100%'`       | 容器尺寸                       |
| `debounceWait`     | `number`                              | `200`          | 编辑值变更向外同步的防抖毫秒数 |

### 6.2 AtengSpreadsheetModal 扩展 Props（继承 SpreadsheetProps）

| 属性名                 | 类型                    | 默认值       | 说明                     |
| :--------------------- | :---------------------- | :----------- | :----------------------- |
| `visible`              | `boolean`               | `false`      | 弹窗显隐双向绑定         |
| `title`                | `string`                | `'电子表格'` | 弹窗标题                 |
| `modalWidth`           | `string \| number`      | `'90vw'`     | 非全屏宽度               |
| `modalHeight`          | `string \| number`      | `'85vh'`     | 非全屏高度               |
| `fullscreen`           | `boolean`               | `false`      | 是否默认全屏             |
| `showFullscreenToggle` | `boolean`               | `true`       | 是否显示全屏切换按钮     |
| `confirmText`          | `string`                | `'确定'`     | 确认按钮文本             |
| `cancelText`           | `string`                | `'取消'`     | 取消按钮文本             |
| `closeOnClickModal`    | `boolean`               | `true`       | 点击遮罩是否关闭弹窗     |
| `closeOnPressEscape`   | `boolean`               | `true`       | 按 `Escape` 是否关闭弹窗 |
| `teleportTo`           | `string \| HTMLElement` | `'body'`     | Teleport 挂载目标        |

### 6.3 CSS 变量 (Design Tokens)

| CSS 变量名                        | 浅色默认值                         | 暗黑默认值                         | 说明             |
| :-------------------------------- | :--------------------------------- | :--------------------------------- | :--------------- |
| `--at-spreadsheet-bg`             | `var(--el-bg-color, #ffffff)`      | `var(--el-bg-color, #141414)`      | 容器与弹窗背景色 |
| `--at-spreadsheet-bg-secondary`   | `var(--el-bg-color-page, #f5f7fa)` | `var(--el-bg-color-page, #0a0a0a)` | 头尾次级背景色   |
| `--at-spreadsheet-text-color`     | `#303133`                          | `#e5eaf3`                          | 主文本色         |
| `--at-spreadsheet-text-secondary` | `#606266`                          | `#a3a6ad`                          | 辅助文本色       |
| `--at-spreadsheet-border-color`   | `#dcdfe6`                          | `#363637`                          | 外框边框色       |
| `--at-spreadsheet-border-light`   | `#e4e7ed`                          | `#2b2b2c`                          | 内部分割线色     |
| `--at-spreadsheet-primary-color`  | `#409eff`                          | `#409eff`                          | 主题强调色       |
| `--at-spreadsheet-radius`         | `4px`                              | `4px`                              | 容器与按钮圆角   |
| `--at-spreadsheet-modal-mask`     | `rgba(0, 0, 0, 0.5)`               | `rgba(0, 0, 0, 0.7)`               | 弹窗遮罩色       |
