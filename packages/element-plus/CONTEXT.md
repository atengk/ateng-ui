# Element Plus (基础设施增强组件库)

基于 Element Plus 封装的企业级高频基础设施组件与指令集，与底层状态契约深度解耦。

## 基础设施组件

**AtengTable**:
与统一网络契约（PageQuery / PageResult）深度绑定的企业级分页表格容器组件。
_Avoid_: ProTable, SuperTable, DataTable, BaseTable

**AtengQueryForm**:
具备响应式栅格、平滑折叠展开与操作防抖的企业级结构化高级搜索表单容器组件。
_Avoid_: SearchForm, FilterBar, QueryBox, AtengSearch, SearchPanel

**AtengDescriptions**:
具备预置脱敏管道（手机号、身份证、银行卡、金额）与空值防御展示的企业级结构化详情组件。
_Avoid_: DetailView, InfoDescriptions, ProDescriptions

**AtengDictSelect**:
接入全局 DictManager 同步缓存水合、单例去重与常驻缓存、支持自定义 fieldNames 映射与 valueType 弱比对自适应的下拉字典选择组件。
_Avoid_: DictSelect, EnumSelect, CodeSelect

**AtengDictRadio**:
接入全局 DictManager 同步缓存水合、单例去重与常驻缓存、支持自定义 fieldNames 映射与 button 按钮形态的单选框组字典组件。
_Avoid_: DictRadio, EnumRadio

**AtengDictCheckbox**:
接入全局 DictManager 同步缓存水合、单例去重与常驻缓存、支持自定义 fieldNames 映射、button 按钮形态与全选联动的多选框组字典组件。
_Avoid_: DictCheckbox, EnumCheckbox, DictCheckGroup

**AtengDictTag**:
基于全局 DictManager 同步缓存水合与字典项映射显示样式的企业级彩色 Tag 组件；严格区分绑定值本身为空时的空值保底（`emptyText`）、冷缓存异步加载中的加载占位（`loadingMode` / `#loading`）与加载结束后未命中的原值回退三态语义。
_Avoid_: DictTag, EnumTag, StatusTag

**DictManager**:
负责全局字典异步请求并发合并去重、批量预取（preload/batchProvider）、纯内存常驻缓存与同步缓存读取（getCache）的单例门面管理器。
_Avoid_: DictService, CodeManager, EnumCache

**AtengDateRange**:
具备常用自然周期快捷切换、双字段解构绑定（v-model:start/end）与 autoTime 时刻智能对齐的快捷时间范围选择器组件。
_Avoid_: RangePicker, DateRangePicker, QuickDateRange

**AtengExcelFeedback**:
Excel 导入错误明细在线预览（含 `totalFailCount` 截断大总数预警提示）、标红批注回写文件下载与前端降级防乱码 CSV 纠错清单导出的弹窗组件。
_Avoid_: ErrorDialog, ExcelModal, FeedbackDialog, ImportResultModal

**AtengExcelExport**:
接入 ADR-0004 Blob-JSON 双态异常识别防御、具备防重复连击、Loading 锁、表格状态感知与异步任务回执（`AsyncExportReceipt` / `silentSuccessMessage`）分流的流式 Excel 导出按钮组件。
_Avoid_: ExportButton, ExcelBtn, Downloader, TableExport

**AtengUpload**:
统一抽象本地与标准 S3/MinIO 多源存储的直传与分片上传器，内置 AtengFilePreview 多媒体灯箱预览与 Blob 确定性内存回收。
_Avoid_: FileUploader, OssUpload, UploadBox, StorageUpload

**AtengDialog**:
具备可拖拽、全屏切换、异步提交 Loading 锁、分帧延迟挂载（lazy-render）与独立 GPU 合成图层加速的企业级弹窗交互容器组件。
_Avoid_: AtengModal, BaseDialog, DragDialog, FullscreenDialog

**AtengSecretOnceDialog**:
面向 AppKey/AppSecret 创建、密钥轮换回执与 MFA 恢复码等场景的纯受控一次性敏感凭据展示弹窗组件，内置安全警示横幅、单条/批量一键安全复制、按需掩码切换与关闭即清空明文及剪贴板契约。
_Avoid_: SecretModal, OnceTokenDialog, PasswordRevealDialog

**AtengDrawer**:
具备响应式尺寸断点、异步提交 Loading 锁、分帧延迟挂载（lazy-render）与硬件图层加速的企业级抽屉交互容器组件。
_Avoid_: AtengSidePanel, BaseDrawer, SlideDrawer

