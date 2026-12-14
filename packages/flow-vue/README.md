# @atengk/flow-vue 企业级流程设计与流转可视化扩展套件

> 面向现代 Web 应用与企业级审批流、状态机的工业级流程设计与流转可视化扩展套件，归属于系统四层洋葱拓扑之 **L2 专用能力/领域扩展层**。遵循“纯 Vue 3 驱动、强类型契约、零具体 UI 依赖、深模块解耦、确定性生命周期治理”设计，深度集成 LogicFlow 2.x 核心引擎，支持正交折线四向磁吸路由、开箱即用拓扑防呆守卫、三段式物料面板、属性配置抽屉、全量插槽控制反转、五态运行轨迹动效与悬停审计浮层、静态拓扑图论校验引擎、BPMN 2.0 工业协议双向转译、2x/3x DPR 全景防虚快照与安全文本矩阵水印、Vue 3 SFC 卡片节点注册以及低代码规则引擎 DAG 拓扑编排。

---

## 0. 特性与公共 API 全景速查矩阵

| 特性分类             | 特性名称               | 核心门面 / 组件 / Hook                                                       | 关键参数 / Props / Emits                                                                                                                                                           | 核心行为说明                                                                                                                                             | 锚定验证源头 (*Test / Sample)                                                                                                                                                     |
| :------------------- | :--------------------- | :--------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **画布核心**         | 流程画布组件           | `<AtengFlowCanvas />`                                                        | `modelValue, options, disabled, @node:click, @edge:click, @blank:click, @change, @ready`                                                                                           | 基础流程拓扑画布容器，集成 ResizeObserver 几何自愈、纯净脏对比防误重绘、历史栈与 `getDefinitionGraph()` 纯净导出                                         | [AtengFlowCanvas.test.ts](./test/AtengFlowCanvas.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                       |
| **无头逻辑**         | 流程无头状态机 Hook    | `useFlow(options?)`                                                          | `(options?: UseFlowOptions) -> UseFlowReturn`                                                                                                                                      | 纯响应式状态机，暴露 `init, render, getGraphData, getDefinitionGraph, zoomIn, zoomOut, fitView, undo, redo, destroy` 等原子操作门面                      | [useFlow.test.ts](./test/useFlow.test.ts)                                                                                                                                         |
| **设计器主容器**     | 工业级流程编排设计器   | `<AtengFlowDesigner />`                                                      | `v-model, stencilGroups, customVueNodes, beforeConnect, approvalNodeTypes, panelWidth, showPanel, #stencil, #panel, #panel-extra, #node-fields, #edge-fields, #toolbar, @validate` | 工业级流程编排设计器，组装三段式物料面板、画布、智能对齐线（Snapline）、四向吸附正交连线、透传增量表单插槽的抽屉与 `getDefinitionGraph()`                | [AtengFlowDesigner.test.ts](./test/AtengFlowDesigner.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                   |
| **流转追踪器**       | 运行态只读流转追踪器   | `<AtengFlowViewer />`                                                        | `v-model, statusMap, focusActiveNode, wheelZoomGuard, showMiniToolbar, #audit-popover, #mini-toolbar`                                                                              | 零扩展内核驱动的只读追踪容器，支持 `statusMap` 移除/置空清理残留属性与边动画双向刷新、悬停审计浮层、SmartFocus、WheelZoomGuard 与 `getDefinitionGraph()` | [AtengFlowViewer.test.ts](./test/AtengFlowViewer.test.ts) / [ViewerAuditScenario.vue](../../apps/sample-flow-vue/src/scenarios/ViewerAuditScenario.vue)                           |
| **轻量子路径**       | 运行态只读轻量子路径   | `@atengk/flow-vue/viewer`                                                    | `AtengFlowViewer, ApprovalCardNode, registerPresetNodes, VueNodeRegistry, FlowSnapshot, sanitizeFlowGraph, exportDefinitionGraph`                                                  | 彻底剥离设计器、校验器、排版引擎、BPMN 转译器与 `@logicflow/extension` 的轻量分发入口                                                                    | [definitionGraph.test.ts](./test/definitionGraph.test.ts) / [ViewerAuditScenario.vue](../../apps/sample-flow-vue/src/scenarios/ViewerAuditScenario.vue)                           |
| **定义净化导出**     | 定义态净化与几何保真   | `sanitizeFlowGraph / exportDefinitionGraph / DEFAULT_RUNTIME_PROPERTY_KEYS`  | `(graph, options?) -> FlowGraph, (lf, options?) -> FlowGraph`                                                                                                                      | 深拷贝剥离 `status` / `executionStatus` / `audit` / `auditCount` / `__hasError` 等瞬态键，并从模型回填节点宽高与连线 `pointsList`                        | [definitionGraph.test.ts](./test/definitionGraph.test.ts) / [ViewerAuditScenario.vue](../../apps/sample-flow-vue/src/scenarios/ViewerAuditScenario.vue)                           |
| **物料面板**         | 三段式图元物料库       | `<AtengFlowStencil />`                                                       | `groups, lf, title, @dragstart, @item:click`                                                                                                                                       | 遵循事件/任务/网关三段式规范分类展示预设图元，支持关键词过滤与 LogicFlow DND 拖拽投递                                                                    | [presets.test.ts](./test/presets.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                                       |
| **属性抽屉**         | 元素属性配置抽屉       | `<AtengFlowPropertyPanel />`                                                 | `element, disabled, title, approvalNodeTypes, @update:property, @update:properties, @close, #header, #footer, #node-fields, #edge-fields, #extra`                                  | 精确审批节点白名单识别、连线 `isDefault` 默认流配置与纯原生无依赖表单，支持节点/连线增量扩展与回写函数插槽作用域                                         | [AtengFlowPropertyPanel.test.ts](./test/AtengFlowPropertyPanel.test.ts) / [PropertyPanelSlotScenario.vue](../../apps/sample-flow-vue/src/scenarios/PropertyPanelSlotScenario.vue) |
| **顶部工具栏**       | 控制栏动作矩阵         | `<AtengFlowToolbar />`                                                       | `lf, canUndo, canRedo, disabled, @zoom-in, @fit-view, @undo, @redo, @clear, @layout, @toggle-grid, @toggle-minimap, @validate`                                                     | 集成缩放控制、Undo/Redo、网格切换、小地图开关、防误触清空弹层、自动排版与静态拓扑校验触发                                                                | [AtengFlowToolbar.test.ts](./test/AtengFlowToolbar.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                     |
| **业务卡片**         | 预设审批卡片节点       | `<ApprovalCardNode />`                                                       | `node: FlowNode, graph: FlowGraph, showActions, disabled, updateProperties`                                                                                                        | 预设审批卡片，带头像、状态胶囊、进度条与快捷审批动作；只读态与静默模式强制隐藏操作按钮并拦截点击写操作                                                   | [VueNodeRegistry.test.ts](./test/VueNodeRegistry.test.ts) / [VueNodeCustomScenario.vue](../../apps/sample-flow-vue/src/scenarios/VueNodeCustomScenario.vue)                       |
| **审批节点匹配**     | 审批类型白名单匹配器   | `isApprovalNodeType / DEFAULT_APPROVAL_NODE_TYPES`                           | `(type, customTypes?) -> boolean`                                                                                                                                                  | 精确判定审批节点类型，严格排除 `service-task` / `cc-task`，支持业务追加自定义审批卡片类型                                                                | [presets.test.ts](./test/presets.test.ts) / [PropertyPanelSlotScenario.vue](../../apps/sample-flow-vue/src/scenarios/PropertyPanelSlotScenario.vue)                               |
| **Vue 节点注册**     | SFC 自定义卡片适配机制 | `VueNodeRegistry`                                                            | `register(target, type, component, options?)`                                                                                                                                      | 将普通 Vue 3 SFC 单文件组件桥接注册为 LogicFlow 自定义卡片节点，响应式 Props 注入、原地 Diff 更新与销毁确定性清理                                        | [VueNodeRegistry.test.ts](./test/VueNodeRegistry.test.ts) / [VueNodeCustomScenario.vue](../../apps/sample-flow-vue/src/scenarios/VueNodeCustomScenario.vue)                       |
| **Vue 节点注册**     | 声明式组件快捷注册函数 | `registerVueNode(lf, type, component, options?)`                             | `(lf: LogicFlow, type: string, component: Component, options?: VueNodeOptions) => void`                                                                                            | 便捷函数将单文件组件直接注册到 LogicFlow 实例，指定宽高等几何参数                                                                                        | [VueNodeRegistry.test.ts](./test/VueNodeRegistry.test.ts) / [VueNodeCustomScenario.vue](../../apps/sample-flow-vue/src/scenarios/VueNodeCustomScenario.vue)                       |
| **静态拓扑校验**     | 流程静态校验引擎       | `FlowValidator`                                                              | `validate(graph) -> FlowValidationResult, hasErrors(result) -> boolean`                                                                                                            | 纯原生 TypeScript 校验 5 大图论刚性规则（起止唯一性、连通孤岛、排他网关分支与条件、无出口死循环检测）并输出结构化诊断实体集合                            | [FlowValidator.test.ts](./test/FlowValidator.test.ts) / [ValidatorLayoutScenario.vue](../../apps/sample-flow-vue/src/scenarios/ValidatorLayoutScenario.vue)                       |
| **规则代号枚举**     | 拓扑校验规则常量字典   | `FlowValidationRuleCode`                                                     | `START_NODE_MISSING, DEADLOCK_CYCLE, GATEWAY_BRANCH_INSUFFICIENT 等`                                                                                                               | 结构化图论校验错误分类代号枚举字典                                                                                                                       | [FlowValidator.test.ts](./test/FlowValidator.test.ts) / [ValidatorLayoutScenario.vue](../../apps/sample-flow-vue/src/scenarios/ValidatorLayoutScenario.vue)                       |
| **自动排版**         | DAG 分层排版引擎       | `AutoLayoutEngine`                                                           | `layout(graph, options?) -> FlowGraph, animateLayout(lf, graph, options?)`                                                                                                         | 基于有向无环图分层拓扑算法，计算 Rank 与节点间距，支持水平 (LR) 与垂直 (TB) 规整重排、平滑缓动动画与折点自适应更新                                       | [AutoLayoutEngine.test.ts](./test/AutoLayoutEngine.test.ts) / [ValidatorLayoutScenario.vue](../../apps/sample-flow-vue/src/scenarios/ValidatorLayoutScenario.vue)                 |
| **BPMN 转译器**      | BPMN 2.0 工业协议互转  | `BpmnAdapter`                                                                | `toBpmnXml(graph, options?) -> string, fromBpmnXml(xml) -> FlowGraph`                                                                                                              | 纯原生双向协议转译，兼容 Flowable/Camunda 标准规范，精确还原 Bounds 中心坐标、折点 Waypoint 与办理人/条件扩展属性                                        | [BpmnAdapter.test.ts](./test/BpmnAdapter.test.ts) / [BpmnAdapterScenario.vue](../../apps/sample-flow-vue/src/scenarios/BpmnAdapterScenario.vue)                                   |
| **全景高清快照**     | 高清防虚快照导出工具   | `FlowSnapshot`                                                               | `computeBoundingBox, getSvgString, getSnapshot, download`                                                                                                                          | 最小外接边界自适应计算，2x/3x DPR 视网膜高清防虚栅格化，矢量 SVG 导出与自定义防泄密矩阵文本水印                                                          | [FlowSnapshot.test.ts](./test/FlowSnapshot.test.ts) / [SnapshotWatermarkScenario.vue](../../apps/sample-flow-vue/src/scenarios/SnapshotWatermarkScenario.vue)                     |
| **五态枚举与字典**   | 执行状态枚举与样式映射 | `FlowExecutionStatus / STATUS_TEXT_MAP / STATUS_BADGE_CLASS_MAP`             | `FlowExecutionStatus.*, Record<ExecutionStatus, string>`                                                                                                                           | 统一提供五态运行时枚举（COMPLETED/PROCESSING/REJECTED/PENDING/TERMINATED）与中文文案、专属 CSS 徽标映射字典                                              | [types.ts](./src/types.ts) / [ViewerAuditScenario.vue](../../apps/sample-flow-vue/src/scenarios/ViewerAuditScenario.vue)                                                          |
| **预设图元注册**     | 核心预设图元与拓扑防呆 | `registerPresetNodes`                                                        | `(lf: LogicFlow, beforeConnect?: BeforeConnectHook) => void`                                                                                                                       | 注册开始、结束、审批任务、服务任务、排他网关、并行网关与折线/贝塞尔连线，内置自环/起止点/重复连线防呆守卫                                                | [presets.test.ts](./test/presets.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                                       |
| **图元枚举与元数据** | 预设图元类型与徽标字典 | `FlowNodeType / NODE_TYPE_LABEL_MAP / NODE_TYPE_ICON_MAP / getNodeBadgeIcon` | `FlowNodeType.*, NODE_TYPE_LABEL_MAP, getNodeBadgeIcon(type) -> string`                                                                                                            | 标准化图元类型标识字典（如 `flow:start`）、显示名称映射与小徽标图标解析函数                                                                              | [presets.test.ts](./test/presets.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                                       |
| **物料常量**         | 默认三段式物料分组     | `DEFAULT_STENCIL_GROUPS`                                                     | `StencilGroup[]`                                                                                                                                                                   | 默认物料预设分组配置（事件类、任务类、网关控制类）                                                                                                       | [presets.test.ts](./test/presets.test.ts) / [DesignerBasicScenario.vue](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)                                       |
| **插件安装**         | 全局组件独立注册器     | `install(app) / default`                                                     | `(app: App) => void`                                                                                                                                                               | 批量向 Vue 应用注册 `AtengFlowCanvas, AtengFlowDesigner, AtengFlowViewer, AtengFlowStencil, AtengFlowPropertyPanel, AtengFlowToolbar, ApprovalCardNode`  | [index.ts](./src/index.ts) / [main.ts](../../apps/sample-flow-vue/src/main.ts)                                                                                                    |

---

## 1. 模块定位与 pnpm 坐标

`@atengk/flow-vue` 归属于 `ateng-ui` 基础设施套件的 **L2 专用能力/领域扩展层 (Extension Layer)**，专注于企业级现代审批流、状态机可视化与低代码规则拓扑编排。

- **npm 坐标**：`@atengk/flow-vue`
- **源码工程**：`packages/flow-vue`
- **自验展厅**：`apps/sample-flow-vue`（固定端口 `3007`）
- **底层依赖**：依赖 `@atengk/core` (L0) 与 `@atengk/vue` (L1)，严格与具体 UI 表现库（如 Element Plus）解耦；
- **peerDependencies 契约**：要求 `vue: ^3.5.0`，`@logicflow/core: ^2.0.0`。

### 安装依赖

```bash
# 全量设计器场景（含 MiniMap / @logicflow/extension）
pnpm add @atengk/flow-vue @logicflow/core @logicflow/extension @atengk/core @atengk/vue vue

# 仅嵌入只读运行态流转追踪场景（免安装 @logicflow/extension）
pnpm add @atengk/flow-vue @logicflow/core @atengk/core @atengk/vue vue
```

> 轻量子路径 `@atengk/flow-vue/viewer` 内部仅依赖 `@logicflow/core`，`package.json` 已通过 `peerDependenciesMeta` 将 `@logicflow/extension` 标记为可选。若应用仅展示审批进度与导出快照/纯净定义图，可直接从 `@atengk/flow-vue/viewer` 按需导入，彻底隔离设计器、图论校验器、自动排版与 BPMN 转译器。

---

## 2. 核心架构与设计不变量

### 2.1 四层洋葱拓扑位置

```mermaid
flowchart TD
    subgraph L3["L3 表现与高阶组件层 (UI & Suite Layer)"]
        EP["@atengk/element-plus<br/>(业务视图 / OA 审批管理后台)"]
    end

    subgraph L2["L2 专用能力/领域扩展层 (Extension Layer)"]
        FLOW["@atengk/flow-vue<br/>(企业级流程设计与流转可视化扩展)"]
    end

    subgraph L1["L1 无头响应式层 (Headless Layer)"]
        VUE["@atengk/vue<br/>(Vue 3 无头 Composables / 零 UI 依赖)"]
    end

    subgraph L0["L0 纯原生核心底座 (Core Layer)"]
        CORE["@atengk/core<br/>(无框架纯 TS 契约与网络层 / AuthManager / Tracing)"]
    end

    EP --> FLOW
    FLOW --> VUE
    FLOW --> CORE
    VUE --> CORE
```

### 2.2 双轨设计态与流转追踪态交互时序图

```mermaid
sequenceDiagram
    autonumber
    actor User as 业务视图 / 用户
    participant Designer as <AtengFlowDesigner />
    participant Viewer as <AtengFlowViewer />
    participant LF as LogicFlow Engine (2.x)
    participant Stencil as AtengFlowStencil (物料)
    participant Panel as AtengFlowPropertyPanel
    participant Validator as FlowValidator (图论校验)
    participant BPMN as BpmnAdapter (2.0 XML)
    participant Snapshot as FlowSnapshot (快照)

    alt 1. 设计态流转 (Designer Workflow)
        User->>Designer: 挂载设计器容器 (v-model="graphData")
        Designer->>LF: 初始化画布实例 (四向磁吸 / Snapline / 快捷键)
        User->>Stencil: DND 拖拽预设图元或 Vue SFC 审批卡片
        Stencil->>LF: 派发图元创建并建立正交磁吸连线
        LF->>LF: 触发 beforeConnect 连线防呆校验 (禁止自环/起止规则)
        User->>Panel: 点击图元滑出属性抽屉 (支持 #panel 插槽反转)
        Panel->>Designer: 双向回写 element.properties 并推入 Undo/Redo 历史栈
        User->>Validator: 点击保存 / 校验流程
        Validator->>LF: 5大图论规则断言，涉事节点闪烁红色呼吸光效
        User->>BPMN: 点击导出 BPMN
        BPMN-->>User: 输出标准 BPMN 2.0 XML (Flowable/Camunda 兼容)
    else 2. 运行态追踪 (Viewer Workflow)
        User->>Viewer: 传入业务图谱与 statusMap (工单详情流转)
        Viewer->>LF: 启动严格只读模式 (禁止拖拽与连线编辑)
        Viewer->>LF: 渲染五态高亮与呼吸流动虚线
        Viewer->>Viewer: SmartFocus 自动平移视口聚焦待办节点
        User->>Viewer: 鼠标悬停图元
        Viewer->>User: 弹出悬停审批审计浮层 (支持 #audit-popover 插槽反转)
        User->>Snapshot: 点击全景快照导出
        Snapshot-->>User: 2x/3x DPR 视网膜抗锯齿 PNG / 矢量 SVG (含防泄密安全水印)
    end
```

### 2.3 四大核心设计不变量

1. **L2 专用扩展层解耦与框架中立不变量 (L2 Decoupling & Framework Neutrality Invariant)**：
   - `@atengk/flow-vue` 作为专业工作流扩展套件，坚守 L2 纯原生中立定位，**绝对严禁直接硬编码依赖任何具体 UI 库（如 Element Plus）**；
   - 内部面板样式一律以 `.at-flow-*` 命名空间隔离并使用 `--at-flow-*` CSS 变量；
   - 采用 100% 插槽控制反转（Slot Inversion）架构，对外暴露 `#stencil`、`#panel`、`#toolbar` 与 `#audit-popover` 具名插槽，上层业务使用 Element Plus 时可通过 `<el-form>`、`<el-timeline>` 零胶水无缝替换接管。

2. **设计态与只读流转追踪态双轨分离不变量 (Dual-Track Design/Viewer Invariant)**：
   - **设计态 (`<AtengFlowDesigner />`)**：面向流程编排与管理后台，组装物料面板、Snapline 磁吸对齐线、快捷键体系（Delete/Ctrl+Z/Y/C/V）、属性抽屉与静态校验；
   - **流转追踪态 (`<AtengFlowViewer />`)**：面向工单详情与审批履历页，严格开启 `isSilentMode: true` 物理只读锁定，隐藏所有连线锚点，彻底杜绝误触或非授权篡改；标配五态运行动效、审批审计浮层、`SmartFocus` 智能待办定位与 `WheelZoomGuard` 页面滚轮防冲突守卫。

3. **确定性四步生命周期销毁与内存零泄漏不变量 (Deterministic Four-Step Lifecycle Cleanup Invariant)**：
   - 针对 LogicFlow 图形引擎、SVG 画布与 Vue 3 SFC 自定义节点实例池，在组件销毁钩子（`onUnmounted`）中严格执行“四步清理”：
     1. **尺寸解绑**：解绑 `ResizeObserver` 视口监听句柄，清除重试定时器；
     2. **实例池回收**：遍历销毁所有通过 `VueNodeRegistry` 挂载的 Vue 3 SFC 虚拟节点并清理 DOM 挂载点；
     3. **事件卸载**：注销画布全局键盘快捷键、右键菜单与 MiniMap 缩略图物理事件监听；
     4. **引擎销毁**：显式调用 `lf.destroy()` 释放底座资源并置空引用，彻底消除离线回调悬挂与内存泄漏。

4. **图论连线防呆与拓扑静态校验不变量 (Topology Guard & Static Validation Invariant)**：
   - **前置连线守卫 (`beforeConnect`)**：在拖拽连线握手阶段实施毫秒级图论拦截（禁止自环连线、开始节点不可连入、结束节点不可连出、相同节点禁止重复连线），非法连线即时弹回；
   - **静态校验引擎 (`FlowValidator`)**：纯原生 TypeScript 实现 5 大刚性图论规则校验（起止节点唯一性、连通孤岛、排他网关分支数与流转条件缺失、无出口死循环检测）；
   - **视觉自愈与精准定位**：校验发现异常时，涉事节点自动挂载 `.at-flow-node--error` 呈现红色脉冲发光呼吸动画（`@keyframes at-flow-pulse-error`），支持视口平滑居中聚焦。

---

## 3. 工业级可视化流程编排设计器套件 (AtengFlowDesigner)

`AtengFlowDesigner` 是面向现代企业级 BPMN 流程编排、费用报销审批流与规则引擎 DAG 设计打造的一站式可视化编排设计器。它在底层深度封装了 LogicFlow 核心底座，内置了三段式物料面板 (`AtengFlowStencil`)、四向磁吸正交平滑折线、操作控制栏 (`AtengFlowToolbar`)、右侧可配置属性抽屉 (`AtengFlowPropertyPanel`)、键盘快捷键体系以及图论拓扑防呆连线守卫。

---

### 3.1 开箱即用设计器与三段式物料面板 (AtengFlowStencil)

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type {
  FlowGraph,
  FlowOptions,
  FlowNode,
  FlowEdge,
  FlowElementData,
  LayoutDirection,
} from '@atengk/flow-vue';

/**
 * 物料面板分组契约。
 */
export interface StencilGroup {
  /** 分组唯一标识（如 'events' | 'tasks' | 'gateways'） */
  id: string;
  /** 分组标题 */
  title: string;
  /** 组内物料图元清单 */
  items: StencilItem[];
}

/**
 * 物料图元条目契约。
 */
export interface StencilItem {
  /** 图元类型标识（如 'flow:start', 'flow:user-task'） */
  type: string;
  /** 显示标题 */
  label: string;
  /** 图元说明描述 */
  description?: string;
  /** 图标字符或 SVG */
  icon?: string;
  /** 拖拽至画布时初始化的节点配置 */
  nodeConfig?: Partial<FlowNode>;
}

/**
 * AtengFlowDesigner 核心 Props 契约。
 */
export interface AtengFlowDesignerProps {
  /** 流程图双向绑定数据（包含 nodes 与 edges） */
  modelValue?: FlowGraph;
  /** LogicFlow 底层原始配置项 */
  options?: FlowOptions;
  /** 物料分组配置列表（默认提供事件/任务/网关三段式分组） */
  stencilGroups?: StencilGroup[];
  /** 自定义连线前置守卫钩子（返回 false 阻断连线） */
  beforeConnect?: (sourceNode: FlowNode, targetNode: FlowNode) => boolean | string;
  /** 容器宽度（默认 '100%'） */
  width?: string | number;
  /** 容器高度（默认 '100%'） */
  height?: string | number;
  /** 是否禁用设计编辑（只读） */
  disabled?: boolean;
  /** 是否启用顶部操作工具栏（默认 true） */
  showToolbar?: boolean;
  /** 是否启用键盘快捷键（默认 true） */
  enableKeyboard?: boolean;
  /** 是否启用右侧属性配置抽屉（默认 true） */
  showPanel?: boolean;
  /** 右侧属性配置抽屉宽度（默认 '320px'） */
  panelWidth?: string | number;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`DesignerBasicScenario.vue`](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue)，演示**企业费用报销审批流程**的基础编排：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  FlowNodeType,
  DEFAULT_STENCIL_GROUPS,
  type FlowGraph,
  type FlowNode,
  type FlowEdge,
  type FlowElementData,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);

// 真实业务图谱：企业费用报销审批流程
const graphData = ref<FlowGraph>({
  nodes: [
    {
      id: 'start-1',
      type: FlowNodeType.START,
      x: 100,
      y: 180,
      text: '发起报销',
      properties: { description: '员工提交费用报销申请', initiator: 'zhangsan' },
    },
    {
      id: 'task-1',
      type: FlowNodeType.USER_TASK,
      x: 300,
      y: 180,
      text: '财务初审',
      properties: { assignee: 'caiwu_01', dueHours: 24, description: '核验纸质发票真伪' },
    },
    {
      id: 'gateway-1',
      type: FlowNodeType.EXCLUSIVE_GATEWAY,
      x: 500,
      y: 180,
      text: '金额判断',
      properties: { description: '根据金额决定是否总监审批' },
    },
    {
      id: 'task-2',
      type: FlowNodeType.USER_TASK,
      x: 700,
      y: 90,
      text: '总监终审',
      properties: { assignee: 'role:finance_director', dueHours: 48, description: '大额支出终审' },
    },
    {
      id: 'end-1',
      type: FlowNodeType.END,
      x: 900,
      y: 180,
      text: '办结归档',
      properties: { description: '出纳打款并归档凭证' },
    },
  ],
  edges: [
    {
      id: 'edge-1',
      type: 'polyline',
      sourceNodeId: 'start-1',
      targetNodeId: 'task-1',
      text: '提交',
    },
    {
      id: 'edge-2',
      type: 'polyline',
      sourceNodeId: 'task-1',
      targetNodeId: 'gateway-1',
      text: '初审通过',
    },
    {
      id: 'edge-3',
      type: 'polyline',
      sourceNodeId: 'gateway-1',
      targetNodeId: 'task-2',
      text: '金额 ≥ 1万元',
      properties: { condition: '${amount >= 10000}', priority: 1 },
    },
    {
      id: 'edge-4',
      type: 'polyline',
      sourceNodeId: 'gateway-1',
      targetNodeId: 'end-1',
      text: '金额 < 1万元',
      properties: { condition: '${amount < 10000}', priority: 2 },
    },
    {
      id: 'edge-5',
      type: 'polyline',
      sourceNodeId: 'task-2',
      targetNodeId: 'end-1',
      text: '同意打款',
    },
  ],
});

const handleReady = () => {
  console.log('流程设计器就绪：LogicFlow 引擎加载完成');
};

const handleSelectionChange = (element: FlowElementData | null) => {
  if (element) {
    console.log(`当前选中图元 [${element.id}] (${element.type})`);
  }
};
</script>

<template>
  <div class="designer-container" style="height: 600px; border: 1px solid #e2e8f0;">
    <AtengFlowDesigner
      ref="designerRef"
      v-model="graphData"
      :stencil-groups="DEFAULT_STENCIL_GROUPS"
      @ready="handleReady"
      @selection:change="handleSelectionChange"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **三段式物料分类规范**：
  - 默认物料面板由 `DEFAULT_STENCIL_GROUPS` 驱动，分为“事件图元 (Events)”、“任务图元 (Tasks)”与“网关控制 (Gateways)”三层企业标准分类；
  - 面板内置分类折叠与实时图元搜索过滤能力，图元超长时自动显示 Tooltip 描述，避免庞大企业物料库造成视口遮挡。
- **HTML5 Drag & Drop (DND) 原生拖拽集成**：
  - 用户按下物料时调用 `lf.dnd.startDrag(item.type, item.nodeConfig)`，释放时 LogicFlow 底层自动将屏幕绝对坐标转译为视口画布坐标，即时实例化图元；
  - 彻底规避了基于纯 DOM 模拟拖拽导致的坐标偏移与高 DPI 屏幕缩放失真问题。
- **受管单向数据流与响应式闭环**：
  - 内部变更（移动图元、添加连线、删除元素）通过 `update:modelValue` 与 `change` 双向同步至业务响应式状态；
  - 外部状态变更若非本实例引发，将通过增量比较静默更新画布，防止死循环刷新。

---

### 3.2 四向磁吸正交平滑折线与拓扑防呆连线 (BeforeConnectHook)

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowNode, FlowEdge } from '@atengk/flow-vue';

/**
 * 自定义连线前置守卫钩子类型。
 * 若返回 false 或返回字符串（错误原因），将即时阻断连线并派发 connection:not-allowed 事件。
 */
export type BeforeConnectHook = (sourceNode: FlowNode, targetNode: FlowNode) => boolean | string;

/**
 * 连线图元定义契约。
 */
export interface FlowEdge {
  /** 连线唯一 ID */
  id: string;
  /** 连线类型：'polyline'（正交折线） | 'bezier'（贝塞尔曲线） */
  type: string;
  /** 起始源节点 ID */
  sourceNodeId: string;
  /** 起始源节点吸附锚点 ID（如 'task-1_1'） */
  sourceAnchorId?: string;
  /** 目标节点 ID */
  targetNodeId: string;
  /** 目标节点吸附锚点 ID（如 'gateway-1_3'） */
  targetAnchorId?: string;
  /** 连线上展示的文案 */
  text?: string;
  /** 连线绑定的业务属性（如条件表达式、流转优先级） */
  properties?: {
    condition?: string;
    priority?: number;
    [key: string]: unknown;
  };
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  DEFAULT_STENCIL_GROUPS,
  type FlowGraph,
  type BeforeConnectHook,
} from '@atengk/flow-vue';

const graphData = ref<FlowGraph>({ nodes: [], edges: [] });
const warningMsg = ref<string>('');

// 前置拓扑防呆守卫：连线握手阶段实施毫秒级图论校验
const beforeConnect: BeforeConnectHook = (source, target) => {
  // 1. 禁止图元自环连线
  if (source.id === target.id) {
    warningMsg.value = `⚠️ 拓扑防呆拦截：图元 [${source.text || source.id}] 禁止自环连线！`;
    return false;
  }
  // 2. 开始节点不可作为终点
  if (target.type === 'flow:start') {
    warningMsg.value = `⚠️ 拓扑防呆拦截：开始节点不可作为目标连入！`;
    return false;
  }
  // 3. 结束节点不可作为起点
  if (source.type === 'flow:end') {
    warningMsg.value = `⚠️ 拓扑防呆拦截：结束节点不可作为源起连出！`;
    return false;
  }
  return true;
};

const handleConnectionNotAllowed = (data: unknown) => {
  console.warn('连线被底层守卫拦截:', data);
};
</script>

<template>
  <div class="designer-box">
    <div v-if="warningMsg" class="warning-banner">{{ warningMsg }}</div>
    <AtengFlowDesigner
      v-model="graphData"
      :stencil-groups="DEFAULT_STENCIL_GROUPS"
      :before-connect="beforeConnect"
      @connection:not-allowed="handleConnectionNotAllowed"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **四向正交磁吸锚点算法**：
  - 所有预设图元内置上下右左（索引 `0, 1, 2, 3`）四向正交物理吸附锚点；
  - 拖拽连线时，鼠标靠近目标图元指定方向锚点（阈值 15px 内）自动产生磁吸吸附效果；
  - 连线采用 A* 正交避障与曼哈顿距离最小化路径算法，折线自动围绕节点边缘正交绕行，杜绝斜穿图元的不良穿模。
- **连线前置守卫拦截与防呆机制**：
  - 传统连线操作多在后端保存时才报错，导致用户连线心智负担大；
  - `beforeConnect` 钩子在用户松手触发连接的瞬间执行校验，一旦返回 `false` 或字符串，底层立即中断连线，动画弹回起点，并向外派发 `@connection:not-allowed` 事件；
  - 有效阻断自环连线、起止反接与相同方向重复连线等拓扑脏数据产生。

---

### 3.3 顶部操作控制栏矩阵与键盘快捷键体系 (AtengFlowToolbar)

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { LogicFlow, LayoutDirection, FlowGraph } from '@atengk/flow-vue';

/**
 * AtengFlowToolbar 顶部控制栏 Props 契约。
 */
export interface AtengFlowToolbarProps {
  /** LogicFlow 画布实例 */
  lf?: LogicFlow | null;
  /** 是否可撤销 */
  canUndo?: boolean;
  /** 是否可重做 */
  canRedo?: boolean;
  /** 是否展示视口缩放控制区（放大、缩小、还原、居中，默认 true） */
  showZoom?: boolean;
  /** 是否展示历史撤销重做控制区（默认 true） */
  showHistory?: boolean;
  /** 是否展示 DAG 自动分层排版控制区（默认 true） */
  showLayout?: boolean;
  /** 是否展示网格切换按钮（默认 true） */
  showGridToggle?: boolean;
  /** 是否展示鹰眼小地图开关（默认 true） */
  showMiniMap?: boolean;
  /** 是否展示清空画布按钮（默认 true） */
  showClear?: boolean;
  /** 是否展示拓扑静态校验按钮（默认 true） */
  showValidate?: boolean;
}

/**
 * AtengFlowDesigner 对外暴露的控制门面方法。
 */
export interface AtengFlowDesignerExpose {
  getLf: () => LogicFlow | null;
  getGraphData: () => FlowGraph;
  render: (graph?: FlowGraph) => void;
  clear: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  fitView: () => void;
  undo: () => void;
  redo: () => void;
  autoLayout: (direction?: LayoutDirection) => void;
  toggleGrid: (visible?: boolean) => void;
  toggleMiniMap: (visible?: boolean) => void;
  focusElement: (id: string) => void;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  type AtengFlowDesignerInstance,
  type FlowGraph,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);
const graphData = ref<FlowGraph>({ nodes: [], edges: [] });

// 编程式调度设计器门面能力
const handleFitCenter = () => {
  designerRef.value?.fitView();
};

const handleHorizontalLayout = () => {
  designerRef.value?.autoLayout('LR');
};

const handleResetDefault = () => {
  designerRef.value?.clear();
  // 重新加载初始图谱
};
</script>

<template>
  <div class="workspace">
    <!-- 顶部业务定制按钮组 -->
    <div class="action-bar">
      <button @click="handleFitCenter">居中对齐</button>
      <button @click="handleHorizontalLayout">水平 DAG 排版</button>
      <button @click="handleResetDefault">重置默认</button>
    </div>

    <!-- 内置 AtengFlowToolbar 的完整设计器 -->
    <AtengFlowDesigner
      ref="designerRef"
      v-model="graphData"
      :show-toolbar="true"
      :enable-keyboard="true"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **控制栏与命令栈联动机制**：
  - 工具栏通过订阅 LogicFlow 内部的 `history:change` 事件与 MobX 观察者，精确计算当前命令历史栈的深度，实时驱动“撤销”与“重做”按钮的禁用态；
  - 自适应居中算法在缩放图谱的同时计算物理内边距（Padding 40px），确保无论多大尺寸的流程图均能一览无余地投影在画布正中。
- **键盘快捷键体系与表单上下文隔离**：
  - 启用 `:enable-keyboard="true"` 后，支持标准的操作系统级设计快捷键：
    - `Delete` / `Backspace`：删除当前选中的节点或连线；
    - `Ctrl + Z` / `Cmd + Z`：撤销上一步操作；
    - `Ctrl + Y` / `Cmd + Y`：重做已撤销的操作；
    - `Ctrl + C` / `Ctrl + V`：图元复制与粘贴。
  - **生产防御（输入冲突守卫）**：在右侧属性抽屉、输入框 (`<input>`, `<textarea>`) 获得焦点时，内部快捷键守卫自动挂起画板按键监听，防止业务人员在填写审批意见或节点名称时误触发图元删除。
- **清空防误触二次确认**：
  - 点击工具栏清空按钮时，通过气泡确认框拦截危险动作，防止业务人员误触丢失大篇幅已编排的业务流程。

---

## 4. 运行态只读流转追踪套件 (AtengFlowViewer)

`AtengFlowViewer` 是专为企业级 OA 审批流转、ERP 订单履历跟踪、工单执行进度查看与规则引擎 DAG 调试等场景量身定制的**轻量化只读流转追踪器**。它是设计器在运行态的镜像组件，标配物理防篡改只读、五态高亮与流动虚线动效、悬停审批审计履历卡片插槽反转、智能待办聚焦 (SmartFocus) 与页面滚轮防冲突守卫 (WheelZoomGuard) 等工业级能力。

---

### 4.1 五态审批流转高亮与流动虚线动效 (ExecutionStatus)

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowGraph, FlowOptions, FlowNode, FlowEdge } from '@atengk/flow-vue';

/**
 * 运行态五态执行状态枚举。
 */
export const FlowExecutionStatus = {
  /** 已完成 / 审核通过 */
  COMPLETED: 'completed',
  /** 流转中 / 审批中（触发动态流动虚线） */
  PROCESSING: 'processing',
  /** 已驳回 / 审核不通过 */
  REJECTED: 'rejected',
  /** 待处理 / 尚未流转到 */
  PENDING: 'pending',
  /** 已终止 / 异常中断 */
  TERMINATED: 'terminated',
} as const;

export type ExecutionStatus = (typeof FlowExecutionStatus)[keyof typeof FlowExecutionStatus];

/**
 * 关联的历史审批或操作审计记录实体。
 */
export interface AuditRecord {
  /** 记录唯一标识 */
  id?: string;
  /** 审批人或操作人姓名 */
  operator: string;
  /** 执行审批状态 */
  status: ExecutionStatus;
  /** 操作发生时间（如 '2026-11-05 10:15:20'） */
  time?: string;
  /** 处理耗时（如 '15分钟'） */
  duration?: string;
  /** 审批处理意见或附言 */
  comment?: string;
  /** 扩展业务元数据 */
  extra?: Record<string, unknown>;
}

/**
 * 单个节点或连线的流转状态实体。
 */
export interface FlowExecutionItem {
  status: ExecutionStatus;
  audit?: AuditRecord[];
  extra?: Record<string, unknown>;
}

/**
 * 全图元素（节点/连线）的五态流转映射表。
 * 支持直接传入状态字符串，或传入包含审计履历列表的完整实体。
 */
export type FlowStatusMap = Record<string, ExecutionStatus | FlowExecutionItem>;

/**
 * AtengFlowViewer 核心 Props 契约。
 */
export interface AtengFlowViewerProps {
  /** 流程图数据模型 */
  modelValue?: FlowGraph;
  /** 全图五态流转映射表 */
  statusMap?: FlowStatusMap;
  /** 是否在加载完成后自动将首个流转中节点平滑居中聚焦 (SmartFocus，默认 false) */
  focusActiveNode?: boolean;
  /** 显式指定的聚焦节点 ID（优先级高于 focusActiveNode） */
  focusNodeId?: string;
  /** 是否启用滚轮防冲突守卫 (WheelZoomGuard，默认 false) */
  wheelZoomGuard?: boolean;
  /** 是否显示微型视口控制浮动工具条（默认 false） */
  showMiniToolbar?: boolean;
  /** 容器宽度（默认 '100%'） */
  width?: string | number;
  /** 容器高度（默认 '100%'） */
  height?: string | number;
  /** 底层 LogicFlow 原始配置项 */
  options?: FlowOptions;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`ViewerAuditScenario.vue`](../../apps/sample-flow-vue/src/scenarios/ViewerAuditScenario.vue)，演示**通过 `@atengk/flow-vue/viewer` 轻量子路径加载企业工单审批流转与流动动效**：

```vue
<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  AtengFlowViewer,
  FlowNodeType,
  FlowExecutionStatus,
  type FlowGraph,
  type FlowStatusMap,
} from '@atengk/flow-vue/viewer';

// 基础工单流程图谱
const viewerGraph = ref<FlowGraph>({
  nodes: [
    { id: 'start-1', type: FlowNodeType.START, x: 100, y: 200, text: '发起申请' },
    { id: 'task-leader', type: FlowNodeType.USER_TASK, x: 280, y: 200, text: '部门主管审批' },
    { id: 'task-finance', type: FlowNodeType.USER_TASK, x: 480, y: 200, text: '财务初审' },
    { id: 'task-cfo', type: FlowNodeType.USER_TASK, x: 680, y: 200, text: '财务总监终审' },
    { id: 'end-1', type: FlowNodeType.END, x: 880, y: 200, text: '办结打款' },
  ],
  edges: [
    {
      id: 'edge-1',
      type: 'polyline',
      sourceNodeId: 'start-1',
      targetNodeId: 'task-leader',
      text: '已提交',
    },
    {
      id: 'edge-2',
      type: 'polyline',
      sourceNodeId: 'task-leader',
      targetNodeId: 'task-finance',
      text: '主管同意',
    },
    {
      id: 'edge-3',
      type: 'polyline',
      sourceNodeId: 'task-finance',
      targetNodeId: 'task-cfo',
      text: '初审通过',
    },
    {
      id: 'edge-4',
      type: 'polyline',
      sourceNodeId: 'task-cfo',
      targetNodeId: 'end-1',
      text: '同意打款',
    },
  ],
});

// 动态响应式五态映射（模拟阶段 2：部门与初审已通过，总监审批中触发蓝色流动虚线动效）
const statusMap = computed<FlowStatusMap>(() => ({
  'start-1': {
    status: FlowExecutionStatus.COMPLETED,
    audit: [
      {
        operator: '张三',
        status: FlowExecutionStatus.COMPLETED,
        time: '2026-11-05 09:30',
        comment: '提交申请',
      },
    ],
  },
  'edge-1': FlowExecutionStatus.COMPLETED,
  'task-leader': {
    status: FlowExecutionStatus.COMPLETED,
    audit: [
      {
        operator: '李主管',
        status: FlowExecutionStatus.COMPLETED,
        time: '2026-11-05 10:15',
        comment: '行程真实有效，准予报销',
      },
    ],
  },
  'edge-2': FlowExecutionStatus.COMPLETED,
  'task-finance': {
    status: FlowExecutionStatus.COMPLETED,
    audit: [
      {
        operator: '王财务',
        status: FlowExecutionStatus.COMPLETED,
        time: '2026-11-05 11:20',
        comment: '发票验真合规，准予上报',
      },
    ],
  },
  'edge-3': FlowExecutionStatus.PROCESSING, // 连线激活科技蓝流动虚线
  'task-cfo': {
    status: FlowExecutionStatus.PROCESSING, // 节点激活流转中高亮
    audit: [
      {
        operator: '赵总监',
        status: FlowExecutionStatus.PROCESSING,
        time: '2026-11-05 11:30',
        comment: '待总监终审签字',
      },
    ],
  },
  'edge-4': FlowExecutionStatus.PENDING,
  'end-1': FlowExecutionStatus.PENDING,
}));
</script>

<template>
  <div class="viewer-container" style="height: 480px; border: 1px solid #e2e8f0;">
    <AtengFlowViewer
      v-model="viewerGraph"
      :status-map="statusMap"
      :focus-active-node="true"
      :show-mini-toolbar="true"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **严格物理只读与防篡改不变量**：
  - `AtengFlowViewer` 在初始化时底层强制配置 `isSilentMode: true`、`stopScrollGraph: true`、`stopMoveGraph: false`；
  - 彻底关闭节点拖拽位移、连线创建/删除、文字双击编辑与右键上下文菜单，隐藏全部连线吸附锚点；
  - 确保工单审计追溯场景下，图谱拓扑结构的 100% 绝对权威性与防篡改安全。
- **五态色彩语义体系与 SVG 呼吸流动动效**：
  - 组件严格遵循企业级色彩规范，通过 `.at-flow-status--*` CSS 命名空间进行状态上色：
    - `COMPLETED`（翡翠绿 `#10b981` / 浅绿背景 `#ecfdf5`）：表示该环节已审核通过或正常归档；
    - `PROCESSING`（科技蓝 `#3b82f6` / 浅蓝背景 `#eff6ff`）：表示当前审批人正在办理中，涉事连线自动启动 SVG `stroke-dasharray` 动态虚线位移流动动画（`model.isAnimation = true`），打造极强视觉焦点；
    - `REJECTED`（警戒红 `#ef4444` / 浅红背景 `#fef2f2`）：表示审批被驳回或要求退回重提；
    - `PENDING`（低饱和灰 `#94a3b8` / 虚线边框）：表示后续尚未流转到的待办环节；
    - `TERMINATED`（深暗灰 `#64748b`）：表示流程被主动作废、撤回或系统异常终止。
- **动态状态增量清理与流动动画双向刷新**：
  - `AtengFlowViewer` 内部精确追踪受控的运行态键（`status` / `executionStatus` / `audit` / `auditCount`）及 `FlowExecutionItem.extra` 注入键；当 `statusMap` 移除元素、减少 `extra` 字段或重置为空对象 `{}` 时，通过 `lf.deleteProperty(id, key)` 彻底清理模型残留属性并即时关闭悬停审计卡片；
  - `FlowPolylineEdgeModel` 与 `FlowBezierEdgeModel` 同步覆写 `setProperties` 与 `deleteProperty`，配合 `lf.openEdgeAnimation` / `lf.closeEdgeAnimation` 确保连线在 `processing` 与非 `processing`（如 `completed` / 清空状态）间双向实时启停流动动画；
  - 同时保持首屏 `statusMap: {}` 时对图谱自身预置 `properties.status` 的回退兼容，兼顾轻量预标注流程与动态状态字典驱动两种场景；当内部嵌入 `ApprovalCardNode` 时，只读态强制隐藏底部审批操作按钮并阻断点击写操作。

---

### 4.2 悬停审批审计浮层与 #audit-popover 具名插槽反转

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowNode, ExecutionStatus, AuditRecord } from '@atengk/flow-vue';

/**
 * AtengFlowViewer Slots 插槽定义契约。
 */
export interface AtengFlowViewerSlots {
  /**
   * 自定义悬停审批审计卡片浮层插槽。
   * 当鼠标悬停在附带有 audit 记录的节点上时触发。
   */
  'audit-popover'?: (props: {
    /** 当前悬停的目标节点元数据 */
    node: FlowNode;
    /** 当前节点的执行状态 */
    status?: ExecutionStatus;
    /** 该节点关联的全部审批履历列表 */
    auditList: AuditRecord[];
    /** 关闭浮层函数 */
    close: () => void;
  }) => unknown;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengFlowViewer, type FlowGraph, type FlowStatusMap } from '@atengk/flow-vue';

const graph = ref<FlowGraph>({ nodes: [], edges: [] });
const statusMap = ref<FlowStatusMap>({
  'task-leader': {
    status: 'completed',
    audit: [
      {
        operator: '李主管',
        status: 'completed',
        time: '2026-11-05 10:15:20',
        duration: '12分钟',
        comment: '核实出差真实有效，同意报销。',
      },
    ],
  },
});
</script>

<template>
  <div class="viewer-wrapper">
    <AtengFlowViewer v-model="graph" :status-map="statusMap">
      <!-- 具名插槽反转：使用 Element Plus 时间轴或高级卡片完全接管浮层展示 -->
      <template #audit-popover="{ node, auditList, close }">
        <div class="custom-audit-card">
          <div class="card-header">
            <h4>{{ node.text || node.id }} - 审批履历</h4>
            <button class="close-btn" @click="close">×</button>
          </div>
          <div class="card-timeline">
            <div v-for="(record, index) in auditList" :key="index" class="timeline-item">
              <div class="item-meta">
                <span class="operator">{{ record.operator }}</span>
                <span class="time">{{ record.time }}</span>
                <span v-if="record.duration" class="badge">耗时: {{ record.duration }}</span>
              </div>
              <div class="comment">意见: {{ record.comment || '无附言' }}</div>
            </div>
          </div>
        </div>
      </template>
    </AtengFlowViewer>
  </div>
</template>

<style scoped>
.custom-audit-card {
  padding: 12px;
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  min-width: 280px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 8px;
}
.timeline-item {
  margin-top: 8px;
  font-size: 13px;
}
.badge {
  margin-left: 8px;
  padding: 2px 6px;
  background: #f1f5f9;
  border-radius: 4px;
  font-size: 12px;
}
.comment {
  color: #475569;
  margin-top: 4px;
}
</style>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **控制反转 (Inversion of Control) 架构**：
  - `@atengk/flow-vue` 作为 L2 级中立扩展套件，默认提供轻量原生 SVG 悬停浮层；
  - 通过 `#audit-popover` 具名插槽反转，将渲染的主动权 100% 移交给终端业务系统，无论上层选用 Element Plus `<el-timeline>`、Ant Design 还是纯原生 Tailwind 卡片，均能无缝装配，绝不强制绑定特定 UI 依赖。
- **悬停监听防抖与平滑交互通道**：
  - 内部在节点 `node:mouseenter` 与 `node:mouseleave` 上配置 200ms 防抖与 150ms 移出缓冲延迟；
  - 当鼠标在不同图元间快速扫过时，不会频繁触发浮层创建与销毁；当鼠标平移进弹出的浮层时，浮层保持常驻，方便用户复制审批单号或阅读长段审批意见。
- **视口边缘碰撞检测与自适应翻转**：
  - 浮层定位自动计算当前节点相对于画布外层容器的物理坐标与边界尺寸；
  - 若节点处于视口极右侧或底部，浮层自动由默认的“右下展开”翻转为“左上对齐”或“居中向上”，避免被画布边界截断或触发非预期的滚动条抖动。

---

### 4.3 智能待办聚焦 (SmartFocus) 与页面滚轮防冲突守卫 (WheelZoomGuard)

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
/**
 * AtengFlowViewer 对外暴露的实例门面。
 */
export interface AtengFlowViewerExpose {
  /** 视口自适应居中全图 */
  fitView: (verticalPadding?: number, horizontalPadding?: number) => void;
  /** 平滑平移视口并聚焦指定节点 */
  focusNode: (nodeId: string) => void;
  /** 智能聚焦首个流转中 (processing) 或待办节点 */
  focusActiveNode: () => void;
  /** 放大画布 */
  zoomIn: () => void;
  /** 缩小画布 */
  zoomOut: () => void;
  /** 还原 1:1 缩放 */
  resetZoom: () => void;
  /** 动态更新五态执行状态映射 */
  setStatusMap: (statusMap: FlowStatusMap) => void;
  /** 获取剥离运行态瞬态属性且保留几何坐标的纯净流程定义图 */
  getDefinitionGraph: (options?: SanitizeFlowGraphOptions) => FlowGraph;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowViewer,
  type AtengFlowViewerInstance,
  type FlowGraph,
  type FlowStatusMap,
} from '@atengk/flow-vue';

const viewerRef = ref<AtengFlowViewerInstance | null>(null);
const graph = ref<FlowGraph>({ nodes: [], edges: [] });
const statusMap = ref<FlowStatusMap>({
  'task-cfo': { status: 'processing', audit: [{ operator: '赵总监', status: 'processing' }] },
});

// 手动触发智能居中聚焦
const handleLocateActive = () => {
  viewerRef.value?.focusActiveNode();
};

// 视口自适应还原
const handleFitAll = () => {
  viewerRef.value?.fitView(20, 20);
};
</script>

<template>
  <div class="viewer-box">
    <div class="control-bar">
      <button @click="handleLocateActive">🎯 定位当前审批节点</button>
      <button @click="handleFitAll">🔍 全图自适应</button>
    </div>

    <!-- 
      :focus-active-node="true" 开启加载完成后自动平移聚焦流转中节点
      :wheel-zoom-guard="true"  开启滚轮防冲突守卫（普通滚动穿透页面，按住 Ctrl 缩放画布）
    -->
    <AtengFlowViewer
      ref="viewerRef"
      v-model="graph"
      :status-map="statusMap"
      :focus-active-node="true"
      :wheel-zoom-guard="true"
      :show-mini-toolbar="true"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **SmartFocus 智能视口对待办节点平滑定位算法**：
  - 在包含数十个甚至数百个审批节点的超大型企业复杂流程中，用户进入工单最迫切的需求是“一眼看清当前卡在哪个部门”；
  - 开启 `:focus-active-node="true"` 后，组件在画布初始化渲染完成后自动执行扫描算法：
    1. 优先检索 `status === 'processing'` 的首个流转中节点；
    2. 若当前全流程已办结，则回退检索最后一个 `COMPLETED` 节点；
    3. 获取该节点物理坐标 $(x, y)$ 并结合视口容器尺寸计算居中平移向量，通过 requestAnimationFrame 执行平滑缓动平移过渡，极大减轻用户的肉眼寻觅成本。
- **WheelZoomGuard 页面滚轮防冲突守卫**：
  - **业务痛点**：传统 Web 流程图嵌入在长工单表单中时，用户快速滚动鼠标滚轮向下浏览表单正文，一旦鼠标掠过流程图区域，滚轮事件被画布强行捕获，导致页面滚动瞬时卡死，画布被误触发过度放大/缩小，产生极其恶劣的交互体验；
  - **守卫机制**：开启 `:wheel-zoom-guard="true"` 后，组件拦截画布的 `wheel` 事件，仅当检测到键盘修饰键 `e.ctrlKey || e.metaKey` 时才允许触发画布缩放；未按修饰键时自动让渡滚轮事件，让主页面维持流畅的原生垂直滚动，彻底化解了内嵌画布与主页面的滚动冲突。

---

### 4.4 轻量子路径 `@atengk/flow-vue/viewer` 与纯净定义态导出 (`DefinitionGraph`)

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type LogicFlow from '@logicflow/core';
import type { FlowGraph } from '@atengk/flow-vue/viewer';

/**
 * 默认从定义态图谱剥离的运行态瞬态属性键集合。
 */
export const DEFAULT_RUNTIME_PROPERTY_KEYS = [
  'status',
  'executionStatus',
  'audit',
  'auditCount',
  '__hasError',
] as const;

/**
 * 定义态图谱净化配置选项。
 */
export interface SanitizeFlowGraphOptions {
  /** 显式覆盖默认剥离键列表（传入 [] 可保留默认键并仅执行深拷贝） */
  stripKeys?: readonly string[];
  /** 在生效的剥离列表基础上额外追加剥离的业务瞬态属性键 */
  extraStripKeys?: readonly string[];
}

export declare function sanitizeFlowGraph(
  graph: FlowGraph | null | undefined,
  options?: SanitizeFlowGraphOptions,
): FlowGraph;

export declare function exportDefinitionGraph(
  lf: LogicFlow | null | undefined,
  options?: SanitizeFlowGraphOptions,
): FlowGraph;
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowViewer,
  sanitizeFlowGraph,
  type FlowGraph,
  type AtengFlowViewerInstance,
} from '@atengk/flow-vue/viewer';

const viewerRef = ref<AtengFlowViewerInstance | null>(null);
const dirtyGraph = ref<FlowGraph>({ nodes: [], edges: [] });

// 1. 直接对原始图谱执行不可变净化导出
const saveDraftGraph = () => {
  const cleanDraft = sanitizeFlowGraph(dirtyGraph.value, {
    extraStripKeys: ['currentRound', 'stageCode'],
  });
  return cleanDraft;
};

// 2. 从渲染后的只读/设计器画布导出一份几何高保真定义图
const exportCleanDefinition = () => {
  return viewerRef.value?.getDefinitionGraph({
    extraStripKeys: ['currentRound', 'stageCode'],
  });
};
</script>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **纯净子路径拆包与零拓展隔离 (`ViewerSubpath`)**：
  - 抽取无 `@logicflow/extension`、无编辑快捷键监听（不会抢占业务表单 `Space`/`Delete`/`Ctrl+C/V`）的轻量内核 `useFlowCore`；
  - `@atengk/flow-vue/viewer` 仅打包 `AtengFlowViewer`、只读预设、`ApprovalCardNode`、`VueNodeRegistry`、`FlowSnapshot` 与定义态导出工具，彻底隔离设计器、图论校验器、DAG 排版引擎与 BPMN 转译器。
- **MobX Proxy 安全的深拷贝与几何坐标回填**：
  - `sanitizeFlowGraph` 使用纯递归深拷贝（规避 `structuredClone` 在 LogicFlow MobX 代理对象上抛 `DataCloneError`），原图零突变；
  - `exportDefinitionGraph` 自动从底层模型回填矩形 `width`/`height`、圆形 `2 * r`、菱形 `2 * rx`/`2 * ry` 及连线 `pointsList`/`startPoint`/`endPoint`；
  - `AtengFlowCanvas` 的外部 `modelValue` 脏对比与 `BpmnAdapter.toBpmnXml` 导出管道已内置复用净化逻辑，杜绝运行时高亮字段误触发画布全量重绘或污染 BPMN XML 扩展属性。

---

## 5. 元素属性配置抽屉与业务表单插槽接管 (AtengFlowPropertyPanel)

`AtengFlowPropertyPanel` 是专为流程设计器中图元（节点与连线）的属性查看与编辑打造的抽屉面板组件。在架构上，它遵循 L2 级专用套件纯原生、零第三方 UI 依赖原则（提供默认开箱即用的原生 HTML5 表单）；同时采用 100% 插槽控制反转（Slot Inversion）架构，通过 `#panel` 具名插槽支持业务层无缝使用 Element Plus 表单组件完整接管，支持审批人模式、会签规则、时效与流转条件表达式原地双向安全回写。

---

### 5.1 通用元数据原生配置面板与双向属性回写

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowElementData, FlowNode, FlowEdge } from '@atengk/flow-vue';

