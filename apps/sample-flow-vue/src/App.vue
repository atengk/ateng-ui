<script setup lang="ts">
/**
 * sample-flow-vue 自验展厅主应用入口。
 *
 * 1. 在 src/scenarios/ 下解耦为 8 大自洽业务场景看板；
 * 2. 顶层提供场景导航 Tab 栏（固定端口 3007 标识、L2 扩展层定位与亮/暗主题双源同步切换）；
 * 3. 动态组件切换确保前序 LogicFlow 实例通过 onUnmounted/onScopeDispose 确定性销毁；
 * 4. 支持 URL Query (?scenario=xxx) 双向同步与状态恢复。
 *
 * @author Ateng
 * @since 2026-11-05
 */

import { ref, computed, onMounted, onUnmounted, type Component } from 'vue';
import DesignerBasicScenario from './scenarios/DesignerBasicScenario.vue';
import PropertyPanelSlotScenario from './scenarios/PropertyPanelSlotScenario.vue';
import ViewerAuditScenario from './scenarios/ViewerAuditScenario.vue';
import VueNodeCustomScenario from './scenarios/VueNodeCustomScenario.vue';
import ValidatorLayoutScenario from './scenarios/ValidatorLayoutScenario.vue';
import BpmnAdapterScenario from './scenarios/BpmnAdapterScenario.vue';
import SnapshotWatermarkScenario from './scenarios/SnapshotWatermarkScenario.vue';
import RulesEngineDagScenario from './scenarios/RulesEngineDagScenario.vue';

interface ScenarioMeta {
  id: string;
  name: string;
  icon: string;
  component: Component;
}

const STORAGE_KEY = 'color-scheme';

const scenarios: ScenarioMeta[] = [
  { id: 'designer', name: '基础流程编排设计器', icon: '🎨', component: DesignerBasicScenario },
  { id: 'property', name: '属性抽屉与表单插槽', icon: '📝', component: PropertyPanelSlotScenario },
  { id: 'viewer', name: '运行态工单流转追踪', icon: '🔍', component: ViewerAuditScenario },
  { id: 'vue-node', name: 'Vue SFC 卡片物料扩展', icon: '⭐', component: VueNodeCustomScenario },
  {
    id: 'validator',
    name: '图论静态校验与 DAG 排版',
    icon: '🛡️',
    component: ValidatorLayoutScenario,
  },
  { id: 'bpmn', name: 'BPMN 2.0 协议双向转译', icon: '📄', component: BpmnAdapterScenario },
  {
    id: 'snapshot',
    name: '全景快照与防泄密水印',
    icon: '🖼️',
    component: SnapshotWatermarkScenario,
  },
  { id: 'rules', name: '低代码规则引擎 DAG 拓扑', icon: '⚙️', component: RulesEngineDagScenario },
];

const activeScenarioId = ref<string>('designer');
const isDark = ref<boolean>(false);
let mediaQuery: MediaQueryList | null = null;

const currentScenarioComponent = computed<Component>(() => {
  const item = scenarios.find(s => s.id === activeScenarioId.value);
  return item ? item.component : DesignerBasicScenario;
});

const getStoredScheme = (): 'dark' | 'light' | null => {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
};

const applyTheme = (mode: 'dark' | 'light', explicit: boolean): void => {
  isDark.value = mode === 'dark';
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.classList.toggle('light', mode === 'light');
  root.setAttribute('data-theme', mode);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', explicit ? mode : 'light dark');
  }
};

const handleToggleDark = (val: boolean | string | number): void => {
  const target: 'dark' | 'light' = val ? 'dark' : 'light';
  const prefersDark = Boolean(mediaQuery?.matches);
  const systemMode: 'dark' | 'light' = prefersDark ? 'dark' : 'light';
  try {
    if (target === systemMode) {
      window.localStorage.removeItem(STORAGE_KEY);
      applyTheme(target, false);
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, target);
  } catch {
    // 隐私模式忽略写入失败
  }
  applyTheme(target, true);
};

const handleSystemThemeChange = (event: MediaQueryListEvent): void => {
  if (getStoredScheme() !== null) return;
  applyTheme(event.matches ? 'dark' : 'light', false);
};

