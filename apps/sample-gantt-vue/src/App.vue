<script setup lang="ts">
/**
 * sample-gantt-vue 展厅顶层统领应用。
 *
 * 组织四大分层业务交互场景看板，支持 URL Hash 记忆、宿主明暗主题持久化及系统偏好联动。
 *
 * @author Ateng
 * @since 2026-11-11
 */

import { ref, computed, onMounted, onBeforeUnmount, type Component } from 'vue';
import { GANTT_VUE_VERSION } from '@atengk/gantt-vue';
import SampleIcon from './components/SampleIcon.vue';
import AgileWbsScenario from './scenarios/AgileWbsScenario.vue';
import EngineeringBaselineScenario from './scenarios/EngineeringBaselineScenario.vue';
import ScaleControlScenario from './scenarios/ScaleControlScenario.vue';
import ModalExportScenario from './scenarios/ModalExportScenario.vue';

type ScenarioTab = 'agile' | 'baseline' | 'scale' | 'modal';

const THEME_STORAGE_KEY = 'ateng-gt-theme';

const tabs: Array<{
  key: ScenarioTab;
  label: string;
  desc: string;
  component: Component;
}> = [
  {
    key: 'agile',
    label: '敏捷研发 WBS 排程',
    desc: '树形折叠、FS/SS 依赖连线、里程碑、Tooltip 插槽',
    component: AgileWbsScenario,
  },
  {
    key: 'baseline',
    label: '工程排产与基线偏差',
    desc: '计划基线对比、工期延误标红、今天指示垂线',
    component: EngineeringBaselineScenario,
  },
  {
    key: 'scale',
    label: '多粒度缩放与控制',
    desc: '日/周/月/季/年切换、平滑定位、左右分栏宽度',
    component: ScaleControlScenario,
  },
  {
    key: 'modal',
    label: '脱壳模态弹窗与导出',
    desc: 'Teleport 全屏排程、0x0 自愈、Retina 高清导出',
    component: ModalExportScenario,
  },
];

const validTabKeys = new Set<string>(tabs.map(t => t.key));

