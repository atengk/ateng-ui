<script setup lang="ts">
/**
 * sample-grid-layout-vue 展厅顶层应用框架。
 *
 * 采用粘性顶栏、持久化双态明暗主题、胶囊分段导航与 KeepAlive 懒挂载，
 * 避免多场景同时挂载引发 ECharts 零尺寸白屏与全局快捷键串扰。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, onMounted, onUnmounted, ref, type Component } from 'vue';
import SampleIcon, { type SampleIconName } from './components/SampleIcon.vue';
import BasicDashboard from './views/BasicDashboard.vue';
import PhysicsDashboard from './views/PhysicsDashboard.vue';
import ResponsiveDashboard from './views/ResponsiveDashboard.vue';
import PaletteDashboard from './views/PaletteDashboard.vue';
import CockpitDashboard from './views/CockpitDashboard.vue';
import GovernanceDashboard from './views/GovernanceDashboard.vue';
import ScaleReadonlyDashboard from './views/ScaleReadonlyDashboard.vue';

const THEME_STORAGE_KEY = 'ateng-gl-theme';

interface ScenarioTab {
  key: string;
  label: string;
  icon: SampleIconName;
  component: Component;
}

const tabs: ScenarioTab[] = [
  { key: 'basic', label: '基础栅格与 JSON', icon: 'grid', component: BasicDashboard },
  { key: 'physics', label: '排版物理与浮动', icon: 'layers', component: PhysicsDashboard },
  { key: 'responsive', label: '断点与参考线', icon: 'sliders', component: ResponsiveDashboard },
  { key: 'palette', label: '物料抽屉拖拽', icon: 'palette', component: PaletteDashboard },
  { key: 'cockpit', label: 'ECharts 驾驶舱', icon: 'chart', component: CockpitDashboard },
  { key: 'governance', label: '双模治理与容灾', icon: 'shield', component: GovernanceDashboard },
  {
    key: 'scale-readonly',
    label: '大屏缩放与只读端',
    icon: 'monitor',
    component: ScaleReadonlyDashboard,
  },
];

const activeKey = ref<string>('basic');
const isDark = ref<boolean>(
  typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
);

const activeTab = computed(() => tabs.find(t => t.key === activeKey.value) ?? tabs[0]!);

const applyTheme = (dark: boolean, persist = false): void => {
  isDark.value = dark;
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }
  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // 忽略无痕模式存储配额限制
    }
  }
};

const toggleDark = (): void => {
  applyTheme(!isDark.value, true);
};

let mediaQuery: MediaQueryList | null = null;

const handleMediaChange = (event: MediaQueryListEvent): void => {
  try {
    if (!localStorage.getItem(THEME_STORAGE_KEY)) {
      applyTheme(event.matches, false);
    }
  } catch {
    applyTheme(event.matches, false);
  }
};

const handleStorageChange = (event: StorageEvent): void => {
  if (event.key === THEME_STORAGE_KEY) {
    if (event.newValue === 'dark' || event.newValue === 'light') {
      applyTheme(event.newValue === 'dark', false);
    }
  }
};

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', handleMediaChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageChange);
  }
});

onUnmounted(() => {
  mediaQuery?.removeEventListener('change', handleMediaChange);
  mediaQuery = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', handleStorageChange);
  }
});
</script>

<template>
  <div class="sample-layout">
    <header class="sample-header">
      <div class="header-inner">
        <div class="header-brand">
          <div class="brand-mark" aria-hidden="true">
            <SampleIcon name="grid" :size="16" />
          </div>
          <div class="brand-text">
            <div class="brand-title-row">
              <h1 class="header-title">@atengk/grid-layout-vue</h1>
              <span class="port-badge">3013</span>
            </div>
            <p class="header-desc">动态拖拽网格、大屏等比缩放与零引擎只读端体验展厅</p>
          </div>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="theme-toggle-btn"
            :aria-label="isDark ? '切换为明亮模式' : '切换为暗黑模式'"
            :aria-pressed="isDark"
            @click="toggleDark"
          >
            <SampleIcon :name="isDark ? 'sun' : 'moon'" :size="15" />
            <span class="theme-toggle-label">{{ isDark ? '明亮' : '暗黑' }}</span>
          </button>
        </div>
      </div>

      <nav class="scenario-nav" aria-label="展厅场景切换">
        <div class="scenario-nav-track" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="scenario-pill"
            :class="{ 'is-active': activeKey === tab.key }"
            :aria-selected="activeKey === tab.key"
            @click="activeKey = tab.key"
          >
            <SampleIcon :name="tab.icon" :size="14" />
            <span>{{ tab.label }}</span>
          </button>
        </div>
      </nav>
    </header>

    <main class="sample-main">
      <div class="scenario-surface">
        <KeepAlive>
          <component :is="activeTab.component" :key="activeTab.key" />
        </KeepAlive>
      </div>
    </main>
  </div>
</template>

<style>
*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', 'PingFang SC',
    'Microsoft YaHei', Arial, sans-serif;
  background-color: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
  -webkit-font-smoothing: antialiased;
}
</style>

<style scoped>
.sample-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.sample-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background-color: color-mix(in srgb, var(--el-bg-color) 92%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--el-border-color-light);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 20px;
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background-color: var(--el-color-primary);
  color: var(--el-color-white);
}

.brand-text {
  min-width: 0;
}

.brand-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.header-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.port-badge {
  font-size: 11px;
  font-weight: 600;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  padding: 1px 6px;
  border-radius: 999px;
  flex-shrink: 0;
  color: var(--el-color-success);
  background-color: var(--el-color-success-light-9);
  border: 1px solid var(--el-color-success-light-7);
}

.header-desc {
  margin: 2px 0 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-actions {
  flex-shrink: 0;
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    background-color 0.2s ease;
}

.theme-toggle-btn:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
}

.theme-toggle-btn:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.scenario-nav {
  padding: 0 20px 10px;
}

.scenario-nav-track {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 2px;
}

.scenario-nav-track::-webkit-scrollbar {
  display: none;
}

.scenario-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
  background-color: transparent;
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.scenario-pill:hover {
  background-color: var(--el-fill-color-light);
  color: var(--el-text-color-primary);
}

.scenario-pill.is-active {
  background-color: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
}

.scenario-pill:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 1px;
}

.sample-main {
  flex: 1;
  padding: 16px 20px 24px;
  min-width: 0;
}

.scenario-surface {
  max-width: 1600px;
  margin: 0 auto;
  min-width: 0;
}

@media (max-width: 640px) {
  .header-inner {
    padding: 10px 12px;
  }

  .header-title {
    font-size: 14px;
  }

  .header-desc {
    display: none;
  }

  .theme-toggle-btn {
    padding: 0 8px;
  }

  .theme-toggle-label {
    display: none;
  }

  .scenario-nav {
    padding: 0 12px 8px;
  }

  .sample-main {
    padding: 12px;
  }
}
</style>