const handleStorageChange = (event: StorageEvent): void => {
  if (event.key !== STORAGE_KEY) return;
  if (event.newValue === 'dark' || event.newValue === 'light') {
    applyTheme(event.newValue, true);
  } else {
    applyTheme(mediaQuery?.matches ? 'dark' : 'light', false);
  }
};

const handleSelectScenario = (id: string) => {
  activeScenarioId.value = id;
  const url = new URL(window.location.href);
  url.searchParams.set('scenario', id);
  window.history.replaceState({}, '', url.toString());
};

onMounted(() => {
  const params = new URLSearchParams(window.location.search);
  const initial = params.get('scenario');
  if (initial && scenarios.some(s => s.id === initial)) {
    activeScenarioId.value = initial;
  }

  mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const stored = getStoredScheme();
  if (stored !== null) {
    applyTheme(stored, true);
  } else {
    applyTheme(mediaQuery?.matches ? 'dark' : 'light', false);
  }

  if (mediaQuery) {
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemThemeChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleSystemThemeChange);
    }
  }
  window.addEventListener('storage', handleStorageChange);
});

onUnmounted(() => {
  if (mediaQuery) {
    if (typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    } else if (typeof mediaQuery.removeListener === 'function') {
      mediaQuery.removeListener(handleSystemThemeChange);
    }
    mediaQuery = null;
  }
  window.removeEventListener('storage', handleStorageChange);
});
</script>

<template>
  <div class="sample-container">
    <header class="sample-header">
      <div class="header-top">
        <div class="header-left">
          <span class="badge">L2 专用能力扩展</span>
          <h1 class="title">@atengk/flow-vue 流程设计与流转展厅</h1>
          <span class="port-badge">固定端口: 3007</span>
        </div>

        <div class="header-right">
          <el-switch
            v-model="isDark"
            size="small"
            active-text="深色"
            inactive-text="浅色"
            aria-label="切换深浅主题"
            @change="handleToggleDark"
          />
        </div>
      </div>

      <nav class="scenario-nav" aria-label="8大场景导航">
        <button
          v-for="s in scenarios"
          :key="s.id"
          type="button"
          class="nav-tab"
          :class="{ 'nav-tab--active': activeScenarioId === s.id }"
          @click="handleSelectScenario(s.id)"
        >
          <span class="tab-icon">{{ s.icon }}</span>
          <span class="tab-name">{{ s.name }}</span>
        </button>
      </nav>
    </header>

    <main class="sample-content">
      <component :is="currentScenarioComponent" :key="activeScenarioId" />
    </main>
  </div>
</template>

<style>
:root {
  color-scheme: light dark;
  --sample-bg: #f8fafc;
  --sample-surface: #ffffff;
  --sample-surface-muted: #f8fafc;
  --sample-border: #e2e8f0;
  --sample-border-strong: #cbd5e1;
  --sample-text: #1e293b;
  --sample-text-strong: #0f172a;
  --sample-text-secondary: #475569;
  --sample-text-muted: #64748b;
  --sample-badge-bg: #e0e7ff;
  --sample-badge-text: #4338ca;
  --sample-port-bg: #f1f5f9;
  --sample-port-text: #475569;
  --sample-tab-hover-bg: #f1f5f9;
  --sample-tab-active-bg: #3b82f6;
  --sample-tab-active-hover: #2563eb;
  --sample-event-text: #2563eb;
  --sample-tip-blue-bg: #eff6ff;
  --sample-tip-blue-border: #bfdbfe;
  --sample-tip-blue-text: #1e40af;
  --sample-tip-green-bg: #f0fdf4;
  --sample-tip-green-border: #bbf7d0;
  --sample-tip-green-text: #166534;
  --sample-tip-purple-bg: #fdf4ff;
  --sample-tip-purple-border: #f5d0fe;
  --sample-tip-purple-text: #86198f;
  --sample-tip-orange-bg: #fff7ed;
  --sample-tip-orange-border: #fed7aa;
  --sample-tip-orange-text: #9a3412;
  --sample-error-bg: #fef2f2;
  --sample-error-border: #fecaca;
  --sample-error-text: #374151;
}