const resolveInitialTab = (): ScenarioTab => {
  if (typeof window === 'undefined') return 'agile';
  const hash = window.location.hash.replace(/^#/, '');
  return validTabKeys.has(hash) ? (hash as ScenarioTab) : 'agile';
};

const activeTab = ref<ScenarioTab>(resolveInitialTab());
const isDarkMode = ref(false);

let mediaQuery: MediaQueryList | null = null;

const applyThemeToDocument = (dark: boolean): void => {
  const root = document.documentElement;
  if (dark) {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }
  isDarkMode.value = dark;
};

const readStoredTheme = (): 'dark' | 'light' | null => {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
};

const onMediaThemeChange = (event: MediaQueryListEvent): void => {
  if (readStoredTheme() === null) {
    applyThemeToDocument(event.matches);
  }
};

const onHashChange = (): void => {
  const hash = window.location.hash.replace(/^#/, '');
  if (validTabKeys.has(hash)) {
    activeTab.value = hash as ScenarioTab;
  }
};

const selectTab = (key: ScenarioTab): void => {
  activeTab.value = key;
  if (typeof window !== 'undefined' && window.location.hash !== `#${key}`) {
    window.history.replaceState(null, '', `#${key}`);
  }
};

const currentScenarioComponent = computed<Component>(() => {
  const target = tabs.find(t => t.key === activeTab.value);
  return target ? target.component : AgileWbsScenario;
});

/**
 * 切换并持久化宿主明暗模式。
 */
const toggleDarkMode = (): void => {
  const nextDark = !isDarkMode.value;
  applyThemeToDocument(nextDark);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
  } catch {
    // 忽略存储不可用场景
  }
};

onMounted(() => {
  const saved = readStoredTheme();
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialDark = saved ? saved === 'dark' : Boolean(prefersDark);
  applyThemeToDocument(initialDark);

  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener?.('change', onMediaThemeChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', onHashChange);
  }
});

onBeforeUnmount(() => {
  if (mediaQuery) {
    mediaQuery.removeEventListener?.('change', onMediaThemeChange);
    mediaQuery = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', onHashChange);
  }
});
</script>

<template>
  <div class="sample-gantt-app">
    <!-- 展厅全局顶栏 -->
    <header class="app-header">
      <div class="header-left">
        <h1 class="app-title">@atengk/gantt-vue</h1>
        <span class="app-subtitle">
          高性能甘特图与资源排程自验展厅 (Port 3018 / v{{ GANTT_VUE_VERSION }})
        </span>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="theme-toggle-btn"
          :aria-pressed="isDarkMode"
          @click="toggleDarkMode"
        >
          <SampleIcon :name="isDarkMode ? 'sun' : 'moon'" :size="15" />
          <span>{{ isDarkMode ? '切换明亮' : '切换暗黑' }}</span>
        </button>
      </div>
    </header>

    <!-- 场景切换导航（小屏横向滚动防竖排挤压） -->
    <nav class="scenario-nav" aria-label="场景切换导航">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="nav-tab-btn"
        :class="{ active: activeTab === tab.key }"
        :aria-current="activeTab === tab.key ? 'page' : undefined"
        @click="selectTab(tab.key)"
      >
        <span class="tab-label">{{ tab.label }}</span>
        <span class="tab-desc">{{ tab.desc }}</span>
      </button>
    </nav>

    <!-- 主展示区 -->
    <main class="app-main">
      <KeepAlive>
        <component :is="currentScenarioComponent" />
      </KeepAlive>
    </main>
  </div>
</template>

<style scoped>
.sample-gantt-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--at-gantt-bg, #ffffff);
  color: var(--at-gantt-text-color, #1f2937);
  box-sizing: border-box;
  font-family: var(--at-gantt-font-family);
}

.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px;
  background-color: var(--at-gantt-header-bg, #f9fafb);
  border-bottom: 1px solid var(--at-gantt-border-color, #e5e7eb);
}

.header-left {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  min-width: 0;
}

.app-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  white-space: nowrap;
}

.app-subtitle {
  font-size: 0.875rem;
  color: var(--at-gantt-text-muted, #6b7280);
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-size: 0.875rem;
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: 6px;
  border: 1px solid var(--at-gantt-border-color, #e5e7eb);
  background: var(--at-gantt-bg, #ffffff);
  color: var(--at-gantt-text-color, #1f2937);
  cursor: pointer;
}

.theme-toggle-btn:hover {
  background: var(--at-gantt-action-btn-hover-bg, rgba(0, 0, 0, 0.06));
}

.theme-toggle-btn:focus-visible,
.nav-tab-btn:focus-visible {
  outline: 2px solid var(--at-gantt-bar-color, #3b82f6);
  outline-offset: 2px;
}

.scenario-nav {
  display: flex;
  gap: 8px;
  padding: 12px 24px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  background: var(--at-gantt-header-bg, #f9fafb);
  border-bottom: 1px solid var(--at-gantt-border-color, #e5e7eb);
}

.nav-tab-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex-shrink: 0;
  padding: 8px 16px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  color: inherit;
  text-align: left;
  transition:
    border-color 0.12s ease,
    box-shadow 0.12s ease;
}

.nav-tab-btn:hover {
  background: var(--at-gantt-action-btn-hover-bg, rgba(0, 0, 0, 0.06));
}

.nav-tab-btn.active {
  background: var(--at-gantt-bg, #ffffff);
  border-color: var(--at-gantt-border-color, #e5e7eb);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.tab-label {
  font-weight: 600;
  font-size: 0.9375rem;
  white-space: nowrap;
}

.tab-desc {
  font-size: 0.75rem;
  color: var(--at-gantt-text-muted, #6b7280);
  margin-top: 2px;
  white-space: nowrap;
}

.app-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 20px 24px;
  min-width: 0;
}

@media (max-width: 768px) {
  .app-header {
    padding: 12px 14px;
  }

  .app-title {
    font-size: 1.0625rem;
  }

  .app-subtitle {
    font-size: 0.75rem;
  }

  .theme-toggle-btn {
    padding: 5px 10px;
    font-size: 0.8125rem;
  }

  .scenario-nav {
    padding: 8px 14px;
  }

  .nav-tab-btn {
    padding: 6px 12px;
  }

  .tab-desc {
    display: none;
  }

  .app-main {
    padding: 12px 14px;
  }
}
</style>