**AtengLayout**:
具备弹性盒子分栏、自动 Aside 感知、语义化分块与零状态纯 CSS 驱动的企业级基础无状态布局架构套件（包含 AtengLayout、AtengHeader、AtengAside、AtengContent、AtengFooter）。
_Avoid_: Layout, AppLayout, PageLayout, ElContainer, AntdLayout

**AtengProLayout**:
支持 side/top/mix 三大中后台经典布局形态、Flex 视口锁定与 sticky 文档流双模切换（`fixedHeader`/`fixedAside`）、声明式菜单数据驱动与插槽双模、响应式移动端抽屉遮罩、内置面包屑、`ESC` 退出最大化、内置 `AtengTabsNav` 全量事件与四插槽转发及 `ATENG_PRO_LAYOUT_KEY` 下游避让协同的企业级高级框架布局容器组件。
_Avoid_: AdminLayout, ProContainer, BasicLayout, AdminFrame, AppScaffold

**AtengTabsNav**:
具备视口溢出滚动、滚轮横向滑动、标签自动居中定位、Affix 固定防关、可定制纯矢量 SVG 右键上下文与快捷下拉菜单（`menuIcons` / `#menuIcon`）、函数式图标与 `iconResolver` / `#tabIcon` 解析、批量关闭聚合事件（`@batch-close` + `emitCloseOnBatch`）、拖拽排序与内容区最大化协同的企业级多标签导航组件。
_Avoid_: TabsView, MultiTabs, TagsView, TabNav, TabBar

**AtengPageContainer**:
具备统一页头（自动路由推导/面包屑/标题/副标题/操作区/页签/可选滚动折叠）、吸顶轻量固顶与滚动阴影、双模自适应滚动、内容脱壳全屏与沉浸式卡片包装的企业级标准页面容器组件。
_Avoid_: PageLayout, LayoutPage, PageView, AdminPage, PageWrapper

**AtengSplitLayout**:
具备现代 Pointer Events 原生拖拽调宽、双向折叠收起把手与尺寸持久化记忆的企业级弹性左右/上下分栏布局容器组件。
_Avoid_: SplitPane, TreeTableLayout, TwoColumn, SplitView, Splitter

**AtengFooterBar**:
具备自动安全边距占位、ResizeObserver 容器智能锚定自适应避让、预置操作流编排与异步 Promise 自动防重锁的企业级吸底悬浮操作栏容器组件。
_Avoid_: BottomBar, ActionBar, StickyFooter, SubmitBar, FootToolbar

**AtengCard**:
具备自定义标题区、操作插槽、局部刷新触发、内嵌页签切换、一键平滑折叠、视口全屏展开与防穿透栈式滚动锁定的企业级结构化卡片面板组件。
_Avoid_: Panel, BoxCard, ContentBox, AtengPanel

**AtengCardGroup**:
具备状态集中编排、手风琴单开互斥与批量折叠展开的企业级多卡片协调容器组件。
_Avoid_: CardList, PanelGroup, MultiCard, AccordionGroup, CardAccordion

**AtengWatermark**:
具备离屏 Canvas 矢量渲染、多行文本/图片合成与 MutationObserver 防篡改防删除守卫的企业级安全水印包裹容器组件。
_Avoid_: WaterMarker, WaterMarkView, BgWatermark, SafeWatermark

**AtengAnchor**:
具备双模滚动自适应感知、平滑滚动定位与卡片节点联动的企业级电梯楼层导航锚点容器组件。
_Avoid_: Elevator, FloorNav, ScrollSpy, AffixAnchor, AnchorNav

**AtengGrid**:
基于现代 CSS 容器查询与自适应最小列宽机制的企业级响应式流式网格排版容器组件。
_Avoid_: AutoGrid, FlexGrid, ResponsiveLayout, ContainerGrid, FluidGrid

**AtengPageSkeleton**:
具备列表、表单、详情、卡片网格等多形态预设、弹性自适应栅格与内容插槽包装渐变平滑切换的页面骨架屏占位容器组件。
_Avoid_: PageLoading, SkeletonView, LayoutSkeleton, ContentSkeleton

**AtengEmpty**:
统一多语义状态（空数据、403、网络异常、搜索无结果、500）与暗黑自适应插画的缺省态占位组件。
_Avoid_: EmptyState, Placeholder, NoData, ErrorPlaceholder