/**
 * 当前选中的图元（节点或连线）聚合数据契约。
 */
export interface FlowElementData {
  /** 图元全局唯一 ID */
  id: string;
  /** 图元大类：'node' 为节点，'edge' 为连线 */
  elementType: 'node' | 'edge';
  /** 图元类型（如 'flow:user-task'、'approval-card' 或 'polyline'） */
  type: string;
  /** 显示文本名称 */
  name?: string;
  /** 原始文本标签配置 */
  text?: string | { value: string; x?: number; y?: number };
  /** 业务扩展属性字典（审批人、会签、条件表达式、isDefault 等） */
  properties: Record<string, unknown>;
  /** 原始底层图元数据引用 */
  raw?: FlowNode | FlowEdge;
}

/**
 * AtengFlowPropertyPanel Props 契约。
 */
export interface AtengFlowPropertyPanelProps {
  /** 当前选中的图元数据（为 null 时抽屉隐藏或展示空状态） */
  element: FlowElementData | null;
  /** 是否处于只读禁用状态 */
  disabled?: boolean;
  /** 自定义面板标题（未提供时按节点/连线自适应） */
  title?: string;
  /** 抽屉面板宽度（默认 '320px'） */
  width?: string | number;
  /** 自定义追加的人工审批节点类型列表（与内置白名单合并） */
  approvalNodeTypes?: readonly string[];
}

