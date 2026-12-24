<script setup lang="ts">
/**
 * sample-print-vue 展厅顶层应用框架。
 *
 * 采用粘性顶栏、持久化双态明暗主题、胶囊式场景导航与 KeepAlive 懒挂载视图，
 * 完整支持 Hash 双向同步与移动端窄屏响应式适配。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onMounted, onUnmounted, watch, type Component } from 'vue';
import SampleIcon, { type SampleIconName } from './components/SampleIcon.vue';
import DriverDebugView from './views/DriverDebugView.vue';
import StandardSheetsView from './views/StandardSheetsView.vue';
import PaginationView from './views/PaginationView.vue';
import BatchQueueView from './views/BatchQueueView.vue';
import LodopTerminalView from './views/LodopTerminalView.vue';

type SceneKey = 'drivers' | 'sheets' | 'pagination' | 'batch-queue' | 'lodop-terminal';

interface SceneMeta {
  key: SceneKey;
  label: string;
  shortLabel: string;
  icon: SampleIconName;
  component: Component;
}

const THEME_STORAGE_KEY = 'ateng-pr-theme';

const scenes: SceneMeta[] = [
  {
    key: 'drivers',
    label: '多驱动与样式保真',
    shortLabel: '驱动调试',
    icon: 'printer',
    component: DriverDebugView,
  },
  {
    key: 'sheets',
    label: '多规格纸张与预设',
    shortLabel: '纸张预设',
    icon: 'ruler',
    component: StandardSheetsView,
  },
  {
    key: 'pagination',
    label: '长单据动态分页',
    shortLabel: '动态分页',
    icon: 'layers',
    component: PaginationView,
  },
  {
    key: 'batch-queue',
    label: '批量并发队列调度',
    shortLabel: '批量队列',
    icon: 'queue',
    component: BatchQueueView,
  },
  {
    key: 'lodop-terminal',
    label: 'C-Lodop 硬件控制台',
    shortLabel: '硬件直连',
    icon: 'plug',
    component: LodopTerminalView,
  },
];

const resolveSceneFromLocation = (): SceneKey => {
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
  const path = window.location.pathname;
  if (rawHash === 'lodop-terminal' || rawHash === 'lodop' || path.includes('/lodop-terminal')) {
    return 'lodop-terminal';
  }
  if (rawHash === 'batch-queue' || rawHash === 'batch' || path.includes('/batch-queue')) {
    return 'batch-queue';
  }
  if (rawHash === 'pagination' || path.includes('/pagination')) {
    return 'pagination';
  }
  if (rawHash === 'sheets' || path.includes('/sheets')) {
    return 'sheets';
  }
  if (rawHash === 'drivers' || path.includes('/drivers')) {
    return 'drivers';
  }
  return 'lodop-terminal';
};

const activeTab = ref<SceneKey>('lodop-terminal');
const isDark = ref(false);

const activeComponent = computed<Component>(() => {
  return scenes.find(s => s.key === activeTab.value)?.component ?? LodopTerminalView;
});

const applyDarkClass = (dark: boolean): void => {
  isDark.value = dark;
  document.documentElement.classList.toggle('dark', dark);
};

const toggleDark = (): void => {
  const next = !isDark.value;
  applyDarkClass(next);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
  } catch {
    // 忽略受限存储环境异常
  }
};

const handleHashChange = (): void => {
  const next = resolveSceneFromLocation();
  if (activeTab.value !== next) {
    activeTab.value = next;
  }
};

const handleStorageChange = (event: StorageEvent): void => {
  if (event.key !== THEME_STORAGE_KEY) return;
  if (event.newValue === 'dark' || event.newValue === 'light') {
    applyDarkClass(event.newValue === 'dark');
  }
};

watch(activeTab, tab => {
  const expectedHash = `#/${tab}`;
  if (window.location.hash !== expectedHash) {
    window.location.hash = expectedHash;
  }
});

onMounted(() => {
  activeTab.value = resolveSceneFromLocation();
  const initialDark = document.documentElement.classList.contains('dark');
  isDark.value = initialDark;
  window.addEventListener('hashchange', handleHashChange);
  window.addEventListener('storage', handleStorageChange);
});

onUnmounted(() => {
  window.removeEventListener('hashchange', handleHashChange);
  window.removeEventListener('storage', handleStorageChange);
});
</script>

<template>
  <div class="sample-layout">
    <header class="sample-header">
      <div class="header-inner">
        <div class="header-brand">
          <div class="brand-mark" aria-hidden="true">
            <SampleIcon name="printer" :size="18" />
          </div>
          <div class="brand-copy">
            <div class="brand-title-row">
              <h1 class="header-title">@atengk/print-vue 展厅</h1>
              <span class="port-badge">Port 3014</span>
            </div>
            <p class="header-desc">企业级多驱动静默打印调度与精准单据排版自验展厅</p>
          </div>
        </div>

        <button
          type="button"
          class="theme-toggle"
          :aria-label="isDark ? '切换为明亮模式' : '切换为暗黑模式'"
          @click="toggleDark"
        >
          <SampleIcon :name="isDark ? 'sun' : 'moon'" :size="15" />
          <span>{{ isDark ? '明亮模式' : '暗黑模式' }}</span>
        </button>
      </div>

      <nav class="scene-nav" aria-label="打印展厅场景导航">
        <button
          v-for="scene in scenes"
          :key="scene.key"
          type="button"
          class="scene-pill"
          :class="{ 'is-active': activeTab === scene.key }"
          @click="activeTab = scene.key"
        >
          <SampleIcon :name="scene.icon" :size="14" />
          <span class="pill-full">{{ scene.label }}</span>
          <span class="pill-short">{{ scene.shortLabel }}</span>
        </button>
      </nav>
    </header>

    <main class="sample-main">
      <KeepAlive>
        <component :is="activeComponent" :key="activeTab" />
      </KeepAlive>
    </main>
  </div>
</template>

<style scoped>
.sample-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

.sample-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background-color: var(--el-bg-color-overlay);
  border-bottom: 1px solid var(--el-border-color-light);
  box-shadow: var(--el-box-shadow-lighter);
  padding: 12px 20px 10px;
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  max-width: 1480px;
  margin: 0 auto;
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand-mark {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  border: 1px solid var(--el-color-primary-light-7);
  flex-shrink: 0;
}

.brand-copy {
  min-width: 0;
}

.brand-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.header-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--el-text-color-primary);
  line-height: 1.2;
}

.port-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--el-color-success);
  background-color: var(--el-color-success-light-9);
  border: 1px solid var(--el-color-success-light-7);
  white-space: nowrap;
}

.header-desc {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--el-border-color);
  background-color: var(--el-fill-color-blank);
  color: var(--el-text-color-primary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.theme-toggle:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.scene-nav {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 1480px;
  margin: 10px auto 0;
  overflow-x: auto;
  scrollbar-width: thin;
  padding-bottom: 2px;
}

.scene-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--el-border-color-lighter);
  background-color: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.scene-pill:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
}

.scene-pill.is-active {
  background-color: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: var(--el-color-white);
}

.pill-short {
  display: none;
}

.sample-main {
  flex: 1;
  width: 100%;
  max-width: 1480px;
  margin: 0 auto;
  padding: 16px 20px 28px;
  box-sizing: border-box;
}

@media (max-width: 720px) {
  .sample-header {
    padding: 10px 12px 8px;
  }

  .header-title {
    font-size: 15px;
  }

  .header-desc {
    display: none;
  }

  .theme-toggle span {
    display: none;
  }

  .theme-toggle {
    padding: 0 9px;
  }

  .pill-full {
    display: none;
  }

  .pill-short {
    display: inline;
  }

  .sample-main {
    padding: 12px 10px 20px;
  }
}
</style>
