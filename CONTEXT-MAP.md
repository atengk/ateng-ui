# Context Map: ateng-ui

`ateng-ui` 遵循多上下文（Multi-context）架构设计，作为面向现代 Web 应用与企业级系统的工业级前端基础设施与核心套件，各子包职责边界清晰、严格正交、高内聚且低耦合。本映射表定义系统四层洋葱拓扑、所有上下文的职责边界、术语表索引与其协同依赖关系。

---

## Contexts (上下文边界与分层定义)

系统所有模块（现有及未来扩展包）严格归入以下四层单向拓扑结构，**依赖方向只能自顶向下单向流动（L3 ➔ L2 ➔ L1 ➔ L0）**：

### L0 纯原生核心底座 (Core Layer)

- **[Core 核心契约与网络底座](./packages/core/CONTEXT.md)**（`@atengk/core`）：
  纯 TypeScript 无框架核心基础设施，保持平台中立与跨框架中立，**零 UI、零 Vue、零 React 依赖**。提供统一强类型契约（`Result<T>`、`PageResult<T>`、`PageQuery`）、工业级 Axios 客户端管道、Web 原生流式客户端（`StreamClient`）、全双工长连接客户端（`WebSocketClient`）、幂等安全重试与飞行中请求合并、通用 Token 与多租户凭据门面（`AuthManager` / `TenantManager`）、带时效缓存（`CacheStorage`）、大文件分片切片与受控并发上传协调器（`UploadCoordinator`）、全链路 `traceId` 透传与提取、雪花 Long ID 与高精度金额保真转换器、单体/微服务多网关路由机制（Multi-Service Gateway Routing）、数据展示脱敏与业务安全断言工具。
- **[Monitor 全链路可观测性与异常监控底座](./packages/monitor/CONTEXT.md)**（`@atengk/monitor`，当前阶段三立项入驻）：
  纯 TypeScript 无框架前端 APM 可观测性与异常监控基础设施，保持绝对平台中立与跨框架中立，**零 UI、零 Vue、零 React 依赖**。提供微内核架构（`MonitorKernel`）与可扩展采集插件流水线：覆盖运行时异常捕获（`ErrorPlugin`，涵盖 JS 异常、Promise 拒付、静态资源 404 与 console.error 代理）、Core Web Vitals 与主线程长任务卡顿检测（`PerformancePlugin`）、3×3 视口点阵采样与骨架屏白名单双阶段复验（`WhiteScreenPlugin`）、用户交互轨迹与单页应用虚拟路由感知（`BreadcrumbPlugin`）、原生网络嗅探与 `@atengk/core` Axios 拦截器 TraceId 串联（`NetworkPlugin`）；内置三级敏感凭据脱敏防护、基于错误指纹（`ErrorFingerprint`）的防抖去重聚合、会话级熔断断路器（`CircuitBreaker`），以及基于 `sendBeacon` / `fetch keepalive` 的三阶高可用防丢传输队列与页面卸载紧急冲刷。

### L1 无头响应式层 (Headless Layer)

- **[Vue 响应式通用 Hooks](./packages/vue/CONTEXT.md)**（`@atengk/vue`，当前活跃）：
  面向现代 Web 应用的 Vue 3 通用 Composables/Hooks 基础设施。无头（Headless）状态管理，仅依赖 L0 与 Vue，绝对严禁物理依赖任何具体 UI 库。提供 `useRequest`（防抖/节流/轮询/乐观更新）、`usePagination`（零样板分页与空安全保底）、`useLatest`（异步抗竞态双重防御）、`useAuth`（权限/角色响应式门面）、`useTenant`（多租户状态切片）、`useIdempotent`（前端防刷幂等互斥锁）、`useTabsNav`（多标签页状态机与 KeepAlive 缓存同步）、`useExcel`（Fesod 流式导出与批注回写）、`useUpload`（大文件分片受控并发与断点续传）、`useStream`（SSE 大模型打字机流式响应）以及 `useWebSocket`（全双工长连接心跳保活与自动重连状态机）。
- **React 响应式通用 Hooks**（`@atengk/react`，架构预留规划）：
  未来面向 React 生态的无头 Hooks 与状态机基础设施，对标 `@atengk/vue` 镜像能力，纯 Hooks 驱动，零具体 UI 依赖。

### L2 专用能力/领域扩展层 (Extension Layer)

- **[FileViewerVue 专业文档与工程文件渲染扩展](./packages/file-viewer-vue/CONTEXT.md)**（`@atengk/file-viewer-vue`，当前已立项入驻）：
  基于现代浏览器原生渲染生态封装的企业级专业多格式文档/工程文件预览扩展包，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与底层 `@file-viewer/*` 核心，严格中立并与具体 UI 库解耦。内置高频 Office 预设（Word/Excel/PPT/PDF/图片）开箱即用，支持 CAD/3D/OFD 等超大重载预设动态插拔；支持三级弹性静态资产寻址（内网私有化/CDN/本地）、全链路 Token Header 自动注入、Blob-JSON 双态异常防崩溃拦截（ADR-0004）、安全防篡改水印覆盖以及请求与 Worker 任务的确定性清理。提供 `<AtengFileViewer />` 统一表现容器与 `useFileViewer()` 无头状态机。