/**
 * 属性面板字段扩展插槽共享作用域契约。
 */
export interface AtengFlowPropertyPanelSlotScope {
  element: FlowElementData;
  disabled: boolean;
  updateProperty: (key: string, value: unknown) => void;
  updateProperties: (patch: Record<string, unknown>) => void;
}

/**
 * AtengFlowPropertyPanel Slots 契约。
 */
export interface AtengFlowPropertyPanelSlots {
  header?: (props: { element: FlowElementData | null; close: () => void }) => unknown;
  footer?: (props: { element: FlowElementData | null; close: () => void }) => unknown;
  'node-fields'?: (props: AtengFlowPropertyPanelSlotScope & { isApprovalNode: boolean }) => unknown;
  'edge-fields'?: (props: AtengFlowPropertyPanelSlotScope) => unknown;
  extra?: (props: AtengFlowPropertyPanelSlotScope) => unknown;
}

/**
 * AtengFlowPropertyPanel Emits 契约。
 */
export interface AtengFlowPropertyPanelEmits {
  /** 单个属性回写事件 */
  (e: 'update:property', key: string, value: unknown): void;
  /** 批量属性回写事件 */
  (e: 'update:properties', patch: Record<string, unknown>): void;
  /** 面板关闭事件 */
  (e: 'close'): void;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码演示开箱即用的原生属性抽屉面板，与设计器选区联动并接收 `@element:update` 原地回写事件：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  DEFAULT_STENCIL_GROUPS,
  type FlowGraph,
  type FlowElementData,
} from '@atengk/flow-vue';

