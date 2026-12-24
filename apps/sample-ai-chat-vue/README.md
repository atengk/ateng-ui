# sample-ai-chat-vue 企业级 AI 智能体会话与 Artifacts 体验展厅

> 专注于演示与自验 `@atengk/ai-chat-vue` 核心特性在真实业务场景下的开箱使用、视觉交互与暗黑/移动端全视口自验。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3011`
- **启动方式**：
  ```bash
  pnpm --filter sample-ai-chat-vue dev
  ```
- 启动后浏览器访问：`http://localhost:3011`

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置离线自洽全真 Mock 流式引擎（`src/mock/mockStream.ts`），无需启动任何外部后端或大模型网关即可直接体验全量 9 大场景交互与跑通自动化测试；
- **Local 真实网关模式**：复制本目录 `.env.example` 为 `.env.local` 并修改 `VITE_API_BASE_URL`，重启开发服务即可直连真实大模型端点（`.env.local` 已被 Git 忽略）。

---

## 3. 核心场景看板与交互路由表

| 场景分类                                 | 场景看板组件                    | 核心可视化交互操作                                                                                           | 验证重点                                                                        |
| :--------------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| **场景一：基础流式打字机**               | `BasicStreamScenario.vue`       | 发送问题、中止传输、重新生成、原位编辑（`Ctrl+Enter`/`Esc`）、时间戳开关与整轮导出                           | SSE 流式状态机、并发代际防护、工具栏与 `exportConversation`                     |
| **场景二：DeepSeek R1 深度思考链**       | `ReasoningStreamScenario.vue`   | 触发思考流，观察脉冲点与实时跳表计时、自动折叠、一键复制思考链路                                             | `ReasoningDemuxer` 多路解复用提取 `<think>` 与实时计时器                        |
| **场景三：KaTeX 数学与 Mermaid 图表**    | `RichRenderScenario.vue`        | 切换全景用例/数学矩阵/OAuth2 时序图；代码块切行号/折行/折叠/下载；Mermaid 切源码/缩放/SVG 导出               | `MarkdownPipeline` 外链安全、响应式表格、IDE 代码块与暗黑自适应 Mermaid         |
| **场景四：高频吞吐与滚动锚定**           | `HighThroughputScenario.vue`    | 生成长篇白皮书或 Axios 源码，切换全速 RAF / 15ms / 30ms、上翻脱离锚定与「立即刷盘」                          | `RenderThrottler` 60fps 批处理、确定性排空与智能视口锚定                        |
| **场景五：MCP 工具调用与人机审批**       | `ToolApprovalScenario.vue`      | 自动查天气、敏感删表 HITL 批准/驳回、运行时热插拔开关挂载/卸载集群监控工具                                   | Function Calling / MCP 全双工、`registerTool`/`unregisterTool` 与耗时/JSON 复制 |
| **场景六：Artifacts 多版本工作台**       | `ArtifactDiffScenario.vue`      | 生成 Vue 卡片 v1 → v2、HTML 实时沙箱仪表盘与 Markdown ADR 文档，自由切换内置 LCS Diff 与 Monaco Diff         | 不可变版本链、纯 TS 行级 LCS Diff、HTML/Markdown 预览与 `#diff` 插槽反转        |
| **场景七：多模态附件与原生灯箱**         | `MultiModalScenario.vue`        | 一键发送示例架构图点击唤起原生 `<dialog>` 顶层灯箱、拖拽文件、Ctrl+V 贴图与 10MB 护栏                        | `uploadHandler` SPI、防闪烁拖拽、原生轻点关闭灯箱与 ObjectURL 确定性回收        |
| **场景八：多会话工作台与 DLP 防线**      | `SessionManagementScenario.vue` | 左侧检索/置顶/新建/重命名/删除会话、输入 `/` 或点图标开斜杠菜单、触发发送与编辑双端 DLP 阻断/脱敏及 504 自愈 | `useAiChatSessions` 检索置顶、IME 守卫、发送/编辑全链路 `beforeSend` 合规防线   |
| **场景九：企业 RAG 命名 SSE 与异步存储** | `RagCitationsScenario.vue`      | 触发命名 SSE 多路分流，直接点击正文蓝色 `[1]`/`[2]` 角标联动展开并定位右侧溯源抽屉                           | `SseEventRouter` 多路分流、行内可点击角标、相关度进度条与异步 `StorageAdapter`  |

---

## 4. 全真自动化回归命令

```bash
pnpm run format:check && \
pnpm --filter @atengk/ai-chat-vue --filter sample-ai-chat-vue typecheck && \
pnpm --filter @atengk/ai-chat-vue --filter sample-ai-chat-vue lint && \
pnpm --filter @atengk/ai-chat-vue --filter sample-ai-chat-vue test && \
pnpm --filter @atengk/ai-chat-vue --filter sample-ai-chat-vue build
```

> 详细原理机制、Props/Options 接口清单与生产边界，请参阅核心子包文档：[@atengk/ai-chat-vue README](../../packages/ai-chat-vue/README.md)。