- **[VideoPlayerVue 流媒体与多路视频播放扩展](./packages/video-player-vue/CONTEXT.md)**（`@atengk/video-player-vue`，当前已立项入驻）：
  面向现代 Web 应用与企业级安防物联网的工业级音视频与多路监控播放基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与底层标准播放驱动（Artplayer、hls.js、mpegts.js），严格中立并与具体 UI 库解耦（架构预留未来 React 镜像包 `@atengk/video-player-react`）。覆盖富媒体点播、HLS/FLV 低延迟直播、1/4/9/16 对称及 1+5/1+7 非对称分屏协同矩阵、云台 PTZ 协议解耦控制、动态防篡改安全水印、时间轴打点与按需弹幕插件。提供 `<AtengVideoPlayer />`、`<AtengVideoGrid />`、`<AtengPtzControl />`、`<AtengVideoWatermark />` 表现容器与 `useVideoPlayer()`、`useVideoGrid()`、`usePtz()` 无头状态机。
- **[EChartsVue 响应式图表可视化扩展](./packages/echarts-vue/CONTEXT.md)**（`@atengk/echarts-vue`，当前活跃）：
  面向现代 Web 应用与企业级工控大盘的工业级 ECharts 5 响应式数据可视化扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与第三方核心 `echarts`，严格中立并与具体 UI 库解耦（架构预留未来 React 镜像包 `@atengk/echarts-react`）。提供 `<AtengECharts />` 通用表现容器、ResizeObserver 几何自感知与 `0x0` 挂起自愈、声明式全量 Option 同步、Loading/Empty/Error 三态 DOM 级遮罩、暗黑模式无损热切换；提供趋势对比（`<AtengTrendChart />`）、分类占比（`<AtengDonutChart />`）、转化漏斗（`<AtengFunnelChart />`）、极值 KPI 达成率（`<AtengGaugeChart />`）、多维雷达画像（`<AtengRadarChart />`）与三级地图下钻（`<AtengMapChart />`）六大高频预设卡片，以及 GeoJSON SPI 驱动器、脱壳全屏双模状态机与高清图片导出工具链。
- **[FlowVue 企业级流程与审批流转扩展](./packages/flow-vue/CONTEXT.md)**（`@atengk/flow-vue`，当前已立项入驻）：
  面向现代 Web 应用与企业级审批流、状态机的工业级流程设计与流转可视化扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与第三方核心 LogicFlow，严格中立并与具体 UI 库解耦（架构预留未来 React 镜像包 `@atengk/flow-react`）。提供 `<AtengFlowDesigner />` 可视化流程编排设计器、`<AtengFlowViewer />` 运行态只读流转追踪器与 `useFlow()` 无头状态机；具备三段式预设物料面板、属性配置抽屉插槽解构回写、四向吸附正交折线防呆连线、五态运行轨迹动效与悬停审计浮层；内置 `FlowValidator` 拓扑静态校验引擎、`AutoLayoutEngine` DAG 自动排版算法、`FlowSnapshot` 高清全景防虚导出与 `BpmnAdapter` BPMN 2.0 XML 双向转译器；标配 `ResizeObserver` 几何自愈与确定性四步生命周期销毁清理。
- **[CodeEditorVue 企业级代码与Diff比对扩展](./packages/code-editor-vue/CONTEXT.md)**（`@atengk/code-editor-vue`，当前已立项入驻）：
  面向现代 Web 应用、SQL 审计与发布配置中心的工业级 Monaco Editor 代码编辑与高保真 Diff 差异比对基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与第三方核心 Monaco Editor，严格中立并与具体 UI 库解耦。提供 `<AtengCodeEditor />` 高保真单体编辑器、`<AtengCodeDiffEditor />` 双栏/内联差异比对容器与 `useCodeEditor()` / `useCodeDiff()` 无头状态机；以 `.at-code-editor-*` 隔离原生微工具栏并 100% 暴露插槽反转；内置三级弹性 WorkerProvider SPI 与离线单线程静默降级防线；确立 `shallowRef` 零深层代理与 `executeEdits` 增量光标防丢失契约；提供暗黑模式 `theme: 'auto'` 响应式热跟随、`ResizeObserver` 弹窗/标签页 `0x0` 几何自愈、受管补全 SPI 与 JSON Schema 语法校验。
