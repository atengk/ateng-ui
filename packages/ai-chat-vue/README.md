# @atengk/ai-chat-vue 企业级 AI 智能体会话与 Artifacts 产物协同基础设施

> 面向现代 Web 应用与大语言模型交互的企业级 AI 智能体对话、深度思考链折叠、RAG 溯源与 Artifacts 产物协同响应式扩展基础设施，纯 Vue 3.5 原生驱动，归属于四层洋葱拓扑之 L2 专用能力/领域扩展层。

---

## 0. 特性与公共 API 全景速查矩阵

| API 标识                    | 类别       | 核心职责                                                                                                   | 关键 Props / 入参 / 返回值                                                                               | 对应章节                                         |
| :-------------------------- | :--------- | :--------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| `<AtengAiChat />`           | 表现组件   | 智能对话全功能统领容器，含智能滚动锚定、引导英雄区与条件插槽透传                                           | `messages`, `isStreaming`, `starterPrompts`, `slashCommands`, `beforeSend`, `showTimestamp`, `maxLength` | [第 8 章](#8-交互工程防护与多会话持久化大章)     |
| `<AtengChatMessage />`      | 表现组件   | 结构化单条消息气泡，集成思考链、工具/产物卡片、原生 `<dialog>` 图片灯箱与行内 RAG 角标联动                 | `message`, `isLast`, `isStreaming`, `speechEnabled`, `exportEnabled`, `showTimestamp`                    | [第 3 章](#3-流式多路解复用与思考链折叠大章)     |
| `<AtengChatInput />`        | 表现组件   | 现代双排复合输入器，含 IME 防走火、1~6 行自适应、斜杠指令按钮与防闪烁文件拖拽                              | `modelValue`, `minRows`, `maxRows`, `slashCommands`, `uploadHandler`, `maxLength`                        | [第 8 章](#8-交互工程防护与多会话持久化大章)     |
| `<AtengReasoningBlock />`   | 表现组件   | DeepSeek R1 深度思考链折叠卡片，支持脉冲指示点、实时跳表计时与一键复制                                     | `reasoning`, `title`, `collapsed`                                                                        | [第 3 章](#3-流式多路解复用与思考链折叠大章)     |
| `<AtengToolCallCard />`     | 表现组件   | MCP 工具调用全生命周期卡片，含执行耗时、入参/结果一键复制与 HITL 人机审批                                  | `toolCall`, `disabled`, `defaultExpanded`, `@approve`, `@reject`                                         | [第 6 章](#6-mcp-工具调用与人机协同审批大章)     |
| `<AtengArtifactCard />`     | 表现组件   | 消息流内紧凑产物胶囊卡片，显示语言、最新版本与版本总数                                                     | `artifact`, `active`, `@click`                                                                           | [第 7 章](#7-artifacts-产物侧边栏与版本比对大章) |
| `<AtengArtifactSidebar />`  | 表现组件   | 独立产物工作台侧边栏，内置纯 TS 行级 LCS Diff、HTML/Markdown 预览与 `#diff` 插槽反转                       | `visible`, `artifact`, `activeVersion`, `initialMode`, `width`, `#diff`                                  | [第 7 章](#7-artifacts-产物侧边栏与版本比对大章) |
| `<AtengMarkdownRenderer />` | 表现组件   | 高保真 Markdown 渲染器，集成 KaTeX、响应式表格、行内 RAG 角标、IDE 代码块与动态 Mermaid                    | `content`, `isStreaming`, `citationIndices`, `@citationBadgeClick`                                       | [第 4 章](#4-富文本渲染与动态图表大章)           |
| `<AtengCodeBlock />`        | 表现组件   | IDE 级语法高亮代码块，支持行号切换、自动折行、长代码折叠、单文件下载与一键复制                             | `code`, `language`, `filename`, `defaultLineNumbers`, `defaultWrap`                                      | [第 4 章](#4-富文本渲染与动态图表大章)           |
| `<AtengMermaidBlock />`     | 表现组件   | 动态懒加载 Mermaid 图表卡片，支持严格安全级、明暗主题自动跟随、源码切换、缩放与 SVG 导出                   | `code`, `isStreaming`, `theme`                                                                           | [第 4 章](#4-富文本渲染与动态图表大章)           |
| `<AtengMessageToolbar />`   | 表现组件   | 消息操作审计条（复制、重发、编辑、赞踩反馈、清洗后语音朗读、导出与外部点击关闭）                           | `message`, `isLast`, `isStreaming`, `speechEnabled`, `exportEnabled`                                     | [第 8 章](#8-交互工程防护与多会话持久化大章)     |
| `useAiChat()`               | 无头状态机 | AI 对话响应式状态机，含并发代际竞态防护、命名 SSE 分流、动态工具热插拔与整轮会话导出                       | `UseAiChatOptions` ➔ `UseAiChatReturn` (`registerTool`, `unregisterTool`, `exportConversation`)          | [第 3 章](#3-流式多路解复用与思考链折叠大章)     |
| `useAiChatSessions()`       | 无头状态机 | 多会话持久化状态机，支持增删改查、置顶排序（`pinSession`）与全文检索（`searchSessions`）                   | `UseAiChatSessionsOptions` ➔ `UseAiChatSessionsReturn`                                                   | [第 8 章](#8-交互工程防护与多会话持久化大章)     |
| `LocalStorageAdapter`       | 存储驱动   | LocalStorage 会话持久化驱动，提供配额溢出防崩溃与 SSR 内存安全降级                                         | `StorageAdapter` 接口实现                                                                                | [第 8 章](#8-交互工程防护与多会话持久化大章)     |
| `ReasoningDemuxer`          | 流式引擎   | FSM 状态机流式分离 `<think>` 思考过程与正文，兼容 `reasoning_content` 通道                                 | `feed(chunk)` ➔ `DemuxResult`                                                                            | [第 3 章](#3-流式多路解复用与思考链折叠大章)     |
| `ToolCallDemuxer`           | 流式引擎   | FSM 状态机流式抽离 `<tool_call>` 协议标签与结构化参数                                                      | `feed(chunk)` ➔ `ToolDemuxResult`                                                                        | [第 6 章](#6-mcp-工具调用与人机协同审批大章)     |
| `ArtifactDemuxer`           | 流式引擎   | FSM 状态机流式剥离 `<artifact>` / `<antArtifact>` 标签并维护不可变版本链                                   | `feed(chunk)` ➔ `ArtifactDemuxResult`                                                                    | [第 7 章](#7-artifacts-产物侧边栏与版本比对大章) |
| `RenderThrottler`           | 渲染节流器 | 基于 60fps RAF 与自适应字符缓冲队列的流式打字机，支持 `waitUntilIdle()` 确定性排空                         | `RenderThrottlerOptions`, `feed()`, `flushTypewriter()`, `waitUntilIdle()`                               | [第 5 章](#5-渲染节流与视口动态锚定大章)         |
| `MarkdownPipeline`          | 文本解析器 | 聚合 `markdown-it`、`katex`、外链安全增强、响应式表格包裹与行内 RAG 角标解析                               | `render(content, opts?)` / `parseChunks(content, opts?)`                                                 | [第 4 章](#4-富文本渲染与动态图表大章)           |
| `computeLineDiff` / 工具集  | 纯 TS 工具 | 零依赖行级 LCS 差异比对、TTS Markdown 文本清洗（`stripMarkdownForSpeech`）与耗时格式化（`formatDuration`） | `(original, modified)` ➔ `LineDiffResult`                                                                | [第 7 章](#7-artifacts-产物侧边栏与版本比对大章) |

---

## 1. 模块定位与 pnpm 坐标

`@atengk/ai-chat-vue` 位于 `ateng-ui` 四层洋葱拓扑之 **L2 专用能力/领域扩展层**。全包纯原生基于 Vue 3.5 构建，与 Element Plus 等具体 UI 库彻底解耦，所有样式通过 `--at-chat-*` CSS Design Tokens 隔离，可无缝嵌入任意中后台、微前端或暗黑主题宿主系统。

```bash
pnpm add @atengk/ai-chat-vue
```

### peerDependencies 依赖契约

```json
{
  "peerDependencies": {
    "vue": "^3.5.0",
    "mermaid": "^11.0.0 || ^12.0.0"
  },
  "peerDependenciesMeta": {
    "mermaid": {
      "optional": true
    }
  }
}
```

> **注意**：`mermaid` 为可选依赖（optional）。未安装 `mermaid` 时，运行时零冗余打包，代码块自动保持 Prism 高亮降级。

---

## 2. 核心架构与设计不变量

```mermaid
flowchart TD
    subgraph L2["@atengk/ai-chat-vue 领域扩展层"]
        CONTAINER["AtengAiChat (统领容器)"]
        HOOK["useAiChat (代际防竞态状态机)"]
        SESSIONS["useAiChatSessions (置顶/检索多会话总线)"]

        subgraph COMPONENTS["纯原生无 UI 依赖组件矩阵"]
            MSG["AtengChatMessage (行内角标/原生灯箱)"]
            REASON["AtengReasoningBlock (实时跳表/复制)"]
            TOOL["AtengToolCallCard (耗时/HITL 审批)"]
            ART["AtengArtifactSidebar (内置 LCS Diff/预览)"]
            INPUT["AtengChatInput (IME 守卫/双排输入器)"]
        end

        subgraph ENGINES["流式解复用与渲染引擎"]
            DEMUX["Reasoning / ToolCall / Artifact Demuxer"]
            SSE["SseEventRouter (命名 SSE 多路分流)"]
            THROTTLE["RenderThrottler (60fps RAF + 确定性排空)"]
            PIPELINE["MarkdownPipeline (KaTeX + Prism + Mermaid)"]
            DIFF["computeLineDiff (纯 TS 行级 LCS)"]
        end
    end

    subgraph L1_L0["底层基础设施 (单向洋葱拓扑)"]
        VUE["@atengk/vue (L1 无头状态机)"]
        CORE["@atengk/core (L0 流式底座)"]
    end

    CONTAINER --> HOOK
    HOOK --> SESSIONS
    HOOK --> ENGINES
    CONTAINER --> COMPONENTS
    L2 --> VUE
    L2 --> CORE
```

### 关键设计不变量

1. **L2 平台中立律（零 UI 框架硬依赖）**：子包内部严禁引入 `ElMessage`、`ElButton` 等外部组件库，明暗双模均由 `--at-chat-*` CSS 变量与原生语义元素驱动。
2. **并发代际竞态防护（Turn Sequence Guard）**：`useAiChat` 为每个流式回合分配单调递增序号，确保快速连发或主动 `abort()` 时，过期回合异步收尾绝不会污染活跃回合的 `isStreaming` 与工具调度链路。
3. **条件插槽按需透传**：容器与中间层组件全部采用 `useSlots()` 精确判断条件转发，未传入自定义插槽时 100% 保留默认渲染能力，杜绝空插槽遮蔽。
4. **全链路 DLP 合规守卫**：`beforeSend` 同时拦截 `sendMessage` 与 `editMessage`（以及引导卡片触发的发送），杜绝通过编辑历史消息绕过合规审查与脱敏策略。

---

## 3. 流式多路解复用与思考链折叠大章

### 3.1 思考链与流式状态机契约

```typescript
export interface ReasoningContent {
  /** 思考过程纯文本内容 */
  text: string;
  /** 是否仍在流式思考中 */
  isStreaming: boolean;
  /** 是否折叠（正文开始吐出时自动折叠） */
  collapsed: boolean;
  /** 累计思考耗时（毫秒） */
  elapsedMs?: number;
}

export interface DemuxResult {
  /** 当前增量解析出的思考分块 */
  reasoningChunk: string;
  /** 当前增量解析出的正文分块 */
  contentChunk: string;
  /** 思考状态机当前是否仍处于活跃思考中 */
  isThinking: boolean;
  /** 思考过程总耗时（毫秒） */
  elapsedMs: number;
}
```

### 3.2 深度推理折叠与会话导出实战示例

```vue
<script setup lang="ts">
import { AtengAiChat, useAiChat } from '@atengk/ai-chat-vue';

const { messages, isStreaming, sendMessage, abort, exportConversation } = useAiChat({
  streamHandler: async (_prompt, onChunk, signal) => {
    const chunks = [
      '<think>\n1. 拆解时间与空间复杂度边界...\n2. 对比工程落地权衡...\n</think>\n',
      '根据深度推导分析，快速排序平均时间复杂度为 $O(n \\log n)$，最坏情况下退化为 $O(n^2)$。',
    ];
    for (const chunk of chunks) {
      if (signal.aborted) break;
      await new Promise(r => setTimeout(r, 150));
      onChunk(chunk);
    }
  },
});

const copyAllAsMarkdown = async (): Promise<void> => {
  await navigator.clipboard.writeText(exportConversation('markdown'));
};
</script>

<template>
  <AtengAiChat
    :messages="messages"
    :is-streaming="isStreaming"
    :show-timestamp="true"
    height="520px"
    @send="content => sendMessage(content)"
    @stop="abort"
  />
</template>
```

### 3.3 状态机流转、实时跳表与自动折叠原理

`ReasoningDemuxer` 同时兼容 `<think>...</think>` 跨块标签流与 OpenAI / 命名 SSE 的独立 `reasoning` 通道：

1. **边界前缀缓冲**：当分块恰好在 `<th` 处截断时，尾部疑似前缀暂存至内部 `buffer`，待下一块到达后无损拼接，杜绝漏字或标签泄露；
2. **实时跳表与复制**：`<AtengReasoningBlock />` 在思考态启动 100ms 跳表定时器（卸载确定性清除）并展示呼吸脉冲点，正文输出瞬间自动折叠并保留随时展开与一键复制入口。

---

## 4. 富文本渲染与动态图表大章

### 4.1 富文本渲染管道契约

```typescript
export interface MarkdownRenderOptions {
  /** 允许转换为正文行内可点击角标的有效 RAG 引用序号集合 */
  citationIndices?: number[];
}

export interface MarkdownChunk {
  id: string;
  type: 'html' | 'code' | 'mermaid';
  html?: string;
  language?: string;
  code?: string;
}
```

### 4.2 KaTeX、IDE 代码块与暗黑自适应 Mermaid 实战示例

```vue
<script setup lang="ts">
import { AtengMarkdownRenderer } from '@atengk/ai-chat-vue';

const sampleMarkdown = `
### 数学排版与时序图联动

行内公式 $E=mc^2$ 与货币符号 $99 自动区分保护；块级高斯积分：

$$
\\int_{-\\infty}^{+\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

\`\`\`mermaid
sequenceDiagram
    Client->>Gateway: 携带 Bearer Token 请求
    Gateway-->>Client: 200 OK 响应
\`\`\`
`;
</script>

<template>
  <AtengMarkdownRenderer
    :content="sampleMarkdown"
    :citation-indices="[1, 2]"
    @citation-badge-click="idx => console.log('定位引用角标:', idx)"
  />
</template>
```

### 4.3 安全渲染、响应式表格与交互工具栏机制

- **外链安全与窄屏表格**：`MarkdownPipeline` 自动为 `http(s)://` 链接注入 `target="_blank" rel="noopener noreferrer"`，并将所有 GFM `<table>` 包裹在 `.at-ai-chat__table-wrap` 横向滚动容器内，确保 390px 移动端零溢出；
- **IDE 级代码块（`<AtengCodeBlock />`）**：集成 Prism.js 语法高亮，顶栏提供行号开关、自动折行、超过 18 行代码一键折叠、单文件下载与剪贴板复制；
- **安全暗黑自适应 Mermaid（`<AtengMermaidBlock />`）**：采用 `securityLevel: 'strict'`，内置 `renderSeq` 竞态防覆盖、`MutationObserver` 跟随 `html.dark` 自动切换 `'dark'`/`'default'` 主题，并提供图表/源码视图切换、缩放与 SVG 导出。

---

## 5. 渲染节流与视口动态锚定大章

### 5.1 节流引擎与确定性排空契约

```typescript
export interface RenderThrottlerOptions {
  /** 0 = 60fps RAF 批处理；>0 = 匀速打字机速率（ms/字符） */
  typewriterSpeed?: number;
  /** 文本刷新回调 */
  onUpdate: (fullText: string, delta: string) => void;
  /** 队列完全排空且上游流结束时回调 */
  onComplete?: () => void;
}
```

### 5.2 匀速打字机与「立即刷盘」实战示例

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AtengAiChat, useAiChat } from '@atengk/ai-chat-vue';

const typewriterSpeed = ref<number>(15);
const { messages, isStreaming, sendMessage, abort, flushTypewriter } = useAiChat({
  typewriterSpeed,
});
</script>

<template>
  <button v-if="isStreaming && typewriterSpeed > 0" type="button" @click="flushTypewriter">
    ⚡ 立即刷盘
  </button>
  <AtengAiChat
    :messages="messages"
    :is-streaming="isStreaming"
    height="540px"
    @send="c => sendMessage(c)"
    @stop="abort"
  />
</template>
```

### 5.3 确定性排空与无误判滚动锚定原理

1. **`waitUntilIdle()` 确定性收尾**：在 `typewriterSpeed > 0` 模式下，网络流结束时 `useAiChat` 等待 `throttler.waitUntilIdle()` 排空剩余字符后再置为 `completed` 并触发 `onFinish`，根除长文尾部截断与孤儿定时器；调用 `flushTypewriter()` 或 `abort()` 可瞬间放行；
2. **方向感知防误判滚动锚定**：消息视口移除了容易引发流式滞后误判的全局 `scroll-behavior: smooth`，自动贴底瞬间到位；仅用户主动点击悬浮「有新消息」胶囊时平滑滚动，且用户中途任何向上回翻动作均会立即释放锚定。

---

## 6. MCP 工具调用与人机协同审批大章

### 6.1 工具定义与动态热插拔契约

```typescript
export interface ToolDefinition {
  /** 工具全局唯一名称 */
  name: string;
  /** 工具功能描述 */
  description?: string;
  /** auto 自动执行；confirm 触发人机协同审批 (HITL) */
  mode?: 'auto' | 'confirm';
  /** 工具核心异步执行逻辑 */
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}
```

### 6.2 全双工审批与运行时动态注册实战示例

```vue
<script setup lang="ts">
import { AtengAiChat, useAiChat, type ToolDefinition } from '@atengk/ai-chat-vue';

const metricsTool: ToolDefinition = {
  name: 'query_cluster_metrics',
  mode: 'auto',
  execute: async args => ({ region: args.region, p99LatencyMs: 42 }),
};

const {
  messages,
  isStreaming,
  sendMessage,
  approveToolCall,
  rejectToolCall,
  registerTool,
  unregisterTool,
} = useAiChat({
  tools: [
    {
      name: 'drop_database_table',
      mode: 'confirm',
      execute: async args => ({ droppedTable: args.table, status: 'SUCCESS' }),
    },
  ],
});

// 运行时对称挂载 / 卸载工具
registerTool(metricsTool);
// unregisterTool('query_cluster_metrics');
</script>

<template>
  <AtengAiChat
    :messages="messages"
    :is-streaming="isStreaming"
    height="540px"
    @send="c => sendMessage(c)"
    @approve-tool="id => approveToolCall(id)"
    @reject-tool="(id, reason) => rejectToolCall(id, reason)"
  />
</template>
```

### 6.3 审批挂起、耗时追踪与持久化同步机制

- `mode: 'confirm'` 命中时流式挂起并渲染高对比度审批卡片；批准或拒批后自动记录 `finishedAt`、计算执行耗时（`formatDuration`）并调用 `syncStorage()` 持久化落盘；
- 卡片详情折叠区支持一键复制入参与结果 JSON，所有状态色完全由暗黑/浅色 CSS 变量驱动。

---

## 7. Artifacts 产物侧边栏与版本比对大章

### 7.1 产物载荷与纯 TS 行级 Diff 契约

```typescript
export interface ArtifactPayload {
  identifier: string;
  title: string;
  language: string;
  type?: 'code' | 'markdown' | 'html' | 'svg';
  versions: ArtifactVersion[];
}

export interface LineDiffResult {
  rows: LineDiffRow[];
  added: number;
  removed: number;
  unchanged: number;
}
```

### 7.2 内置 LCS Diff、多模预览与 Monaco 插槽反转实战示例

```vue
<script setup lang="ts">
import { AtengAiChat, AtengArtifactSidebar, useAiChat } from '@atengk/ai-chat-vue';
import { AtengCodeDiffEditor } from '@atengk/code-editor-vue';

const {
  messages,
  isStreaming,
  sendMessage,
  activeArtifact,
  activeArtifactVersion,
  isArtifactSidebarOpen,
  openArtifact,
} = useAiChat();
</script>

<template>
  <div class="workbench">
    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      height="580px"
      @send="c => sendMessage(c)"
      @open-artifact="art => openArtifact(art.identifier)"
    />

    <!-- 不传 #diff 插槽时自动启用内置纯 TS 行级 LCS Diff；传入 #diff 可无缝升级为 Monaco Diff -->
    <AtengArtifactSidebar
      v-if="isArtifactSidebarOpen"
      v-model:visible="isArtifactSidebarOpen"
      v-model:active-version="activeArtifactVersion"
      :artifact="activeArtifact"
      :width="540"
    >
      <template #diff="{ originalCode, modifiedCode, language }">
        <AtengCodeDiffEditor
          :original="originalCode"
          :modified="modifiedCode"
          :language="language === 'vue' ? 'html' : language"
          height="100%"
        />
      </template>
    </AtengArtifactSidebar>
  </div>
</template>
```

### 7.3 不可变版本链与零依赖内置 Diff / 预览机制

- **纯 TS 行级 LCS Diff**：内置 `computeLineDiff(original, modified)` 算法（首尾公共行裁剪 + 超大文本线性安全降级），开箱提供 `+N / -M` 变更统计、行号高亮与「仅看变更行」筛选；
- **多模安全预览**：`html`/`svg` 产物走 `sandbox="allow-scripts"` 独立 iframe 沙箱，`markdown` 产物直走内置 `<AtengMarkdownRenderer />` 高保真渲染，并支持 `Esc` 快捷关闭与宽泛后缀下载映射。

---

## 8. 交互工程防护与多会话持久化大章

### 8.1 多会话置顶检索与 DLP 合规拦截契约

```typescript
export interface SlashCommandContext {
  setText: (text: string) => void;
  submit: (text?: string) => void;
  close: () => void;
}

export type BeforeSendHook = (
  content: string,
  options?: SendMessageOptions,
) => boolean | BeforeSendResult | Promise<boolean | BeforeSendResult>;
```

### 8.2 多会话置顶检索、命名 SSE RAG 与 DLP 合规实战示例

```vue
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AtengAiChat,
  useAiChat,
  useAiChatSessions,
  LocalStorageAdapter,
  type BeforeSendHook,
} from '@atengk/ai-chat-vue';

const {
  sessions,
  currentSessionId,
  currentSession,
  pinSession,
  searchSessions,
  updateSessionMessages,
} = useAiChatSessions({
  storage: new LocalStorageAdapter({ prefix: 'my_app_chats:' }),
});

const keyword = ref('');
const filteredSessions = computed(() => searchSessions(keyword.value));

const beforeSend: BeforeSendHook = content => {
  if (content.includes('密码明文')) {
    return { allow: false, reason: '命中企业 DLP 涉密规则，已阻断发送' };
  }
  return true;
};

const { messages, isStreaming, sendMessage, editMessage } = useAiChat({
  initialMessages: currentSession.value?.messages ?? [],
  beforeSend,
  onBlocked: reason => console.warn(reason),
});

watch(
  messages,
  msgs => {
    if (currentSessionId.value) updateSessionMessages(currentSessionId.value, msgs);
  },
  { deep: true },
);
</script>

<template>
  <AtengAiChat
    :messages="messages"
    :is-streaming="isStreaming"
    :before-send="beforeSend"
    height="560px"
    @send="c => sendMessage(c)"
    @edit-message="(id, next) => editMessage(id, next)"
  />
</template>
```

### 8.3 IME 防走火、原生 `<dialog>` 灯箱与 RAG 溯源联动机制

1. **输入防线闭环**：IME 中文选词期硬拦截 Enter、防闪烁拖拽计数、`SlashCommandContext.submit(text)` 直发与斜杠菜单回删自动重弹；
2. **原生顶层图片灯箱**：点击消息气泡中的图片附件，通过 `<dialog closedby="any">` 与 `showModal()` 唤起顶层灯箱（自动惰化背景页、支持 `Esc` 与轻点遮罩关闭，内置 Safari 坐标回退）；
3. **行内 RAG 角标联动**：当消息携带 `citations` 时，正文 `[1]`/`[2]` 自动增强为可点击角标按钮，点击即展开来源列表、高亮对应卡片与相关度进度条并派发 `@citationClick`。

---

## 9. 生产环境避坑与生命周期/性能治理指南

### 9.1 确定性生命周期与资源回收

- `useAiChat` 在 `onScopeDispose` 时自动触发 `abort()`，释放 SSE 连接并销毁 `RenderThrottler`；
- `<AtengMermaidBlock />`、`<AtengReasoningBlock />`、`<AtengMessageToolbar />`、`<AtengArtifactSidebar />` 与 `<AtengChatInput />` 内的 `MutationObserver`、文档事件监听、定时器、语音合成句柄与临时 `URL.createObjectURL` 均在 `onUnmounted` 中 100% 清理。

### 9.2 内存真明文与 DLP 展示脱敏隔离

- 遵循 `ADR-0017` 数据安全契约，网络/表单层与展示态脱敏边界清晰，所有外发前合规检查与脱敏统一收敛于 `beforeSend` 钩子。

### 9.3 异步存储防乱序与配额降级

- `createStorageWriteQueue` 保证异步 Promise `StorageAdapter` 严格串行写入，防止并发落盘乱序覆写；`LocalStorageAdapter` 捕获 `QuotaExceededError` 与隐私沙箱异常后自动降级至内存 Map。

---

## 10. 完整 TypeScript 接口与 CSS Design Tokens 速查清单

### 10.1 核心类型与工具导出

- **领域实体**：`MessageRole`, `MessageStatus`, `ReasoningContent`, `ToolExecutionMode`, `ToolCallState`, `ToolDefinition`, `ToolCallPayload`, `ArtifactMode`, `ArtifactVersion`, `ArtifactPayload`, `ChatAttachment`, `StarterPrompt`, `MessageFeedback`, `CitationItem`, `RetrievedDocItem`, `ChatMessage`, `ChatSession`
- **交互与流式**：`SlashCommandContext`, `SlashCommand`, `BeforeSendResult`, `BeforeSendHook`, `GuardrailReplacedPayload`, `SseEventContext`, `SseEventHandler`, `SendMessageOptions`, `StorageAdapter`
- **Hooks 与组件契约**：`UseAiChatOptions`, `UseAiChatReturn`, `UseAiChatSessionsOptions`, `UseAiChatSessionsReturn`, `AtengAiChatProps`, `AtengAiChatEmits`, `AtengChatMessageProps`, `AtengChatMessageEmits`, `AtengChatInputProps`, `AtengChatInputEmits`, `AtengToolCallCardProps`, `AtengToolCallCardEmits`, `AtengArtifactCardProps`, `AtengArtifactCardEmits`, `AtengArtifactSidebarProps`, `AtengArtifactSidebarEmits`, `AtengMessageToolbarProps`, `AtengMessageToolbarEmits`
- **Diff 与解析**：`MarkdownChunk`, `MarkdownRenderOptions`, `LineDiffType`, `LineDiffRow`, `LineDiffResult`

### 10.2 CSS 变量 Design Tokens

| CSS 变量名                   | 浅色默认值                | 深色默认值                 | 作用说明                                               |
| :--------------------------- | :------------------------ | :------------------------- | :----------------------------------------------------- |
| `--at-chat-primary`          | `#2563eb`                 | `#3b82f6`                  | 核心主色与激活态边框/角标色                            |
| `--at-chat-primary-soft`     | `rgba(37, 99, 235, 0.09)` | `rgba(59, 130, 246, 0.15)` | 柔和主色底纹与聚焦光环                                 |
| `--at-chat-bg`               | `#ffffff`                 | `#14171f`                  | 容器主背景色                                           |
| `--at-chat-surface`          | `#f8fafc`                 | `#1b202b`                  | 气泡、输入卡与工具卡片表面色                           |
| `--at-chat-surface-elevated` | `#f1f5f9`                 | `#242b3a`                  | 次级抬升表面与标签底色                                 |
| `--at-chat-border`           | `#e2e8f0`                 | `#2c3547`                  | 全局边框与分割线颜色                                   |
| `--at-chat-text`             | `#0f172a`                 | `#f1f5f9`                  | 正文主文本颜色（含 `--at-chat-text-primary` 兼容别名） |
| `--at-chat-text-secondary`   | `#475569`                 | `#cbd5e1`                  | 次级正文与说明文案颜色                                 |
| `--at-chat-text-muted`       | `#64748b`                 | `#94a3b8`                  | 提示、占位与元信息文本颜色                             |
| `--at-chat-success`          | `#059669`                 | `#34d399`                  | 成功态图标、版本号与 Diff 新增色                       |
| `--at-chat-warning`          | `#d97706`                 | `#fbbf24`                  | HITL 审批提醒与字符临近上限警示色                      |
| `--at-chat-danger`           | `#dc2626`                 | `#f87171`                  | 异常态、停止按钮与 Diff 删除色                         |
