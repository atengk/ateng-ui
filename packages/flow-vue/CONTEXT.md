# FlowVue Context

面向现代 Web 应用与企业级审批流、状态机的工业级流程设计与流转可视化扩展基础设施。

## Language

### Core Components & Models

**FlowDesigner**:
流程编排设计器容器组件，提供可视化拖拽编排、工具栏、物料面板与属性配置能力。
_Avoid_: FlowEditor, WorkflowBuilder, ProcessCanvas

**FlowViewer**:
运行态只读流程与进度追踪容器组件，提供审批历史轨迹高亮、动效流动与悬停审计卡片能力。
_Avoid_: FlowPreview, FlowTracker, HistoryViewer

**FlowStencil**:
流程图设计器的物料拖拽面板，按事件、任务、网关三段式归类展示预设图元。
_Avoid_: MaterialPanel, NodePalette, DndPanel

**FlowPropertyPanel**:
流程图元素属性配置抽屉面板，提供通用元数据表单与插槽解构回写机制。
_Avoid_: SettingDrawer, ConfigPanel, AttributeForm

**FlowToolbar**:
流程设计器顶部操作控制栏，集成视口控制、撤销重做、校验、排版与数据导入导出。
_Avoid_: ActionHeader, ControlBar, ToolStrip

**FlowGraph**:
流程图完整内存拓扑数据模型，包含节点集合与边集合。
_Avoid_: DiagramData, ProcessSchema, TopologyJson

**DefinitionGraph**:
剥离运行态瞬态属性（如 `status`、`executionStatus`、`audit`、`auditCount`、`__hasError`）并完整保留节点宽高与连线折点（`pointsList`）坐标的纯净流程定义图模型，可直接用于持久化存储、BPMN 导出或轻量纯 SVG 只读渲染。
_Avoid_: CleanJson, RawExport, StrippedData

**FlowNode**:
流程拓扑中的独立活动或事件节点单元，具备唯一标识、坐标几何与业务属性配置。
_Avoid_: Step, Activity, FlowElement, Vertex

**FlowEdge**:
连接两个流程节点的有向转移连线，具备条件表达式、连线标签与流转元数据。
_Avoid_: Line, Transition, Connection, Link

### Execution & Audit State

**ExecutionStatus**:
节点或连线在运行态的审批与执行状态枚举（`completed` | `processing` | `rejected` | `pending` | `terminated`）。
_Avoid_: NodeState, StepStatus, RunState, running, success, failed, cancelled, active

**ApprovalCardNode**:
预设开箱即用的高颜值审批业务卡片节点，内置头像、操作人、进度条、状态胶囊与快捷审批操作按钮。
_Avoid_: CustomNode, TaskCard, AuditCard

**AuditRecord**:
节点关联的历史审批或操作审计记录实体，包含操作人、审批结果、时间戳与处理意见。
_Avoid_: ApprovalHistory, ActionLog, FlowComment

**SmartFocus**:
运行态查看器自动平移视口、将流转中或活动节点平滑聚焦至可视区域中心的定位交互。
_Avoid_: AutoCenter, NodeTracking

**WheelZoomGuard**:
运行态查看器防止与外层父页面滚动冲突的滚轮保护机制（需按 Ctrl 激活缩放）。
_Avoid_: ScrollLock, ZoomInterceptor

### Validation & Topology Governance

**FlowValidator**:
流程图拓扑静态校验引擎，校验起止唯一性、连通孤岛、网关分支有效性与闭环死锁。
_Avoid_: SchemaChecker, DiagramValidator, RuleVerifier

**FlowValidationError**:
拓扑静态校验过程中产生的结构化诊断异常实体，包含错误级别、代号、描述以及关联的节点与连线 ID 列表。
_Avoid_: ValidationIssue, RuleError, DiagramViolation

**FlowValidationResult**:
全图静态校验汇总结果实体，指示整体有效性（`valid: boolean`）并汇集诊断列表（`errors: FlowValidationError[]`）。
_Avoid_: ValidationReport, CheckResult, VerifyOutcome

**AutoLayoutEngine**:
基于有向无环图（DAG）分层算法的自动整理排版引擎，支持水平（LR）与垂直（TB）流动重构。
_Avoid_: DiagramFormatter, LayoutScheduler

**LayoutDirection**:
DAG 分层自动排版引擎支持的流向枚举（`LR` 水平从左至右 / `TB` 垂直从上至下）。
_Avoid_: horizontal, vertical, direction, flowOrientation

**BeforeConnectHook**:
连线生成与拓扑校验的前置拦截守卫函数，用于实施图论约束（禁止自环、起止规则、重复连线防御与业务合法性校验）。
_Avoid_: ConnectionFilter, EdgeValidator, LinkInterceptor

**OrthogonalEdge**:
默认采用的正交平滑折线路由连线，支持四向磁吸锚点与拓扑防呆约束。
_Avoid_: PolylineEdge, StepEdge, ManhattenLine

**Snapline**:
节点拖拽与几何变换时的磁吸对齐辅助参考线系统。
_Avoid_: AlignGuide, MagneticGuide, SmartGuide

**FlowSnapshot**:
流程图高清快照导出工具，计算全图外接边界，支持 2x/3x DPR 防发虚、矢量 SVG 文本与合规安全水印。
_Avoid_: CanvasScreenshot, ImageExporter

### Extension & Tooling

**VueNodeRegistry**:
将标准 Vue 3 SFC 单文件组件桥接注册为 LogicFlow 自定义节点视图的适配系统。
_Avoid_: CustomNodePlugin, VueComponentNode

**BpmnAdapter**:
负责 FlowGraph 数据模型与标准 BPMN 2.0 XML 规范之间双向序列化与反序列化的转译器。
_Avoid_: XmlConverter, BpmnParser

**ViewerSubpath**:
`@atengk/flow-vue/viewer` 运行态只读轻量子路径入口，独立分发 `AtengFlowViewer`、只读预设与纯净导出工具，完全剥离设计器、校验器、排版引擎、BPMN 转译器与 `@logicflow/extension`。
_Avoid_: ReadonlyBundle, LightFlow, PreviewEntry