**AtengStreamText**:
面向 AI/SSE 流式响应与平滑打字机吐字呈现的轻量级纯文本展示组件。
_Avoid_: Typewriter, StreamView, ChatStream, AiText

**AtengLogViewer**:
对接全双工 WebSocket 与受控内存缓冲的企业级实时日志终端滚屏组件。
_Avoid_: ConsoleView, WsLog, TerminalBox, LogTerminal

**AtengStatistic**:
具备纯原生 rAF 动效数字翻牌、千分位规整与涨跌趋势的企业级统计卡片组件。
_Avoid_: StatCard, NumberRoll, MetricBox, DigitCard

**AtengIconSelect**:
集成 Element Plus 原生图标库与拼音极速模糊检索的系统配置图标选择器组件。
_Avoid_: IconPicker, IconSelector, AtengIconPicker

**AtengCodeView**:
具备自适应行号栏、JSON 树形折叠展开与格式化一键复制的轻量结构化代码展示组件。
_Avoid_: CodeMirrorWrapper, HighlightBox, PreCode, JsonViewer

**AtengFieldDiffTable**:
零 `monaco-editor` 依赖的轻量结构化字段变更对比展示组件，面向审计与操作日志详情，支持分列（`split`）与同格（`inline`）双模视图、正交变更动作与脱敏保护（敏感字段强制禁复制）、集合增删芯片差异、服务端截断提示与前端超长文本折叠以及 `onlyChanged` 过滤。
_Avoid_: DiffTable, FieldDiff, ChangeLogTable, AuditDiff

**AtengCaptcha**:
具备 60 秒防刷新倒计时状态机、前置校验钩子与防刷互斥锁的验证码输入组件。
_Avoid_: VerifyCode, SafeInput, PwdMeter, CaptchaInput

**AtengOtpInput**:
具备纯受控分段格输入、单格自动跳格、空态 Backspace 回退、整串粘贴清洗填充、`numeric`/`alphanumeric` 校验、掩码脱敏 `mask` 与 `autocomplete="one-time-code"` 支持的 MFA/OTP 验证码输入组件。
_Avoid_: PinInput, OtpBox, CodeInput, VerifyCodeInput, SegmentedInput

**AtengTemplateEditor**:
基于 `ElInput(textarea)` 与 `ElTag` 构建的零重依赖受控变量模板输入框组件，提供可用变量 Chip 一键光标/选区插入、底部已引用变量统计与未声明变量/嵌套路径高亮告警，以及完整 `ElForm` 表单校验联动。
_Avoid_: RichTemplateEditor, TipTapTemplate, MonacoTemplate, VariableRichText

**AtengFilePreview**:
具备图片灯箱、原生 PDF 内嵌、多媒体播放与异常降级下载的多格式轻量文件预览弹窗组件。
_Avoid_: FileViewer, DocPreview, QuickPreview, MediaModal

## 权限与防重指令

**v-permission**:
基于权限码的细粒度操作按钮可见性控制指令（默认物理移除 DOM 并留存注释锚点，支持 `.disabled` 与 `.all` 修饰符）。
_Avoid_: v-auth, v-hasPermi, v-access, v-privilege

**v-role**:
基于角色标识的操作权限控制指令（默认物理移除 DOM 并留存注释锚点，支持 `.disabled` 与 `.all` 修饰符）。
_Avoid_: v-hasRole, v-isRole, v-roles

**v-idempotent**:
针对提交动作的防刷、防重复点击与前端幂等锁保护指令（支持时间窗口防刷与异步 Promise 锁双模，捕获阶段拦截）。
_Avoid_: v-debounce, v-throttle, v-preventReClick, v-noRepeat

## 辅助工具指令

**v-copy**:
基于剪贴板 API 的一键文本复制与轻量反馈指令（支持 Getter、静默配置与 ElMessage 反馈）。
_Avoid_: v-clipboard, v-text-copy, v-click-copy

**v-watermark**:
基于 Canvas 渲染与 MutationObserver 动态防御篡改的防伪水印指令（支持局部容器与全屏双模）。
_Avoid_: v-mask, v-water-mark, v-stamp

**v-skeleton**:
基于原地 CSS 盒模型微光覆盖与零布局跳变（Zero-CLS）的企业级细粒度局部骨架屏指令。
_Avoid_: v-loading-skeleton, v-shimmer, v-pulse, v-skeleton-loading

## 骨架与容器高级协同机制

**Container Context Bus (容器上下文总线)**:
父级 AtengPageContainer 基于 Vue 依赖注入向子孙组件动态分发滚动视口引用、尺寸边界与底部避让间距的响应式协同总线机制。
_Avoid_: PageEventBus, ContainerStore, LayoutContext

