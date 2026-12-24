<script setup lang="ts">
/**
 * sample-spreadsheet-vue 展厅顶层统领应用。
 *
 * 组织四大分层业务交互场景看板，支持 URL Hash 记忆、明暗主题持久化及系统偏好热跟随。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, provide, onMounted, onUnmounted } from 'vue';
import FullWorkbookView from './views/FullWorkbookView.vue';
import CompactGridView from './views/CompactGridView.vue';
import ReadOnlyAuditView from './views/ReadOnlyAuditView.vue';
import ModalDialogView from './views/ModalDialogView.vue';

export type ScenarioTab = 'full' | 'compact' | 'readonly' | 'modal';

const THEME_STORAGE_KEY = 'ateng-ss-theme';

const tabs: Array<{ key: ScenarioTab; label: string; desc: string }> = [
  { key: 'full', label: '全功能工作簿', desc: '公式联动、多 Sheet、快照导出' },
  { key: 'compact', label: '紧凑行数据填报', desc: 'v-model:data 双向绑定、隐藏字段保全' },
  { key: 'readonly', label: '只读审计报表', desc: '禁用编辑、选区高亮、UTF-8 BOM CSV' },
  { key: 'modal', label: '脱壳模态弹窗', desc: 'Teleport 驱动、全屏切换、0x0 自愈' },
];

const activeTab = ref<ScenarioTab>('full');
const isDarkMode = ref(false);
let themeMediaQuery: MediaQueryList | null = null;

function applyTheme(dark: boolean): void {
  isDarkMode.value = dark;
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

function toggleDarkMode(): void {
  const nextDark = !isDarkMode.value;
  applyTheme(nextDark);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
  } catch {
    // 忽略受限存储环境
  }
}

function syncHashToTab(): void {
  const hash = window.location.hash.replace('#', '') as ScenarioTab;
  if (tabs.some(t => t.key === hash)) {
    activeTab.value = hash;
  }
}

function switchTab(tabKey: ScenarioTab): void {
  activeTab.value = tabKey;
  if (window.location.hash !== `#${tabKey}`) {
    window.location.hash = tabKey;
  }
}

function handleSystemThemeChange(event: MediaQueryListEvent): void {
  try {
    if (!localStorage.getItem(THEME_STORAGE_KEY)) {
      applyTheme(event.matches);
    }
  } catch {
    applyTheme(event.matches);
  }
}

provide('spreadsheetDemoTheme', {
  isDarkMode,
  toggleDarkMode,
});

onMounted(() => {
  syncHashToTab();
  window.addEventListener('hashchange', syncHashToTab);

  let savedTheme: string | null = null;
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    savedTheme = null;
  }

  if (typeof window.matchMedia === 'function') {
    themeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    applyTheme(savedTheme ? savedTheme === 'dark' : themeMediaQuery.matches);
    themeMediaQuery.addEventListener('change', handleSystemThemeChange);
  } else {
    applyTheme(savedTheme === 'dark');
  }
});

onUnmounted(() => {
  window.removeEventListener('hashchange', syncHashToTab);
  themeMediaQuery?.removeEventListener('change', handleSystemThemeChange);
  themeMediaQuery = null;
});
</script>

<template>
  <div class="sample-spreadsheet-app">
    <header class="app-header">
      <div class="header-left">
        <h1 class="app-title">@atengk/spreadsheet-vue</h1>
        <span class="app-subtitle">在线电子表格与批量填报自验展厅 (Port 3017)</span>
      </div>

      <div class="header-right">
        <button
          class="theme-toggle-btn"
          type="button"
          :aria-label="isDarkMode ? '切换为浅色模式' : '切换为暗黑模式'"
          @click="toggleDarkMode"
        >
          <svg
            v-if="isDarkMode"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
            />
          </svg>
          <svg
            v-else
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
          </svg>
          <span>{{ isDarkMode ? '浅色模式' : '暗黑模式' }}</span>
        </button>
      </div>
    </header>

    <nav class="scenario-tabs" aria-label="电子表格场景导航">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="tab-item"
        :class="{ 'tab-item--active': activeTab === tab.key }"
        :aria-current="activeTab === tab.key ? 'page' : undefined"
        type="button"
        @click="switchTab(tab.key)"
      >
        <span class="tab-label">{{ tab.label }}</span>
        <span class="tab-desc">{{ tab.desc }}</span>
      </button>
    </nav>

    <main class="scenario-content">
      <FullWorkbookView v-if="activeTab === 'full'" />
      <CompactGridView v-else-if="activeTab === 'compact'" />
      <ReadOnlyAuditView v-else-if="activeTab === 'readonly'" />
      <ModalDialogView v-else-if="activeTab === 'modal'" />
    </main>
  </div>
</template>

<style>
:root {
  color-scheme: light dark;
  --ss-demo-page-bg: #f5f7fa;
  --ss-demo-surface-bg: #ffffff;
  --ss-demo-surface-muted: #f8fafc;
  --ss-demo-border: #e4e7ed;
  --ss-demo-border-strong: #dcdfe6;
  --ss-demo-text: #1f2937;
  --ss-demo-text-secondary: #64748b;
  --ss-demo-primary: #2563eb;
  --ss-demo-primary-contrast: #ffffff;
  --ss-demo-success-bg: #ecfdf5;
  --ss-demo-success-text: #047857;
  --ss-demo-warn-bg: #fffbeb;
  --ss-demo-warn-text: #b45309;
  --ss-demo-console-bg: #111827;
  --ss-demo-console-border: #374151;
  --ss-demo-console-text: #e5e7eb;
}

html.dark {
  --ss-demo-page-bg: #0b1120;
  --ss-demo-surface-bg: #111827;
  --ss-demo-surface-muted: #1e293b;
  --ss-demo-border: #334155;
  --ss-demo-border-strong: #475569;
  --ss-demo-text: #f1f5f9;
  --ss-demo-text-secondary: #94a3b8;
  --ss-demo-primary: #3b82f6;
  --ss-demo-primary-contrast: #ffffff;
  --ss-demo-success-bg: rgba(16, 185, 129, 0.16);
  --ss-demo-success-text: #6ee7b7;
  --ss-demo-warn-bg: rgba(245, 158, 11, 0.16);
  --ss-demo-warn-text: #fcd34d;
  --ss-demo-console-bg: #020617;
  --ss-demo-console-border: #1e293b;
  --ss-demo-console-text: #cbd5e1;
}

body {
  margin: 0;
  padding: 0;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background-color: var(--ss-demo-page-bg);
  color: var(--ss-demo-text);
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

.at-demo-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid var(--ss-demo-border-strong);
  background-color: var(--ss-demo-surface-bg);
  color: var(--ss-demo-text);
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    background-color 0.2s ease;
}

.at-demo-btn:hover {
  border-color: var(--ss-demo-primary);
  color: var(--ss-demo-primary);
}

.at-demo-btn:focus-visible {
  outline: 2px solid var(--ss-demo-primary);
  outline-offset: 2px;
}

.at-demo-btn--primary {
  background-color: var(--ss-demo-primary);
  border-color: var(--ss-demo-primary);
  color: var(--ss-demo-primary-contrast);
}

.at-demo-btn--primary:hover {
  opacity: 0.92;
  color: var(--ss-demo-primary-contrast);
}

.at-demo-btn-text {
  background: transparent;
  border: none;
  color: var(--ss-demo-primary);
  cursor: pointer;
  font-size: 12px;
  white-space: nowrap;
}
</style>

<style scoped>
.sample-spreadsheet-app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 24px;
  background-color: var(--ss-demo-surface-bg);
  border-bottom: 1px solid var(--ss-demo-border);
}

.header-left {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
}

.app-title {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  color: var(--ss-demo-primary);
  line-height: 1.3;
}

.app-subtitle {
  font-size: 12.5px;
  color: var(--ss-demo-text-secondary);
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--ss-demo-border-strong);
  background-color: var(--ss-demo-surface-muted);
  cursor: pointer;
  font-size: 13px;
  color: var(--ss-demo-text);
  transition:
    border-color 0.2s ease,
    color 0.2s ease;
}

.theme-toggle-btn:hover {
  border-color: var(--ss-demo-primary);
  color: var(--ss-demo-primary);
}

.theme-toggle-btn:focus-visible {
  outline: 2px solid var(--ss-demo-primary);
  outline-offset: 2px;
}

.scenario-tabs {
  display: flex;
  gap: 10px;
  padding: 14px 24px 0;
  overflow-x: auto;
  max-width: 100%;
  box-sizing: border-box;
  scrollbar-width: thin;
}

.tab-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex-shrink: 0;
  text-align: left;
  padding: 11px 16px;
  background-color: var(--ss-demo-surface-bg);
  border: 1px solid var(--ss-demo-border);
  border-bottom: none;
  border-radius: 8px 8px 0 0;
  cursor: pointer;
  min-width: 176px;
  color: var(--ss-demo-text);
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease;
}

.tab-item:hover {
  border-color: var(--ss-demo-border-strong);
}

.tab-item:focus-visible {
  outline: 2px solid var(--ss-demo-primary);
  outline-offset: -2px;
}

.tab-item.tab-item--active {
  background-color: var(--ss-demo-primary);
  border-color: var(--ss-demo-primary);
  color: var(--ss-demo-primary-contrast);
}

.tab-label {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 3px;
  white-space: nowrap;
}

.tab-desc {
  font-size: 11.5px;
  color: var(--ss-demo-text-secondary);
  white-space: nowrap;
}

.tab-item.tab-item--active .tab-desc {
  color: rgba(255, 255, 255, 0.88);
}

.scenario-content {
  flex: 1;
  min-width: 0;
  padding: 16px 24px 28px;
}

@media (max-width: 640px) {
  .app-header {
    padding: 12px 12px;
  }

  .app-title {
    font-size: 16px;
  }

  .app-subtitle {
    font-size: 11.5px;
  }

  .scenario-tabs {
    padding: 10px 12px 0;
    gap: 8px;
  }

  .tab-item {
    min-width: 148px;
    padding: 9px 12px;
  }

  .scenario-content {
    padding: 12px 12px 24px;
  }
}
</style>
