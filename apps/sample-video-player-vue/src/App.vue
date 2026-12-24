<script setup lang="ts">
/**
 * sample-video-player-vue 展厅主容器。
 *
 * @author Ateng
 * @since 2026-10-26
 */

import { onMounted, onUnmounted, ref } from 'vue';
import VodDemo from './components/VodDemo.vue';
import DeepVodDemo from './components/DeepVodDemo.vue';
import AuthSecurityDemo from './components/AuthSecurityDemo.vue';
import LiveDemo from './components/LiveDemo.vue';
import WatermarkDemo from './components/WatermarkDemo.vue';
import GridDemo from './components/GridDemo.vue';
import PtzDemo from './components/PtzDemo.vue';
import DanmakuSubtitleDemo from './components/DanmakuSubtitleDemo.vue';

const activeTab = ref<
  'vod' | 'deep-vod' | 'security' | 'live' | 'grid' | 'ptz' | 'watermark' | 'danmaku'
>('vod');

const tabs = [
  { id: 'vod', name: '标准富媒体点播 (VOD)' },
  { id: 'deep-vod', name: '点播深水区 (Seek/热键/打点/续播)' },
  { id: 'security', name: '企业鉴权与防线 (ADR-0004)' },
  { id: 'live', name: '流媒体低延迟直播 (HLS/FLV)' },
  { id: 'grid', name: '多路分屏监控矩阵 (1~16屏)' },
  { id: 'ptz', name: '安防云台控制 (PTZ)' },
  { id: 'watermark', name: '防录屏安全水印 (DLP)' },
  { id: 'danmaku', name: '弹幕系统与多字幕' },
] as const;

const isDark = ref(false);
let mediaQuery: MediaQueryList | null = null;

const applyTheme = (dark: boolean): void => {
  isDark.value = dark;
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.classList.toggle('light', !dark);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', dark ? 'dark' : 'light');
  }
};