**Snap Points (分栏边缘磁吸附)**:
在 AtengSplitLayout 中当拖拽把手逼近临界阈值时自动平滑吸附折叠或展开并触发微动效的物理阻尼吸附交互机制。
_Avoid_: 边缘自动折叠, 磁吸折叠, AutoCollapseThreshold

**Action Overflow (页头操作流折叠)**:
在 AtengPageContainer 页头中当操作项超出数量阈值或容器宽度受限时，自动将次要操作收敛至下拉菜单的自适应折叠机制。
_Avoid_: 更多按钮, 按钮溢出菜单, MoreDropdown, OverflowActions

**Container Suite (容器套件大满贯)**:
`AtengPageContainer` + `AtengSplitLayout` + `AtengFooterBar` + `AtengAnchor` + `AtengPageSkeleton` 深度协同的无缝中后台页面全解架构。
_Avoid_: 页面框架全家桶, PageScaffoldSet, FullContainerLayout

## 表格与检索高级交互机制

**列宽自适应持久化 (Column Width Persistence)**:
在 AtengTable 中基于原生表头拖拽监听与 storageKey 联合存储列顺序、显隐与像素级宽度的生命周期持久化机制。
_Avoid_: 动态列宽存储, 自定义拖拽列宽, ColumnWidthSaver

**默认隐藏列 (Default Hidden Columns)**:
`AtengTable` 面向 `<el-table-column>` 插槽与 `:columns` 双轨列架构提供的非受控初始隐藏列键集合契约（`defaultHiddenColumns`），按列唯一键（`prop || label || String(type)`）匹配生效；优先级低于 `storageKey` 持久化与会话内用户手动调整，并在列重置时作为恢复基准。
_Avoid_: hiddenColumns, excludeColumns, invisibleColumns, hideCols

**多态缺省态 (Polymorphic Empty State)**:
AtengTable 依据网络异常、全局空数据与活跃筛选条件动态呈现 empty、search、network-error 状态插画与一键清空/重试的自愈感知机制。
_Avoid_: 动态空状态, 搜索空状态, SmartEmpty

**容器感知断点 (Container-Aware Breakpoints)**:
AtengQueryForm 摆脱 window 视口大小限制，基于原生 ResizeObserver 动态探测自身容器宽度并流式计算 1~4 列响应式栅格的布局策略。
_Avoid_: 媒体查询断点, 视口断点, WindowBreakpoints

**多行折叠编排 (Multi-Row Collapse)**:
AtengQueryForm 支持配置展示前 N 行表单项并在末行尾部吸附操作按钮的高级折叠交互编排能力。
_Avoid_: 动态折叠, 多行展开, ExpandRows

**双卡分体表面 (Dual-Card Surface)**:
`AtengTable` 与 `AtengQueryForm` 通过 `surface`（`'card' | 'plain'`）外观模式与设计令牌将顶部检索卡与 `.at-table__surface` 表格表面卡分体对齐，并在嵌套或全屏态下按需铺平防双框的容器表面架构。
_Avoid_: DoubleWrapper, OuterBox, CardShell, TableCard

**自适应分页收敛 (Adaptive Pagination Convergence)**:
`AtengTable` 底部分页区基于 `paginationAlign`（`'between' | 'end'`）、根容器 `ResizeObserver` 窄宽断点（`< 640px` / `< 480px`）以及空数据或单页状态自动执行主轴分组、控件精简与收敛隐藏的响应式分页机制。
_Avoid_: SmartPager, AutoHidePager, MobilePagination

**表格自适应高度 (Table Auto-Height)**:
`AtengTable` 通过 `autoHeight` 总开关与 `autoHeightMode` 三态策略统一驱动的高度适配机制，包含视口算术双模——**视口撑满定高**（`fixed`）与**视口弹性封顶**（`max`）——以及基于父容器纯 CSS Flex 继承的**容器弹性满高**（`fill`）。
_Avoid_: SmartHeight, AutoFlexHeight, DynamicTableHeight, MaxHeightHack, FlexTableHeight

## 现代多主题设计引擎 (Theme Engine)

**Base Style Bundle**:
`@atengk/element-plus/style.css`（`dist/index.css`），收敛所有 SFC 组件作用域样式、核心设计令牌保底、`v-skeleton`、`AtengLoadingBar`、`AtengLoading` 及 `initTheme` 过渡冻结防线（`.is-theme-switching`）的功能性基础样式产物；独立引入即可保证全组件功能与基础可视化完整可用。
_Avoid_: CoreCSS, DefaultTheme, RequiredTheme

