# sample-core 核心契约与网络层自验展厅

> 专注于演示与自验 `@atengk/core` 核心契约、HTTP 客户端调度、长连接、流式响应、安全清洗、模板变量与大文件切片并发上传在真实原生 TypeScript 环境下的开箱使用与交互自验。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3001` (严格遵守 ADR-0001 / ADR-0009 端口契约)
- **启动方式**：
  ```bash
  pnpm --filter sample-core dev
  ```
- 启动后浏览器访问：`http://localhost:3001`

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置离线自洽 Mock 数据（涵盖响应解包、雪花大数 64 位截断防线、真实 HMAC-SHA256 双向验签、微服务路由、401 凭据失效广播、SSE 流式打字机与 WebSocket 心跳模拟），无需启动任何外部后端服务即可直接体验完整交互与跑通自动化测试；
- **Local 真实网关模式**：复制 `.env.example` 为 `.env.local` 按需配置网关变量，或在 WebSocket 卡片直接输入 `ws://localhost:8080/ws` 切换为真实物理网络连接。

---

## 3. 核心场景看板与交互索引表（01 ~ 19 连续编号）

| 场景分类                 | 场景看板模块 / DOM 锚点                                                                                                                                                             | 核心可视化交互操作                                                                                                                                       | 验证重点                                                                                                                                                                |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **统一契约与雪花防截断** | `scenarios/contracts.ts`<br/>(`#card-contracts-unwrap`, `#card-contracts-snowflake`, `#card-contracts-page`)                                                                        | 发送常规请求与逃生门；测试雪花大数管道；点击空值分页保底与模拟业务失败 (`40012`)                                                                         | `unwrap: true/false` 解包与信封保留；64 位雪花大数固化为 `string`；`createPageResult(null)` 空数组保底与 `BusinessException` 携带 `traceId`/`cause`                     |
| **网关路由、安全与模板** | `scenarios/http.ts`<br/>(`#card-http-routing`, `#card-http-race`, `#card-http-sign`, `#card-http-resilience`, `#card-http-cipher`, `#card-routing-redirect`, `#card-template-vars`) | 触发 `/order` 与 `service: vip`；高频连点模拟竞态；POST 标准双向验签；GET 重试、POST 禁重试与 5 并发去重；双向混合加解密；重定向清洗；模板校验与光标插入 | 最长前缀重写与真实目标主机回显；`cancelDuplicate` 与精确 `pendingCount`；Mock 端真实复算 6 行 HMAC 签名；Encrypt-then-Sign 闭环；开放重定向防绕过；扁平 `${var}` 防反射 |
| **凭据、PKCE 与缓存**    | `scenarios/auth.ts`<br/>(`#card-auth-token`, `#card-auth-pkce`, `#card-auth-tenant-cache`)                                                                                          | 登录注入、多账号独立客户端请求、主动清空、401 过期广播；生成 PKCE 挑战码与 State；切换租户并写入/读取带 TTL 缓存与字面量 `null` 键                       | 双轨头注入 (`token` / `Bearer`)、401 自动清空广播、RFC 7636 无填充 Base64URL、`X-Tenant-Id` 透传、5000ms TTL 与 `cacheStorage.has(null)`                                |
| **流式打字机与长连接**   | `scenarios/stream-ws.ts`<br/>(`#card-stream`, `#card-websocket`)                                                                                                                    | 启动/中断 AI SSE 打字机；离线缓冲、建立连接、受管通道同步、模拟闪断 (1006)、停回 Pong 假死切断与发送 chat/quote                                          | `AbortSignal` 严禁在 `reader.cancel()` 后误调 `onDone`；WS 四态状态机、受管通道 `quote:ATENG`、心跳假死切断、退避重连与 JSON 对象正确格式化                             |
| **二进制安全与并发切片** | `scenarios/upload.ts`<br/>(`#card-upload-blob`, `#card-upload-chunks`)                                                                                                              | 下载正常 CSV（动态解析响应头文件名）与异常 JSON 拦截；校验 `isSafeDownloadUrl` 直链；切片 15MB 虚拟文件并发上传与中途取消                                | RFC 5987 中文文件名动态解析与 Blob 双态异常阻断；危险协议拦截；`concurrency: 2` 受控并发、单调加权进度与取消清理                                                        |
| **真明文脱敏与金融计算** | `scenarios/security.ts`<br/>(`#card-security-mask`, `#card-security-currency`)                                                                                                      | 浏览脱敏表格（窄屏支持横向滚动）；点击金额换算与边界验证（`-0` / 前导零 / `1.005` / 超长金额）；触发 `assertNonNull` 异常拦截                            | 内存真明文纯函数脱敏；十进制字符串精确舍入与 `toYuan` 返回 `string`；`BusinessException` 快速失败与类型收窄                                                             |

---

## 4. 全真自动化回归命令

```bash
pnpm --filter @atengk/core --filter sample-core typecheck && \
pnpm --filter @atengk/core --filter sample-core lint && \
pnpm --filter @atengk/core test && \
pnpm --filter sample-core build
```

> 详细原理机制、配置项强类型清单与生产边界，请参阅核心子包文档：[@atengk/core README](../../packages/core/README.md)。
