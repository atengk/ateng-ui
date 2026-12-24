<script setup lang="ts">
/**
 * 多格式办公文档原生离线渲染与智能类型嗅探场景看板。
 *
 * 验证 Word (.docx)、Markdown (.md)、Excel (.xlsx)、PPT (.pptx)、PDF (.pdf)、
 * 矢量图片 (.svg) 以及无扩展名接口流二进制魔数智能嗅探渲染。
 *
 * @author Ateng
 * @since 2026-11-05
 */

import { ref, inject, computed, type ComputedRef } from 'vue';
import { AtengFileViewer } from '@atengk/file-viewer-vue';

const injectedTheme = inject<ComputedRef<'light' | 'dark'>>('sampleTheme');
const currentTheme = computed(() => injectedTheme?.value ?? 'light');

interface PresetItem {
  label: string;
  url: string;
  name: string;
  type: string;
}

const presets: PresetItem[] = [
  {
    label: 'Word 合同规范 (.docx)',
    url: '/sample.docx',
    name: '企业采购框架协议.docx',
    type: 'docx',
  },
  {
    label: 'Markdown 实践指南 (.md)',
    url: '/sample.md',
    name: '现代前端工业级架构实践指南.md',
    type: 'md',
  },
  {
    label: 'Excel 财务对账 (.xlsx)',
    url: '/sample.xlsx',
    name: '2026年第三季度集团财务对账明细.xlsx',
    type: 'xlsx',
  },
  {
    label: 'PPT 技术演进 (.pptx)',
    url: '/sample.pptx',
    name: '现代云原生微服务技术演进推演.pptx',
    type: 'pptx',
  },
  {
    label: 'PDF 规格说明书 (.pdf)',
    url: '/sample.pdf',
    name: '微服务全景技术规格说明书.pdf',
    type: 'pdf',
  },
  {
    label: 'SVG 电气布线图 (.svg)',
    url: '/sample.svg',
    name: '数据中心机房电气布线矢量图.svg',
    type: 'svg',
  },
  { label: '无后缀接口流 (魔数嗅探)', url: '/sample.docx', name: '未定名契约流', type: '' },
];

const currentUrl = ref<string>('/sample.docx');
const currentName = ref<string>('企业采购框架协议.docx');
const currentType = ref<string>('docx');
const selectedFile = ref<File | undefined>(undefined);
const lastEventMsg = ref<string>('就绪');

function selectPreset(item: PresetItem): void {
  selectedFile.value = undefined;
  currentUrl.value = item.url;
  currentName.value = item.name;
  currentType.value = item.type;
  lastEventMsg.value = `切换至预设: ${item.label}`;
}

function handleFileInput(e: Event): void {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files[0]) {
    const file = input.files[0];
    selectedFile.value = file;
    currentUrl.value = '';
    currentName.value = file.name;
    const dotIdx = file.name.lastIndexOf('.');
    currentType.value = dotIdx >= 0 ? file.name.slice(dotIdx + 1) : '';
    lastEventMsg.value = `已加载本地文件: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
  }
}

function handleLoad(payload: { fileName: string; fileType?: string }): void {
  lastEventMsg.value = `文档渲染成功: ${payload.fileName} [${payload.fileType || '自动嗅探'}]`;
}

function handleError(err: unknown): void {
  lastEventMsg.value = `文档解析异常: ${err instanceof Error ? err.message : String(err)}`;
}
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-toolbar">
      <div class="preset-buttons">
        <button
          v-for="item in presets"
          :key="item.label"
          type="button"
          class="ctrl-btn"
          :class="{
            'ctrl-btn--active':
              currentUrl === item.url && currentType === item.type && !selectedFile,
          }"
          @click="selectPreset(item)"
        >
          {{ item.label }}
        </button>
      </div>

      <div class="action-buttons">
        <label class="ctrl-btn ctrl-btn--upload">
          <span>📁 选择任意本地文件</span>
          <input type="file" style="display: none" @change="handleFileInput" />
        </label>
      </div>
    </div>

    <div class="status-strip">
      <span
        >当前文件: <strong>{{ currentName }}</strong></span
      >
      <span class="status-divider">|</span>
      <span
        >格式: <strong>{{ currentType.toUpperCase() || '无后缀魔数嗅探中' }}</strong></span
      >
      <span class="status-divider">|</span>
      <span
        >状态反馈: <em class="status-msg">{{ lastEventMsg }}</em></span
      >
    </div>

    <div class="viewer-container">
      <AtengFileViewer
        :url="currentUrl"
        :file="selectedFile"
        :file-name="currentName"
        :file-type="currentType"
        :theme="currentTheme"
        height="100%"
        @load="handleLoad"
        @error="handleError"
      />
    </div>
  </div>
</template>

<style scoped>
.scenario-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 10px;
}

.scenario-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.preset-buttons,
.action-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ctrl-btn {
  padding: 6px 14px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  border: 1px solid var(--fv-sample-border-strong);
  background-color: var(--fv-sample-surface);
  color: var(--fv-sample-text-secondary);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.ctrl-btn:hover {
  background-color: var(--fv-sample-hover-bg);
}

.ctrl-btn--active {
  background-color: var(--fv-sample-accent);
  border-color: var(--fv-sample-accent);
  color: #ffffff;
}

.ctrl-btn--active:hover {
  background-color: var(--fv-sample-accent-hover);
  border-color: var(--fv-sample-accent-hover);
}

.ctrl-btn--upload {
  background-color: var(--fv-sample-success-bg);
  border-color: var(--fv-sample-success-border);
  color: var(--fv-sample-success-text);
}

.ctrl-btn--upload:hover {
  opacity: 0.9;
}

.status-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  font-size: 12px;
  color: var(--fv-sample-text-muted);
  background-color: var(--fv-sample-surface);
  border: 1px solid var(--fv-sample-border);
  padding: 6px 14px;
  border-radius: 6px;
}

.status-divider {
  color: var(--fv-sample-border-strong);
}

.status-msg {
  color: var(--fv-sample-accent-text);
  font-style: normal;
  font-weight: 500;
}

.viewer-container {
  flex: 1;
  min-height: 460px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: var(--fv-sample-shadow);
  background-color: var(--fv-sample-surface);
}
</style>