const readStoredTheme = (): 'dark' | 'light' | null => {
  try {
    const val = localStorage.getItem('color-scheme');
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
};

const toggleTheme = (): void => {
  const next = !isDark.value;
  applyTheme(next);
  try {
    localStorage.setItem('color-scheme', next ? 'dark' : 'light');
  } catch {
    // 隐私模式写入失败时仅保留当次内存主题状态
  }
};

const handleStorage = (event: StorageEvent): void => {
  if (event.key !== 'color-scheme') {
    return;
  }
  if (event.newValue === 'dark' || event.newValue === 'light') {
    applyTheme(event.newValue === 'dark');
  } else {
    applyTheme(Boolean(mediaQuery?.matches));
  }
};

const handleSystemThemeChange = (event: MediaQueryListEvent): void => {
  if (readStoredTheme() === null) {
    applyTheme(event.matches);
  }
};

onMounted(() => {
  mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const saved = readStoredTheme();
  applyTheme(saved !== null ? saved === 'dark' : Boolean(mediaQuery?.matches));
  window.addEventListener('storage', handleStorage);
  mediaQuery?.addEventListener('change', handleSystemThemeChange);
});

onUnmounted(() => {
  window.removeEventListener('storage', handleStorage);
  mediaQuery?.removeEventListener('change', handleSystemThemeChange);
});
</script>

<template>
  <div class="sample-app">
    <!-- 展厅头部导航 -->
    <header class="sample-header">
      <div class="sample-header__left">
        <span class="sample-logo">🎬</span>
        <div class="sample-header__meta">
          <h1 class="sample-title">@atengk/video-player-vue</h1>
          <p class="sample-desc">面向现代 Web 应用与企业级安防物联网的工业级流媒体播放基础设施</p>
        </div>
      </div>
      <div class="sample-header__right">
        <div class="sample-header__tags">
          <span class="badge badge--primary">L2 专用能力扩展</span>
          <span class="badge badge--success">Vue 3.5+</span>
          <span class="badge badge--warning">零 Element Plus 依赖</span>
          <span class="badge badge--info">MIT 商业友好</span>
        </div>
        <button
          type="button"
          class="theme-toggle"
          :aria-label="isDark ? '切换为亮色模式' : '切换为暗色模式'"
          @click="toggleTheme"
        >
          {{ isDark ? '☀️ 亮色' : '🌙 暗色' }}
        </button>
      </div>
    </header>

    <!-- 导航 Tab -->
    <nav class="sample-tabs">
      <button
        v-for="t in tabs"
        :key="t.id"
        type="button"
        class="tab-btn"
        :class="{ 'tab-btn--active': activeTab === t.id }"
        @click="activeTab = t.id"
      >
        {{ t.name }}
      </button>
    </nav>

    <!-- 主体验展区 -->
    <main class="sample-content">
      <div v-if="activeTab === 'vod'">
        <VodDemo />
      </div>

      <div v-else-if="activeTab === 'deep-vod'">
        <DeepVodDemo />
      </div>

      <div v-else-if="activeTab === 'security'">
        <AuthSecurityDemo />
      </div>

      <div v-else-if="activeTab === 'live'">
        <LiveDemo />
      </div>

      <div v-else-if="activeTab === 'watermark'">
        <WatermarkDemo />
      </div>

      <div v-else-if="activeTab === 'grid'">
        <GridDemo />
      </div>

      <div v-else-if="activeTab === 'ptz'">
        <PtzDemo />
      </div>

      <div v-else-if="activeTab === 'danmaku'">
        <DanmakuSubtitleDemo />
      </div>
    </main>
  </div>
</template>

<style>
:root {
  --vp-bg: #f1f5f9;
  --vp-surface: #ffffff;
  --vp-surface-alt: #f8fafc;
  --vp-surface-hover: #f1f5f9;
  --vp-surface-muted: #e2e8f0;
  --vp-border: #e2e8f0;
  --vp-border-strong: #cbd5e1;
  --vp-text: #0f172a;
  --vp-text-body: #334155;
  --vp-text-secondary: #475569;
  --vp-text-muted: #64748b;
  --vp-danger-bg: #fffaf0;
  --vp-danger-border: #fecaca;
  --vp-warn-bg: #fffbeb;
  --vp-warn-border: #fef3c7;
  --vp-warn-text: #b45309;
  --vp-accent-soft: #eff6ff;
  --vp-accent-text: #0284c7;
  --vp-info-border: #bfdbfe;
  --vp-info-text: #1e3a8a;
  --vp-toggle-bg: #ecfdf5;
  --vp-toggle-border: #a7f3d0;
  --vp-toggle-color: #059669;
  --vp-toggle-off-bg: #fef2f2;
  --vp-toggle-off-border: #fecaca;
  --vp-toggle-off-color: #dc2626;
  --vp-danger-chip-bg: #fee2e2;
  --vp-danger-chip-color: #ef4444;
  --vp-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

html.dark,
html[data-theme='dark'] {
  color-scheme: dark;
  --vp-bg: #0b1120;
  --vp-surface: #111827;
  --vp-surface-alt: #1e293b;
  --vp-surface-hover: #273449;
  --vp-surface-muted: #1e293b;
  --vp-border: #334155;
  --vp-border-strong: #475569;
  --vp-text: #f1f5f9;
  --vp-text-body: #cbd5e1;
  --vp-text-secondary: #94a3b8;
  --vp-text-muted: #94a3b8;
  --vp-danger-bg: rgba(127, 29, 29, 0.25);
  --vp-danger-border: rgba(248, 113, 113, 0.45);
  --vp-warn-bg: rgba(120, 53, 15, 0.28);
  --vp-warn-border: rgba(251, 191, 36, 0.4);
  --vp-warn-text: #fcd34d;
  --vp-accent-soft: rgba(56, 189, 248, 0.16);
  --vp-accent-text: #38bdf8;
  --vp-info-border: rgba(56, 189, 248, 0.35);
  --vp-info-text: #bae6fd;
  --vp-toggle-bg: rgba(16, 185, 129, 0.16);
  --vp-toggle-border: rgba(52, 211, 153, 0.45);
  --vp-toggle-color: #6ee7b7;
  --vp-toggle-off-bg: rgba(239, 68, 68, 0.16);
  --vp-toggle-off-border: rgba(248, 113, 113, 0.45);
  --vp-toggle-off-color: #fca5a5;
  --vp-danger-chip-bg: rgba(239, 68, 68, 0.2);
  --vp-danger-chip-color: #fca5a5;
  --vp-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

html {
  background-color: var(--vp-bg);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  background-color: var(--vp-bg);
  color: var(--vp-text-body);
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

.sample-app {
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.sample-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  background-color: var(--vp-surface);
  border: 1px solid var(--vp-border);
  padding: 20px 24px;
  border-radius: 8px;
  box-shadow: var(--vp-shadow);
}

.sample-header__left {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.sample-header__meta {
  min-width: 0;
}

.sample-logo {
  font-size: 36px;
  flex-shrink: 0;
}

.sample-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--vp-text);
  word-break: break-word;
}

.sample-desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--vp-text-muted);
}

.sample-header__right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.sample-header__tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.theme-toggle {
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid var(--vp-border-strong);
  background-color: var(--vp-surface-alt);
  color: var(--vp-text);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.theme-toggle:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.badge {
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 4px;
  font-weight: 500;
}

.badge--primary {
  background-color: #e0f2fe;
  color: #0369a1;
}

.badge--success {
  background-color: #dcfce7;
  color: #15803d;
}

.badge--warning {
  background-color: #fef3c7;
  color: #b45309;
}

.badge--info {
  background-color: #f3e8ff;
  color: #7e22ce;
}

html.dark .badge--primary,
html[data-theme='dark'] .badge--primary {
  background-color: rgba(14, 165, 233, 0.2);
  color: #7dd3fc;
}

html.dark .badge--success,
html[data-theme='dark'] .badge--success {
  background-color: rgba(34, 197, 94, 0.2);
  color: #86efac;
}

html.dark .badge--warning,
html[data-theme='dark'] .badge--warning {
  background-color: rgba(245, 158, 11, 0.2);
  color: #fcd34d;
}

html.dark .badge--info,
html[data-theme='dark'] .badge--info {
  background-color: rgba(168, 85, 247, 0.2);
  color: #d8b4fe;
}

.sample-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-bottom: 4px;
}

.tab-btn {
  padding: 8px 16px;
  border: 1px solid var(--vp-border-strong);
  background-color: var(--vp-surface);
  border-radius: 6px;
  color: var(--vp-text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.tab-btn:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.tab-btn--active {
  background-color: #1890ff;
  border-color: #1890ff;
  color: #ffffff;
}

.tab-btn--active:hover {
  background-color: #40a9ff;
  color: #ffffff;
}

.sample-content {
  background-color: var(--vp-surface);
  border: 1px solid var(--vp-border);
  padding: 24px;
  border-radius: 8px;
  box-shadow: var(--vp-shadow);
  min-width: 0;
}

@media (max-width: 768px) {
  .sample-app {
    padding: 12px;
    gap: 12px;
  }

  .sample-header {
    padding: 14px 16px;
    gap: 12px;
  }

  .sample-logo {
    font-size: 28px;
  }

  .sample-title {
    font-size: 17px;
  }

  .sample-tabs {
    gap: 6px;
  }

  .tab-btn {
    padding: 6px 10px;
    font-size: 12px;
    white-space: normal;
    text-align: left;
  }

  .sample-content {
    padding: 12px;
  }
}
</style>