**ThemePro**:
基于 Element Plus 原生二级 CSS 变量与现代 Dart Sass 模块化构建的可选现代极客多主题视觉引擎（`theme-pro.css`），集成 5 款高反差科技预设、Slate 深空暗黑基底与原生组件视觉覆写；与 `Base Style Bundle` 解耦，严禁作为功能性基础样式的唯一入口。
_Avoid_: ElementTheme, CustomTheme, DarkTheme, ProSkin

**Specular Hairline (定向微光线)**:
模拟现代工业级金属/黑曜石数控光泽的顶部亚像素半透明高光渐变微亮线物理视觉模型。
_Avoid_: TopLight, HighLight, BorderGlow

**Laser Focus-Ring (双层激光聚焦环)**:
基于主品牌色 1px 锐利内环与 4px 半透明柔光外环的表单与拾取器无框激光聚焦高光反馈机制。
_Avoid_: FocusBorder, Outline, GlowRing

**Obsidian Dark Overlay (黑曜石高质感浮层)**:
遮罩层、全局/局部加载态（Loading）与全屏大图预览（ImageViewer）统一应用的独立 GPU 合成图层与实体微透暗黑高质感模型（彻底剥离 backdrop-filter，杜绝 GPU 资源消耗与模糊失真）。
_Avoid_: BlurMask, GlassModal, FrostedOverlay, HeavyBlurOverlay

**Tactile Dragger (触感拖拽上传)**:
基于亚像素虚线描边、阻尼悬浮反馈与主色激光微光的现代文件上传拖拽容器交互规约。
_Avoid_: UploadDropzone, DragArea, FilePickerBox

**Compact Slate Scrollbar (极窄冷钛滚动条)**:
基于 6px 极窄轨距、9999px 全圆角与冷钛半透悬浮过渡的全局与组件双轨规整滚动条视觉基线。
_Avoid_: CustomScrollbar, ThinScrollbar, MiniBar

**Pulse Wave Skeleton (深空脉冲波纹骨架屏)**:
在浅色与 Slate 深空暗黑基底（`#121824` 到 `#1e293b`）下消除高光刺眼感的平滑呼吸波浪骨架屏视觉规范。
_Avoid_: FlashSkeleton, DefaultSkeleton, ShimmerWhite

**Ring-Cut Avatar Group (环切重叠头像组)**:
基于 8px 负外边距与 2px 环形遮罩（`box-shadow: 0 0 0 2px var(--el-bg-color)`）物理重叠呈现立体景深的团队头像排版规约。
_Avoid_: OverlapAvatars, StackedAvatars, MergedAvatars

**Pure Damped Press (纯阻尼微缩放)**:
彻底剥离 Hover 阶段物理坐标位移（禁用 translateY），在 `:active` 按压态仅施加极轻微且稳定的 `scale(0.98)` 阻尼微缩放，消除文字边缘亚像素抖动与界面颠簸。
_Avoid_: BounceButton, HoverJump, ElasticButton

**Contrast Obsidian Invariant (高反差黑曜石签名)**:
独立解耦的 Linear / Vercel 签名级按钮（`.is-contrast`），在浅色模式下锁定极黑曜石底与纯白文字，暗黑模式下锁定冷白底与极黑文字，不受动态主题预设覆盖侵蚀。
_Avoid_: ContrastTheme, InvertedButton, HighContrastBtn

**Inset Box-Shadow Border Model (内嵌阴影描边盒模型)**:
表单输入层（Input、Select、Textarea）彻底废弃破坏绝对定位子元素盒模型的物理 `border: 1px solid`，对齐 Element Plus 2.x 规范，采用 `box-shadow: 0 0 0 1px var(--el-border-color) inset` 实现精密内描边与激光聚焦环。
_Avoid_: PhysicalBorder, OuterBorder, BorderHack

**Integrated Stepper Focus-Ring (步进器一体化焦点环)**:
`ElInputNumber` 减号、加号与中间输入区共享精密清晰的边框分割线，且聚焦时外沿激光聚焦环完整包裹整体组件，消除线条残缺与两端裁切。
_Avoid_: BrokenStepper, CutRing, SplitNumberInput