- **[EditorVue 企业级现代富文本与内容创作扩展](./packages/editor-vue/CONTEXT.md)**（`@atengk/editor-vue`，当前已立项入驻）：
  面向现代 Web 应用、知识库与发布系统的工业级 TipTap / ProseMirror 现代富文本与内容创作基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与第三方核心 TipTap 2.x，严格中立并与具体 UI 库解耦。提供 `<AtengEditor />` 现代富文本高阶表现容器与 `useEditor()` 无头状态机；以 `.at-editor-*` 隔离原生全中文微工具栏并 100% 暴露插槽反转；内置排名前 90% 的企业核心排版扩展预设（StarterKit、Table家族与拖拽列宽、TaskList、Image、Link、CodeBlockLowlight 等）；支持 `v-model` (HTML)、`v-model:markdown` 与 `v-model:json` 多轨数据双向绑定与增量事务同步；提供 `UploadHandler` SPI 拦截拖拽/粘贴截图直传并内置骨架占位与 Base64 降级；内置全中文表格浮动上下文菜单（`TableBubbleMenu`）、块级斜杠命令（`SlashCommand`）、过滤标签的纯文本字数统计与硬拦截（`CharacterCounter`）、暗黑模式无损热跟随、`0x0` 几何自愈、脱壳真全屏（`TeleportFullscreen`）与阅读器双态模式。
- **[AiChatVue 企业级AI智能体会话与Artifacts扩展](./packages/ai-chat-vue/CONTEXT.md)**（`@atengk/ai-chat-vue`，当前活跃）：
  面向现代 Web 应用与大语言模型交互的企业级 AI 智能体对话、思考链折叠与 Artifacts 产物协同响应式扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`)、`markdown-it`、`katex` 与可选 `mermaid`，严格中立并与具体 UI 库解耦。提供 `<AtengAiChat />` 统领容器、`<AtengChatMessage />`、`<AtengReasoningBlock />`、`<AtengToolCallCard />`、`<AtengArtifactSidebar />`、`<AtengChatInput />` 表现容器与 `useAiChat()` 无头状态机；内置 `ReasoningDemuxer` 实现 DeepSeek R1 `<think>` 与 OpenAI `reasoning_content` 双模流式多路解复用与计时折叠；内置 Markdown/KaTeX 解析与动态 `mermaid` 懒加载；提供 Artifacts 全局产物总线与 Monaco 代码编辑器插槽反转。
- **[FormDesignerVue 动态表单设计器与Schema引擎扩展](./packages/form-designer-vue/CONTEXT.md)**（`@atengk/form-designer-vue`，当前孵化中）：
  面向现代 Web 应用与企业级审批流的工业级动态表单设计器、JSON Schema 渲染引擎与流程权限协同响应式扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与底层 SortableJS，严格中立并与具体 UI 库解耦（通过 `FormWidgetAdapter` SPI 解耦 UI，子路径输出可选 Element Plus 预设）。提供 `<AtengFormDesigner />` 设计器统领容器、`<AtengFormRenderer />` 运行态轻量渲染器、`<AtengFormCanvas />`、`<AtengFormStencil />`、`<AtengFormOutlineTree />`、`<AtengFormPropertyPanel />` 表现容器与 `useFormDesigner()` / `useFormRenderer()` 无头状态机；内置面向表单的三段式 AST 与标准 JSON Schema 双向转译器；支持 100% 免疫 CSP 的安全声明式规则树与算术 AST 动态联动；提供 `FieldPermissionMatrix` 流程节点权限最高优先级覆盖；提供多端视口仿真（PC/Pad/Mobile）、远程 DataSource 级联数据源驱动、分步向导（Wizard）/多标签页（Tabs）分段校验、子表单双模（行内表格 vs 弹窗收集）、防灾草稿箱与 Vue 3 SFC 代码生成引擎。
- **[GridLayoutVue 仪表盘与拖拽网格布局扩展](./packages/grid-layout-vue/CONTEXT.md)**（`@atengk/grid-layout-vue`，当前活跃）：
  面向现代 Web 应用与企业级系统的大屏仪表盘、千人千面工作台与可视化拖拽网格布局基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与第三方核心 GridStack 10.x，严格中立并与具体 UI 库解耦。提供 `<AtengGridLayout />`、`<AtengGridItem />`、`<AtengGridPaletteItem />`、`<AtengScaleBox />` 表现容器与零 `gridstack` 依赖的 `<AtengGridReadonlyRenderer />`（独立 `@atengk/grid-layout-vue/readonly` 轻量入口），以及 `useGridLayout()` / `useGridItem()` / `useScaleBox()` 无头状态机；支持双向 JSON 布局同步与原子互斥锁防死循环更新、固定分辨率大屏等比缩放与指针坐标系矫正；支持垂直重力紧凑（GravityCompacting）与自由浮动（FloatLayout）双模切换、碰撞避让（CollisionPush）、静态锁定、响应式多列断点与外部物料拖入；内置 `ResizeObserver` 尺寸感知总线无缝广播下游图表（`@atengk/echarts-vue`）自愈，确立保留 DOM 的确定性生命周期清理。
- **[PrintVue 专业打印调度与精准排版扩展](./packages/print-vue/CONTEXT.md)**（`@atengk/print-vue`，当前活跃）：
  面向现代 Web 应用与企业级系统的专业打印调度、多规格纸张精准排版、分页防撕裂截断与高保真 PDF 矢量导出扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`)、`jspdf` 与 `html2canvas`，严格中立并与具体 UI 库解耦。提供 `<AtengPrintSheet />`、`<AtengPrintRuler />`、`<AtengPrintBreak />`、`<AtengPrintSeal />`、`<AtengPrintCalibrator />` 表现容器，4 大高频单据预设（发票结算单 `<AtengInvoiceSheet />`、热敏小票 `<AtengReceiptSheet />`、快递面单 `<AtengWaybillSheet />`、仓储标签 `<AtengLabelSheet />`）以及 `usePrint()` / `useLodop()` 无头状态机；内置标准纸张预设（A4/A5/小票/连续打孔多联单）与毫米物理尺寸模型；确立 `PrintDriver` SPI 驱动架构（覆盖浏览器无头 iframe、高保真 PDF 导出与 C-Lodop 硬件静默直连）；提供 `PrintQueueCoordinator` 批量并发调度器、`vPrint` 一键打印与 `vPrintNoSplit` 防撕裂截断指令。