const graphData = ref<FlowGraph>({
  nodes: [
    {
      id: 'task-leader',
      type: 'flow:user-task',
      x: 200,
      y: 180,
      text: '部门主管审批',
      properties: { assignee: 'zhang_leader', dueHours: 24 },
    },
  ],
  edges: [],
});

const currentSelected = ref<FlowElementData | null>(null);

// 选区变更感知：点击图元自动唤起抽屉，点击空白区自动收起
const handleSelectionChange = (element: FlowElementData | null) => {
  currentSelected.value = element;
};

// 属性更新通知：监听抽屉内部回写的属性最新值
const handleElementUpdate = (element: FlowElementData) => {
  console.log(`图元 [${element.id}] 属性已原地同步:`, element.properties);
};
</script>

<template>
  <div class="designer-box" style="height: 560px;">
    <!-- 内置原生 AtengFlowPropertyPanel，默认开启 show-panel -->
    <AtengFlowDesigner
      v-model="graphData"
      :stencil-groups="DEFAULT_STENCIL_GROUPS"
      :show-panel="true"
      :panel-width="340"
      @selection:change="handleSelectionChange"
      @element:update="handleElementUpdate"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **纯原生无第三方依赖隔离机制**：
  - 默认的原生属性抽屉完全使用标准 HTML5 表单元素（`<input>`, `<select>`, `<textarea>`）构建，无需安装或打包任何重型 UI 库；
  - 样式全量收敛在 `.at-flow-property-panel` 独立命名空间下，严格使用 `--at-flow-*` CSS 变量（如 `--at-flow-panel-bg: #ffffff`），既保证极小体积，又保证开箱即用的规整质感。
- **属性原地双向回写与历史栈协同**：
  - 用户在输入框修改名称或业务字段时，内部触发 `updateProperty(key, val)`；
  - 该方法直通底层 LogicFlow 模型的 `model.setProperties()` 与 `model.updateText()`，不仅在内存图谱中实现毫秒级原地同步，还会自动推入命令栈记录，支持通过 `Ctrl+Z` 随时撤销误修改。
- **精确审批节点白名单与默认流转分支防御**：
  - 通过精确白名单 `DEFAULT_APPROVAL_NODE_TYPES`（`user-task`、`flow:user-task`、`approval-card`、`flow:approval-card`、`bpmn:userTask`）及扩展 `approvalNodeTypes` 属性判定是否展示“审批配置”，彻底修复原模糊匹配将 `service-task` 与 `cc-task` 误判为审批节点的缺陷；
  - 针对网关连线新增“设为网关默认分支”（`isDefault` 布尔属性）复选框并对齐 `FlowValidator` 校验契约；切换 `isDefault` 时保留既有 `condition` 文本而不强制清空，避免误删历史表达式。
- **增量扩展插槽与设计器透传闭环**：
  - `#node-fields`（含 `isApprovalNode` 标识）、`#edge-fields` 与 `#extra` 均注入 `{ element, disabled, updateProperty, updateProperties }` 且内置 `disabled` 写操作拦截；`AtengFlowDesigner` 原生支持 `#node-fields`、`#edge-fields`、`#panel-extra`（转发至 `#extra`）透传与 `approvalNodeTypes` 下发，无须整面板重写即可扩充字段。
- **空白区域选区自动清理防御**：
  - 用户点击画布空白处时派发 `@blank:click`，设计器内部自动置空 `currentSelected` 并收起右侧抽屉面板，杜绝因残留脏选中指针导致的表单数据篡改隐患。

---

### 5.2 #panel 具名插槽反转与 Element Plus 深度接管

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { LogicFlow, FlowGraph, FlowElementData } from '@atengk/flow-vue';

/**
 * 属性配置面板 #panel 插槽参数契约（控制反转 IoC 接口）。
 */
export interface FlowPanelSlotProps {
  /** 当前选中的元素聚合数据 */
  element: FlowElementData;
  /** LogicFlow 画布底座实例 */
  lf: LogicFlow | null;
  /** 安全回写单个属性（自动同步模型并记录撤销历史） */
  updateProperty: (key: string, value: unknown) => void;
  /** 批量安全回写属性字典 */
  updateProperties: (patch: Record<string, unknown>) => void;
  /** 关闭当前抽屉面板方法 */
  close: () => void;
  /** 获取当前画布全量数据 */
  getGraphData: () => FlowGraph;
  /** 获取剥离运行态瞬态属性且保留几何坐标的纯净流程定义图 */
  getDefinitionGraph?: (options?: SanitizeFlowGraphOptions) => FlowGraph;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`PropertyPanelSlotScenario.vue`](../../apps/sample-flow-vue/src/scenarios/PropertyPanelSlotScenario.vue)，演示**利用 Element Plus 表单组件完整接管属性抽屉**的工业级范式：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengFlowDesigner, DEFAULT_STENCIL_GROUPS, type FlowGraph } from '@atengk/flow-vue';

const graphData = ref<FlowGraph>({
  nodes: [
    {
      id: 'task-leader',
      type: 'flow:user-task',
      x: 220,
      y: 180,
      text: '部门主管审批',
      properties: {
        assigneeType: 'user',
        assignee: 'zhang_leader',
        approvalMode: 'single',
        dueHours: 24,
      },
    },
    {
      id: 'gateway-audit',
      type: 'flow:exclusive-gateway',
      x: 460,
      y: 180,
      text: '金额网关',
      properties: { description: '超过限额分流' },
    },
  ],
  edges: [
    {
      id: 'edge-1',
      type: 'polyline',
      sourceNodeId: 'task-leader',
      targetNodeId: 'gateway-audit',
      text: '金额 > 2万元',
      properties: { condition: '${amount > 20000}', priority: 1 },
    },
  ],
});
</script>

