# sample-spreadsheet-vue 电子表格引擎与交互自验展厅

> 专注于演示与自验 `@atengk/spreadsheet-vue` 在线电子表格、三态模式、真暗黑模式热跟随、只读编辑锁定与脱壳模态弹窗场景。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3017`
- **启动方式**：
  ```bash
  pnpm --filter sample-spreadsheet-vue dev
  ```
- 启动后浏览器访问：`http://localhost:3017`

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置离线自洽 Mock 电子表格快照与花名册数据，无需启动后端即可直接体验完整交互并跑通自动化测试；
- **Local 真实网关模式**：复制 `.env.example` 为 `.env.local` 并配置 `VITE_API_BASE_URL`，重启开发服务即可接入真实业务接口（该文件已被 Git 忽略）。

---

## 3. 核心场景看板与交互路由表

| 场景分类         | 看板组件 / 路由锚点                             | 核心演示与验证重点                                                                           |
| :--------------- | :---------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **全功能工作簿** | `src/views/FullWorkbookView.vue` (`#full`)      | 多 Sheet 切换、公式联动、真暗黑模式同步热跟随、内存快照预览与 CSV/JSON 导出                  |
| **紧凑行填报**   | `src/views/CompactGridView.vue` (`#compact`)    | 原生隐藏 Ribbon 工具栏与底部工作表栏、`v-model:data` 双向绑定、隐藏内部字段保全与响应式回显  |
| **只读审计报表** | `src/views/ReadOnlyAuditView.vue` (`#readonly`) | `setEditable(false)` + `BeforeSheetEditStart` 双保险只读锁定、真实选区同步、`isDirty` 零误报 |
| **脱壳模态弹窗** | `src/views/ModalDialogView.vue` (`#modal`)      | `<Teleport>` 脱壳弹窗、全屏/还原切换、唯一 `aria-labelledby`、焦点管理与 `@confirm` 数据回传 |

---

## 4. 全真自动化回归命令

```bash
pnpm run format:check && \
pnpm --filter @atengk/spreadsheet-vue --filter sample-spreadsheet-vue typecheck && \
pnpm --filter @atengk/spreadsheet-vue --filter sample-spreadsheet-vue lint && \
pnpm --filter @atengk/spreadsheet-vue --filter sample-spreadsheet-vue test && \
pnpm --filter @atengk/spreadsheet-vue --filter sample-spreadsheet-vue build
```

> 详细原理机制、Props/Options 接口清单与生产边界，请参阅核心子包文档：[@atengk/spreadsheet-vue README](../../packages/spreadsheet-vue/README.md)。
