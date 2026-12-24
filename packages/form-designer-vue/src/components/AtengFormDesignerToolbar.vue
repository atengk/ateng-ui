<script setup lang="ts">
/**
 * AtengFormDesignerToolbar 设计器顶部操作工具栏。
 *
 * 提供线性 SVG 图标、视口切换、撤销重做、防误触二次清空确认（含卸载定时器清理）、
 * Schema 导入、代码导出、全屏沉浸与实时预览切换，并兼容移动端自适应换行。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, onUnmounted } from 'vue';
import type { ViewportType } from '../types';
import AtIcon from './AtIcon.vue';

interface Props {
  viewport?: ViewportType;
  canUndo?: boolean;
  canRedo?: boolean;
  isPreviewMode?: boolean;
  isFullscreen?: boolean;
}

withDefaults(defineProps<Props>(), {
  viewport: 'pc',
  canUndo: false,
  canRedo: false,
  isPreviewMode: false,
  isFullscreen: false,
});

const emit = defineEmits<{
  'set-viewport': [viewport: ViewportType];
  undo: [];
  redo: [];
  clear: [];
  'import-schema': [];
  'toggle-preview': [];
  'toggle-fullscreen': [];
  'open-code': [];
}>();

const isConfirmingClear = ref<boolean>(false);
let clearTimer: ReturnType<typeof setTimeout> | null = null;

const clearConfirmTimer = (): void => {
  if (clearTimer !== null) {
    clearTimeout(clearTimer);
    clearTimer = null;
  }
};

const handleClearClick = (): void => {
  if (isConfirmingClear.value) {
    clearConfirmTimer();
    isConfirmingClear.value = false;
    emit('clear');
  } else {
    isConfirmingClear.value = true;
    clearConfirmTimer();
    clearTimer = setTimeout(() => {
      isConfirmingClear.value = false;
      clearTimer = null;
    }, 3000);
  }
};

onUnmounted(() => {
  clearConfirmTimer();
});
</script>

<template>
  <header class="at-designer-toolbar">
    <div class="at-designer-toolbar__left">
      <span class="at-designer-toolbar__brand">
        <AtIcon class="at-tb-icon is-brand" name="logo" />
        <span class="at-designer-toolbar__title">表单设计器</span>
      </span>

      <div class="at-designer-viewport-switch" role="group" aria-label="画布视口切换">
        <button
          type="button"
          class="at-designer-tool-btn is-seg"
          :class="{ 'is-active': viewport === 'pc' }"
          :aria-pressed="viewport === 'pc'"
          title="PC 宽屏 (100%)"
          @click="emit('set-viewport', 'pc')"
        >
          <AtIcon class="at-tb-icon" name="pc" />
          <span>PC</span>
        </button>
        <button
          type="button"
          class="at-designer-tool-btn is-seg"
          :class="{ 'is-active': viewport === 'pad' }"
          :aria-pressed="viewport === 'pad'"
          title="平板视口 (768px)"
          @click="emit('set-viewport', 'pad')"
        >
          <AtIcon class="at-tb-icon" name="pad" />
          <span>Pad</span>
        </button>
        <button
          type="button"
          class="at-designer-tool-btn is-seg"
          :class="{ 'is-active': viewport === 'mobile' }"
          :aria-pressed="viewport === 'mobile'"
          title="手机壳仿真 (375px 单列)"
          @click="emit('set-viewport', 'mobile')"
        >
          <AtIcon class="at-tb-icon" name="mobile" />
          <span>Mobile</span>
        </button>
      </div>
    </div>

    <div class="at-designer-toolbar__right">
      <div class="at-tb-group">
        <button
          type="button"
          class="at-designer-tool-btn"
          :disabled="!canUndo"
          title="撤销变更 (Ctrl+Z)"
          aria-label="撤销"
          @click="emit('undo')"
        >
          <AtIcon class="at-tb-icon" name="undo" />
          <span class="at-tb-label">撤销</span>
        </button>
        <button
          type="button"
          class="at-designer-tool-btn"
          :disabled="!canRedo"
          title="重做变更 (Ctrl+Y / Ctrl+Shift+Z)"
          aria-label="重做"
          @click="emit('redo')"
        >
          <AtIcon class="at-tb-icon" name="redo" />
          <span class="at-tb-label">重做</span>
        </button>
      </div>

      <button
        type="button"
        class="at-designer-tool-btn"
        :class="{ 'is-danger-confirm': isConfirmingClear }"
        :title="isConfirmingClear ? '再次点击以确认清空' : '清空当前画布'"
        @click="handleClearClick"
      >
        <AtIcon class="at-tb-icon" :name="isConfirmingClear ? 'warning' : 'trash'" />
        <span class="at-tb-label">{{ isConfirmingClear ? '确认清空？' : '清空' }}</span>
      </button>

      <button
        type="button"
        class="at-designer-tool-btn"
        title="导入 AST Schema 或 Draft-07 JSON Schema"
        @click="emit('import-schema')"
      >
        <AtIcon class="at-tb-icon" name="upload" />
        <span class="at-tb-label">导入</span>
      </button>

      <button
        type="button"
        class="at-designer-tool-btn"
        title="导出 Vue 3 SFC / AST JSON / Draft-07 Schema / Mock 数据"
        @click="emit('open-code')"
      >
        <AtIcon class="at-tb-icon" name="code" />
        <span class="at-tb-label">代码</span>
      </button>

      <button
        type="button"
        class="at-designer-tool-btn"
        :class="{ 'is-active': isFullscreen }"
        :title="isFullscreen ? '退出全屏' : '切换全屏沉浸模式'"
        @click="emit('toggle-fullscreen')"
      >
        <AtIcon class="at-tb-icon" :name="isFullscreen ? 'exitFullscreen' : 'fullscreen'" />
        <span class="at-tb-label">{{ isFullscreen ? '退出' : '全屏' }}</span>
      </button>

      <button type="button" class="at-designer-tool-btn is-primary" @click="emit('toggle-preview')">
        <AtIcon class="at-tb-icon" :name="isPreviewMode ? 'edit' : 'eye'" />
        <span>{{ isPreviewMode ? '返回设计' : '实时预览' }}</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.at-designer-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 8px 14px;
  background: var(--at-form-bg-color, #ffffff);
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-designer-toolbar__left,
.at-designer-toolbar__right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.at-designer-toolbar__brand {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 6px;
  white-space: nowrap;
}

.at-designer-toolbar__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.at-tb-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.at-tb-icon.is-brand {
  width: 16px;
  height: 16px;
  color: var(--at-form-primary-color, #3b82f6);
}

.at-designer-viewport-switch,
.at-tb-group {
  display: inline-flex;
  align-items: center;
  background: var(--at-form-fill-subtle, #f1f5f9);
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-designer-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--at-form-label-color, #334155);
  cursor: pointer;
  transition: all 0.16s ease;
}

.at-designer-tool-btn.is-seg {
  height: 24px;
  padding: 0 8px;
}

.at-designer-tool-btn:hover:not(:disabled) {
  background: var(--at-form-fill-subtle, #f1f5f9);
  color: var(--at-form-text-color, #0f172a);
}

.at-designer-tool-btn.is-active {
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-primary-color, #3b82f6);
  box-shadow: var(--at-form-shadow-sm, 0 1px 2px rgba(15, 23, 42, 0.08));
}

.at-designer-tool-btn.is-danger-confirm {
  background: var(--at-form-danger-soft-bg, #fef2f2);
  border-color: var(--at-form-danger-soft-border, #fecaca);
  color: var(--at-form-danger-color, #dc2626);
  font-weight: 600;
}

.at-designer-tool-btn.is-primary {
  background: var(--at-form-primary-color, #3b82f6);
  color: #ffffff;
}

.at-designer-tool-btn.is-primary:hover:not(:disabled) {
  background: var(--at-form-primary-color, #3b82f6);
  filter: brightness(1.08);
  color: #ffffff;
}

.at-designer-tool-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .at-designer-toolbar {
    padding: 8px 10px;
  }

  .at-designer-toolbar__left,
  .at-designer-toolbar__right {
    width: 100%;
    justify-content: space-between;
  }

  .at-tb-label {
    display: none;
  }

  .at-designer-tool-btn {
    padding: 0 7px;
  }
}
</style>