<template>
  <div class="designer-wrapper" style="height: 600px;">
    <AtengFlowDesigner
      v-model="graphData"
      :stencil-groups="DEFAULT_STENCIL_GROUPS"
      :panel-width="360"
    >
      <!-- #panel 具名插槽反转：业务层使用 Element Plus 高级表单完全定制 -->
      <template #panel="{ element, updateProperty, close }">
        <div class="custom-panel-wrapper">
          <div class="custom-panel-header">
            <h4>{{ element.elementType === 'node' ? '节点业务属性' : '连线流转条件' }}</h4>
            <el-button link type="primary" size="small" @click="close">关闭</el-button>
          </div>

          <el-form label-position="top" size="small" class="custom-panel-form">
            <el-form-item label="图元 ID">
              <el-input :model-value="element.id" disabled />
            </el-form-item>

            <el-form-item label="显示名称">
              <el-input
                :model-value="element.name || ''"
                placeholder="请输入图元显示名称"
                @update:model-value="val => updateProperty('name', val)"
              />
            </el-form-item>

            <!-- 节点专属属性：审批模式、办理人、会签机制与时效 -->
            <template v-if="element.elementType === 'node'">
              <el-form-item label="审批人类型">
                <el-select
                  :model-value="element.properties?.assigneeType || 'user'"
                  style="width: 100%"
                  @update:model-value="val => updateProperty('assigneeType', val)"
                >
                  <el-option label="指定具体用户" value="user" />
                  <el-option label="指定业务角色" value="role" />
                  <el-option label="部门负责人" value="dept_head" />
                </el-select>
              </el-form-item>

              <el-form-item label="审批办理人标识">
                <el-input
                  :model-value="element.properties?.assignee || ''"
                  placeholder="如: zhang_leader 或 role:finance"
                  @update:model-value="val => updateProperty('assignee', val)"
                />
              </el-form-item>

              <el-form-item label="会签决策机制">
                <el-radio-group
                  :model-value="element.properties?.approvalMode || 'single'"
                  @update:model-value="val => updateProperty('approvalMode', val)"
                >
                  <el-radio value="single">单人同意即通过</el-radio>
                  <el-radio value="and">全员会签一致同意</el-radio>
                </el-radio-group>
              </el-form-item>

              <el-form-item label="审批超时时效 (小时)">
                <el-input-number
                  :model-value="element.properties?.dueHours || 24"
                  :min="1"
                  :max="720"
                  style="width: 100%"
                  @update:model-value="val => updateProperty('dueHours', val)"
                />
              </el-form-item>
            </template>

            <!-- 连线专属属性：UEL / SpEL 条件表达式与分支优先级 -->
            <template v-else>
              <el-form-item label="流转条件表达式">
                <el-input
                  :model-value="element.properties?.condition || ''"
                  type="textarea"
                  :rows="3"
                  placeholder="如: ${amount > 20000}"
                  @update:model-value="val => updateProperty('condition', val)"
                />
              </el-form-item>

              <el-form-item label="分支计算优先级">
                <el-input-number
                  :model-value="element.properties?.priority || 1"
                  :min="1"
                  :max="99"
                  style="width: 100%"
                  @update:model-value="val => updateProperty('priority', val)"
                />
              </el-form-item>
            </template>
          </el-form>
        </div>
      </template>
    </AtengFlowDesigner>
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **100% 插槽控制反转 (Inversion of Control)**：
  - 设计器底层只负责提供抽屉外壳、宽度动画、响应式选区捕获与安全的属性回写函数，完全不写死任何具体业务字段；
  - 业务层通过作用域插槽接收 `{ element, updateProperty, close }`，可在几分钟内组装出与企业业务系统 100% 契合的专属属性配置表单（如用户人员选择器、规则表达式构建器等）。
- **无须保存按钮的即时回写体验**：
  - 表单通过 `@update:model-value="val => updateProperty('field', val)"` 监听输入事件，无需用户每次修改都点击底部的“确定/保存”按钮，实现真正的“所改即所得”；
  - 避免了用户切换选中节点时因忘记保存表单而导致属性丢失的常见交互陷阱。

---

## 6. 静态拓扑图论校验与 DAG 自动分层排版套件

流程图在持久化入库、流转发布与运行执行前，必须经过严密的图论拓扑静态分析，防止出现悬空孤岛、网关条件缺失或无出口死循环；同时复杂流程在频繁手工拖拽后容易产生线条交织混乱，亟需确定性的 DAG 分层自动规整算法。`@atengk/flow-vue` 提供纯原生 TypeScript 实现的 `FlowValidator` 校验引擎与 `AutoLayoutEngine` 分层排版引擎。

---

### 6.1 FlowValidator 5 大图论规则校验与红色脉冲呼吸动效

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowGraph } from '@atengk/flow-vue';

/**
 * 拓扑校验规则代号常量字典。
 */
export const FlowValidationRuleCode = {
  /** 缺少开始节点 */
  START_NODE_MISSING: 'START_NODE_MISSING',
  /** 存在多个开始节点 */
  START_NODE_MULTIPLE: 'START_NODE_MULTIPLE',
  /** 缺少结束节点 */
  END_NODE_MISSING: 'END_NODE_MISSING',
  /** 开始节点存在非法入度连线 */
  START_NODE_HAS_INCOMING: 'START_NODE_HAS_INCOMING',
  /** 结束节点存在非法出度连线 */
  END_NODE_HAS_OUTGOING: 'END_NODE_HAS_OUTGOING',
  /** 节点缺少前驱入度 */
  NODE_NO_INCOMING: 'NODE_NO_INCOMING',
  /** 节点缺少后继出度 */
  NODE_NO_OUTGOING: 'NODE_NO_OUTGOING',
  /** 从开始节点不可达的孤岛节点 */
  NODE_UNREACHABLE_FROM_START: 'NODE_UNREACHABLE_FROM_START',
  /** 排他网关分支数不足（< 2） */
  GATEWAY_BRANCH_INSUFFICIENT: 'GATEWAY_BRANCH_INSUFFICIENT',
  /** 排他网关分支未配置条件且未标记为默认流 */
  GATEWAY_BRANCH_NO_CONDITION: 'GATEWAY_BRANCH_NO_CONDITION',
  /** 无出口死循环闭环死锁 */
  DEADLOCK_CYCLE: 'DEADLOCK_CYCLE',
  /** 悬空连线（源或目标节点不存在） */
  DANGLING_EDGE: 'DANGLING_EDGE',
  /** 自环连线（源与目标节点相同） */
  SELF_LOOP_EDGE: 'SELF_LOOP_EDGE',
} as const;

/**
 * 红色脉冲呼吸发光动效 CSS 规则（内置于 @atengk/flow-vue 样式中）。
 */
/*
@keyframes at-flow-pulse-error {
  0% {
    filter: drop-shadow(0 0 2px rgba(239, 68, 68, 0.4));
  }
  50% {
    filter: drop-shadow(0 0 10px rgba(239, 68, 68, 0.9));
  }
  100% {
    filter: drop-shadow(0 0 2px rgba(239, 68, 68, 0.4));
  }
}
.at-flow-node--error {
  animation: at-flow-pulse-error 1.5s infinite ease-in-out;
}
*/
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`ValidatorLayoutScenario.vue`](../../apps/sample-flow-vue/src/scenarios/ValidatorLayoutScenario.vue)，演示**一键静态拓扑校验与异常图元红色脉冲高亮**：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  FlowValidator,
  type FlowGraph,
  type FlowValidationResult,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);

// 异常图谱示例：包含孤岛无前驱节点与未配置条件的排他网关
const graphData = ref<FlowGraph>({
  nodes: [
    { id: 'start-1', type: 'flow:start', x: 100, y: 180, text: '开始' },
    { id: 'gateway-1', type: 'flow:exclusive-gateway', x: 280, y: 180, text: '决策网关' },
    { id: 'task-a', type: 'flow:user-task', x: 460, y: 100, text: '分支 A' },
    { id: 'task-b', type: 'flow:user-task', x: 460, y: 260, text: '分支 B' },
    { id: 'task-ghost', type: 'flow:user-task', x: 280, y: 340, text: '孤岛悬浮节点' },
  ],
  edges: [
    { id: 'e1', type: 'polyline', sourceNodeId: 'start-1', targetNodeId: 'gateway-1' },
    { id: 'e2', type: 'polyline', sourceNodeId: 'gateway-1', targetNodeId: 'task-a' }, // 缺少条件
    { id: 'e3', type: 'polyline', sourceNodeId: 'gateway-1', targetNodeId: 'task-b' }, // 缺少条件
  ],
});

const validationResult = ref<FlowValidationResult | null>(null);

// 运行拓扑静态校验
const handleRunValidate = () => {
  // 1. 调用设计器内置方法清除所有旧的错误高亮
  designerRef.value?.clearValidationHighlight();

  // 2. 调用 FlowValidator 纯原生校验器
  const res = FlowValidator.validate(graphData.value);
  validationResult.value = res;

  // 3. 校验未通过时，为涉事节点自动挂载红色脉冲呼吸动效
  if (!res.valid && designerRef.value) {
    designerRef.value.highlightErrors(res.errors);
  }
};
</script>

<template>
  <div class="validator-box">
    <div class="toolbar">
      <el-button type="danger" size="small" @click="handleRunValidate">
        🛡️ 执行图论静态校验
      </el-button>
      <span v-if="validationResult" class="stat">
        {{
          validationResult.valid
            ? '✅ 流程拓扑完全合规'
            : `⚠️ 发现 ${validationResult.errors.length} 项图论缺陷`
        }}
      </span>
    </div>

    <AtengFlowDesigner ref="designerRef" v-model="graphData" />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **5 大刚性图论规则算法体系**：
  1. **起止节点存在性与唯一性**：强制校验全图有且仅有 1 个开始节点，至少有 1 个结束节点，且开始节点禁止有入度（`START_NODE_HAS_INCOMING`）、结束节点禁止有出度（`END_NODE_HAS_OUTGOING`）；
  2. **节点度数与连通孤岛检测**：利用 BFS/DFS 构建从开始节点出发的图连通集合，任何未被遍历到的孤立节点精准捕获为 `NODE_UNREACHABLE_FROM_START`，非起止节点的悬空图元捕获为 `NODE_NO_INCOMING` 或 `NODE_NO_OUTGOING`；
  3. **排他网关分支与条件完整性**：排他网关的出度连线必须 $\ge 2$ 条分支（`GATEWAY_BRANCH_INSUFFICIENT`），且分支连线必须显式绑定 `properties.condition` 表达式或声明为默认流（`GATEWAY_BRANCH_NO_CONDITION`），防止工作流引擎运行时产生“路由悬空崩溃”；
  4. **无出口死循环检测 (Deadlock Cycle)**：采用逆向反向图（Reverse Graph）可达性检测算法，准确识别由条件环路构成、但整个环路内没有任何一条通往结束节点的出口死循环；
  5. **连线图元防呆**：捕获悬空边（`DANGLING_EDGE`）与自环连线（`SELF_LOOP_EDGE`）。
- **视觉自愈与红色脉冲动效机制**：
  - 发生图论违规时，涉事节点的 SVG 外层容器自动追加 `.at-flow-node--error` 类名；
  - CSS `@keyframes at-flow-pulse-error` 驱动 SVG `filter: drop-shadow` 发光半径在 2px 至 10px 之间平滑呼吸，形成刺眼且明确的告警视觉反馈，让用户一秒锁定问题所在。

---

### 6.2 结构化诊断错误实体与异常图元视口居中聚焦

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
/**
 * 校验诊断错误项实体契约。
 */
export interface FlowValidationError {
  /** 错误级别：'error' 阻断发布/保存；'warning' 预警建议 */
  level: 'error' | 'warning';
  /** 规则代号（如 'NODE_UNREACHABLE_FROM_START'） */
  code: string;
  /** 人类可读的详细中文诊断描述 */
  message: string;
  /** 产生该校验异常的关联节点 ID 列表（用于画布联动高亮与定位） */
  nodeIds?: string[];
  /** 产生该校验异常的关联连线 ID 列表 */
  edgeIds?: string[];
}

/**
 * 拓扑校验结果实体契约。
 */
export interface FlowValidationResult {
  /** 拓扑是否完全合法（当且仅当无 level: 'error' 时为 true） */
  valid: boolean;
  /** 错误与警告总清单 */
  errors: FlowValidationError[];
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  type FlowGraph,
  type FlowValidationError,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);
const graphData = ref<FlowGraph>({ nodes: [], edges: [] });
const errorList = ref<FlowValidationError[]>([]);
const isDrawerVisible = ref<boolean>(false);

// 点击诊断报告中的错误项，视口平滑聚焦居中至错误节点
const handleFocusError = (err: FlowValidationError) => {
  if (err.nodeIds && err.nodeIds.length > 0) {
    const targetNodeId = err.nodeIds[0];
    designerRef.value?.focusElement(targetNodeId);
  }
};
</script>

<template>
  <div class="validator-layout">
    <AtengFlowDesigner ref="designerRef" v-model="graphData" />

    <!-- 结构化诊断报告抽屉 -->
    <el-drawer v-model="isDrawerVisible" title="流程拓扑诊断报告" size="380px">
      <div v-for="(err, index) in errorList" :key="index" class="error-item">
        <el-alert
          :title="err.code"
          :description="err.message"
          :type="err.level === 'error' ? 'error' : 'warning'"
          :closable="false"
          show-icon
        />
        <div v-if="err.nodeIds?.length" class="btn-wrap">
          <el-button size="small" type="primary" plain @click="handleFocusError(err)">
            🎯 定位至涉事节点 [{{ err.nodeIds[0] }}]
          </el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **结构化严重级别与发布阻断**：
  - 错误分为 `level: 'error'`（硬性阻断）与 `level: 'warning'`（非致命建议，如网关仅配置 1 条连线）；
  - `valid` 布尔属性仅在 `errors` 中不存在任何 `error` 级别条目时才为 `true`，业务系统可直接在“保存/发布”按钮前置守卫中调用 `if (!res.valid) return`，阻止脏流程发布入库。
- **关联节点多主键穿透与视口居中**：
  - 每个诊断实体包含精确的 `nodeIds` 与 `edgeIds` 数组；例如死循环闭环会同时携带环内的所有涉事节点 ID；
  - 配合 `designerRef.value?.focusElement(nodeId)`，视口通过平移动画自动将摄像机镜头对准出错节点，在大型复杂流程中免去业务人员大海捞针的痛苦。

---

### 6.3 AutoLayoutEngine DAG 自动分层排版与缓动动画

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type LogicFlow from '@logicflow/core';
import type { FlowGraph } from '@atengk/flow-vue';

/**
 * 自动排版流动方向：'LR' 为从左到右水平流动，'TB' 为从上到下垂直流动。
 */
export type LayoutDirection = 'LR' | 'TB';

/**
 * AutoLayoutEngine 排版配置选项。
 */
export interface AutoLayoutOptions {
  /** 排版流动方向（默认 'LR'） */
  direction?: LayoutDirection;
  /** 同层级（兄弟节点）之间的间距像素（默认 110） */
  nodeSep?: number;
  /** 跨层级（父子节点）之间的间距像素（默认 200） */
  rankSep?: number;
  /** 根节点的起始 X 坐标（默认 120） */
  startX?: number;
  /** 根节点的起始 Y 坐标（默认 200） */
  startY?: number;
}

/**
 * AutoLayoutEngine 核心静态门面。
 */
export declare class AutoLayoutEngine {
  /**
   * 纯函数：对 FlowGraph 执行 DAG 分层排版，返回规整后的全新 FlowGraph 副本。
   */
  static layout(graph: FlowGraph, options?: AutoLayoutOptions): FlowGraph;
  /**
   * 动画门面：驱动 LogicFlow 画布中的节点平滑缓动平移至排版目标坐标。
   */
  static animateLayout(
    lf: LogicFlow,
    graph: FlowGraph,
    options?: AutoLayoutOptions & { duration?: number; onComplete?: () => void },
  ): void;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  type FlowGraph,
  type LayoutDirection,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);
const graphData = ref<FlowGraph>({ nodes: [], edges: [] });

// 触发水平分层排版（从左向右流转）
const handleLayoutLR = () => {
  designerRef.value?.autoLayout('LR');
};

// 触发垂直分层排版（从上向下流转）
const handleLayoutTB = () => {
  designerRef.value?.autoLayout('TB');
};

