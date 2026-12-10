<script setup lang="ts">
/**
 * AtengTemplateEditor 轻量受控变量模板输入框组件。
 *
 * 严格基于 Element Plus 原生 ElInput(textarea) + ElTag 封装（零 TipTap/Monaco 重依赖），
 * 集成 @atengk/core 纯 TS 模板占位符解析、变量 Chip 一键光标插入、实时引用统计与未声明变量高亮告警。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { ref, shallowRef, computed, watch, nextTick } from 'vue';
import { ElInput, ElTag, useFormItem } from 'element-plus';
import {
  formatTemplatePlaceholder,
  insertVariableAtCursor,
  validateTemplateVariables,
  type TemplateValidationResult,
} from '@atengk/core';
import type {
  AtengTemplateEditorProps,
  AtengTemplateEditorEmits,
  AtengTemplateEditorSlots,
  AtengTemplateEditorExpose,
  TemplateEditorSize,
  TemplateVariableItem,
} from './types';

defineOptions({
  name: 'AtengTemplateEditor',
});

const props = withDefaults(defineProps<AtengTemplateEditorProps>(), {
  modelValue: '',
  variables: () => [],
  syntax: 'dollar-brace',
  allowNestedPath: false,
  placeholder: '请输入模板内容，点击上方变量标签可插入占位符',
  rows: 4,
  autosize: false,
  maxlength: undefined,
  showWordLimit: false,
  resize: 'vertical',
  disabled: false,
  readonly: false,
  size: undefined,
  showToolbar: true,
  showStats: true,
  variablePanelTitle: '可用变量',
  validateEvent: true,
  customClass: '',
});

const emit = defineEmits<AtengTemplateEditorEmits>();
defineSlots<AtengTemplateEditorSlots>();

const { form, formItem } = useFormItem();

const rootRef = ref<HTMLElement | null>(null);
const inputRef = shallowRef<InstanceType<typeof ElInput> | null>(null);
const lastSelection = ref<{ start: number; end: number } | null>(null);

const isDisabled = computed<boolean>(() => Boolean(props.disabled || form?.disabled));
const isReadonly = computed<boolean>(() => Boolean(props.readonly));
const isFormError = computed<boolean>(() => formItem?.validateState === 'error');

const resolvedSize = computed<TemplateEditorSize>(
  () =>
    props.size ??
    (formItem?.size as TemplateEditorSize | undefined) ??
    (form?.size as TemplateEditorSize | undefined) ??
    'default',
);

const normalizedVariables = computed<TemplateVariableItem[]>(() => {
  const seen = new Set<string>();
  const result: TemplateVariableItem[] = [];

  for (const item of props.variables ?? []) {
    const normalized: TemplateVariableItem =
      typeof item === 'string' ? { key: item.trim() } : { ...item, key: (item.key ?? '').trim() };

    if (!normalized.key || seen.has(normalized.key)) continue;
    seen.add(normalized.key);
    result.push(normalized);
  }

  return result;
});

const declaredKeys = computed<string[]>(() => normalizedVariables.value.map(item => item.key));
const declaredKeySet = computed<Set<string>>(() => new Set(declaredKeys.value));

const validationResult = computed<TemplateValidationResult>(() =>
  validateTemplateVariables(props.modelValue ?? '', declaredKeys.value, {
    syntax: props.syntax,
    allowNestedPath: props.allowNestedPath,
  }),
);

const hasUndeclaredWarning = computed<boolean>(
  () =>
    validationResult.value.undeclared.length > 0 || validationResult.value.nestedPaths.length > 0,
);

watch(
  validationResult,
  nextResult => {
    emit('validation-change', nextResult);
  },
  { immediate: true },
);

function getTextareaElement(): HTMLTextAreaElement | null {
  const exposed = inputRef.value as {
    textarea?: HTMLTextAreaElement | null;
    ref?: HTMLTextAreaElement | null;
  } | null;

  if (exposed?.textarea instanceof HTMLTextAreaElement) {
    return exposed.textarea;
  }
  if (exposed?.ref instanceof HTMLTextAreaElement) {
    return exposed.ref;
  }
  return rootRef.value?.querySelector('textarea') ?? null;
}

function captureSelection(): void {
  const textarea = getTextareaElement();
  if (!textarea) return;
  if (typeof textarea.selectionStart === 'number' && typeof textarea.selectionEnd === 'number') {
    lastSelection.value = {
      start: textarea.selectionStart,
      end: textarea.selectionEnd,
    };
  }
}

function resolveInsertionRange(currentContent: string): { start: number; end: number } {
  const textarea = getTextareaElement();
  const isTextareaFocused =
    typeof document !== 'undefined' && textarea !== null && document.activeElement === textarea;

  if (
    textarea &&
    (isTextareaFocused ||
      textarea.selectionStart > 0 ||
      textarea.selectionEnd > 0 ||
      lastSelection.value !== null)
  ) {
    if (isTextareaFocused) {
      return { start: textarea.selectionStart, end: textarea.selectionEnd };
    }
    if (lastSelection.value !== null) {
      return lastSelection.value;
    }
    return { start: textarea.selectionStart, end: textarea.selectionEnd };
  }

  return { start: currentContent.length, end: currentContent.length };
}

function formatChipToken(key: string): string {
  try {
    return formatTemplatePlaceholder(key, props.syntax);
  } catch {
    return `\${${key}}`;
  }
}

function emitModelUpdate(nextValue: string, triggerChange: boolean): void {
  emit('update:modelValue', nextValue);
  if (triggerChange) {
    emit('change', nextValue);
  }
  if (props.validateEvent) {
    void formItem?.validate?.('change').catch(() => undefined);
  }
}

function handleInput(val: string): void {
  captureSelection();
  emit('input', val);
  emitModelUpdate(val, true);
}

function handleFocus(event: FocusEvent): void {
  captureSelection();
  emit('focus', event);
}

function handleBlur(event: FocusEvent): void {
  captureSelection();
  emit('blur', event);
  if (props.validateEvent) {
    void formItem?.validate?.('blur').catch(() => undefined);
  }
}

function insertVariable(variableName: string): boolean {
  if (isDisabled.value || isReadonly.value) {
    return false;
  }

  const trimmedName = (variableName ?? '').trim();
  if (!trimmedName) {
    return false;
  }

  const currentContent = props.modelValue ?? '';
  const { start, end } = resolveInsertionRange(currentContent);
  const inserted = insertVariableAtCursor(currentContent, start, end, trimmedName, props.syntax);

  lastSelection.value = {
    start: inserted.cursor,
    end: inserted.cursor,
  };

  emit('input', inserted.content);
  emitModelUpdate(inserted.content, true);
  emit('insert', {
    variable: trimmedName,
    token: inserted.token,
    content: inserted.content,
    cursor: inserted.cursor,
  });

  void nextTick(() => {
    const textarea = getTextareaElement();
    if (!textarea || isDisabled.value) return;
    textarea.focus();
    if (typeof textarea.setSelectionRange === 'function') {
      textarea.setSelectionRange(inserted.cursor, inserted.cursor);
    }
  });

  return true;
}

function focus(): void {
  if (isDisabled.value) return;
  inputRef.value?.focus();
}

function blur(): void {
  inputRef.value?.blur();
}

function clear(): void {
  if (isDisabled.value || isReadonly.value) return;
  lastSelection.value = { start: 0, end: 0 };
  emit('input', '');
  emitModelUpdate('', true);
}

function getValidationResult(): TemplateValidationResult {
  return validationResult.value;
}

defineExpose<AtengTemplateEditorExpose>({
  insertVariable,
  focus,
  blur,
  clear,
  getValidationResult,
  inputRef,
});
</script>

<template>
  <div
    ref="rootRef"
    :class="[
      'at-template-editor',
      `at-template-editor--${resolvedSize}`,
      {
        'is-disabled': isDisabled,
        'is-readonly': isReadonly,
        'is-error': isFormError,
        'has-undeclared': hasUndeclaredWarning,
      },
      customClass,
    ]"
  >
    <!-- 顶部可用变量快速插入工具条 -->
    <div
      v-if="showToolbar && (normalizedVariables.length > 0 || $slots.toolbar)"
      class="at-template-editor__toolbar"
    >
      <slot
        name="toolbar"
        :variables="normalizedVariables"
        :insert-variable="insertVariable"
        :disabled="isDisabled || isReadonly"
      >
        <span class="at-template-editor__toolbar-title">{{ variablePanelTitle }}</span>
        <div class="at-template-editor__chips">
          <button
            v-for="item in normalizedVariables"
            :key="item.key"
            type="button"
            class="at-template-editor__chip-btn"
            :disabled="isDisabled || isReadonly || item.disabled"
            :title="item.description || `点击插入 ${formatChipToken(item.key)}`"
            @mousedown.prevent
            @click="insertVariable(item.key)"
          >
            <ElTag
              size="small"
              :type="item.disabled ? 'info' : 'primary'"
              effect="light"
              class="at-template-editor__chip-tag"
            >
              <span class="at-template-editor__chip-token">{{ formatChipToken(item.key) }}</span>
              <span v-if="item.label" class="at-template-editor__chip-label">
                {{ item.label }}
              </span>
            </ElTag>
          </button>
        </div>
      </slot>
    </div>

    <!-- 纯原生 ElInput(textarea) 受控录入区域 -->
    <div class="at-template-editor__input-wrap">
      <ElInput
        ref="inputRef"
        type="textarea"
        class="at-template-editor__textarea"
        :model-value="modelValue"
        :placeholder="placeholder"
        :rows="rows"
        :autosize="autosize"
        :maxlength="maxlength"
        :show-word-limit="showWordLimit"
        :resize="resize"
        :disabled="isDisabled"
        :readonly="isReadonly"
        :size="resolvedSize"
        :validate-event="false"
        @input="handleInput"
        @focus="handleFocus"
        @blur="handleBlur"
        @keyup="captureSelection"
        @mouseup="captureSelection"
        @select="captureSelection"
      />
    </div>

    <!-- 底部已引用变量实时统计与未声明/非法路径告警条 -->
    <div v-if="showStats || $slots.stats" class="at-template-editor__stats">
      <slot
        name="stats"
        :validation="validationResult"
        :referenced="validationResult.referenced"
        :undeclared="validationResult.undeclared"
        :unused="validationResult.unused"
        :nested-paths="validationResult.nestedPaths"
      >
        <div class="at-template-editor__stats-row">
          <span class="at-template-editor__stats-label">
            已引用变量（{{ validationResult.referenced.length }}）
          </span>
          <span v-if="validationResult.referenced.length === 0" class="at-template-editor__empty">
            暂无引用变量
          </span>
          <div v-else class="at-template-editor__ref-list">
            <ElTag
              v-for="refKey in validationResult.referenced"
              :key="refKey"
              size="small"
              :type="declaredKeySet.has(refKey) ? 'success' : 'danger'"
              effect="light"
              class="at-template-editor__ref-tag"
            >
              {{ formatChipToken(refKey) }}
            </ElTag>
          </div>
        </div>

        <div
          v-if="validationResult.undeclared.length > 0"
          class="at-template-editor__alert at-template-editor__alert--undeclared"
          role="alert"
        >
          未声明变量：{{ validationResult.undeclared.join('、') }}
        </div>

        <div
          v-if="validationResult.nestedPaths.length > 0"
          class="at-template-editor__alert at-template-editor__alert--nested"
          role="alert"
        >
          禁止嵌套反射路径变量：{{ validationResult.nestedPaths.join('、') }}
        </div>
      </slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.at-template-editor {
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background-color: var(--el-bg-color);
  overflow: hidden;
  transition:
    border-color 0.2s cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover:not(.is-disabled) {
    border-color: var(--el-border-color-hover);
  }

  &:focus-within:not(.is-disabled) {
    border-color: var(--el-color-primary);
    box-shadow: var(--at-shadow-focus-ring);
  }

  &.is-error {
    border-color: var(--el-color-danger);

    &:focus-within:not(.is-disabled) {
      border-color: var(--el-color-danger);
      box-shadow:
        0 0 0 1px var(--el-color-danger),
        0 0 0 4px rgba(var(--el-color-danger-rgb, 245, 108, 108), 0.22);
    }
  }

  &.is-disabled {
    background-color: var(--el-disabled-bg-color, var(--el-fill-color-light));
    border-color: var(--el-disabled-border-color, var(--el-border-color-light));
    cursor: not-allowed;
  }

  &__toolbar {
    display: flex;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    background-color: var(--el-fill-color-lighter, var(--el-fill-color-light));
    border-bottom: 1px solid var(--el-border-color-lighter, var(--el-border-color-light));
  }

  &__toolbar-title {
    font-size: 12px;
    line-height: 24px;
    color: var(--el-text-color-secondary);
    flex-shrink: 0;
    user-select: none;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    flex: 1;
    min-width: 0;
  }

  &__chip-btn {
    display: inline-flex;
    align-items: center;
    padding: 0;
    margin: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    transition: transform 0.15s ease;

    &:hover:not(:disabled) {
      transform: translateY(-1px);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }
  }

  &__chip-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  &__chip-token {
    font-family: var(--at-font-mono, monospace);
    font-weight: 600;
  }

  &__chip-label {
    color: var(--el-text-color-regular);
  }

  &__input-wrap {
    width: 100%;

    :deep(.el-textarea__inner) {
      border: none;
      border-radius: 0;
      box-shadow: none;
      background-color: transparent;
      padding: 10px 12px;
      font-family: var(--at-font-mono, inherit);
      line-height: 1.6;

      &:hover,
      &:focus {
        box-shadow: none;
      }
    }
  }

  &__stats {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 12px;
    background-color: var(--el-fill-color-lighter, var(--el-fill-color-light));
    border-top: 1px solid var(--el-border-color-lighter, var(--el-border-color-light));
    font-size: 12px;
  }

  &__stats-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  &__stats-label {
    color: var(--el-text-color-secondary);
    flex-shrink: 0;
  }

  &__empty {
    color: var(--el-text-color-placeholder);
  }

  &__ref-list {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  &__ref-tag {
    font-family: var(--at-font-mono, monospace);
  }

  &__alert {
    padding: 4px 8px;
    border-radius: var(--el-border-radius-small, 4px);
    color: var(--el-color-danger);
    background-color: var(--el-color-danger-light-9);
    line-height: 1.4;
  }
}
</style>
