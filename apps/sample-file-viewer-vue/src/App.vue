<script setup lang="ts">
/**
 * sample-file-viewer-vue 自验展厅主应用入口。
 *
 * 遵循 documentation-specification.md 规范：
 * 1. 在 src/scenarios/ 下解耦为 8 大自洽业务场景看板；
 * 2. 顶层提供无截断的场景导航栏（端口 3004 标识、L2 定位与亮/暗主题切换）；
 * 3. 通过 .sample-app / .sample-app.dark-theme 级联 CSS 变量与 provide('sampleTheme') 驱动全展厅主题同步。
 *
 * @author Ateng
 * @since 2026-11-05
 */

import { ref, computed, provide, onMounted, onUnmounted, watch, type Component } from 'vue';
import OfficeDocumentScenario from './scenarios/OfficeDocumentScenario.vue';
import TableOfContentsScenario from './scenarios/TableOfContentsScenario.vue';
import DlpSecurityScenario from './scenarios/DlpSecurityScenario.vue';
import AssetStrategyScenario from './scenarios/AssetStrategyScenario.vue';
import SizeGuardScenario from './scenarios/SizeGuardScenario.vue';
import DiagnosticPasswordScenario from './scenarios/DiagnosticPasswordScenario.vue';
import ModalPreviewScenario from './scenarios/ModalPreviewScenario.vue';
import HeadlessStateScenario from './scenarios/HeadlessStateScenario.vue';

interface ScenarioMeta {
  id: string;
  name: string;
  icon: string;
  component: Component;
}

const scenarios: ScenarioMeta[] = [
  { id: 'office', name: '办公文档渲染与嗅探', icon: '📄', component: OfficeDocumentScenario },
  { id: 'toc', name: 'DOM 大纲与目录联动', icon: '📖', component: TableOfContentsScenario },
  { id: 'dlp', name: '四维 DLP 与防篡改水印', icon: '🛡️', component: DlpSecurityScenario },
  { id: 'asset', name: '三级资产寻址与预设插拔', icon: '🌐', component: AssetStrategyScenario },
  { id: 'sizeguard', name: '百兆内存护栏与进度', icon: '🛑', component: SizeGuardScenario },
  {
    id: 'diagnostic',
    name: '异常诊断与原地解密',
    icon: '🔍',
    component: DiagnosticPasswordScenario,
  },
  { id: 'modal', name: '多模态声明与命令式弹窗', icon: '🪟', component: ModalPreviewScenario },
  { id: 'headless', name: '无头状态机与状态记忆', icon: '⚡', component: HeadlessStateScenario },
];

const STORAGE_KEY = 'color-scheme';
const activeScenarioId = ref<string>('office');
const storedTheme = ref<'light' | 'dark' | null>(null);
const systemPrefersDark = ref<boolean>(false);

let mediaQuery: MediaQueryList | null = null;

function readInitialTheme(): 'light' | 'dark' | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === 'dark' || raw === 'light' ? raw : null;
  } catch {
    return null;
  }
}

const isDark = computed<boolean>(() => {
  if (storedTheme.value === 'dark') return true;
  if (storedTheme.value === 'light') return false;
  return systemPrefersDark.value;
});

const resolvedTheme = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'));
provide('sampleTheme', resolvedTheme);

function syncDocumentTheme(): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = storedTheme.value ?? 'light dark';
  }
  document.documentElement.classList.toggle('dark', isDark.value);
}

function toggleTheme(): void {
  const target: 'light' | 'dark' = isDark.value ? 'light' : 'dark';
  const matchesSystem = (target === 'dark') === systemPrefersDark.value;
  storedTheme.value = matchesSystem ? null : target;
  try {
    if (storedTheme.value) {
      localStorage.setItem(STORAGE_KEY, storedTheme.value);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // 忽略受限环境存储异常
  }
  syncDocumentTheme();
}

function handleMediaChange(event: MediaQueryListEvent): void {
  systemPrefersDark.value = event.matches;
}

function handleStorageSync(event: StorageEvent): void {
  if (event.key === STORAGE_KEY) {
    storedTheme.value =
      event.newValue === 'dark' || event.newValue === 'light' ? event.newValue : null;
  }
}

watch([storedTheme, systemPrefersDark], syncDocumentTheme);

onMounted(() => {
  storedTheme.value = readInitialTheme();
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    systemPrefersDark.value = mediaQuery.matches;
    mediaQuery.addEventListener('change', handleMediaChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageSync);
  }
  syncDocumentTheme();
});

