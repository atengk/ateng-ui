# Core (核心契约与网络底座)

无框架纯 TypeScript 底座，定义全局统一强类型响应契约、Axios 请求管道、通用 Token 凭据注入与雪花大数防截断。

## 统一响应契约

**Result**:
统一 API 响应契约载荷，严格包含业务状态码、泛型业务数据、提示信息与链路追踪标识。
_Avoid_: Response, ApiResponse, BaseResponse, AjaxResult

**PageResult**:
统一分页查询响应实体，封装强类型数据列表集合（`records`）、总记录数（`total`）及可选分页元信息（`current`、`size`、`pages`）。
_Avoid_: Page, TableData, PageVO, PageData, IPage

**PageQuery**:
统一分页查询入参对象，标准化页码（`current`）、每页容量（`size`）及多字段排序规则集合（`sorts: SortItem[]`）。
_Avoid_: PageParam, PageDTO, QueryParam, PageRequest, pageNum, pageSize, sortField, sortAsc

**BusinessException**:
统一业务与网络异常类，完整封装业务状态码、错误信息、链路追踪标识与原始异常因果链。
_Avoid_: CustomError, ApiError, ServiceException, HttpError

## 网络与诊断原语

**SnowflakeId**:
后端 64 位分布式整型主键，在前端原始 JSON 文本反序列化阶段强制加引号固化为 JavaScript 字符串。
_Avoid_: LongId, BigIntId, NumericId

**TraceId**:
全链路诊断唯一追踪标识符，从后端 MDC 响应自动提取并挂载于前端诊断异常对象。
_Avoid_: RequestId, SpanId, CorrelationId, LogId

**AuthManager**:
通用鉴权凭据操作门面，负责 Token 提取、持久化、请求头双轨注入与会话注销。
_Avoid_: TokenUtil, AuthService, SessionManager, UserHelper

**AuthStorage**:
通用凭据持久化存储抽象接口，提供浏览器 LocalStorage 与服务端内存跨宿主适配契约。
_Avoid_: TokenCache, SessionStore, StorageDriver

**GatewayRoute**:
微服务网关前缀与单体服务直连模式的多服务动态映射配置契约。
_Avoid_: ServiceUrl, ApiBase, ServerMap, BaseUrl

**sanitizeRedirectTarget**:
站内安全重定向白名单校验函数，严格拦截协议相对 URL（`//`）、反斜杠混淆（`/\`）、控制字符及未授权外部域重定向，仅放行站内相对路径或 `allowedOrigins` 白名单目标。
_Avoid_: cleanRedirect, checkRedirectUrl, safeRedirect

**PKCE / OAuthState (`generateCodeVerifier` / `deriveS256CodeChallenge` / `generateOAuthState`)**:
基于浏览器原生 WebCrypto 的 OAuth2 / OIDC PKCE S256 挑战码派生与防 CSRF `state` 生成原语，严格输出无填充 Base64URL 并对齐 RFC 7636 规范。
_Avoid_: createPkcePair, pkceUtil, randomOAuthToken

**AbortCoordinator**:
异步请求取消协调器，用于管理未决请求的生命周期与重复请求防抖阻断。
_Avoid_: RequestCanceler, CancelManager, AbortHelper

**StreamClient**:
Web 原生流式响应与 SSE 事件流客户端门面，支持逐块解析、自动重连与链路中断。
_Avoid_: SseHelper, StreamRequest, AiClient, EventSourceWrapper

**WebSocketClient**:
纯原生全双工长连接客户端门面，负责连接状态机、心跳保活、抖动指数退避重连、凭据透传、多字段事件路由、受管通道同步与帧级合流派发。
_Avoid_: WsHelper, SocketClient, WsManager, WebSocketWrapper

**ManagedChannel**:
客户端持有的服务端通道订阅声明（与纯本地下行事件路由相独立），按引用计数维系并在连接就绪及重连后通过协议适配器自动同步。
_Avoid_: GroupSubscription, RoomChannel, TopicBinding, HardcodedJoin

**RetryPolicy**:
网络请求瞬态故障自动重试契约，严格限定幂等方法与指数退避延迟。
_Avoid_: RetryConfig, HttpRetryStrategy, ReattemptOptions

**TenantManager**:
统一多租户上下文隔离操作门面，负责租户标识读取、持久化与请求头注入。
_Avoid_: TenantService, TenantContext, TenantHolder

**RequestDeduplicator**:
并发飞行中未决请求合并调度器，避免同一只读接口多处并发调用时的网络雪崩。
_Avoid_: requestCache, promiseShare, swrMerge

**RequestSigner**:
API 请求防重放与防篡改签名门面，自动注入应用标识（`X-App-Id`）、时间戳与 Nonce，支持标准 `HMAC-SHA256` 6 行请求待签串与 3 行响应验签（兼容遗留 SHA-256 模式与自定义异步签名器）。
_Avoid_: SecurityHelper, SignManager, AntiReplay, CryptoUtil

**RequestCipher**:
HTTP 传输层报文级混合加解密门面，基于原生 WebCrypto `RSA-OAEP-SHA256 + AES-256-GCM` 实现 `{"cipherText":"<Base64>"}` 密文信封传输、5 项标准加密头注入、可选 AAD 绑定与多版本密钥轮换解析，并与 `RequestSigner` 按 Encrypt-then-Sign 管道协同。
_Avoid_: CryptoManager, EncryptHelper, PayloadEncryptor, AesUtil

**CipherAdapter**:
可插拔传输层加解密算法适配契约，支撑内置原生 WebCrypto 与外部国密 `SM2/SM4` 等加密套件的零依赖注入扩展。
_Avoid_: CryptoProvider, EncryptDriver, SmAdapter

## 存储与数据原语

**CacheStorage**:
具备命名空间隔离、存活时间（TTL）与自动过期清理的通用本地缓存门面。
_Avoid_: LocalCache, TimedStorage, StorageHelper

**Currency**:
金融级纯原生高精度金额换算与标准千分位规整工具箱。
_Avoid_: MoneyUtil, PriceFormatter, Fen2Yuan, CentsToYuan

**Assertions**:
强类型业务前置条件卫语句断言与防御性判空工具箱，不满足时自动抛出 BusinessException。
_Avoid_: check, validate, verify, ensure

## 文件传输原语

**BlobDualState**:
二进制流响应中的双态异常识别机制，自动探测 application/json 业务错误并转译为 BusinessException，彻底杜绝损坏假文件落地。
_Avoid_: BlobError, FileErrorCheck, FakeFileDetector, BinaryExceptionHandler

**UploadCoordinator**:
大文件分片受控并发上传协调器，支持切片切分、并发度限制、总进度汇报与单片重试。
_Avoid_: Uploader, UploadManager, SliceHelper, BigFileWorker

**triggerUrlDownload (`isSafeDownloadUrl`)**:
平台守卫型预签名直链与站内 URL 流式下载触发原语，校验安全协议（`http:`/`https:`/`blob:`/相对路径）并通过隐藏 `<a>` 标签触发下载，避免大文件读入 JS `Blob` 内存。
_Avoid_: downloadByLink, openDownloadUrl, fetchAndSave

## 模板变量原语

**TemplateVariables**:
无框架纯 TS 模板变量占位符解析、声明一致性校验与光标选区插入工具域（`parseTemplateVariables`、`validateTemplateVariables`、`insertVariableAtCursor`、`formatTemplatePlaceholder`），默认采用扁平 `${var}` 占位符并禁止 `.` 嵌套反射路径注入。
_Avoid_: MustacheParser, RichTemplateEngine, EvalTemplate