:root:has(> head > meta[name='color-scheme'][content='dark']) {
  color-scheme: dark;
}

:root:has(> head > meta[name='color-scheme'][content='light']) {
  color-scheme: light;
}

html.dark,
html[data-theme='dark'] {
  --sample-bg: #020617;
  --sample-surface: #0f172a;
  --sample-surface-muted: #1e293b;
  --sample-border: #334155;
  --sample-border-strong: #475569;
  --sample-text: #e2e8f0;
  --sample-text-strong: #f8fafc;
  --sample-text-secondary: #cbd5e1;
  --sample-text-muted: #94a3b8;
  --sample-badge-bg: rgba(99, 102, 241, 0.22);
  --sample-badge-text: #c7d2fe;
  --sample-port-bg: #1e293b;
  --sample-port-text: #cbd5e1;
  --sample-tab-hover-bg: #1e293b;
  --sample-tab-active-bg: #2563eb;
  --sample-tab-active-hover: #3b82f6;
  --sample-event-text: #93c5fd;
  --sample-tip-blue-bg: rgba(59, 130, 246, 0.14);
  --sample-tip-blue-border: rgba(59, 130, 246, 0.36);
  --sample-tip-blue-text: #bfdbfe;
  --sample-tip-green-bg: rgba(16, 185, 129, 0.14);
  --sample-tip-green-border: rgba(16, 185, 129, 0.36);
  --sample-tip-green-text: #a7f3d0;
  --sample-tip-purple-bg: rgba(192, 132, 252, 0.14);
  --sample-tip-purple-border: rgba(192, 132, 252, 0.36);
  --sample-tip-purple-text: #e9d5ff;
  --sample-tip-orange-bg: rgba(249, 115, 22, 0.14);
  --sample-tip-orange-border: rgba(249, 115, 22, 0.36);
  --sample-tip-orange-text: #fed7aa;
  --sample-error-bg: rgba(239, 68, 68, 0.14);
  --sample-error-border: rgba(239, 68, 68, 0.38);
  --sample-error-text: #fecaca;
}

html,
body {
  margin: 0;
  padding: 0;
  background-color: var(--sample-bg);
  color: var(--sample-text);
  overflow-x: hidden;
}
</style>

<style scoped>
.sample-container {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-height: 100vh;
  box-sizing: border-box;
  background-color: var(--sample-bg);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  padding: 10px 16px;
  gap: 10px;
  overflow: hidden;
}

.sample-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background-color: var(--sample-surface);
  border: 1px solid var(--sample-border);
  border-radius: 8px;
  padding: 8px 14px;
  flex-shrink: 0;
  min-width: 0;
}

.header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.badge {
  background-color: var(--sample-badge-bg);
  color: var(--sample-badge-text);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  white-space: nowrap;
}

.title {
  font-size: 15px;
  font-weight: 700;
  color: var(--sample-text-strong);
  margin: 0;
}

.port-badge {
  background-color: var(--sample-port-bg);
  color: var(--sample-port-text);
  border: 1px solid var(--sample-border-strong);
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  font-family: monospace;
  white-space: nowrap;
}

.scenario-nav {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 2px;
  min-width: 0;
}

.nav-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border-radius: 6px;
  border: 1px solid var(--sample-border);
  background-color: var(--sample-surface-muted);
  color: var(--sample-text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.nav-tab:hover {
  background-color: var(--sample-tab-hover-bg);
  color: var(--sample-text-strong);
  border-color: var(--sample-border-strong);
}

.nav-tab--active {
  background-color: var(--sample-tab-active-bg);
  color: #ffffff;
  border-color: var(--sample-tab-active-bg);
  font-weight: 600;
}

.nav-tab--active:hover {
  background-color: var(--sample-tab-active-hover);
  color: #ffffff;
}

.tab-icon {
  font-size: 13px;
}

.sample-content {
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}

@media (max-width: 1024px) {
  .sample-container {
    height: auto;
    min-height: 100dvh;
    padding: 8px 10px;
    overflow: visible;
  }

  .sample-content {
    overflow: visible;
  }
}
</style>