**AtengLoadingBar**:
基于 2px 顶栏纳米流光线、0 全屏遮罩、0 模糊滤镜且独立提升至 GPU 硬件加速层的企业级非侵入式全局路由与网络加载指示器门面（属于 `LoadingBarManager` 全局单例门面对象，非 SFC 组件，不参与 `installer` 全局组件注册与 `At*` 短别名映射）。
_Avoid_: TopProgressBar, NProgress, GlobalSpinner, FullscreenMask

**Nano Loading Bar (纳米科技流光线)**:
基于 CSS `will-change: width`、2px 顶栏高、0 遮罩、0 模态与路由自动绑定的顶栏纳秒级加载机制（`installLoadingBar`）。
_Avoid_: 顶部加载条, TopProgressBar, PaceBar, NProgressClone

**Theme Pro Dynamic Palette (动态双轨调色板)**:
基于混合计算生成 10 级深空 Slate 衍生色与主题主色派生梯度的企业级动态换肤色彩算法引擎（`setThemeColor` / `initTheme`）。
_Avoid_: 动态色板, DynamicColorTable, ColorCalculator

**AtengLoading**:
支持顶沿 2px 极光流线（Zero-Overlay）、三点弹性微波浪与骨架屏多态切换的企业级轻量容器包裹组件。
_Avoid_: LoadingWrapper, SpinnerContainer, OverlayBox

**Anti-Flicker State Machine (防闪烁状态机)**:
内置 150ms 静默延迟保护与 300ms 最小展示时长的工业级时序状态机，彻底杜绝极速网络下的 1 帧闪现“鬼影”。
_Avoid_: FlickerHack, DelayTimer, TimeoutWrapper

**Zero-Overlay Top Shimmer (顶沿零遮罩极光条)**:
卡片或表格顶沿仅流动 2px 极光流线、内容利用纯 GPU 合成层微虚化的现代无遮罩局部加载交互范式。
_Avoid_: GrayOverlay, HeavyMask, BlurBackdrop

## 插件入口与导出契约

**`At*` 组件短别名 (Component Short Aliases)**:
全量插件 `installer` 与子包顶层入口为 43 个 SFC 组件统一提供的兼容简化别名导出（如 `AtTable`、`AtDialog`、`AtSecretOnceDialog`、`AtFieldDiffTable`、`AtDrawer`、`AtUpload` 等，不含非 SFC 单例门面 `AtengLoadingBar`、`DictManager`）；内部研发与文档规范仍以 `Ateng*` 为标准通用术语，新增或维护别名时须与 `README.md` 导出矩阵对齐。
_Avoid_: AliasOnlyNaming, UnsyncedShortName

**`installer` / `install` / `VERSION`**:
`@atengk/element-plus` 显式插件安装入口（`install(app, options)` 及默认导出 `installer`，按需注册全套组件、别名与指令，严禁顶层 import 自注册副作用）与对外暴露的运行时版本号常量 `VERSION`。
_Avoid_: AutoInstall, SideEffectImport, HardcodedStaleVersion

## 国际化与本地化契约

**AtengLocale**:
`@atengk/element-plus` 内置强类型嵌套组件文案字典契约，默认内置 `zhCN` 中文语言包并提供可 Tree-shake 的 `enUS` 英文语言包；支持组件局部 `locale` 属性、子树/全局上下文及默认中文的多级回落解析，零外部 i18n 插件强依赖。
_Avoid_: I18nMessages, LangPack, LocaleConfig, VueI18nAdapter

**AtengLocaleInput**:
支持局部深度覆写的宽松输入类型（`DeepPartial<AtengLocale>`），允许调用方仅覆盖目标组件或特定词条，未指定词条自动继承上游注入或回退至内置中文默认字典。
_Avoid_: PartialLang, CustomMessages, LocalePatch

**provideAtengLocale**:
在 Vue 应用或组件子树作用域提供响应式国际化文案字典（支持静态对象、`Ref` 或 Getter）的依赖注入原语。
_Avoid_: setLocaleMessages, provideI18n, registerLang

**useAtengLocale**:
解析当前组件作用域生效的响应式只读 `AtengLocale` 字典视图及轻量模板插值格式化能力（支持 `{key}` 占位字符串与自定义格式化函数）的组合式原语，未配置任何 Provider 时透明回退 `zhCN`。
_Avoid_: useI18n, useT, useMessages, getLocaleText

**zhCN / enUS**:
`@atengk/element-plus` 对外导出的标准内置简体中文默认语言包与可选英文语言包常量。
_Avoid_: zhCnPack, enUsPack, cnMessages, enMessages