onUnmounted(() => {
  if (mediaQuery) {
    mediaQuery.removeEventListener('change', handleMediaChange);
    mediaQuery = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', handleStorageSync);
  }
});

const currentScenarioComponent = computed<Component>(() => {
  const item = scenarios.find(s => s.id === activeScenarioId.value);
  return item ? item.component : OfficeDocumentScenario;
});
</script>

<template>
  <div class="sample-app" :class="{ 'dark-theme': isDark }">
    <header class="sample-header">
      <div class="header-top">
        <div class="header-left">
          <span class="badge">L2 专用能力扩展</span>
          <h1 class="title">@atengk/file-viewer-vue 场景展厅</h1>
          <span class="port-badge">端口: 3004</span>
        </div>

        <button
          type="button"
          class="theme-toggle-btn"
          :title="isDark ? '切换为浅色主题' : '切换为暗黑主题'"
          :aria-label="isDark ? '切换为浅色主题' : '切换为暗黑主题'"
          @click="toggleTheme"
        >
          <span aria-hidden="true">{{ isDark ? '☀️' : '🌙' }}</span>
          <span>{{ isDark ? '浅色' : '暗黑' }}</span>
        </button>
      </div>

      <nav class="scenario-nav" aria-label="8大场景导航">
        <button
          v-for="s in scenarios"
          :key="s.id"
          type="button"
          class="nav-tab"
          :class="{ 'nav-tab--active': activeScenarioId === s.id }"
          @click="activeScenarioId = s.id"
        >
          <span class="tab-icon" aria-hidden="true">{{ s.icon }}</span>
          <span class="tab-name">{{ s.name }}</span>
        </button>
      </nav>
    </header>

    <main class="sample-content">
      <KeepAlive>
        <component :is="currentScenarioComponent" />
      </KeepAlive>
    </main>
  </div>
</template>

<style>
html,
body {
  margin: 0;
  padding: 0;
  min-height: 100%;
}

:root {
  color-scheme: light dark;
}

:root:has(> head > meta[name='color-scheme'][content='dark']) {
  color-scheme: dark;
}

:root:has(> head > meta[name='color-scheme'][content='light']) {
  color-scheme: light;
}
</style>

<style scoped>
.sample-app {
  --fv-sample-bg: #f1f5f9;
  --fv-sample-surface: #ffffff;
  --fv-sample-surface-subtle: #f8fafc;
  --fv-sample-border: #e2e8f0;
  --fv-sample-border-strong: #cbd5e1;
  --fv-sample-text: #0f172a;
  --fv-sample-text-secondary: #334155;
  --fv-sample-text-muted: #64748b;
  --fv-sample-hover-bg: #e2e8f0;
  --fv-sample-accent: #2563eb;
  --fv-sample-accent-hover: #1d4ed8;
  --fv-sample-accent-soft: #eff6ff;
  --fv-sample-accent-border: #bfdbfe;
  --fv-sample-accent-text: #1d4ed8;
  --fv-sample-badge-bg: #e0e7ff;
  --fv-sample-badge-text: #4338ca;
  --fv-sample-success-bg: #ecfdf5;
  --fv-sample-success-border: #a7f3d0;
  --fv-sample-success-text: #059669;
  --fv-sample-danger-bg: #fef2f2;
  --fv-sample-danger-border: #fecaca;
  --fv-sample-danger-text: #dc2626;
  --fv-sample-warning-bg: #fffbeb;
  --fv-sample-warning-border: #fde68a;
  --fv-sample-warning-text: #b45309;
  --fv-sample-info-bg: #f0f9ff;
  --fv-sample-info-border: #bae6fd;
  --fv-sample-info-text: #0369a1;
  --fv-sample-purple-bg: #faf5ff;
  --fv-sample-purple-border: #e9d5ff;
  --fv-sample-purple-text: #7e22ce;
  --fv-sample-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);

  display: flex;
  flex-direction: column;
  height: 100dvh;
  box-sizing: border-box;
  background-color: var(--fv-sample-bg);
  color: var(--fv-sample-text);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  padding: 12px 16px;
  gap: 10px;
  overflow: hidden;
}