- **[BarcodeVue 条码二维码与按需扫码扩展](./packages/barcode-vue/CONTEXT.md)**（`@atengk/barcode-vue`，当前活跃）：
  面向现代 Web 应用、仓储物流（WMS/TMS）、零售收银、智能制造与标签单据套打的工业级条码、艺术二维码与动态扫码扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`)、`jsbarcode`、`qr-code-styling` 与按需动态懒加载的 `html5-qrcode`，严格中立并与具体 UI 库解耦。提供 `<AtengBarcode />`（一维条码统领容器 / 严格离线校验 / 静区保护 / 肉眼防错文本分组）、`<AtengQRCode />`（艺术二维码统领容器 / 6 大企业预设 / 容错自动提升 / CORS 安全守卫）、`<AtengCodeScanner />`（自适应长宽比摄像头扫码器 / 连续去重冷却 / 蜂鸣震动反馈）、`<AtengCodeScannerModal />`（轻量脱壳扫码弹窗）表现容器；提供 `useBarcode()`、`useQRCode()`、`useCodeScanner()`、`useHardwareScanner()` 无头状态机与 `vHardwareScannerReceiver` 硬件扫码枪防表单污染指令。
- **[CropperVue 图片裁剪与图像处理扩展](./packages/cropper-vue/CONTEXT.md)**（`@atengk/cropper-vue`，当前活跃）：
  面向现代 Web 应用、电子商务、内容创作与政企审核认证的工业级图片裁剪与图像处理扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与第三方核心 `cropperjs 1.6.x`，严格中立并与具体 UI 库解耦。提供 `<AtengCropper />`（核心画布容器 / 多源输入适配 / 比例锁定 / 尺寸自愈）、`<AtengCropperModal />`（脱壳模态弹窗 / 原生 Teleport 驱动 / 空态 Dropzone / 剪贴板自动嗅探）、`<AtengCropperPreview />`（多规格实时缩略预览组件）表现容器与 `useCropper()` 无头状态机；确立 `BlobUrlGuard` 对内部临时 ObjectURL 100% 确定性销毁闭环；提供物理圆形透明 Alpha 切片与自动收敛 PNG；提供 4096 尺寸护栏与目标文件大小 `maxByteSize` 二分逼近自动压缩管道；提供离屏 Canvas 倾斜防伪水印合成引擎（`WatermarkEngine`）与精细角度调平滑块。
- **[SpreadsheetVue 专业在线电子表格与批量填报扩展](./packages/spreadsheet-vue/CONTEXT.md)**（`@atengk/spreadsheet-vue`，当前活跃）：
  面向现代 Web 应用与企业级系统的高性能在线电子表格、公式联动与批量填报扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与 Univer 1.4.x（`@univerjs/presets` + `@univerjs/preset-sheets-core`），严格中立并与具体 UI 库解耦。提供 `<AtengSpreadsheet />`（核心表现容器 / 多 Sheet 切换 / 300+ 公式实时联动 / 三态场景分级 / 插槽反转）、`<AtengSpreadsheetModal />`（轻量脱壳模态弹窗 / 原生 Teleport 驱动 / 视口全屏 / 0x0 几何自愈）表现容器与 `useSpreadsheet()` 无头状态机；确立全量快照（`v-model:snapshot`）与扁平行记录（`v-model:data`）双轨绑定契约；内置 `SheetDataMapper` 提供动态列推断、防抖回写与未展示属性保全；提供 `SpreadsheetResizeGuard` 0x0 视口几何自愈；提供中文优先双轨国际化与 CSV/JSON 原生轻量导出管道。
- **[GanttVue 企业级甘特图与资源排程扩展](./packages/gantt-vue/CONTEXT.md)**（`@atengk/gantt-vue`，当前孵化入驻）：
  面向现代 Web 应用与企业级系统的高性能甘特图、资源排程与基线偏差比对扩展基础设施，纯 Vue 3 驱动，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与 VisActor VTable-Gantt 1.26.x，严格中立并与具体 UI 库解耦。提供 `<AtengGantt />`（核心表现容器 / 双栏像素级同步 / 多时间粒度刻度 / 插槽反转）、`<AtengGanttModal />`（轻量脱壳模态弹窗 / 原生 Teleport 驱动 / 视口真全屏 / 0x0 几何自愈）表现容器与 `useGantt()` / `useGanttThemeSync()` 无头状态机；确立扁平与树形嵌套自适应双模数据契约与 `v-model:tasks` 双向回写；内置 `GanttRollup` 自底向上工期/进度加权汇总算法与 `GanttValidator` 拓扑判环有向无环图（DAG）校验守卫；提供计划基线（Baseline）对比、延误预警标红与里程碑菱形渲染；提供 0x0 视口几何自愈守卫 `GanttResizeGuard` 与 Canvas 高清防虚全景导出引擎 `GanttExporter`。
- **[MapVue 通用多源地图与空间选点扩展](./packages/map-vue/CONTEXT.md)**（`@atengk/map-vue`，当前孵化入驻）：
  面向现代 Web 应用与企业级系统的工业级多源地图、坐标拾取、空间电子围栏与轨迹回放扩展基础设施，纯 Vue 3 驱动，基于 Leaflet 1.9.x 默认离线免密引擎与多源商业驱动 SPI（高德地图 2.0 / 百度地图）解耦架构封装，仅依赖 L0 (`@atengk/core`)、L1 (`@atengk/vue`) 与底层 `leaflet`，严格中立并与具体 UI 库解耦。提供 `<AtengMap />`（核心地图表现容器 / 多源底图切换 / 0x0 视口几何自愈 / 暗黑模式无损反色滤镜 / 插槽反转）、`<AtengMapPicker />`（坐标与 POI 拾取器 / 逆地理编码反查 / 坐标防漂移）、`<AtengMapFence />`（空间电子围栏容器 / 圆形多边形矩形绘制 / 实时越界碰撞感知）、`<AtengMapTrack />`（历史轨迹流转回放 / 平滑插值 / 航向角平滑旋转 / 倍速与进度控制）、`<AtengMapCluster />`（海量点位四叉树网格聚合 / Canvas 高性能渲染图层）、`<AtengMapMask />`（行政区划反向遮罩 / GeoJSON 镂空掩膜）、`<AtengMapToolbar />`（轻量悬浮微工具栏 / 折线测距 / 面积测面 / 视图复位）与 `<AtengMapModal />`（轻量脱壳模态弹窗 / 原生 Teleport 驱动 / 视口全屏 / 0x0 几何自愈）表现容器；提供 `useMap()`、`useMapPicker()`、`useMapFence()`、`useMapTrack()` 与 `useMapThemeSync()` 无头状态机；确立 `MapDriverAdapter` SPI 驱动架构、纯数学零依赖高精度坐标转换引擎 `CoordTransform`（WGS-84 ⇄ GCJ-02 ⇄ BD-09）、轻量纯 TS 空间几何算法引擎 `GeoMath`（Ray-Casting 射线法 / Haversine 大圆测距 / Shoelace 面积推导）、`TilePreset` 瓦片预设矩阵（OSM / 天地图 / CartoDB / 内网 XYZ 模板）与 `MapResizeGuard` 视口自愈守卫。
- **其他领域引擎适配与专业能力扩展包**（未来扩展）：
  封装特定富文本、流程图等专用引擎，仅依赖 L0/L1 与对应的第三方专业核心，保持领域高内聚。

### L3 表现与高阶组件套件层 (UI & Suite Layer)

- **[Element Plus 基础设施组件库](./packages/element-plus/CONTEXT.md)**（`@atengk/element-plus`，当前活跃）：
  基于 Element Plus 封装的企业级高频基础设施组件与指令集，组装下层 L0~L2 能力。提供 `AtengLayout`（纯无状态基础布局框架套件：Layout/Header/Aside/Content/Footer）、`AtengProLayout`（三大经典布局形态、响应式移动抽屉与菜单驱动的高级布局容器）、`AtengTabsNav`（视口溢出滚动、防关、右键菜单、拖拽与最大化协同的多标签导航）、`AtengPageContainer`（双模滚动页面容器）、`AtengSplitLayout`（拖拽分栏容器）、`AtengFooterBar`（吸底操作栏）、`AtengCard`（折叠全屏面板）、`AtengCardGroup`（手风琴卡片组容器）、`AtengWatermark`（安全水印容器）、`AtengAnchor`（电梯楼层导航锚点容器）、`AtengGrid`（容器查询自适应网格）、`AtengPageSkeleton`（多模态骨架屏）、`AtengTable`（高度整合契约的分页表格容器）、`AtengQueryForm`（响应式高级检索表单）、`AtengDescriptions`（脱敏详情容器）、`AtengDict*`（单选/多选/下拉/标签全套字典套件）、`AtengDateRange`（双字段解构时间范围）、`AtengExcelFeedback` / `AtengExcelExport`（Excel 导入批注与流式导出双向协议套件）、`AtengUpload`（存储直传与切片并发上传）、`AtengStreamText`（AI 流式响应打字机）、`AtengLogViewer`（WebSocket 实时日志终端）、`AtengStatistic`（动效指标卡片）、`AtengIconSelect`（拼音检索图标选择器）、`AtengCodeView`（零依赖结构化代码展示）、`AtengFieldDiffTable`（零 Monaco 结构化字段变更对比表格）、`AtengCaptcha`（防刷验证码输入）、`AtengOtpInput`（纯受控分段验证码输入框）、`AtengTemplateEditor`（轻量变量模板编辑器）、`AtengFilePreview`（多格式文件预览弹窗）、`AtengDialog` / `AtengDrawer` / `AtengSecretOnceDialog`（一次性敏感凭据弹窗）/ `AtengEmpty`、`AtengLoadingBar` / `AtengLoading`（现代零开销加载与防闪烁套件）、内置零依赖 `AtengLocale` 国际化引擎（`provideAtengLocale` / `useAtengLocale` / `zhCN` / `enUS`）、Theme Pro 多主题与 `setThemeColor` / `resetThemeColor` 动态换肤引擎以及 6 大权限防重、微骨架与安全指令。
- **React 企业级组件套件**（如 `@atengk/antd` 等，架构预留规划）：
  未来面向 React 生态的高阶组件套件，组装下层 L0 及 `@atengk/react` 能力。

### 1:1 镜像验证工程 (Apps)

- **[Sample Core 原生自验工程](./apps/sample-core/README.md)**（`sample-core`）：纯 TS 沙箱，1:1 对标 `@atengk/core`，验证网络管道、雪花大数与凭据注入。
- **[Sample Vue 响应式自验工程](./apps/sample-vue/README.md)**（`sample-vue`）：Vue 3 应用沙箱，1:1 对标 `@atengk/vue`，验证无头 Hooks 状态机、抗竞态与销毁清理。
- **[Sample FileViewerVue 专业文档自验展厅](./apps/sample-file-viewer-vue/README.md)**（`sample-file-viewer-vue`）：文档预览沙箱，1:1 对标 `@atengk/file-viewer-vue`，验证 Office/PDF/图片/鉴权流/Blob 双态异常与水印全真交互。
- **[Sample VideoPlayerVue 流媒体播放自验展厅](./apps/sample-video-player-vue/README.md)**（`sample-video-player-vue`）：音视频沙箱，1:1 对标 `@atengk/video-player-vue`，验证点播、HLS/FLV 低延迟直播、1/4/9/16 分屏协同、PTZ 云台与安全防篡改水印。
- **[Sample EChartsVue 响应式图表自验展厅](./apps/sample-echarts-vue/README.md)**（`sample-echarts-vue`）：数据可视化沙箱，1:1 对标 `@atengk/echarts-vue`，验证通用容器、几何感知自愈、声明式同步、多态遮罩、暗黑模式、6 大高频预设卡片、地图多级下钻与全屏脱壳导出。
- **[Sample FlowVue 流程与流转自验展厅](./apps/sample-flow-vue/README.md)**（`sample-flow-vue`）：流程设计与运行态沙箱，1:1 对标 `@atengk/flow-vue`，验证设计器拖拽编排、BPMN XML 双向转译、运行态五态高亮与悬停审计、Vue 3 SFC 自定义节点与 DAG 规则链拓扑。
- **[Sample CodeEditorVue 代码与Diff比对自验展厅](./apps/sample-code-editor-vue/README.md)**（`sample-code-editor-vue`）：代码与比对沙箱，1:1 对标 `@atengk/code-editor-vue`，固定端口 3008，验证代码高亮、SQL 美化、JSON Schema 校验、Diff 双模比对、审计行高亮与弹窗生命周期自愈清理。
- **[Sample EditorVue 现代富文本与内容创作自验展厅](./apps/sample-editor-vue/README.md)**（`sample-editor-vue`）：富文本沙箱，1:1 对标 `@atengk/editor-vue`，固定端口 3009，验证基础排版、表格上下文操控与列宽拖拽、拖拽粘贴截图直传、划词气泡与斜杠命令、表单联动与字数硬限制、弹窗挂载自愈与阅读器模式。
- **[Sample Monitor 原生监控与APM自验展厅](./apps/sample-monitor/README.md)**（`sample-monitor`）：监控沙箱，1:1 对标 `@atengk/monitor`，固定端口 3010，验证故障模拟（JS/Promise/资源 404）、白屏自愈、Web Vitals 实时打点、脱敏面包屑时间轴与本地 APM 接收器。
- **[Sample AiChatVue 智能体会话与Artifacts自验展厅](./apps/sample-ai-chat-vue/README.md)**（`sample-ai-chat-vue`）：AI 对话沙箱，1:1 对标 `@atengk/ai-chat-vue`，固定端口 3011，验证流式打字机、DeepSeek R1 思考链折叠、Tool Call 工具卡片、Artifacts 侧边栏与 Monaco 代码插槽。
- **[Sample FormDesignerVue 动态表单自验展厅](./apps/sample-form-designer-vue/README.md)**（`sample-form-designer-vue`）：动态表单沙箱，1:1 对标 `@atengk/form-designer-vue`，固定端口 3012，验证可视化拖拽排版、三段式 AST 解析、流程节点权限协同、动态安全规则联动、分步向导与子表单双模填报。
- **[Sample GridLayoutVue 拖拽网格布局自验展厅](./apps/sample-grid-layout-vue/README.md)**（`sample-grid-layout-vue`）：网格沙箱，1:1 对标 `@atengk/grid-layout-vue`，固定端口 3013，验证基础栅格双向 JSON 绑定、紧凑与浮动物理双模、ECharts 驾驶舱联动自适应重绘、外部物料抽屉拖拽与持久化草稿重置。
- **[Sample PrintVue 打印调度与单据排版自验展厅](./apps/sample-print-vue/README.md)**（`sample-print-vue`）：打印沙箱，1:1 对标 `@atengk/print-vue`，固定端口 3014，验证多规格纸张标尺排版、无头打印调度、分页防撕裂截断、批量并发打印队列与 C-Lodop 硬件直连模拟。
- **[Sample BarcodeVue 条码二维码与扫码自验展厅](./apps/sample-barcode-vue/README.md)**（`sample-barcode-vue`）：条码扫码沙箱，1:1 对标 `@atengk/barcode-vue`，固定端口 3015，验证一维码/二维码 SVG 与 Canvas 双模渲染、离线防崩溃校验、6 大艺术主题与 Logo CORS 守卫、摄像头长宽比自适应扫码、流水线同码去重冷却与手持扫码枪防表单污染守卫。
- **[Sample CropperVue 图片裁剪与处理自验展厅](./apps/sample-cropper-vue/README.md)**（`sample-cropper-vue`）：图片裁剪沙箱，1:1 对标 `@atengk/cropper-vue`，固定端口 3016，验证基础控制台交互、圆形透明 Alpha 头像切片、商品与证件倾斜防伪水印合成、1MB 二分自动压缩、超大图防爆限制与销毁内存自净。
- **[Sample SpreadsheetVue 电子表格与填报自验展厅](./apps/sample-spreadsheet-vue/README.md)**（`sample-spreadsheet-vue`）：电子表格沙箱，1:1 对标 `@atengk/spreadsheet-vue`，固定端口 3017，验证全功能工作簿、紧凑行数据双向填报、只读审计计算、模态弹窗脱壳与 0x0 几何自愈。
- **[Sample GanttVue 甘特图与排程自验展厅](./apps/sample-gantt-vue/README.md)**（`sample-gantt-vue`）：甘特图排程沙箱，1:1 对标 `@atengk/gantt-vue`，固定端口 3018，验证敏捷研发 WBS 多级排程与 FS/SS 依赖连线、工程排产基线对比与延误标红预警、日/周/月/季/年五档缩放与今天定位标线、模态弹窗脱壳全屏与 Canvas 高清导出。
- **[Sample MapVue 多源地图与空间选点自验展厅](./apps/sample-map-vue/README.md)**（`sample-map-vue`）：地图沙箱，1:1 对标 `@atengk/map-vue`，固定端口 3019，验证 Leaflet/天地图/CartoDB/高德多底图热插拔与暗黑热切换、坐标拾取与逆地理纠偏、电子围栏绘制与越界碰撞报警、历史轨迹倍速回放与 20,000+ 点位网格聚合。
- **[Sample Element Plus 全特性体验展厅](./apps/sample-element-plus/README.md)**（`sample-element-plus`）：交互展厅，1:1 对标 `@atengk/element-plus`，搭配 Mock 服务验证组件、弹窗与指令交互。

---

## Relationships (四层洋葱拓扑协作图)

```mermaid
flowchart TD
    subgraph Protocol["统一强类型契约层 (Cross-Cutting Invariants)"]
        RESULT["Result&lt;T&gt; / PageResult&lt;T&gt; 响应契约"]
        TOKEN["通用双轨 Token Header 规范 (token / Bearer)"]
        TRACE["MDC TraceId 透传协议"]
        SNOW["Snowflake Long 大数安全防截断"]
        FESOD["Apache Fesod 错误批注回写协议"]
    end

    subgraph L3["L3 表现与高阶组件层 (UI & Suite Layer)"]
        EP["@atengk/element-plus<br/>(Element Plus 增强组件与指令)"]
        REACT_UI["规划: @atengk/antd 等<br/>(React 企业级 UI 套件)"]
        FUTURE_UI["未来的移动端 / Admin 套件..."]
    end

    subgraph L2["L2 专用能力/领域扩展层 (Extension Layer)"]
        FV["@atengk/file-viewer-vue<br/>(专业文档与工程文件渲染扩展)"]
        VP["@atengk/video-player-vue<br/>(流媒体与多路视频播放扩展)"]
        ECH["@atengk/echarts-vue<br/>(企业级响应式图表可视化扩展)"]
        FLOW["@atengk/flow-vue<br/>(企业级流程与审批流转扩展)"]
        CODE["@atengk/code-editor-vue<br/>(代码编辑与Diff比对扩展)"]
        EDIT["@atengk/editor-vue<br/>(现代富文本与内容创作扩展)"]
        AIC["@atengk/ai-chat-vue<br/>(AI智能体会话与Artifacts扩展)"]
        FORM["@atengk/form-designer-vue<br/>(动态表单设计器与Schema引擎)"]
        GRID["@atengk/grid-layout-vue<br/>(仪表盘与拖拽网格布局扩展)"]
        PRINT["@atengk/print-vue<br/>(专业打印调度与精准排版扩展)"]
        BAR["@atengk/barcode-vue<br/>(条码/二维码与按需扫码扩展)"]
        CROP["@atengk/cropper-vue<br/>(图片裁剪与处理扩展)"]
        SHEET["@atengk/spreadsheet-vue<br/>(专业电子表格与批量填报扩展)"]
        GANTT["@atengk/gantt-vue<br/>(企业级甘特图与资源排程扩展)"]
        MAP["@atengk/map-vue<br/>(通用多源地图与空间选点扩展)"]
        EXT["未来的领域引擎扩展...<br/>(专用领域引擎高内聚适配)"]
    end

    subgraph L1["L1 无头响应式层 (Headless Layer)"]
        VUE["@atengk/vue<br/>(Vue 3 无头 Composables / 零 UI 依赖)"]
        REACT_HOOKS["规划: @atengk/react<br/>(React 无头 Hooks / 零 UI 依赖)"]
    end

    subgraph L0["L0 纯原生核心底座 (Core Layer)"]
        CORE["@atengk/core<br/>(无框架纯 TS 契约与网络层 / 跨框架中立)"]
        MONITOR["@atengk/monitor<br/>(无框架纯 TS 全链路监控 / 跨框架中立)"]
    end

    subgraph Samples["1:1 镜像验证工程 (Apps)"]
        S_CORE["apps/sample-core"]
        S_VUE["apps/sample-vue"]
        S_FV["apps/sample-file-viewer-vue"]
        S_VP["apps/sample-video-player-vue"]
        S_ECH["apps/sample-echarts-vue"]
        S_FLOW["apps/sample-flow-vue"]
        S_CODE["apps/sample-code-editor-vue"]
        S_EDIT["apps/sample-editor-vue"]
        S_AIC["apps/sample-ai-chat-vue"]
        S_FORM["apps/sample-form-designer-vue"]
        S_GRID["apps/sample-grid-layout-vue"]
        S_PRINT["apps/sample-print-vue"]
        S_BAR["apps/sample-barcode-vue"]
        S_CROP["apps/sample-cropper-vue"]
        S_SHEET["apps/sample-spreadsheet-vue"]
        S_GANTT["apps/sample-gantt-vue"]
        S_MAP["apps/sample-map-vue"]
        S_MONITOR["apps/sample-monitor"]
        S_EP["apps/sample-element-plus"]
    end

    Protocol --> CORE
    L3 -->|严格单向依赖| L2
    L3 -->|严格单向依赖| L1
    L3 -->|严格单向依赖| L0
    L2 -->|严格单向依赖| L1
    L2 -->|严格单向依赖| L0
    L1 -->|严格单向依赖| L0

    CORE --> S_CORE
    MONITOR --> S_MONITOR
    VUE --> S_VUE
    FV --> S_FV
    VP --> S_VP
    ECH --> S_ECH
    FLOW --> S_FLOW
    CODE --> S_CODE
    EDIT --> S_EDIT
    AIC --> S_AIC
    FORM --> S_FORM
    GRID --> S_GRID
    PRINT --> S_PRINT
    BAR --> S_BAR
    CROP --> S_CROP
    SHEET --> S_SHEET
    GANTT --> S_GANTT
    MAP --> S_MAP
    EP --> S_EP