// 排版完成通知
const handleLayoutComplete = (data: { direction: LayoutDirection; graph: FlowGraph }) => {
  console.log(`DAG 自动排版完成：流向 [${data.direction}], 节点数 ${data.graph.nodes.length}`);
};
</script>

<template>
  <div class="layout-container">
    <div class="layout-actions">
      <el-button type="primary" size="small" @click="handleLayoutLR">
        ⚡ DAG 水平排版 (LR)
      </el-button>
      <el-button type="primary" plain size="small" @click="handleLayoutTB">
        ⚡ DAG 垂直排版 (TB)
      </el-button>
    </div>

    <AtengFlowDesigner
      ref="designerRef"
      v-model="graphData"
      @layout:complete="handleLayoutComplete"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **DAG 分层拓扑排版算法机制**：
  1. **邻接表构建与 DFS 破环**：基于深度优先搜索进行染色标记（0 未访问、1 访问中、2 已完成），在遇到反馈回边时临时破环，将含环图降级为严格的 DAG（有向无环图）；
  2. **最长路径拓扑分层 (Rank Depth)**：从根节点（开始事件）出发，按照拓扑距离计算所有后继节点的最长路径深度，确保父子关系严格处于相邻层级；
  3. **同层节点几何去重与居中**：在同一 Rank 内，根据节点初始坐标进行二次排序以减少交叉线，随后基于 `(index - (count - 1) / 2) * nodeSep` 进行对称居中偏移赋值；
  4. **连线正交自适应重算**：排版过程中将所有边旧的折点与中间控制点（`pointsList`）清空，交由 LogicFlow 底座的正交避障算法重新计算曼哈顿路径，彻底消除线条相互穿插。
- **纯函数与动画平滑过渡双模支持**：
  - `AutoLayoutEngine.layout()` 为 100% 纯函数，入参深拷贝，绝不直接突变传入的图谱对象，适合在 Node.js 服务端、Web Worker 或无界面单元测试中纯计算；
  - 设计器内部集成 `animateLayout()`，利用 `requestAnimationFrame` 在 250ms 内驱动所有图元平滑位移至目标点，杜绝生硬的画面闪变，带来极具质感的交互体验。

---

---

## 7. BPMN 2.0 工业标准协议双向转译套件 (BpmnAdapter)

在企业流程中心建设中，前端可视化编排所生成的图谱往往需要无缝接入成熟的开源工作流引擎（如 Flowable、Camunda 7/8、Activiti 等）执行物理运转。`BpmnAdapter` 纯原生 TypeScript 实现，提供 `FlowGraph` 内存图谱与工业级标准 **BPMN 2.0 XML** 规范的双向保真转译，保留图元类型映射、办理人 (`flowable:assignee` / `camunda:assignee`)、会签模式、UEL/SpEL 条件表达式与 `bpmndi:BPMNDiagram` 几何坐标体系。

---

### 7.1 FlowGraph 序列化为标准 BPMN 2.0 XML

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowGraph } from '@atengk/flow-vue';

/**
 * BPMN 2.0 导出配置选项契约。
 */
export interface BpmnExportOptions {
  /** 流程定义唯一标识 ID（默认 'Process_1'） */
  processId?: string;
  /** 流程定义可读中文名称（默认 '业务审批流程'） */
  processName?: string;
  /** 目标命名空间（默认 'http://bpmn.io/schema/bpmn'） */
  targetNamespace?: string;
}

/**
 * BpmnAdapter 协议转译门面。
 */
export declare class BpmnAdapter {
  /**
   * 将内存 FlowGraph 图谱序列化为符合 Flowable / Camunda 工业标准的 BPMN 2.0 XML 字符串。
   */
  static toBpmnXml(graph: FlowGraph, options?: BpmnExportOptions): string;
  /**
   * 解析标准 BPMN 2.0 XML 字符串，无损还原为 FlowGraph 内存数据模型。
   */
  static fromBpmnXml(xml: string): FlowGraph;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`BpmnAdapterScenario.vue`](../../apps/sample-flow-vue/src/scenarios/BpmnAdapterScenario.vue)，演示**企业差旅费用报销审批流程一键导出标准 BPMN 2.0 XML 并触发浏览器下载**：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  FlowNodeType,
  BpmnAdapter,
  DEFAULT_STENCIL_GROUPS,
  type FlowGraph,
} from '@atengk/flow-vue';

const processName = ref<string>('企业差旅费用报销标准审批流');

// 真实业务模型：差旅费审批（开始 ➔ 部门审批 ➔ 金额网关 ➔ 总监终审 ➔ 结束）
const graphData = ref<FlowGraph>({
  nodes: [
    {
      id: 'start-1',
      type: FlowNodeType.START,
      x: 120,
      y: 200,
      text: '员工提交差旅申请',
      properties: { initiator: 'apply_user' },
    },
    {
      id: 'task-leader',
      type: FlowNodeType.USER_TASK,
      x: 320,
      y: 200,
      text: '直属领导审批',
      properties: { assigneeType: 'user', assignee: 'leader_chen', approvalMode: 'single' },
    },
    {
      id: 'gateway-budget',
      type: FlowNodeType.EXCLUSIVE_GATEWAY,
      x: 520,
      y: 200,
      text: '预算额度网关',
    },
    {
      id: 'task-cfo',
      type: FlowNodeType.USER_TASK,
      x: 720,
      y: 120,
      text: '财务总监终审',
      properties: { assigneeType: 'role', assignee: 'role:cfo', approvalMode: 'single' },
    },
    { id: 'end-1', type: FlowNodeType.END, x: 920, y: 200, text: '流程办结归档' },
  ],
  edges: [
    {
      id: 'flow-1',
      type: 'polyline',
      sourceNodeId: 'start-1',
      targetNodeId: 'task-leader',
      text: '提交',
    },
    {
      id: 'flow-2',
      type: 'polyline',
      sourceNodeId: 'task-leader',
      targetNodeId: 'gateway-budget',
      text: '领导同意',
    },
    {
      id: 'flow-3',
      type: 'polyline',
      sourceNodeId: 'gateway-budget',
      targetNodeId: 'task-cfo',
      text: '差旅费 ≥ 5,000 元',
      properties: { condition: '${amount >= 5000}' },
    },
    {
      id: 'flow-4',
      type: 'polyline',
      sourceNodeId: 'gateway-budget',
      targetNodeId: 'end-1',
      text: '差旅费 < 5,000 元',
      properties: { condition: '${amount < 5000}' },
    },
    {
      id: 'flow-5',
      type: 'polyline',
      sourceNodeId: 'task-cfo',
      targetNodeId: 'end-1',
      text: '总监批复通过',
    },
  ],
});

// 导出 BPMN 2.0 XML 并触发原生下载
const handleDownloadBpmnXml = () => {
  const xmlContent = BpmnAdapter.toBpmnXml(graphData.value, {
    processId: 'Process_Expense_Reimbursement',
    processName: processName.value,
  });

  const blob = new Blob([xmlContent], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${processName.value}.bpmn20.xml`;
  a.click();
  URL.revokeObjectURL(url);
};
</script>

<template>
  <div class="bpmn-container">
    <div class="toolbar">
      <el-button type="primary" size="small" @click="handleDownloadBpmnXml">
        📥 导出标准 BPMN 2.0 XML 文件
      </el-button>
    </div>
    <AtengFlowDesigner v-model="graphData" :stencil-groups="DEFAULT_STENCIL_GROUPS" />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **工业级标准 XML 结构与命名空间对齐**：
  - 导出产物完整包含标准 BPMN 2.0 根声明：
    ```xml
    <bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                      xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                      xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                      xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
                      xmlns:flowable="http://flowable.org/bpmn"
                      targetNamespace="http://bpmn.io/schema/bpmn">
    ```
  - 严格映射标准图元标签：
    - `FlowNodeType.START` (`flow:start`) ➔ `<bpmn:startEvent id="..." name="..." />`
    - `FlowNodeType.USER_TASK` (`flow:user-task`) ➔ `<bpmn:userTask id="..." name="..." flowable:assignee="..." />`
    - `FlowNodeType.SERVICE_TASK` (`flow:service-task`) ➔ `<bpmn:serviceTask id="..." name="..." />`
    - `FlowNodeType.EXCLUSIVE_GATEWAY` (`flow:exclusive-gateway`) ➔ `<bpmn:exclusiveGateway id="..." name="..." />`
    - `FlowNodeType.PARALLEL_GATEWAY` (`flow:parallel-gateway`) ➔ `<bpmn:parallelGateway id="..." name="..." />`
    - `FlowNodeType.END` (`flow:end`) ➔ `<bpmn:endEvent id="..." name="..." />`
- **连线条件表达式与 CDATA 安全封装**：
  - 针对连线绑定的 UEL / SpEL 表达式（如 `${amount >= 5000}`），自动封装为标准 `<bpmn:conditionExpression xsi:type="bpmn:tFormalExpression"><![CDATA[${amount >= 5000}]]></bpmn:conditionExpression>`；
  - 彻底规避 XML 特殊字符（`&`, `<`, `>`, `"`, `'`）造成的语法解析崩溃与注入风险。
- **BPMNDiagram 图元几何位置保真**：
  - 自动在 `<bpmndi:BPMNDiagram>` 节点下为所有节点生成 `bpmndi:BPMNShape`，将 LogicFlow 中心坐标 $(x, y)$ 转换为 BPMN 标准左上角原点坐标：
    $$\text{Bounds.x} = x - \frac{\text{width}}{2}, \quad \text{Bounds.y} = y - \frac{\text{height}}{2}$$
  - 为所有连线生成 `bpmndi:BPMNEdge` 及由全部折点组成的 `di:waypoint` 坐标清单，确保导入主流工作流管理平台时图形位置 100% 精确对齐。

---

### 7.2 BPMN 2.0 XML 反序列化无损还原至画布

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowGraph } from '@atengk/flow-vue';

/**
 * BpmnAdapter 反序列化方法签名。
 *
 * @param xml 符合 BPMN 2.0 标准规范的 XML 字符串
 * @returns 还原后的内存全景图数据模型
 */
export function fromBpmnXml(xml: string): FlowGraph;
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengFlowDesigner, BpmnAdapter, type FlowGraph } from '@atengk/flow-vue';

const graphData = ref<FlowGraph>({ nodes: [], edges: [] });
const fileInputRef = ref<HTMLInputElement | null>(null);

// 触发本地文件上传选择框
const handleSelectFile = () => {
  fileInputRef.value?.click();
};

// 读取并解析外部 BPMN 2.0 XML 文件
const handleFileChanged = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = ev => {
    const xml = ev.target?.result as string;
    if (xml) {
      try {
        // 反序列化导入：无损还原节点位置、连线拓扑与业务属性
        const restoredGraph = BpmnAdapter.fromBpmnXml(xml);
        graphData.value = restoredGraph;
      } catch (err) {
        alert(`BPMN 2.0 XML 文件解析失败: ${String(err)}`);
      }
    }
  };
  reader.readAsText(file);
  target.value = '';
};
</script>

<template>
  <div class="import-wrapper">
    <input
      ref="fileInputRef"
      type="file"
      accept=".xml,.bpmn,.bpmn20.xml"
      style="display: none;"
      @change="handleFileChanged"
    />
    <el-button size="small" @click="handleSelectFile">📂 导入本地 BPMN 2.0 文件</el-button>

    <AtengFlowDesigner v-model="graphData" />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **DOMParser 原生极速解析机制**：
  - 核心采用浏览器原生 `window.DOMParser` 解析 XML DOM，零依赖体积开销；
  - 自动识别兼容标准前缀（`bpmn:`, `flowable:`, `camunda:`, 或无前缀原生标签），即使面对不同厂商工具导出的非标准方言亦具备卓越的鲁棒性。
- **坐标自适应逆算与容错保底**：
  - 扫描 `<bpmndi:BPMNPlane>` 中的 `<bpmndi:BPMNShape>`，将左上角坐标逆算回画布中心点坐标；
  - 若外部 XML 缺少图形坐标信息（纯逻辑流程描述），内置容错保底机制自动赋予递增式阶梯坐标，并可通过一键调用 `autoLayout('LR')` 自动排版规整，绝不发生白屏崩溃。

---

## 8. 全景高清防虚快照与安全水印导出套件 (FlowSnapshot)

在企业业务场景中，设计完成的流程图经常需要打印归档、嵌入立项报批 PDF、在看板中预览或对外汇报；同时在银行、金融与安全涉密系统中，**防止敏感业务流程被截屏泄密**是刚性合规要求。`FlowSnapshot` 提供基于矢量 SVG 与离屏 Canvas 的工业级快照与安全水印导出能力。

---

### 8.1 最小外接边界自适应与 2x/3x DPR 视网膜抗锯齿

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowGraph } from '@atengk/flow-vue';

/**
 * 最小外接边界盒契约。
 */
export interface FlowBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * FlowSnapshot 全景快照导出配置选项。
 */
export interface FlowSnapshotOptions {
  /** 导出格式（默认 'png'） */
  format?: 'png' | 'jpeg' | 'webp' | 'svg';
  /** 设备像素比高清放大倍数（默认 2，支持 2x / 3x 视网膜清晰度） */
  dpr?: number;
  /** 图像四周留白边距（默认 40px） */
  padding?: number;
  /** 背景填充颜色（默认 '#ffffff'） */
  background?: string;
  /** 防泄密文本水印配置 */
  watermark?: FlowWatermarkOptions;
  /** 导出文件名（默认 'flow-snapshot'） */
  filename?: string;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`SnapshotWatermarkScenario.vue`](../../apps/sample-flow-vue/src/scenarios/SnapshotWatermarkScenario.vue)，演示**全景高清快照生成与 Data URL 原位预览**：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  FlowSnapshot,
  type FlowGraph,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);
const graphData = ref<FlowGraph>({
  nodes: [
    { id: 'start-1', type: 'flow:start', x: 120, y: 180, text: '立项申报' },
    { id: 'task-review', type: 'flow:user-task', x: 340, y: 180, text: '技术委员会评审' },
    { id: 'end-1', type: 'flow:end', x: 560, y: 180, text: '立项办结' },
  ],
  edges: [
    { id: 'e1', type: 'polyline', sourceNodeId: 'start-1', targetNodeId: 'task-review' },
    { id: 'e2', type: 'polyline', sourceNodeId: 'task-review', targetNodeId: 'end-1' },
  ],
});

const previewUrl = ref<string>('');

// 生成 2x DPR 视网膜高清快照预览
const handleGenerateSnapshot = async () => {
  const lf = designerRef.value?.lf;
  if (!lf) return;

  const dataUrl = await FlowSnapshot.getSnapshot(lf, graphData.value, {
    format: 'png',
    dpr: 2, // 2倍物理视网膜采样，消除模糊发虚
    padding: 40, // 四周留白 40px
    background: '#ffffff',
  });

  previewUrl.value = dataUrl;
};
</script>

<template>
  <div class="snapshot-demo">
    <div class="actions">
      <el-button type="primary" size="small" @click="handleGenerateSnapshot">
        📷 生成 2x 高清快照
      </el-button>
    </div>

    <AtengFlowDesigner ref="designerRef" v-model="graphData" />

    <div v-if="previewUrl" class="preview-box">
      <h4>高清快照预览:</h4>
      <img :src="previewUrl" alt="流程快照" style="max-width: 100%; border: 1px solid #e2e8f0;" />
    </div>
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **最小外接矩形边界算法 (Bounding Box)**：
  - 传统快照常常以当前视口尺寸截屏，导致流程图仅占视口一角且残留大量白边；
  - `FlowSnapshot.computeBoundingBox` 递归扫描图谱所有节点的几何尺寸 $(x, y, w, h)$ 以及连线的所有中间折点坐标，计算极值：
    $$\text{minX} = \min(x_i - w_i/2), \quad \text{maxX} = \max(x_i + w_i/2)$$
  - 仅围绕真实图元构建带有内边距的紧凑视口，导出的图像规整自洽。
- **离屏 Canvas 2x/3x DPR 栅格化抗锯齿**：
  - 普通 Canvas `toDataURL` 在高清显示器或打印时会出现明显的毛刺和发虚；
  - `FlowSnapshot` 在离屏 Canvas 中按照物理设备像素比放大绘图缓冲区（`canvas.width = box.width * dpr`），通过 Context 缩放与双线性插值采样，将 SVG 矢量栅格化为高解析度位图，文字边框如刀刻般锐利。

---

### 8.2 矢量 SVG 导出与倾斜防泄密文本矩阵水印

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
/**
 * 防泄密安全文本水印配置契约。
 */