.sample-app.dark-theme {
  --fv-sample-bg: #0b1120;
  --fv-sample-surface: #1e293b;
  --fv-sample-surface-subtle: #0f172a;
  --fv-sample-border: #334155;
  --fv-sample-border-strong: #475569;
  --fv-sample-text: #f1f5f9;
  --fv-sample-text-secondary: #e2e8f0;
  --fv-sample-text-muted: #94a3b8;
  --fv-sample-hover-bg: #334155;
  --fv-sample-accent: #3b82f6;
  --fv-sample-accent-hover: #60a5fa;
  --fv-sample-accent-soft: rgba(59, 130, 246, 0.18);
  --fv-sample-accent-border: rgba(96, 165, 250, 0.4);
  --fv-sample-accent-text: #93c5fd;
  --fv-sample-badge-bg: rgba(99, 102, 241, 0.25);
  --fv-sample-badge-text: #c7d2fe;
  --fv-sample-success-bg: rgba(16, 185, 129, 0.16);
  --fv-sample-success-border: rgba(52, 211, 153, 0.4);
  --fv-sample-success-text: #6ee7b7;
  --fv-sample-danger-bg: rgba(220, 38, 38, 0.18);
  --fv-sample-danger-border: rgba(248, 113, 113, 0.4);
  --fv-sample-danger-text: #fca5a5;
  --fv-sample-warning-bg: rgba(217, 119, 6, 0.18);
  --fv-sample-warning-border: rgba(251, 191, 36, 0.4);
  --fv-sample-warning-text: #fcd34d;
  --fv-sample-info-bg: rgba(2, 132, 199, 0.2);
  --fv-sample-info-border: rgba(56, 189, 248, 0.4);
  --fv-sample-info-text: #7dd3fc;
  --fv-sample-purple-bg: rgba(124, 58, 237, 0.2);
  --fv-sample-purple-border: rgba(167, 139, 250, 0.4);
  --fv-sample-purple-text: #ddd6fe;
  --fv-sample-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}

.sample-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background-color: var(--fv-sample-surface);
  border: 1px solid var(--fv-sample-border);
  border-radius: 10px;
  padding: 10px 14px;
  flex-shrink: 0;
}

.header-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1;
}

.badge {
  background-color: var(--fv-sample-badge-bg);
  color: var(--fv-sample-badge-text);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  white-space: nowrap;
}

.title {
  font-size: 16px;
  font-weight: 700;
  color: var(--fv-sample-text);
  margin: 0;
}

.port-badge {
  background-color: var(--fv-sample-surface-subtle);
  color: var(--fv-sample-text-muted);
  border: 1px solid var(--fv-sample-border-strong);
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  font-family: monospace;
  white-space: nowrap;
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--fv-sample-border-strong);
  background-color: var(--fv-sample-surface-subtle);
  color: var(--fv-sample-text-secondary);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.theme-toggle-btn:hover {
  background-color: var(--fv-sample-hover-bg);
}

.scenario-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.nav-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  border: 1px solid var(--fv-sample-border);
  background-color: var(--fv-sample-surface-subtle);
  color: var(--fv-sample-text-secondary);
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.nav-tab:hover {
  background-color: var(--fv-sample-hover-bg);
  color: var(--fv-sample-text);
}

.nav-tab--active {
  background-color: var(--fv-sample-accent);
  border-color: var(--fv-sample-accent);
  color: #ffffff;
  font-weight: 600;
}

.nav-tab--active:hover {
  background-color: var(--fv-sample-accent-hover);
  border-color: var(--fv-sample-accent-hover);
  color: #ffffff;
}

.tab-icon {
  font-size: 13px;
}

.sample-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

@media (max-width: 768px) {
  .sample-app {
    padding: 8px;
    gap: 8px;
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }

  .sample-header {
    padding: 8px 10px;
  }

  .title {
    font-size: 14px;
  }

  .scenario-nav {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 2px;
  }

  .scenario-nav::-webkit-scrollbar {
    display: none;
  }

  .sample-content {
    min-height: 520px;
    overflow: visible;
  }

  .sample-content :deep(.scenario-panel) {
    height: auto;
    min-height: 100%;
  }

  .sample-content :deep(.viewer-container) {
    flex: none;
    height: 480px;
  }
}
</style>
