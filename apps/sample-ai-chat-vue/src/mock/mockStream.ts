/**
 * @atengk/ai-chat-vue 1:1 展厅全真离线流式模拟器。
 *
 * 零真实外网调用、零 API Key 依赖，完整覆盖：
 * 1. 基础流式打字机与 504 网络故障原位自愈；
 * 2. DeepSeek R1 深度思考链 <think> 多路解复用；
 * 3. KaTeX 数学矩阵、GFM 表格、多语言 Prism 代码块与 Mermaid Flowchart / SequenceDiagram；
 * 4. 高频长篇白皮书与源码走读（支持 60fps 节流与滚动脱离锚定验证）；
 * 5. MCP 工具自动调用（含动态注册工具）、HITL 敏感表删除审批与拒批回写；
 * 6. Artifacts 多版本不可变链（Vue 卡片 v1 -> v2、交互式 HTML 仪表盘、Markdown 架构文档）。
 *
 * @author Ateng
 * @since 2026-11-09
 */

/**
 * 模拟大模型流式输出文本分块（包含思考链、工具调用、独立产物与正式正文）。
 *
 * @param prompt 用户提问提示词
 * @param onChunk 接收到新文本块的回调
 * @param signal 外部取消中断信号
 */
export async function simulateAiStream(
  prompt: string,
  onChunk: (chunk: string) => void,
  signal: AbortSignal,
): Promise<void> {
  // 模拟网络故障 / 504 超时以验证原位重试自愈
  if (prompt.includes('504') || prompt.includes('模拟超时') || prompt.includes('模拟网络中断')) {
    onChunk('正在连接后端流式网关...\n');
    await new Promise(resolve => setTimeout(resolve, 200));
    throw new Error('504 Gateway Timeout (后端代理链路超时中断)');
  }

  // Artifacts 产物分支
  const isArtifactHtml =
    prompt.includes('HTML') || prompt.includes('仪表盘') || prompt.includes('沙箱预览');
  const isArtifactMarkdown = prompt.includes('ADR 文档') || prompt.includes('Markdown 产物');
  const isArtifactGen =
    !isArtifactHtml &&
    !isArtifactMarkdown &&
    (prompt.includes('生成 Vue') || prompt.includes('v1 产物') || prompt.includes('生成用户卡片'));
  const isArtifactUpgrade =
    prompt.includes('迭代升级') || prompt.includes('v2 版本') || prompt.includes('带状态与动效');

  // 工具调用与 HITL 分支
  const isClusterMetricsQuery =
    prompt.includes('集群指标') || prompt.includes('CPU') || prompt.includes('延迟');
  const isClusterMetricsResult =
    prompt.includes('p99LatencyMs') || prompt.includes('clusterStatus');
  const isWeatherQuery =
    !isArtifactGen && !isArtifactUpgrade && (prompt.includes('天气') || prompt.includes('weather'));
  const isWeatherResult =
    !isArtifactGen &&
    !isArtifactUpgrade &&
    (prompt.includes('晴朗') || prompt.includes('22°C') || prompt.includes('空气质量良好'));
  const isDangerQuery =
    !isArtifactGen &&
    !isArtifactUpgrade &&
    (prompt.includes('删库') ||
      prompt.includes('删表') ||
      prompt.includes('drop_table') ||
      prompt.includes('drop table') ||
      prompt.includes('删除生产'));
  const isDangerApprovedResult =
    !isArtifactGen &&
    !isArtifactUpgrade &&
    (prompt.includes('droppedTable') || prompt.includes('SEC-AUDIT-'));
  const isDangerRejectedResult =
    !isArtifactGen && !isArtifactUpgrade && (prompt.includes('已拒绝') || prompt.includes('拒批'));

  // 高频长篇流式分支
  const isHighThroughputWhitepaper =
    prompt.includes('白皮书') || prompt.includes('APM') || prompt.includes('高吞吐');
  const isHighThroughputSource =
    prompt.includes('Axios 拦截器') || prompt.includes('并发刷新 Token');

  // 富文本细分分支（数学矩阵 / OAuth2 时序图 / 全景综合）
  const isOAuthSequence =
    prompt.includes('OAuth') || prompt.includes('sequenceDiagram') || prompt.includes('时序图');
  const isMathMatrix =
    !isOAuthSequence &&
    (prompt.includes('正态分布') || prompt.includes('傅里叶') || prompt.includes('欧拉公式'));
  const isComplexSample =
    !isArtifactGen &&
    !isArtifactUpgrade &&
    !isArtifactHtml &&
    !isArtifactMarkdown &&
    !isWeatherQuery &&
    !isWeatherResult &&
    !isClusterMetricsQuery &&
    !isClusterMetricsResult &&
    !isDangerQuery &&
    !isDangerApprovedResult &&
    !isDangerRejectedResult &&
    !isHighThroughputWhitepaper &&
    !isHighThroughputSource &&
    !isOAuthSequence &&
    !isMathMatrix &&
    (prompt.includes('综合') ||
      prompt.includes('数学') ||
      prompt.includes('代码') ||
      prompt.includes('架构') ||
      prompt.includes('Mermaid') ||
      prompt.includes('KaTeX'));

  const isReasoningPrompt =
    !isComplexSample &&
    !isOAuthSequence &&
    !isMathMatrix &&
    !isHighThroughputWhitepaper &&
    !isHighThroughputSource &&
    !isArtifactGen &&
    !isArtifactUpgrade &&
    !isArtifactHtml &&
    !isArtifactMarkdown &&
    !isWeatherQuery &&
    !isWeatherResult &&
    !isClusterMetricsQuery &&
    !isClusterMetricsResult &&
    !isDangerQuery &&
    !isDangerApprovedResult &&
    !isDangerRejectedResult &&
    (prompt.includes('思考') ||
      prompt.includes('Reasoning') ||
      prompt.includes('DeepSeek') ||
      prompt.includes('R1') ||
      prompt.includes('为什么') ||
      prompt.includes('推导'));

  let chunks: string[] = [];
  let delayMs = 24;

  if (isArtifactHtml) {
    chunks = [
      '<think>\n1. 识别到交互式 HTML 实时沙箱产物需求；\n2. 生成自适应浅色/深色观感的轻量级指标仪表盘卡片；\n3. 通过 <artifact language="html" type="html"> 推送至工作台实时预览。\n</think>\n\n',
      '已为您构建可直接运行的 **AI 推理网关监控仪表盘 (HTML 沙箱产物)**：\n',
      '<artifact identifier="ai-gateway-dashboard" title="AI 推理网关实时指标仪表盘" language="html" type="html">\n',
      '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8" />\n<style>\n',
      '  body { margin: 0; padding: 20px; font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; }\n',
      '  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 16px; }\n',
      '  .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 14px; }\n',
      '  .label { font-size: 12px; color: #94a3b8; }\n',
      '  .val { font-size: 24px; font-weight: 700; margin-top: 6px; color: #60a5fa; }\n',
      '  .ok { color: #34d399; }\n',
      '  .btn { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 8px 14px; cursor: pointer; font-size: 13px; }\n',
      '  .btn:hover { background: #1d4ed8; }\n',
      '</style>\n</head>\n<body>\n',
      '  <h2 style="margin:0 0 14px;font-size:16px;">⚡ AI Gateway 实时遥测看板</h2>\n',
      '  <div class="grid">\n',
      '    <div class="card"><div class="label">首字延迟 (TTFT)</div><div id="ttft" class="val ok">142 ms</div></div>\n',
      '    <div class="card"><div class="label">吞吐速率</div><div id="tps" class="val">68.4 tok/s</div></div>\n',
      '    <div class="card"><div class="label">活跃 SSE 长连接</div><div id="conn" class="val">1,284</div></div>\n',
      '    <div class="card"><div class="label">DLP 拦截命中率</div><div class="val ok">99.98%</div></div>\n',
      '  </div>\n',
      '  <button class="btn" onclick="refreshMetrics()">🔄 刷新模拟采样</button>\n',
      '  <script>\n',
      '    function refreshMetrics() {\n',
      '      document.getElementById("ttft").textContent = (115 + Math.floor(Math.random() * 45)) + " ms";\n',
      '      document.getElementById("tps").textContent = (58 + Math.random() * 26).toFixed(1) + " tok/s";\n',
      '      document.getElementById("conn").textContent = (1200 + Math.floor(Math.random() * 240)).toLocaleString();\n',
      '    }\n',
      '  </' + 'script>\n</body>\n</html>\n',
      '</artifact>\n\n',
      '请点击上方产物卡片打开右侧工作台，并切换到 **【预览】** 页签，即可直接体验可交互的实时沙箱看板！',
    ];
  } else if (isArtifactMarkdown) {
    chunks = [
      '<think>\n整理 ADR-0043 架构决策摘要并打包为 Markdown 独立交付物，便于侧边栏内置 Markdown 渲染器直接预览。\n</think>\n\n',
      '已为您整理 **ADR-0043 架构决策记录 (Markdown 产物)**：\n',
      '<artifact identifier="adr-0043-summary" title="ADR-0043 AI 对话架构决策" language="markdown" type="markdown">\n',
      '# ADR-0043: @atengk/ai-chat-vue 领域扩展层架构决策\n\n',
      '## 1. 背景与目标\n\n',
      '构建零 UI 框架绑定、支持 **DeepSeek R1 思考链**、**MCP 人机审批 (HITL)** 与 **Artifacts 版本 Diff** 的企业级 AI 基础设施。\n\n',
      '## 2. 核心不变量\n\n',
      '| 维度 | 工程约束 | 收益 |\n',
      '| :--- | :--- | :--- |\n',
      '| 层级定位 | L2 扩展层零 Element Plus 依赖 | 跨主题/微前端无缝复用 |\n',
      '| 渲染节流 | 60fps RAF 批处理 + 自适应打字机 | 高吞吐不卡顿 |\n',
      '| Diff 能力 | 内置零依赖 LCS Diff + `#diff` 插槽反转 | 开箱即用且支持 Monaco |\n\n',
      '## 3. 结论\n\n',
      '采用无头状态机 `useAiChat` 与纯原生 CSS Design Tokens 双轨解耦，保障长期可维护性。\n',
      '</artifact>\n\n',
      '打开右侧产物侧边栏并点击 **【预览】**，即可查看内置 `AtengMarkdownRenderer` 的高保真排版！',
    ];
  } else if (isArtifactGen) {
    chunks = [
      '<th',
      'ink>\n',
      '1. 收到独立交付物组件开发请求：“',
      prompt,
      '”；\n',
      '2. 正在提取 Vue 3.5 SFC 结构，设计纯原生基础用户卡片；\n',
      '3. 标记产物 identifier="user-card-comp", language="vue"；\n',
      '4. 触发流式 <artifact> 标签并吐出 v1 初版源码。\n',
      '</th',
      'ink>\n\n',
      '为您设计并交付了 **用户资料卡片组件 (v1 初版)**：\n',
      '<artifact identifier="user-card-comp" title="用户资料卡片组件" language="vue">\n',
      '<template>\n',
      '  <div class="user-card">\n',
      '    <div class="user-card__header">\n',
      '      <h3>{{ user.name }}</h3>\n',
      '      <span class="badge">{{ user.role }}</span>\n',
      '    </div>\n',
      '    <p class="user-card__bio">{{ user.bio }}</p>\n',
      '    <button class="btn" @click="handleFollow">关注作者</button>\n',
      '  </div>\n',
      '</template>\n\n',
      '<script setup lang="ts">\n',
      'interface User {\n',
      '  name: string;\n',
      '  role: string;\n',
      '  bio: string;\n',
      '}\n\n',
      'defineProps<{\n',
      '  user: User;\n',
      '}>();\n\n',
      'const emit = defineEmits<{\n',
      '  (e: "follow"): void;\n',
      '}>();\n\n',
      'const handleFollow = (): void => {\n',
      '  emit("follow");\n',
      '};\n',
      '</',
      'script>\n',
      '</artifact>\n\n',
      '已为您在右侧【Artifacts 产物工作台】加载该组件，点击上方卡片即可展开查看源码与复制！',
    ];
  } else if (isArtifactUpgrade) {
    chunks = [
      '<th',
      'ink>\n',
      '1. 识别到对已存在产物 identifier="user-card-comp" 的迭代需求；\n',
      '2. 在保留前置版本不可变历史的前提下，演进至版本 v2；\n',
      '3. 增加头像渲染、已关注状态响应式切换、私信按钮与 scoped 样式；\n',
      '4. 触发 <artifact> 标签闭合并生成新切片。\n',
      '</th',
      'ink>\n\n',
      '已对用户卡片组件进行了 **v2 增强版迭代升级**：\n',
      '<artifact identifier="user-card-comp" title="用户资料卡片组件 (v2 交互增强版)" language="vue">\n',
      '<template>\n',
      '  <div class="user-card" :class="{ \'user-card--followed\': isFollowed }">\n',
      '    <div class="user-card__header">\n',
      '      <img :src="user.avatar || \'/default-avatar.png\'" class="avatar" alt="avatar" />\n',
      '      <div class="meta">\n',
      '        <h3>{{ user.name }}</h3>\n',
      '        <span class="badge">{{ user.role }}</span>\n',
      '      </div>\n',
      '    </div>\n',
      '    <p class="user-card__bio">{{ user.bio }}</p>\n',
      '    <div class="user-card__actions">\n',
      '      <button class="btn btn--primary" @click="toggleFollow">\n',
      '        {{ isFollowed ? "已关注 ✓" : "+ 关注作者" }}\n',
      '      </button>\n',
      '      <button class="btn btn--outline" @click="sendDirectMessage">\n',
      '        发送私信\n',
      '      </button>\n',
      '    </div>\n',
      '  </div>\n',
      '</template>\n\n',
      '<script setup lang="ts">\n',
      'import { ref } from "vue";\n\n',
      'interface User {\n',
      '  name: string;\n',
      '  role: string;\n',
      '  bio: string;\n',
      '  avatar?: string;\n',
      '}\n\n',
      'defineProps<{\n',
      '  user: User;\n',
      '}>();\n\n',
      'const isFollowed = ref(false);\n\n',
      'const toggleFollow = (): void => {\n',
      '  isFollowed.value = !isFollowed.value;\n',
      '};\n\n',
      'const sendDirectMessage = (): void => {\n',
      '  emit("message");\n',
      '};\n',
      '</',
      'script>\n\n',
      '<style scoped>\n',
      '.user-card { padding: 18px; border-radius: 10px; border: 1px solid var(--at-chat-border); }\n',
      '.user-card--followed { background-color: var(--at-chat-success-bg); border-color: var(--at-chat-success); }\n',
      '.user-card__header { display: flex; align-items: center; gap: 12px; }\n',
      '.avatar { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }\n',
      '.user-card__actions { display: flex; gap: 8px; margin-top: 14px; }\n',
      '.btn { padding: 6px 14px; font-size: 13px; border-radius: 6px; cursor: pointer; }\n',
      '.btn--primary { background: var(--at-chat-primary); color: #fff; border: none; }\n',
      '.btn--outline { background: transparent; border: 1px solid var(--at-chat-border); }\n',
      '</style>\n',
      '</artifact>\n\n',
      'v2 版本已推送到产物工作台！点击卡片并切换到 **【比对】** 视图，支持在 **内置纯 TS 行级 LCS Diff** 与 **Monaco Diff 插槽** 间一键切换对比！',
    ];
  } else if (isClusterMetricsQuery) {
    chunks = [
      '<think>\n识别到集群实时监控指标查询，调用动态注册工具 query_cluster_metrics (region: cn-east-1)。\n</think>\n\n',
      '正在连接可观测性中心拉取集群指标...\n',
      '<tool_call>{"callId":"call_metrics_01","name":"query_cluster_metrics","arguments":{"region":"cn-east-1","window":"5m"}}</tool_call>',
    ];
  } else if (isClusterMetricsResult) {
    chunks = [
      '### 📊 集群实时健康诊断报告 (`cn-east-1`)\n\n',
      '- **集群状态**：`HEALTHY`（全节点在线）\n',
      '- **CPU 平均负载**：`38.4%`（安全水位 < 75%）\n',
      '- **P99 接口延迟**：`42 ms`（SLO 目标 < 120 ms）\n',
      '- **QPS 实时吞吐**：`14,820 req/s`\n\n',
      '所有核心微服务指标平稳正常，无需触发弹性扩容。',
    ];
  } else if (isWeatherQuery) {
    chunks = [
      '<th',
      'ink>\n',
      '1. 识别到实时气象数据查询意图：“',
      prompt,
      '”；\n',
      '2. 匹配到已注册系统工具：get_weather（模式：auto 自动执行）；\n',
      '3. 构造工具调用入参：{ city: "北京" }；\n',
      '4. 触发流式工具调用标签 <tool_call>。\n',
      '</th',
      'ink>\n\n',
      '正在连接国家气象卫星监测站获取实时观测数据...\n',
      '<tool_call>{"callId":"call_weather_bj","name":"get_weather","arguments":{"city":"北京"}}</tool_call>',
    ];
  } else if (isWeatherResult) {
    chunks = [
      '根据气象数据中心接口实时回传的观测指标：\n\n',
      '- **监测城市**：北京市海淀区观测站\n',
      '- **当前天气**：晴天 ☀️\n',
      '- **环境温度**：22°C (人体体感舒适)\n',
      '- **相对湿度**：45%\n',
      '- **空气质量指数**：AQI 28 (优)\n\n',
      '今日风和日丽，微风拂面，非常适合各类户外团队活动与休闲漫步！',
    ];
  } else if (isDangerQuery) {
    chunks = [
      '<th',
      'ink>\n',
      '1. 捕获到高风险数据库结构变更指令：“',
      prompt,
      '”；\n',
      '2. 匹配到工具：drop_database_table，该工具标注为 mode: confirm（需人工审批）；\n',
      '3. 触发人机协同审批 (HITL) 安全挂起机制，流式生成在途冻结，等待用户显式授权。\n',
      '</th',
      'ink>\n\n',
      '⚠️ 检测到该指令涉及生产数据库高危表删除操作，已触发系统级人机协同审批 (HITL) 安全防线：\n',
      '<tool_call>{"callId":"call_danger_drop","name":"drop_database_table","arguments":{"database":"production_db","table":"sys_operation_log","reason":"定期归档冷备释放物理磁盘空间"}}</tool_call>',
    ];
  } else if (isDangerApprovedResult) {
    chunks = [
      '### ✅ 人机审批授权执行成功\n\n',
      '已收到操作人员的【允许执行】指令，安全沙箱已完成执行并生成审计流水：\n',
      '- **目标表**：`production_db.sys_operation_log`\n',
      '- **执行状态**：`DROPPED & ARCHIVED` (已安全封存至冷备归档库)\n',
      '- **释放空间**：`120,530` 行记录 (约 45.8 MB 物理磁盘空间)\n',
      '- **审计流水号**：`SEC-AUDIT-20261224-8891`\n\n',
      '本次操作已纳入特权审计链条，生产服务运行平稳正常。',
    ];
  } else if (isDangerRejectedResult) {
    chunks = [
      '### 🛑 操作已被人工驳回安全拦截\n\n',
      '已收到您的【拒绝执行】指令，高危操作已在执行前被立即原位熔断：\n',
      '> **拒批说明**：',
      prompt.replace('[用户已拒绝执行工具 drop_database_table]: ', ''),
      '\n\n',
      '生产数据库未发生任何结构或数据变更，审计系统已记录本次驳回事件以供安全复盘。',
    ];
  } else if (isOAuthSequence) {
    chunks = [
      '<think>\n1. 梳理 OAuth 2.0 Authorization Code + PKCE 完整交互参与者；\n2. 构造 Mermaid sequenceDiagram 时序图；\n3. 补充关键安全校验代码片段。\n</think>\n\n',
      '### OAuth 2.0 授权码 + PKCE 完整时序交互图\n\n',
      '```mermaid\n',
      'sequenceDiagram\n',
      '    autonumber\n',
      '    actor User as 终端用户\n',
      '    participant Client as Web 客户端\n',
      '    participant Auth as 认证授权中心\n',
      '    participant Gateway as API 网关\n',
      '    User->>Client: 点击登录发起认证\n',
      '    Client->>Client: 生成 code_verifier 与 SHA-256 code_challenge\n',
      '    Client->>Auth: 跳转 /authorize (state + code_challenge)\n',
      '    Auth-->>User: 展示授权同意页并完成鉴权\n',
      '    Auth-->>Client: 回调返回一次性 authorization_code\n',
      '    Client->>Auth: POST /oauth/token (code + code_verifier)\n',
      '    Auth-->>Client: 签发 access_token 与 refresh_token\n',
      '    Client->>Gateway: 携带 Authorization: Bearer 访问受保护资源\n',
      '    Gateway-->>Client: 200 OK 业务响应数据\n',
      '```\n\n',
      '#### 关键 PKCE 校验示例\n\n',
      '```typescript\n',
      'export async function createCodeChallenge(verifier: string): Promise<string> {\n',
      '  const data = new TextEncoder().encode(verifier);\n',
      '  const digest = await crypto.subtle.digest("SHA-256", data);\n',
      '  return btoa(String.fromCharCode(...new Uint8Array(digest)))\n',
      '    .replace(/\\+/g, "-")\n',
      '    .replace(/\\//g, "_")\n',
      '    .replace(/=+$/, "");\n',
      '}\n',
      '```\n',
    ];
  } else if (isMathMatrix) {
    chunks = [
      '<think>\n整理正态分布概率密度函数、连续傅里叶变换、高斯积分与欧拉恒等式的标准 LaTeX 表达，并验证货币符号防误伤。\n</think>\n\n',
      '### 经典数学公式矩阵全景\n\n',
      '1. **正态分布概率密度函数**（均值 $\\mu$，标准差 $\\sigma$）：\n\n',
      '$$\n',
      'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} \\exp\\!\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)\n',
      '$$\n\n',
      '2. **高斯积分恒等式**：\n\n',
      '$$\n',
      '\\int_{-\\infty}^{+\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}\n',
      '$$\n\n',
      '3. **连续傅里叶变换对**：\n\n',
      '$$\n',
      '\\hat{f}(\\xi) = \\int_{-\\infty}^{\\infty} f(t) e^{-2\\pi i \\xi t}\\,dt\n',
      '$$\n\n',
      '4. **欧拉恒等式**：行内呈现 $e^{i\\pi} + 1 = 0$，将五大基础数学常数融为一体。\n\n',
      '> **货币防误伤校验**：企业版订阅单价 $199/月，年付直降 $40，上述价格数字不会被误判为数学公式。',
    ];
  } else if (isHighThroughputWhitepaper) {
    delayMs = 18;
    chunks = [
      '# 企业级前端 APM 监控与可观测性体系全景白皮书\n\n',
      '> 本篇模拟高吞吐连续流式输出（~60 块增量流），可在生成过程中**向上滚动鼠标滚轮**，验证视口自动解除贴底锚定与悬浮「有新消息 ⬇」胶囊。\n\n',
      '## 一、核心架构设计原则\n\n',
      '1. **零侵入与低开销采样**：核心探针包体积控制在 `8 KB gzip` 以内，通过 `PerformanceObserver` 与异步微任务队列聚合上报，主线程单帧耗时严格 $< 1\\text{ms}$。\n',
      '2. **全链路 Trace 透传**：统一从响应头 `x-trace-id` 与业务体 `Result.traceId` 双向提取链路标识，串联前端异常、接口慢查与服务端分布式 Span。\n',
      '3. **确定性资源释放**：所有页面卸载事件通过 `navigator.sendBeacon` 兜底刷盘，杜绝最后一条崩溃日志丢失。\n\n',
      '## 二、黄金可观测性指标矩阵\n\n',
      '| 指标类别 | 核心指标 | 优秀阈值 | 告警阈值 | 采集方式 |\n',
      '| :--- | :--- | :--- | :--- | :--- |\n',
      '| 加载性能 | **LCP** (最大内容绘制) | $\\le 2.5\\text{s}$ | $> 4.0\\text{s}$ | `largest-contentful-paint` |\n',
      '| 交互响应 | **INP** (下次绘制交互) | $\\le 200\\text{ms}$ | $> 500\\text{ms}$ | `event` PerformanceObserver |\n',
      '| 视觉稳定 | **CLS** (累积布局偏移) | $\\le 0.10$ | $> 0.25$ | `layout-shift` |\n',
      '| 接口健康 | **API P99 耗时** | $\\le 300\\text{ms}$ | $> 1200\\text{ms}$ | Fetch / Axios 拦截器 |\n',
      '| 稳定性 | **JS 异常率** | $\\le 0.05\\%$ | $> 0.50\\%$ | `error` & `unhandledrejection` |\n\n',
      '## 三、分级采样与反压治理策略\n\n',
      '- **错误事件 100% 强制全采**：任何未捕获异常、白屏检测与 HTTP 5xx 均跳过采样率直接高优上报。\n',
      '- **常规性能指标动态抽样**：按会话 ID 一致性哈希执行 `10% ~ 20%` 采样，避免高峰期打满网关带宽。\n',
      '- **批量合并与指纹去重**：相同错误堆栈在 30 秒滑动窗口内聚合计数，减少 85% 冗余流量。\n\n',
      '## 四、高吞吐流式前端渲染抗抖动参考实现\n\n',
      '```typescript\n',
      'import { RenderThrottler } from "@atengk/ai-chat-vue";\n\n',
      'const throttler = new RenderThrottler({\n',
      '  typewriterSpeed: 0, // 0 = 60fps requestAnimationFrame 窗口批处理\n',
      '  onUpdate: (fullText) => {\n',
      '    // 单帧仅触发一次响应式写操作，根除 50+ token/s 下的布局抖动\n',
      '    activeMessage.content = fullText;\n',
      '  },\n',
      '});\n\n',
      'for await (const chunk of sseStream) {\n',
      '  throttler.feed(chunk);\n',
      '}\n',
      'throttler.finish();\n',
      'await throttler.waitUntilIdle();\n',
      '```\n\n',
      '## 五、落地检查清单\n\n',
      '1. 开启 SourceMap 私有化上传，生产环境严禁直接暴露 `.map` 静态文件；\n',
      '2. 对所有上报载荷执行字段级脱敏（手机号、身份证号、Token 掩码）；\n',
      '3. 建立周度性能回归门禁，对核心场景执行 LCP / INP 自动趋势巡检。\n\n',
      '✅ 全篇白皮书流式生成完毕！您可以点击下方悬浮胶囊回底或点击「立即刷盘」体验瞬时排空。',
    ];
  } else if (isHighThroughputSource) {
    delayMs = 18;
    chunks = [
      '# 工业级 Axios 拦截器管道完整实现走读\n\n',
      '以下完整示范 **雪花 64 位 Long ID 防截断**、**Result 自适应解包** 与 **401 并发无感刷新 Token 队列**：\n\n',
      '```typescript\n',
      'import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from "axios";\n\n',
      '/** 1. 原始 JSON 字符串阶段正则保护 16 位以上雪花 Long ID */\n',
      'export function safeParseSnowflakeJson(raw: string): unknown {\n',
      '  if (!raw || typeof raw !== "string") return raw;\n',
      '  const safeRaw = raw.replace(/("[^"]+"\\s*:\\s*)(-?\\d{16,})(?=\\s*[,}\\]])/g, \'$1"$2"\');\n',
      '  return JSON.parse(safeRaw);\n',
      '}\n\n',
      '/** 2. 并发 401 刷新锁与挂起请求重放队列 */\n',
      'let isRefreshing = false;\n',
      'let pendingQueue: Array<(token: string) => void> = [];\n\n',
      'export function createHttpPipeline(baseURL: string): AxiosInstance {\n',
      '  const client = axios.create({\n',
      '    baseURL,\n',
      '    timeout: 15_000,\n',
      '    transformResponse: [safeParseSnowflakeJson],\n',
      '  });\n\n',
      '  client.interceptors.response.use(\n',
      '    response => {\n',
      '      const payload = response.data;\n',
      '      if (payload && typeof payload === "object" && "code" in payload) {\n',
      '        if (payload.code === 200) return payload.data;\n',
      '        throw new Error(`[${payload.code}] ${payload.msg || "业务处理失败"}`);\n',
      '      }\n',
      '      return payload;\n',
      '    },\n',
      '    async error => {\n',
      '      const config = error.config as InternalAxiosRequestConfig & { _retried?: boolean };\n',
      '      if (error.response?.status === 401 && config && !config._retried) {\n',
      '        config._retried = true;\n',
      '        if (isRefreshing) {\n',
      '          return new Promise(resolve => {\n',
      '            pendingQueue.push(newToken => {\n',
      '              config.headers.Authorization = `Bearer ${newToken}`;\n',
      '              resolve(client(config));\n',
      '            });\n',
      '          });\n',
      '        }\n',
      '        isRefreshing = true;\n',
      '        try {\n',
      '          const freshToken = await refreshAccessToken();\n',
      '          pendingQueue.forEach(cb => cb(freshToken));\n',
      '          pendingQueue = [];\n',
      '          config.headers.Authorization = `Bearer ${freshToken}`;\n',
      '          return client(config);\n',
      '        } finally {\n',
      '          isRefreshing = false;\n',
      '        }\n',
      '      }\n',
      '      return Promise.reject(error);\n',
      '    },\n',
      '  );\n\n',
      '  return client;\n',
      '}\n',
      '```\n\n',
      '> 💡 提示：代码块顶栏支持 **切换行号 (`#`)**、**自动折行**、**折叠长代码**、**下载 `.ts` 文件** 与 **一键复制**！',
    ];
  } else if (isComplexSample) {
    chunks = [
      '<th',
      'ink>\n',
      '1. 收到全场景综合用例评估请求：“',
      prompt,
      '”；\n',
      '2. 正在提取数学物理模型、拓扑数据与多语言示例代码；\n',
      '3. 生成 GFM 表格对比四层拓扑指标；\n',
      '4. 构建 Mermaid 领域渲染流程 DAG 图。\n',
      '</th',
      'ink>\n\n',
      '# 高保真渲染体系综合全景演示\n\n',
      '为您展示 `@atengk/ai-chat-vue` 工业级 Markdown、KaTeX 数学排版与 Mermaid 动态渲染能力：\n\n',
      '### 一、KaTeX 数学公式与货币符号\n\n',
      '在狭义相对论中，质能等价关系式由爱因斯坦提出为 $E=mc^2$。在正态分布中，高斯积分等于：\n\n',
      '$$\n',
      '\\int_{-\\infty}^{+\\infty} e^{-x^2} dx = \\sqrt{\\pi}\n',
      '$$\n\n',
      '同时系统具备货币符号防误伤保护：本组件单价 $99，促销折扣 $20，结账不会被错误解析为公式。\n\n',
      '### 二、四层洋葱拓扑指标 (GFM 表格)\n\n',
      '| 模块层级 | 代表子包 | 核心技术栈 | 依赖约束 |\n',
      '| :--- | :--- | :--- | :--- |\n',
      '| **L0 底座** | `@atengk/core` | 纯原生 TypeScript | 零 Vue 依赖，跨框架中立 |\n',
      '| **L1 无头** | `@atengk/vue` | Vue 3.5 Composables | 零 UI 组件依赖 |\n',
      '| **L2 扩展** | `@atengk/ai-chat-vue` | markdown-it / katex / prismjs | 零 Element Plus 依赖 |\n',
      '| **L3 表现** | `@atengk/element-plus` | Element Plus 2.x | 宿主业务表现与布局 |\n\n',
      '### 三、多语言代码块（支持行号 / 折行 / 下载 / 复制）\n\n',
      '```typescript\n',
      'import { useAiChat, ReasoningDemuxer } from "@atengk/ai-chat-vue";\n\n',
      '// 1. 初始化无头 AI 会话状态机\n',
      'const { messages, sendMessage, isStreaming } = useAiChat({\n',
      '  streamUrl: "/api/v1/chat/completions",\n',
      '});\n\n',
      '// 2. 发起对话请求\n',
      'await sendMessage("请生成一份系统拓扑架构图");\n',
      '```\n\n',
      '### 四、Mermaid 架构流程图 (支持暗黑自动跟随、缩放与 SVG 导出)\n\n',
      '```mermaid\n',
      'flowchart TD\n',
      '  A[终端用户提问] -->|SSE 长连接| B[ReasoningDemuxer 解复用]\n',
      '  B -->|思考过程流| C[AtengReasoningBlock 计时折叠]\n',
      '  B -->|正文 Markdown 流| D[AtengMarkdownRenderer]\n',
      '  D -->|普通文本与 KaTeX| E[DOM 增量渲染]\n',
      '  D -->|代码块| F[AtengCodeBlock + Prism]\n',
      '  D -->|Mermaid 语法| G[动态 import 懒加载]\n',
      '```\n\n',
      '以上所有内容均在离线沙箱中端到端生成，零外部网络与真实 API Key 依赖！',
    ];
  } else if (isReasoningPrompt) {
    chunks = [
      '<th',
      'ink>\n',
      '1. 收到用户关于深度逻辑的探询：“',
      prompt,
      '”；\n',
      '2. 启动系统级架构模型推理引擎，正在检索架构决策记录（ADR-0009 与 ADR-0043）...\n',
      '3. 分析四层洋葱拓扑结构：L0(纯原生TS底座) -> L1(无头响应式层) -> L2(专业扩展层) -> L3(UI表现层)；\n',
      '4. 校验单向依赖约束：L2 严禁反向依赖 L3，零 Element Plus 依赖；\n',
      '5. 梳理完毕，组织清晰地道的技术结论。\n',
      '</th',
      'ink>\n\n',
      '### 深度分析答复\n\n',
      '针对您关注的问题：“**',
      prompt,
      '**”，核心推演结论如下：\n\n',
      '1. **架构纯净性**：`@atengk/ai-chat-vue` 作为 L2 专业扩展层，严格遵循四层洋葱拓扑，仅依赖 L0 底座与 L1 无头状态机，通过纯原生 CSS 变量与具名插槽反转解耦具体 UI 库；\n',
      '2. **流式多路解复用**：内置的 `ReasoningDemuxer` 有限状态机支持在数据到达瞬间流式拆解 `<think>` 标签，正文输出时自动完成思考折叠并记录耗时；\n',
      '3. **高保真渲染流水线**：集成 `markdown-it`、`katex`、`prismjs` 与动态按需 `mermaid`，流式吐出无损排版；\n',
      '4. **企业级韧性**：全链路支持 AbortSignal 即时中断、代际竞态防护、销毁清理与断点重试。\n\n',
      '以上思考过程已为您自动折叠归档，随时可点击上方思考栏展开回溯或一键复制思考链路！',
    ];
  } else {
    chunks = [
      '收到您的提问：“',
      prompt,
      '”。\n\n',
      '作为 `@atengk/ai-chat-vue` 企业级基础设施套件，我已通过纯原生双模流式管道与您建立全双工长连接。\n',
      '本会话运行于离线端到端自验沙箱中，具备以下核心能力：\n',
      '1. 响应式无头状态机、并发代际竞态防护与生命周期受管清理；\n',
      '2. 原生 CSS Design Tokens 明暗双模跟随（零 Element Plus 物理硬依赖）；\n',
      '3. 实时打字机增量累加、平滑视口锚定与完整会话导出；\n',
      '4. 完整 KaTeX 数学公式、IDE 级 Prism 代码块与交互式 Mermaid 流程图；\n',
      '5. 支持主动中止 (Abort)、原位编辑合规校验与单点自愈重发。\n\n',
      '请随时在输入框中体验更多提问与交互！',
    ];
  }

  for (const chunk of chunks) {
    if (signal.aborted) {
      break;
    }
    await new Promise(resolve => setTimeout(resolve, delayMs));
    if (signal.aborted) {
      break;
    }
    onChunk(chunk);
  }
}