```

### 拓扑流动与防线铁律

1. **单向无环流动律 (L3 ➔ L2 ➔ L1 ➔ L0)**：任何下层模块（如 L0、L1）严禁物理反向引用上层模块代码与组件；严禁跨包循环依赖；
2. **纯状态机无头契约**：L1 无头层（`@atengk/vue` 及未来的 `@atengk/react`）严禁依赖或直接调用任何具体 UI 弹窗（如 `ElMessage` / `Antd message`），异常反馈统一由表现层接管；
3. **百模块准入登记硬门禁**：任何新建子包必须在此上下文映射表中显式声明归属层级与合法依赖范围，未登记直接阻断准出；
4. **1:1 镜像自验铁律**：核心包必须具备对应的 `apps/sample-*` 沙箱，特性 100% 具备端到端测试覆盖与真机体验；
5. **双轨多框架解耦架构**：坚守“一套 L0 纯 TS 原生核心底座，双轨响应式驱动（Vue / React），多套 UI 表现套件”格局。底层 L0 绝对严禁渗入 Vue 或 React 专有类型与钩子，确保未来 React 零成本镜像扩展。

---

## Architectural Decisions (架构决策看板)

系统级全生命周期架构演进、技术选型与各层级（L0~L3）重大决策索引，统一收敛并维护于 **[架构决策记录看板 (docs/adr/README.md)](./docs/adr/README.md)**。
