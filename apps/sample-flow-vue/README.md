# sample-flow-vue 企业级流程与审批流转自验展厅

> 专注于演示与自验 `@atengk/flow-vue` 核心特性（流程编排设计器、只读流转追踪器、五态高亮与流动虚线、悬停审批审计浮层、三段式物料面板、属性配置抽屉插槽反转、四向磁吸正交折线防呆、DAG 自动分层排版、静态拓扑图论校验、BPMN 2.0 XML 双向转译、2x/3x DPR 全景防虚快照与防泄密文本矩阵水印、Vue 3 SFC 卡片节点注册以及低代码规则引擎 DAG）在真实业务场景下的开箱使用与交互自验。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3007` (严格遵守 ADR-0001 / ADR-0009 / CONTEXT-MAP 端口契约)
- **启动方式**：
  ```bash
  pnpm --filter sample-flow-vue dev
  ```
- 启动后浏览器访问：`http://localhost:3007`

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置 100% 离线自洽的流程拓扑数据模型（企业费用报销审批流、采购合同会签流、ITSM 运维工单流转流、ETL 规则链管道），无需启动或依赖任何外部物理后端与工作流引擎服务，即可体验全部核心功能与跑通自动化测试；
- **Local 真实网关模式**：若需直连真实微服务网关或后端 Flowable / Camunda 流程引擎服务，复制 `.env.example` 为 `.env.local` 并配置 `VITE_API_BASE_URL`，重启开发服务即可直连真实工作流接口（该环境配置文件已被 Git 严格忽略，CI 零风险）。

---

## 3. 核心场景看板与交互索引表

应用启动后，可通过顶部场景导航 Tab 栏快速切换体验以下 8 大自洽场景看板（支持 URL Query `?scenario=xxx` 响应式记忆与刷新状态保持）：

| 场景分类                    | 场景看板组件                                  | 核心可视化交互操作                                                                                                            | 验证重点                                                                                                           |
| :-------------------------- | :-------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| **基础流程编排设计器**      | `src/scenarios/DesignerBasicScenario.vue`     | 从左侧三段式物料库拖拽图元至画布，正交折线四向吸附连线，使用顶部工具栏与键盘快捷键（Delete/Ctrl+Z/Y/C/V）                     | 验证物料 DND 拖拽、四向磁吸连线防呆、撤销重做历史栈与视口缩放控制                                                  |
| **属性抽屉与表单插槽**      | `src/scenarios/PropertyPanelSlotScenario.vue` | 分别选中审批节点、自动化服务节点、抄送节点与排他网关连线，体验精准审批识别、`isDefault`、原生扩展插槽及 Element Plus 全量接管 | 验证精确审批白名单、连线 `isDefault`、`#node-fields` / `#edge-fields` 透传与 `#panel` 控制反转能力                 |
| **运行态工单流转追踪**      | `src/scenarios/ViewerAuditScenario.vue`       | 通过 `@atengk/flow-vue/viewer` 按需加载，切换阶段/清空运行态，悬停节点查看审计卡片，点击“导出纯净定义 JSON”                   | 验证 `./viewer` 轻量子路径、状态清理、边动画双向刷新、`#audit-popover` 插槽与 `getDefinitionGraph()` 纯净定义导出  |
| **Vue SFC 卡片物料扩展**    | `src/scenarios/VueNodeCustomScenario.vue`     | 从左侧第四组拖拽“审批业务卡片”至画布与普通图元相连，在卡片内部直接点击审批/驳回按钮并调节进度条                               | 验证 `VueNodeRegistry` SFC 单文件组件桥接机制、响应式 Props 原位更新与销毁清理零泄漏                               |
| **图论静态校验与 DAG 排版** | `src/scenarios/ValidatorLayoutScenario.vue`   | 切换合法/孤岛/网关缺条件/死循环 4 类预设拓扑，点击“执行拓扑静态校验”，点击“DAG 水平(LR)/垂直(TB)排版”                         | 验证 `FlowValidator` 5 大图论规则校验、红色脉冲呼吸高亮动画（`@keyframes at-flow-pulse-error`）与 DAG 分层排版算法 |
| **BPMN 2.0 协议双向转译**   | `src/scenarios/BpmnAdapterScenario.vue`       | 点击“导出 BPMN 2.0 XML”查看生成文本，点击“下载 .bpmn”，上传外部 BPMN 文件或修改 XML 文本后点击“应用至画布”                    | 验证 `BpmnAdapter` 纯原生 TS 转译（Flowable/Camunda 兼容）、Bounds 中心坐标与 Waypoint 折点无损互转                |
| **全景快照与防泄密水印**    | `src/scenarios/SnapshotWatermarkScenario.vue` | 配置水印文本/角度，切换 PNG/JPEG/WebP/SVG，选择 1x/2x/3x DPR，点击“原地生成快照预览”或“物理下载快照”                          | 验证最小外接矩形自适应计算、视网膜 2x/3x DPR 抗锯齿高清防虚、矢量 SVG 导出与倾斜文本矩阵防泄密水印                 |
| **低代码规则引擎 DAG 拓扑** | `src/scenarios/RulesEngineDagScenario.vue`    | 查看输入源、规则过滤、清洗转换与汇聚输出拓扑，尝试反向违规连线观察拦截，点击“触发数据流模拟执行”查看终端日志                  | 验证规则链专用物料分组、`BeforeConnectHook` 规则链拓扑鉴权守卫与动态节点数据流染色                                 |

