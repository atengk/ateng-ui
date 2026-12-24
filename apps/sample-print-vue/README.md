# sample-print-vue 打印调度与排版体验展厅

> 专注于演示与自验 `@atengk/print-vue` 核心特性在真实企业级单据排版、多驱动打印调度、安全净化与暗黑模式适配场景下的开箱使用与交互自验。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3014`
- **启动方式**：
  ```bash
  pnpm --filter sample-print-vue dev
  ```
- 启动后浏览器访问：`http://localhost:3014`

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置离线自洽出库单与模拟 C-Lodop 打印机设备池，无需启动外部服务或连接物理外设即可体验全部 5 大看板并跑通自动化回归；
- **硬件实装联调模式**：在本地启动 C-Lodop 服务（端口 `8443` / `8000` / `18000`），切换至「C-Lodop 硬件控制台」关闭模拟开关后即可直连物理打印机联调连续走纸与偏移校准。

---

## 3. 核心场景看板与交互路由表

| 场景分类                   | 场景看板组件 / Hash 路由                               | 核心可视化交互操作                                                      | 验证重点                                                                            |
| :------------------------- | :----------------------------------------------------- | :---------------------------------------------------------------------- | :---------------------------------------------------------------------------------- |
| **多驱动与样式保真调试**   | `src/views/DriverDebugView.vue` (`#/drivers`)          | 触发 `print()`、`v-print` 对象指令、PDF 导出及填入逃逸测试 CSS          | 样式抓取、`<style>` 逃逸净化、`taskName` 转义、表单状态克隆与 PDF URL 卸载释放      |
| **多规格纸张与单据预设**   | `src/views/StandardSheetsView.vue` (`#/sheets`)        | 切换纸张规格/方向/边距/缩放/标尺网格，切换发票、小票、面单、标签 4 预设 | 毫米标尺十字准星、强制分页符 `<AtengPrintBreak />` 与 4 大高频单据开箱即用          |
| **长单据动态分页防撕裂**   | `src/views/PaginationView.vue` (`#/pagination`)        | 切换 30~150 行数据规模、开关自动分页、切换 A4/A5/241mm 及往返切换 Tab   | `ResizeObserver` / `onActivated` 唤醒重算、`thead` 续表头、`tfoot` 末页保留与防截断 |
| **批量并发打印队列调度**   | `src/views/BatchQueueView.vue` (`#/batch-queue`)       | 配置并发度 1~5、启动 10~100 张任务、暂停/恢复/取消及故障单据精准重试    | `PrintQueueCoordinator` 限流隔离、精确失败集合追踪与 `escapeHtml` 安全渲染模板      |
| **C-Lodop 硬件直连控制台** | `src/views/LodopTerminalView.vue` (`#/lodop-terminal`) | 切换在线/离线模拟降级、通道绑定/解绑、电子印章倾斜与套打校准器          | 端口探针、原型链安全持久化、`useId()` 印章、校准器暗黑配色与超界偏移钳制            |

---

## 4. 全真自动化回归命令

```bash
pnpm run format:check && \
pnpm --filter @atengk/print-vue --filter sample-print-vue typecheck && \
pnpm --filter @atengk/print-vue --filter sample-print-vue lint && \
pnpm --filter @atengk/print-vue --filter sample-print-vue test && \
pnpm --filter @atengk/print-vue --filter sample-print-vue build
```

> 详细原理机制、Props/Options 接口清单与生产边界，请参阅核心子包文档：[@atengk/print-vue README](../../packages/print-vue/README.md)。
