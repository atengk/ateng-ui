<script setup lang="ts">
/**
 * sample-ai-chat-vue 自验展厅应用入口。
 *
 * 遵循 ADR-0039 与 docs/agents/documentation-specification.md 规范：
 * 1. 解耦为 9 大自洽业务场景看板；
 * 2. 顶层提供响应式胶囊场景导航（全量一屏可见，移动端 390px 零横向溢出）；
 * 3. 支持浅色/深色主题防闪烁持久化与跨标签页同步；
 * 4. 全真离线 Mock 驱动，零外部网络强依赖。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, onMounted, onUnmounted } from 'vue';
import BasicStreamScenario from './scenarios/BasicStreamScenario.vue';
import ReasoningStreamScenario from './scenarios/ReasoningStreamScenario.vue';
import RichRenderScenario from './scenarios/RichRenderScenario.vue';
import HighThroughputScenario from './scenarios/HighThroughputScenario.vue';
import ToolApprovalScenario from './scenarios/ToolApprovalScenario.vue';
import ArtifactDiffScenario from './scenarios/ArtifactDiffScenario.vue';
import MultiModalScenario from './scenarios/MultiModalScenario.vue';
import SessionManagementScenario from './scenarios/SessionManagementScenario.vue';
import RagCitationsScenario from './scenarios/RagCitationsScenario.vue';

interface ScenarioTab {
  id: string;
  index: string;
  icon: string;
  label: string;
  shortDesc: string;
}

const THEME_STORAGE_KEY = 'ateng-sample-theme';

const scenarios: ScenarioTab[] = [
  { id: 'basic', index: '01', icon: '💬', label: '基础流式', shortDesc: '打字机 / 编辑 / 导出' },
  { id: 'reasoning', index: '02', icon: '🧠', label: '深度思考', shortDesc: 'R1 思考链 / 计时' },
  {
    id: 'rich',
    index: '03',
    icon: '📐',
    label: '富文本图表',
    shortDesc: 'KaTeX / Prism / Mermaid',
  },
  {
    id: 'throughput',
    index: '04',
    icon: '⚡',
    label: '高频吞吐',
    shortDesc: 'RAF 节流 / 滚动锚定',
  },
  { id: 'hitl', index: '05', icon: '🛠️', label: '工具审批', shortDesc: 'MCP / HITL / 动态注册' },
  {
    id: 'artifacts',
    index: '06',
    icon: '📦',
    label: '产物工作台',
    shortDesc: '版本链 / LCS & Monaco Diff',
  },
  {
    id: 'multimodal',
    index: '07',
    icon: '🖼️',
    label: '多模态附件',
    shortDesc: '直粘 / 灯箱 / 10MB 护栏',
  },
  {
    id: 'session',
    index: '08',
    icon: '🗂️',
    label: '会话 DLP',
    shortDesc: '检索置顶 / 斜杠 / 合规',
  },
  { id: 'rag', index: '09', icon: '📚', label: 'RAG 溯源', shortDesc: '命名 SSE / 角标联动' },
];

const activeTab = ref<string>('basic');
const isDark = ref<boolean>(
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
);

const applyTheme = (dark: boolean, persist = true): void => {
  isDark.value = dark;
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // 忽略沙箱存储异常
    }
  }
};

const toggleTheme = (): void => {
  applyTheme(!isDark.value, true);
};

let mediaQuery: MediaQueryList | null = null;
const onMediaChange = (e: MediaQueryListEvent): void => {
  try {
    if (!localStorage.getItem(THEME_STORAGE_KEY)) {
      applyTheme(e.matches, false);
    }
  } catch {
    applyTheme(e.matches, false);
  }
};

const onStorageSync = (e: StorageEvent): void => {
  if (e.key === THEME_STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
    applyTheme(e.newValue === 'dark', false);
  }
};

onMounted(() => {
  if (typeof window !== 'undefined') {
    if (typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', onMediaChange);
    }
    window.addEventListener('storage', onStorageSync);
  }
});

onUnmounted(() => {
  if (mediaQuery) {
    mediaQuery.removeEventListener('change', onMediaChange);
    mediaQuery = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', onStorageSync);
  }
});
</script>

<template>
  <div class="sample-app" :class="{ dark: isDark }">
    <!-- 顶部品牌与主题控制栏 -->
    <header class="sample-header">
      <div class="header-inner">
        <div class="header-brand">
          <div class="brand-emblem" aria-hidden="true">✦</div>
          <div class="brand-copy">
            <h1 class="brand-title">@atengk/ai-chat-vue 体验展厅</h1>
            <div class="brand-badges">
              <span class="badge badge--layer">L2 扩展层 · 端口 3011</span>
              <span class="badge badge--mock">全真离线 Mock 驱动</span>
            </div>
          </div>
        </div>

        <div class="header-controls">
          <button
            type="button"
            class="theme-toggle-btn"
            :aria-pressed="isDark"
            :title="isDark ? '切换为浅色主题' : '切换为深色主题'"
            @click="toggleTheme"
          >
            <span class="theme-toggle-icon" aria-hidden="true">{{ isDark ? '☀️' : '🌙' }}</span>
            <span class="theme-toggle-label">{{ isDark ? '浅色模式' : '深色模式' }}</span>
          </button>
        </div>
      </div>
    </header>

    <!-- 9 大业务场景导航条 -->
    <nav class="scenario-nav-bar" aria-label="业务场景切换">
      <div class="scenario-nav-inner" role="tablist">
        <button
          v-for="item in scenarios"
          :key="item.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === item.id"
          class="scenario-pill"
          :class="{ 'is-active': activeTab === item.id }"
          :data-scenario="item.id"
          @click="activeTab = item.id"
        >
          <span class="pill-icon" aria-hidden="true">{{ item.icon }}</span>
          <span class="pill-text">
            <span class="pill-label">{{ item.index }} · {{ item.label }}</span>
            <span class="pill-desc">{{ item.shortDesc }}</span>
          </span>
        </button>
      </div>
    </nav>

    <!-- 主内容展示区 -->
    <main class="sample-main">
      <section v-show="activeTab === 'basic'" id="pane-basic" class="scenario-stage">
        <BasicStreamScenario />
      </section>
      <section v-show="activeTab === 'reasoning'" id="pane-reasoning" class="scenario-stage">
        <ReasoningStreamScenario />
      </section>
      <section v-show="activeTab === 'rich'" id="pane-rich" class="scenario-stage">
        <RichRenderScenario />
      </section>
      <section v-show="activeTab === 'throughput'" id="pane-throughput" class="scenario-stage">
        <HighThroughputScenario />
      </section>
      <section v-show="activeTab === 'hitl'" id="pane-hitl" class="scenario-stage">
        <ToolApprovalScenario />
      </section>
      <section v-show="activeTab === 'artifacts'" id="pane-artifacts" class="scenario-stage">
        <ArtifactDiffScenario />
      </section>
      <section v-show="activeTab === 'multimodal'" id="pane-multimodal" class="scenario-stage">
        <MultiModalScenario />
      </section>
      <section v-show="activeTab === 'session'" id="pane-session" class="scenario-stage">
        <SessionManagementScenario />
      </section>
      <section v-show="activeTab === 'rag'" id="pane-rag" class="scenario-stage">
        <RagCitationsScenario />
      </section>
    </main>
  </div>
</template>

<style>
html,
body {
  margin: 0;
  padding: 0;
  background-color: #f4f7fb;
  color: #0f172a;
}

html.dark,
html.dark body {
  background-color: #0e1117;
  color: #f1f5f9;
}
</style>

<style scoped>
.sample-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--sample-page-bg, #f4f7fb);
  color: var(--at-chat-text, #0f172a);
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei',
    sans-serif;
}

.sample-app.dark {
  --sample-page-bg: #0e1117;
  --sample-card-bg: #14171f;
  --sample-card-subtle: #1b202b;
  --sample-border: #2c3547;
}

.sample-app:not(.dark) {
  --sample-page-bg: #f4f7fb;
  --sample-card-bg: #ffffff;
  --sample-card-subtle: #f8fafc;
  --sample-border: #e2e8f0;
}

.sample-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--sample-card-bg);
  border-bottom: 1px solid var(--sample-border);
  backdrop-filter: blur(10px);
}

.header-inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 12px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand-emblem {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: linear-gradient(135deg, #2563eb 0%, #4f46e5 100%);
  color: #ffffff;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28);
}

.brand-copy {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}

.brand-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.brand-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.badge {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 9999px;
  white-space: nowrap;
}

.badge--layer {
  background-color: var(--at-chat-primary-soft);
  color: var(--at-chat-primary);
  border: 1px solid var(--at-chat-primary-border);
}

.badge--mock {
  background-color: var(--at-chat-success-bg);
  color: var(--at-chat-success);
  border: 1px solid var(--at-chat-success-border);
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 9999px;
  border: 1px solid var(--sample-border);
  background-color: var(--sample-card-subtle);
  color: var(--at-chat-text);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;
}

.theme-toggle-btn:hover {
  border-color: var(--at-chat-primary);
  color: var(--at-chat-primary);
  background-color: var(--at-chat-primary-soft);
}

.scenario-nav-bar {
  background-color: var(--sample-card-bg);
  border-bottom: 1px solid var(--sample-border);
}

.scenario-nav-inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 10px 20px;
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  gap: 8px;
}

.scenario-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--sample-border);
  background-color: var(--sample-card-subtle);
  color: var(--at-chat-text-secondary);
  cursor: pointer;
  text-align: left;
  min-width: 0;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.14s ease;
}

.scenario-pill:hover {
  border-color: var(--at-chat-primary-border);
  color: var(--at-chat-text);
  transform: translateY(-1px);
}

.scenario-pill.is-active {
  border-color: var(--at-chat-primary);
  background-color: var(--at-chat-primary-soft);
  color: var(--at-chat-primary);
  box-shadow: 0 2px 10px rgba(37, 99, 235, 0.12);
}

.pill-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.pill-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.pill-label {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pill-desc {
  font-size: 10.5px;
  color: var(--at-chat-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.scenario-pill.is-active .pill-desc {
  color: var(--at-chat-primary);
  opacity: 0.85;
}

.sample-main {
  flex: 1;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  padding: 18px 20px 28px;
  box-sizing: border-box;
}

.scenario-stage {
  width: 100%;
  min-width: 0;
}

@media (max-width: 1200px) {
  .scenario-nav-inner {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .header-inner {
    padding: 9px 12px;
    flex-wrap: nowrap;
  }

  .brand-emblem {
    width: 30px;
    height: 30px;
    font-size: 15px;
  }

  .brand-title {
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .brand-badges {
    display: none;
  }

  .theme-toggle-btn {
    padding: 5px 10px;
  }

  .scenario-nav-inner {
    display: flex;
    overflow-x: auto;
    padding: 8px 12px;
    gap: 8px;
    scrollbar-width: thin;
  }

  .scenario-pill {
    flex: 0 0 auto;
    padding: 7px 11px;
  }

  .pill-desc {
    display: none;
  }

  .sample-main {
    padding: 12px 10px 20px;
  }
}
</style>