---

### 💡 高频特色交互与自验热键速查卡

在展厅自验过程中，可通过以下键盘与鼠标微交互秒级体验设计器与追踪器的工业级特性：

| 特色交互场景            | 触发方式与操作口诀                                                 | 预期交互反馈                                                                          |
| :---------------------- | :----------------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| **键盘快捷键操作**      | 选中节点后按 `Delete` 删除；按 `Ctrl + Z` 撤销，按 `Ctrl + Y` 重做 | 节点平滑移除或恢复，历史操作栈完整回退；多选图元按 `Ctrl + C` / `Ctrl + V` 原地克隆   |
| **拓扑连线防呆守卫**    | 拖动连线连向节点自身，或从终点节点反向连出                         | 触发 `beforeConnect` 拦截守卫，连线自动弹回，状态栏即时提示拓扑违规原因               |
| **图论异常脉冲高亮**    | 在校验排版看板选择“异常注入”并点击“执行静态校验”                   | 涉事节点边框即刻呈现红色发光脉冲呼吸动画（`at-flow-pulse-error`），右侧滑出诊断报告   |
| **页面滚轮防冲突**      | 在运行态追踪看板中直接滚动鼠标滚轮                                 | 仅外层主页面滚动，画布视口不误缩放；必须**按住 `Ctrl` 键配合滚轮**才触发画布缩放      |
| **SmartFocus 待办定位** | 在运行态看板点击“🎯 SmartFocus 待办定位”按钮                       | 画布视口平滑平移居中至当前处理中（Processing）或待办（Pending）节点，消除大图盲目寻迹 |
| **表单插槽 100% 反转**  | 在属性抽屉看板点击切换“抽屉表单形态”                               | 属性抽屉在极简原生无依赖表单与 Element Plus `<el-form>` 高阶表单间即时无缝切换        |

---

## 4. 全真自动化回归命令

在自验展厅与核心子包交付前，必须在本地依次执行并通过以下四道全真质量门禁：

```bash
pnpm run format:check && \
pnpm --filter @atengk/flow-vue --filter sample-flow-vue typecheck && \
pnpm --filter @atengk/flow-vue --filter sample-flow-vue lint && \
pnpm --filter @atengk/flow-vue --filter sample-flow-vue test && \
pnpm --filter @atengk/flow-vue --filter sample-flow-vue build
```

> 详细原理机制、Props/Options 强类型契约清单与生产防御边界，请参阅核心子包权威真理源文档：[@atengk/flow-vue README](../../packages/flow-vue/README.md)。