export interface FlowWatermarkOptions {
  /** 水印文本内容（如 '内部机密 @张三 2026-11-05'） */
  text: string;
  /** 字体大小（默认 16px） */
  fontSize?: number;
  /** 水印颜色（默认 '#000000'） */
  color?: string;
  /** 水印透明度（0~1，默认 0.15） */
  opacity?: number;
  /** 旋转角度（默认 -25 度） */
  rotate?: number;
  /** 水平矩阵间距（默认 240px） */
  gapX?: number;
  /** 垂直矩阵间距（默认 160px） */
  gapY?: number;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  FlowSnapshot,
  type FlowGraph,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);
const graphData = ref<FlowGraph>({ nodes: [], edges: [] });

// 导出带倾斜防泄密安全水印的高清快照并自动下载
const handleDownloadWithWatermark = async () => {
  const lf = designerRef.value?.lf;
  if (!lf) return;

  await FlowSnapshot.download(lf, graphData.value, {
    format: 'png',
    dpr: 2,
    filename: '审批流程合规归档图',
    watermark: {
      text: '内部机密流转 @张三 2026-11-05',
      fontSize: 15,
      color: 'rgba(150, 150, 150, 0.25)',
      rotate: -25, // 倾斜 -25 度
      gapX: 200, // 水平重复步长
      gapY: 120, // 垂直重复步长
    },
  });
};
</script>

<template>
  <div class="watermark-demo">
    <el-button type="success" size="small" @click="handleDownloadWithWatermark">
      🛡️ 导出带防泄密矩阵水印快照
    </el-button>
    <AtengFlowDesigner ref="designerRef" v-model="graphData" />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **倾斜安全水印矩阵平铺算法**：
  - 水印模块采用双层循环矩阵网格算法，从边界外扩 $\pm 100\text{px}$ 区域开始平铺；
  - 通过 `ctx.save()`、`ctx.translate(x, y)`、`ctx.rotate(angle)`、`ctx.fillText(text)` 与 `ctx.restore()` 将带有旋转角度的水印文字无缝压印至像素底层；
  - 即使使用者在外部通过截图工具局部截取，任意截图中均注定包含操作人姓名与时间戳，形成高压震慑。
- **纯前端零服务端免依赖极速下载**：
  - 全过程在浏览器端微秒级完成，不向服务端上传任何流程图结构或发起任何网络请求；
  - 自动创建不可见的 `<a>` 标签并赋予临时 Object URL，下载触发后立即调用 `URL.revokeObjectURL` 确定性回收内存。

---

## 9. Vue 3 SFC 自定义卡片节点与业务扩展套件 (VueNodeRegistry)

在传统工作流设计器中，节点多为简陋的矩形或圆形，无法容纳复杂现代企业 UI（如办理人头像、角色徽标、审批进度百分比进度条、快捷操作按钮等）。`VueNodeRegistry` 打破底层引擎限制，让开发者能够**直接使用标准的 Vue 3 SFC 单文件组件注册为画布富图元**。

---

### 9.1 Vue 3 SFC 声明式桥接注册与生命周期闭环

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { Component, AppContext } from 'vue';
import type LogicFlow from '@logicflow/core';
import type { FlowNode, FlowGraph } from '@atengk/flow-vue';

/**
 * 传递给自定义 Vue SFC 节点的 Props 契约。
 */
export interface FlowVueNodeProps {
  /** 当前节点基础元数据（id, type, x, y, text, properties 等） */
  node: FlowNode;
  /** LogicFlow 画布底座实例 */
  lf: LogicFlow;
  /** 节点底层数据模型 */
  model: unknown;
  /** 全量图数据 */
  graph?: FlowGraph;
  /** 原地安全回写单个属性（自动同步并推入撤销重做栈） */
  updateProperty: (key: string, value: unknown) => void;
  /** 原地安全批量回写属性 */
  updateProperties: (patch: Record<string, unknown>) => void;
  /** 是否只读禁用 */
  disabled?: boolean;
}

/**
 * 声明式自定义 Vue 节点配置项。
 */
export interface CustomVueNodeConfig {
  /** 图元类型唯一标识（如 'approval-card'） */
  type: string;
  /** Vue 3 SFC 组件定义 */
  component: Component;
  /** 节点选项配置（默认宽度、高度、锚点） */
  options?: {
    width?: number;
    height?: number;
    appContext?: AppContext;
  };
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`VueNodeCustomScenario.vue`](../../apps/sample-flow-vue/src/scenarios/VueNodeCustomScenario.vue)，演示**在设计器中声明式配置注册自定义 Vue 3 SFC 卡片节点**：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  ApprovalCardNode,
  DEFAULT_STENCIL_GROUPS,
  type FlowGraph,
  type CustomVueNodeConfig,
  type StencilGroup,
} from '@atengk/flow-vue';

// 1. 声明式注册自定义 Vue 3 SFC 节点
const customVueNodes: CustomVueNodeConfig[] = [
  {
    type: 'approval-card',
    component: ApprovalCardNode,
    options: {
      width: 220,
      height: 126,
    },
  },
];

// 2. 将自定义卡片图元扩展至左侧物料面板
const customStencilGroups: StencilGroup[] = [
  ...DEFAULT_STENCIL_GROUPS,
  {
    id: 'custom-cards',
    title: '⭐ 自定义业务卡片',
    items: [
      {
        type: 'approval-card',
        label: '审批业务卡片',
        description: '带头像、状态胶囊、进度条与快捷动作的 Vue 3 SFC 卡片',
        nodeConfig: {
          text: '新审批任务',
          properties: { assignee: '待分配人员', status: 'processing', progress: 30 },
        },
      },
    ],
  },
];

const graphData = ref<FlowGraph>({ nodes: [], edges: [] });
</script>

<template>
  <div class="designer-box" style="height: 600px;">
    <AtengFlowDesigner
      v-model="graphData"
      :custom-vue-nodes="customVueNodes"
      :stencil-groups="customStencilGroups"
    />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **Vue 3 `createVNode` 与 `render` 虚拟树受管挂载**：
  - 底层基于 LogicFlow 原生 `HtmlNode` 派生，重写 `setHtml(rootEl)` 钩子；
  - 通过 Vue 3 原生 `createVNode(component, props)` 创建虚拟节点，并直接交付 `render(vnode, rootEl)` 挂载到图形引擎的 DOM 节点内；
  - 享受 Vue 3 完整的响应性追踪、Scoped 样式隔离与模板编译优化，零运行时代价。
- **确定性四步生命周期销毁与内存零泄漏不变量**：
  - 传统 Vue 节点扩展最危险的缺陷是图元在被删除或画布被销毁时，Vue 内部实例未注销导致严重的内存悬挂；
  - `VueNodeRegistry` 注册内部的清理钩子，在节点 `onDestroy` 以及设计器 `onUnmounted` 时，100% 执行 `render(null, rootEl)` 并清空 DOM 容器，杜绝任何幽灵组件与内存泄漏。

---

### 9.2 预设高颜值审批卡片图元与物料面板扩展

#### 1. 契约与配置片段 (TypeScript Contracts)

```typescript
import type { FlowNode, LogicFlow, FlowGraph } from '@atengk/flow-vue';

/**
 * 预设高颜值审批卡片节点组件 Props 契约。
 */
export interface ApprovalCardNodeProps {
  /** 节点元数据 */
  node: FlowNode;
  /** LogicFlow 画布底座实例 */
  lf?: LogicFlow;
  /** 节点底层数据模型 */
  model?: unknown;
  /** 全量图数据 */
  graph?: FlowGraph;
  /** 原地安全回写单个属性 */
  updateProperty?: (key: string, value: unknown) => void;
  /** 原地安全批量回写属性 */
  updateProperties?: (patch: Record<string, unknown>) => void;
  /** 是否只读禁用 */
  disabled?: boolean;
  /** 非只读态下是否显示底部快捷审批操作条（只读态始终强制隐藏） */
  showActions?: boolean;
}
```

#### 2. 面向实战的业务 Vue 代码示例 (Business Practice)

以下代码逆向提取自场景看板 [`VueNodeCustomScenario.vue`](../../apps/sample-flow-vue/src/scenarios/VueNodeCustomScenario.vue)，演示**法务合同联合会签流程实战（带卡片进度与快捷审批动作）**：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  AtengFlowDesigner,
  ApprovalCardNode,
  FlowNodeType,
  type FlowGraph,
  type CustomVueNodeConfig,
} from '@atengk/flow-vue';

const customVueNodes: CustomVueNodeConfig[] = [
  { type: 'approval-card', component: ApprovalCardNode },
];

// 法务合同联合会签真实业务图谱
const graphData = ref<FlowGraph>({
  nodes: [
    { id: 'start-1', type: FlowNodeType.START, x: 100, y: 200, text: '起草合同' },
    {
      id: 'card-tech',
      type: 'approval-card',
      x: 300,
      y: 200,
      text: '技术负责人审批',
      properties: { assignee: '王经理 (研发部)', status: 'completed', progress: 100 },
    },
    {
      id: 'card-legal',
      type: 'approval-card',
      x: 560,
      y: 120,
      text: '法务合规会签',
      properties: { assignee: '李法务 (法务部)', status: 'processing', progress: 65 },
    },
    {
      id: 'card-finance',
      type: 'approval-card',
      x: 560,
      y: 280,
      text: '财务预算复核',
      properties: { assignee: '张会计 (财务部)', status: 'pending', progress: 0 },
    },
    { id: 'end-1', type: FlowNodeType.END, x: 820, y: 200, text: '签章归档' },
  ],
  edges: [
    { id: 'e1', type: 'polyline', sourceNodeId: 'start-1', targetNodeId: 'card-tech' },
    { id: 'e2', type: 'polyline', sourceNodeId: 'card-tech', targetNodeId: 'card-legal' },
    { id: 'e3', type: 'polyline', sourceNodeId: 'card-tech', targetNodeId: 'card-finance' },
    { id: 'e4', type: 'polyline', sourceNodeId: 'card-legal', targetNodeId: 'end-1' },
    { id: 'e5', type: 'polyline', sourceNodeId: 'card-finance', targetNodeId: 'end-1' },
  ],
});
</script>

<template>
  <div class="card-flow-demo" style="height: 600px;">
    <AtengFlowDesigner v-model="graphData" :custom-vue-nodes="customVueNodes" />
  </div>
</template>
```

#### 3. 核心机制与生产边界防御说明 (Mechanism & Production Guard)

- **卡片内快捷操作与属性原地双向回写**：
  - `ApprovalCardNode` 内置头像缩写提取、四态指示胶囊（已通过 / 审批中 / 待处理 / 已驳回）与进度条（0~100%）；
  - 卡片内部按钮调用 `updateProperty('status', 'approved')` 与 `updateProperty('progress', 100)`，数据原地同步至设计器响应式状态，同时自动推入 LogicFlow 历史撤销栈，实现极佳交互体验。
- **多重只读守卫与操作条强制隐藏防御**：
  - `VueNodeRegistry` 综合校验 `graphModel.editConfigModel.isSilentMode`、`lf.getEditConfig()?.isSilentMode` 与 `node.properties.readonly` 向下注入 `disabled`；
  - `ApprovalCardNode` 在任一只读来源成立时强制隐藏底部“通过 / 驳回”操作条并拦截点击写操作，非只读态支持通过 `showActions`（或 `properties.hideActions`）按需控制显隐。
- **独立命名空间与样式隔离防线**：
  - 卡片样式全部收敛在 `.at-flow-approval-card` 独立命名空间下，并严格开启 `<style scoped>`；
  - 零外部第三方 UI 组件库强依赖，确保即使在极简无 UI 库应用中引入亦能完美渲染。

---

## 10. 完整 TypeScript 接口/Props/CSS 变量速查清单 (全量速查附录字典)

本附录作为全量子包公开导出的类型、接口、配置契约与 CSS 变量的权威字典，供研发人员集中检索。

---

### 10.1 核心组件 Props / Emits / Slots / Expose 字典

#### 1. `<AtengFlowDesigner />` 流程编排设计器

- **Props 契约**：

  | 属性名              | 类型定义                | 默认值                   | 说明                                                             |
  | :------------------ | :---------------------- | :----------------------- | :--------------------------------------------------------------- |
  | `modelValue`        | `FlowGraph`             | `undefined`              | 流程图全景双向绑定数据模型（包含 nodes 与 edges）                |
  | `options`           | `FlowOptions`           | `undefined`              | LogicFlow 底层原始配置参数                                       |
  | `stencilGroups`     | `StencilGroup[]`        | `DEFAULT_STENCIL_GROUPS` | 物料侧边栏分组图元配置列表                                       |
  | `beforeConnect`     | `BeforeConnectHook`     | `undefined`              | 连线前置守卫拦截钩子函数（返回 false 阻断连线）                  |
  | `width`             | `string \| number`      | `'100%'`                 | 容器物理宽度                                                     |
  | `height`            | `string \| number`      | `'100%'`                 | 容器物理高度                                                     |
  | `disabled`          | `boolean`               | `false`                  | 是否处于设计禁用（只读）状态                                     |
  | `customVueNodes`    | `CustomVueNodeConfig[]` | `undefined`              | 声明式自定义 Vue 3 SFC 节点配置列表                              |
  | `showToolbar`       | `boolean`               | `true`                   | 是否启用顶部控制工具栏                                           |
  | `enableKeyboard`    | `boolean`               | `true`                   | 是否启用全局键盘快捷键体系（Delete/Ctrl+Z/Ctrl+Y/Ctrl+C/Ctrl+V） |
  | `showPanel`         | `boolean`               | `true`                   | 是否启用右侧图元属性配置抽屉                                     |
  | `panelWidth`        | `string \| number`      | `'320px'`                | 右侧属性配置抽屉宽度                                             |
  | `approvalNodeTypes` | `readonly string[]`     | `undefined`              | 透传至内置属性面板的自定义人工审批节点类型列表                   |

- **Emits 契约**：

  | 事件名                   | 载荷参数                                                   | 触发时机                                      |
  | :----------------------- | :--------------------------------------------------------- | :-------------------------------------------- |
  | `update:modelValue`      | `(value: FlowGraph)`                                       | 流程图数据模型发生变化时双向同步              |
  | `change`                 | `(value: FlowGraph)`                                       | 画布图元发生移动、添加、删除或修改时派发      |
  | `ready`                  | `(lf: LogicFlow)`                                          | LogicFlow 引擎实例完成初始化加载时派发        |
  | `node:click`             | `(node: FlowNode, event: MouseEvent)`                      | 单击节点图元时派发                            |
  | `edge:click`             | `(edge: FlowEdge, event: MouseEvent)`                      | 单击连线图元时派发                            |
  | `blank:click`            | `(event: MouseEvent)`                                      | 单击画布空白背景区域时派发（默认清除选中态）  |
  | `connection:not-allowed` | `(data: unknown)`                                          | 连线被 beforeConnect 守卫或图论规则拦截时派发 |
  | `selection:change`       | `(element: FlowElementData \| null)`                       | 选区发生变化时派发，取消选中时为 null         |
  | `element:update`         | `(element: FlowElementData)`                               | 图元业务属性被原地安全回写后派发              |
  | `layout:complete`        | `(data: { direction: LayoutDirection; graph: FlowGraph })` | DAG 自动分层排版完成时派发                    |
  | `validate`               | `(result: FlowValidationResult)`                           | 执行拓扑静态校验完成时派发                    |

- **Slots 契约**：

  | 插槽名         | 作用域参数                                                                                                                               | 说明                                                  |
  | :------------- | :--------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------- |
  | `#toolbar`     | `{ lf, canUndo, canRedo, zoomIn, zoomOut, resetZoom, fitView, undo, redo, clear, autoLayout, toggleGrid, toggleMiniMap, validate, ... }` | 顶部控制工具栏具名插槽反转                            |
  | `#stencil`     | `{ lf, groups, startDrag }`                                                                                                              | 左侧物料面板具名插槽反转                              |
  | `#panel`       | `FlowPanelSlotProps` (`{ element, lf, updateProperty, updateProperties, close, getGraphData, getDefinitionGraph }`)                      | 右侧属性配置抽屉全量插槽反转（Element Plus 深度接管） |
  | `#node-fields` | `{ element, disabled, isApprovalNode, updateProperty, updateProperties }`                                                                | 透传至内置属性面板的节点区域增量扩展插槽              |
  | `#edge-fields` | `{ element, disabled, updateProperty, updateProperties }`                                                                                | 透传至内置属性面板的连线条件区域增量扩展插槽          |
  | `#panel-extra` | `{ element, disabled, updateProperty, updateProperties }`                                                                                | 透传至内置属性面板 `#extra` 底部增量扩展插槽          |

- **Expose 门面方法**：
  | 方法名                     | 签名                                                | 说明                                           |
  | :------------------------- | :-------------------------------------------------- | :--------------------------------------------- |
  | `getLf`                    | `() => LogicFlow \| null`                           | 获取底层 LogicFlow 引擎原生实例引用            |
  | `getGraphData`             | `() => FlowGraph`                                   | 获取当前画布全量数据快照                       |
  | `getDefinitionGraph`       | `(options?: SanitizeFlowGraphOptions) => FlowGraph` | 导出剥离运行态键且保留几何信息的纯净流程定义图 |
  | `render`                   | `(graph?: FlowGraph) => void`                       | 强制重新渲染指定的图谱数据                     |
  | `clear`                    | `() => void`                                        | 清空画布上所有节点与连线                       |
  | `zoomIn` / `zoomOut`       | `() => void`                                        | 视口放大 / 缩小                                |
  | `resetZoom`                | `() => void`                                        | 还原 1:1 视口缩放比例                          |
  | `fitView`                  | `(vPad?: number, hPad?: number) => void`            | 视口自适应居中对齐                             |
  | `undo` / `redo`            | `() => void`                                        | 撤销 / 重做上一步操作                          |
  | `autoLayout`               | `(direction?: LayoutDirection) => void`             | 执行 DAG 自动分层规整排版（'LR' \| 'TB'）      |
  | `toggleGrid`               | `(visible?: boolean) => void`                       | 切换背景辅助网格显隐                           |
  | `toggleMiniMap`            | `(visible?: boolean) => void`                       | 切换鹰眼小地图显隐                             |
  | `validate`                 | `() => FlowValidationResult`                        | 运行静态图论校验并自动高亮违规节点             |
  | `clearValidationHighlight` | `() => void`                                        | 清除画布中所有红色脉冲错误高亮状态             |
  | `focusElement`             | `(id: string) => void`                              | 平移视口并居中高亮选中指定图元                 |
  | `exportBpmnXml`            | `(options?: BpmnExportOptions) => string`           | 将当前画布导出为标准 BPMN 2.0 XML 字符串       |
  | `importBpmnXml`            | `(xml: string) => FlowGraph`                        | 解析 BPMN 2.0 XML 并载入画布                   |
  | `downloadSnapshot`         | `(options?: FlowSnapshotOptions) => Promise<void>`  | 触发高清全景快照下载                           |

---

#### 2. `<AtengFlowViewer />` 运行态流转追踪器

- **Props 契约**：

  | 属性名             | 类型定义                | 默认值      | 说明                                                          |
  | :----------------- | :---------------------- | :---------- | :------------------------------------------------------------ |
  | `modelValue`       | `FlowGraph`             | `undefined` | 流程图全景数据模型                                            |
  | `statusMap`        | `FlowStatusMap`         | `undefined` | 运行态五态执行状态与审计记录映射字典                          |
  | `focusActiveNode`  | `boolean`               | `false`     | 初始化完成后是否自动平滑居中聚焦流转中节点 (SmartFocus)       |
  | `focusNodeId`      | `string`                | `undefined` | 显式指定要平滑聚焦居中的图元 ID（优先级高于 focusActiveNode） |
  | `wheelZoomGuard`   | `boolean`               | `true`      | 是否开启页面滚轮防冲突守卫（普通滚动穿透，按 Ctrl 缩放画布）  |
  | `showMiniToolbar`  | `boolean`               | `true`      | 是否在视口右下角展示悬浮微型控制条                            |
  | `width` / `height` | `string \| number`      | `'100%'`    | 容器尺寸                                                      |
  | `customVueNodes`   | `CustomVueNodeConfig[]` | `undefined` | 声明式自定义 Vue 3 SFC 节点配置列表                           |
  | `options`          | `FlowOptions`           | `undefined` | 底层 LogicFlow 原始配置项（强制锁定只读模式）                 |

- **Emits 契约**：

  | 事件名          | 载荷参数                                                              | 触发时机                     |
  | :-------------- | :-------------------------------------------------------------------- | :--------------------------- |
  | `ready`         | `(lf: LogicFlow)`                                                     | 运行态引擎初始化完成时派发   |
  | `node:click`    | `(node: FlowNode, event: MouseEvent)`                                 | 单击节点时派发               |
  | `edge:click`    | `(edge: FlowEdge, event: MouseEvent)`                                 | 单击连线时派发               |
  | `blank:click`   | `(event: MouseEvent)`                                                 | 单击空白区时派发             |
  | `node:hover`    | `(node: FlowNode \| null, audit?: AuditRecord[], event?: MouseEvent)` | 鼠标悬停移入/移出节点时派发  |
  | `status:change` | `(statusMap: FlowStatusMap)`                                          | 状态映射表发生动态变更时派发 |

- **Slots 契约**：

  | 插槽名           | 作用域参数                                             | 说明                                                        |
  | :--------------- | :----------------------------------------------------- | :---------------------------------------------------------- |
  | `#audit-popover` | `{ node, status, auditList, close }`                   | 悬停审批审计履历卡片插槽反转（Element Plus 时间轴深度定制） |
  | `#mini-toolbar`  | `{ zoomIn, zoomOut, fitView, resetZoom, focusActive }` | 右下角微型控制条具名插槽反转                                |

- **Expose 门面方法**：
  | 方法名               | 签名                                                 | 说明                                           |
  | :------------------- | :--------------------------------------------------- | :--------------------------------------------- |
  | `getLf`              | `() => LogicFlow \| null`                            | 获取底层 LogicFlow 画布实例                    |
  | `getContainer`       | `() => HTMLDivElement \| null`                       | 获取查看器外层 DOM 容器                        |
  | `fitView`            | `(vPad?: number, hPad?: number) => void`             | 全图自适应视口居中                             |
  | `focusNode`          | `(nodeId: string) => void`                           | 平移视口聚焦指定 ID 节点                       |
  | `focusActiveNode`    | `() => void`                                         | 智能定位首个 PROCESSING 流转中节点             |
  | `zoomIn` / `zoomOut` | `() => void`                                         | 放大 / 缩小画布                                |
  | `resetZoom`          | `() => void`                                         | 重置视口缩放为 1:1                             |
  | `setStatusMap`       | `(statusMap: FlowStatusMap) => void`                 | 动态热更新全图五态执行状态并清理陈旧状态       |
  | `getDefinitionGraph` | `(options?: SanitizeFlowGraphOptions) => FlowGraph`  | 导出剥离运行态键且保留几何信息的纯净流程定义图 |
  | `exportSnapshot`     | `(options?: FlowSnapshotOptions) => Promise<string>` | 导出高清快照 Data URL                          |
  | `downloadSnapshot`   | `(options?: FlowSnapshotOptions) => Promise<void>`   | 浏览器触发快照下载                             |

---

### 10.2 数据模型与配置核心接口字典

```typescript
// 1. 内存图谱核心实体
export interface FlowGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export interface FlowNode {
  id: string;
  type: string;
  x: number;
  y: number;
  text?: string | { value: string; [key: string]: unknown };
  properties?: Record<string, unknown>;
  width?: number;
  height?: number;
}

export interface FlowEdge {
  id: string;
  type: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceAnchorId?: string;
  targetAnchorId?: string;
  text?: string | { value: string; [key: string]: unknown };
  properties?: {
    condition?: string;
    priority?: number;
    [key: string]: unknown;
  };
}

// 2. 运行态五态模型
export type ExecutionStatus = 'completed' | 'processing' | 'rejected' | 'pending' | 'terminated';

export interface AuditRecord {
  id?: string;
  operator: string;
  avatar?: string;
  status: ExecutionStatus;
  statusText?: string;
  time?: string;
  duration?: string;
  comment?: string;
  extra?: Record<string, unknown>;
}

export type FlowStatusMap = Record<
  string,
  ExecutionStatus | { status: ExecutionStatus; audit?: AuditRecord[] }
>;

// 3. 静态图论校验模型
export interface FlowValidationError {
  level: 'error' | 'warning';
  code: string;
  message: string;
  nodeIds?: string[];
  edgeIds?: string[];
}

export interface FlowValidationResult {
  valid: boolean;
  errors: FlowValidationError[];
}

// 4. DAG 排版与快照模型
export interface AutoLayoutOptions {
  direction?: 'LR' | 'TB';
  nodeSep?: number;
  rankSep?: number;
  startX?: number;
  startY?: number;
}

export interface BpmnExportOptions {
  processId?: string;
  processName?: string;
  targetNamespace?: string;
}

export interface FlowSnapshotOptions {
  format?: 'png' | 'jpeg' | 'webp' | 'svg';
  dpr?: number;
  padding?: number;
  background?: string;
  watermark?: FlowWatermarkOptions;
  filename?: string;
}

export interface FlowWatermarkOptions {
  text: string;
  fontSize?: number;
  color?: string;
  opacity?: number;
  rotate?: number;
  gapX?: number;
  gapY?: number;
}
```

---

### 10.3 `--at-flow-*` CSS 变量 Design Tokens 规范表

`@atengk/flow-vue` 所有组件内部样式均严格基于 CSS 自定义属性构建，支持业务系统通过覆盖根样式无缝换肤：

| CSS 变量名               | 默认值                        | 用途说明                                  |
| :----------------------- | :---------------------------- | :---------------------------------------- |
| `--at-flow-bg`           | `#ffffff`                     | 画布外层容器背景色                        |
| `--at-flow-grid-color`   | `#e2e8f0`                     | 背景辅助点阵网格线颜色                    |
| `--at-flow-border-color` | `#e2e8f0`                     | 工具栏、面板、卡片的基础边框颜色          |
| `--at-flow-text-main`    | `#1e293b`                     | 核心图元文案与标题主文本颜色              |
| `--at-flow-text-muted`   | `#64748b`                     | 次要描述、时效与次级说明文字颜色          |
| `--at-flow-primary`      | `#3b82f6`                     | 核心主色调（流转中、选中高亮、操作按钮）  |
| `--at-flow-success`      | `#10b981`                     | 成功色（已通过、已办结、合规状态）        |
| `--at-flow-danger`       | `#ef4444`                     | 危险/错误色（审批驳回、拓扑校验违规发光） |
| `--at-flow-warning`      | `#f59e0b`                     | 警告色（待处理待办、校验警示）            |
| `--at-flow-panel-bg`     | `#ffffff`                     | 物料面板与属性配置抽屉背景色              |
| `--at-flow-panel-width`  | `320px`                       | 属性配置抽屉默认展开宽度                  |
| `--at-flow-shadow`       | `0 4px 12px rgba(0,0,0,0.08)` | 悬浮浮层与卡片通用投影深度                |

---

## 11. 1:1 物理排版与全维测试守护 (Evergreen & Zero-Glitch)

`@atengk/flow-vue` 作为企业流程基础设施核心套件，全面接入现代化自动化测试与沙箱自验流水线，严格恪守 **“DOM 现场严格还原”、“响应式零污染”** 与 **“100% 离线自洽”** 单测三项铁律。

### 11.1 13 大测试套件全维覆盖

子包所有算法、模型、转译器与 SFC 组件均具备 100% 离线自洽的自动化单测守护：

| 测试套件文件                     | 守护模块                 | 关键边界守护范围                                                                    |
| :------------------------------- | :----------------------- | :---------------------------------------------------------------------------------- |
| `AutoLayoutEngine.test.ts`       | DAG 自动排版引擎         | LR/TB 水平垂直分层、DFS 染色破环、深拷贝纯函数无副作用                              |
| `FlowValidator.test.ts`          | 静态图论校验引擎         | 起止唯一性、连通孤岛、排他网关分支/条件、死循环闭环、自环连线                       |
| `BpmnAdapter.test.ts`            | BPMN 2.0 XML 协议转译    | 标准 XML 序列化、Flowable 办理人、Bounds 几何还原、反序列化容错                     |
| `FlowSnapshot.test.ts`           | 全景快照导出引擎         | 最小外接边界计算、2x/3x DPR 离屏渲染、文本矩阵水印计算                              |
| `VueNodeRegistry.test.ts`        | Vue SFC 节点机制         | createVNode 受管挂载、Props 双向回写、render(null) 确定性销毁                       |
| `presets.test.ts`                | 预设图元与防呆连线       | 事件/任务/网关图元注册、边动画动态开关、审批白名单匹配与 beforeConnect 拦截         |
| `useFlow.test.ts`                | 无头画布状态机           | 画布初始化、DOM 销毁、视口缩放控制、Undo/Redo 命令栈感知与 MiniMap 默认挂载         |
| `AtengFlowToolbar.test.ts`       | 顶部控制工具栏           | 按钮渲染、命令历史联动、网格/小地图切换、二次确认防误触                             |
| `AtengFlowPropertyPanel.test.ts` | 属性配置抽屉面板         | 精确审批节点识别、isDefault 连线配置、插槽回写作用域与空白收起                      |
| `AtengFlowDesigner.test.ts`      | 流程编排设计器组件       | 物料拖拽 DND、选区联动、属性回写、快捷键删除与撤销重做                              |
| `AtengFlowViewer.test.ts`        | 运行态流转追踪器         | 严格只读锁定、状态清理、边动画刷新、ApprovalCardNode 只读守卫与纯净定义导出         |
| `AtengFlowCanvas.test.ts`        | 画布底座核心容器         | 容器挂载、ResizeObserver 尺寸监听响应与外部变更同步                                 |
| `definitionGraph.test.ts`        | 纯净定义与 ./viewer 入口 | `sanitizeFlowGraph`、`exportDefinitionGraph`、BPMN 净化、`useFlowCore` 与子路径导出 |

---

### 11.2 8 大 1:1 解耦场景看板镜像自验展厅

子包所有功能与交互在配套场景工程 [`apps/sample-flow-vue`](../../apps/sample-flow-vue/README.md)（固定本地端口 `3007`）中构建了 1:1 镜像解耦看板：

1. **基础流程编排设计器看板** ([`DesignerBasicScenario.vue`](../../apps/sample-flow-vue/src/scenarios/DesignerBasicScenario.vue))：验证企业费用报销审批流、Toolbar 控制矩阵、快捷键体系与 DND 物料拖拽；
2. **属性配置与表单插槽接管看板** ([`PropertyPanelSlotScenario.vue`](../../apps/sample-flow-vue/src/scenarios/PropertyPanelSlotScenario.vue))：验证原生表单 vs Element Plus `#panel` 具名插槽反转双模热切换；
3. **工单运行态流转追踪展厅看板** ([`ViewerAuditScenario.vue`](../../apps/sample-flow-vue/src/scenarios/ViewerAuditScenario.vue))：验证五态高亮流动虚线、`#audit-popover` 审批时间轴浮层、SmartFocus 与 WheelZoomGuard；
4. **Vue 3 SFC 自定义卡片节点看板** ([`VueNodeCustomScenario.vue`](../../apps/sample-flow-vue/src/scenarios/VueNodeCustomScenario.vue))：验证合同会签流程、`ApprovalCardNode` 高颜值卡片与物料面板扩展；
5. **静态图论校验与 DAG 分层排版看板** ([`ValidatorLayoutScenario.vue`](../../apps/sample-flow-vue/src/scenarios/ValidatorLayoutScenario.vue))：验证 5 大规则异常注入、红色脉冲呼吸动效与 LR/TB 分层排版动画；
6. **BPMN 2.0 工业协议双向转译看板** ([`BpmnAdapterScenario.vue`](../../apps/sample-flow-vue/src/scenarios/BpmnAdapterScenario.vue))：验证 Flowable/Camunda 标准 XML 双向导入导出与几何保真；
7. **全景高清快照与防泄密安全水印看板** ([`SnapshotWatermarkScenario.vue`](../../apps/sample-flow-vue/src/scenarios/SnapshotWatermarkScenario.vue))：验证 2x/3x DPR 视网膜抗锯齿栅格化与倾斜防泄密文本矩阵水印；
8. **规则引擎与复杂 DAG 拓扑看板** ([`RulesEngineDagScenario.vue`](../../apps/sample-flow-vue/src/scenarios/RulesEngineDagScenario.vue))：验证风控规则引擎复杂网状拓扑编排、拓扑鉴权守卫与动态执行模拟。

---

### 11.3 本地全真质量准出四道命令

在提交与发版前，执行以下四道命令进行全维质量门禁检验，确保 0 报错、0 警告、100% 绿灯准出：

```bash
# 1. TypeScript 静态类型编译强校验
pnpm --filter @atengk/flow-vue typecheck

# 2. ESLint 工业级静态代码规范扫描
pnpm --filter @atengk/flow-vue lint

# 3. Vitest 单元测试套件全量离线自洽回归（13 套件）
pnpm --filter @atengk/flow-vue test

# 4. 自验工程全真构建验证
pnpm --filter sample-flow-vue build
```
