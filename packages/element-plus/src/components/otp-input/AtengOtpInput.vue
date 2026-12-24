<script setup lang="ts">
/**
 * AtengOtpInput 纯受控分段验证码输入框组件。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { ref, computed, watch, nextTick, onMounted } from 'vue';
import { useFormItem } from 'element-plus';
import {
  isAllowedOtpChar,
  sanitizeOtpText,
  buildOtpCells,
  extractSingleTypedOtpChar,
} from './utils';
import type {
  AtengOtpInputProps,
  AtengOtpInputEmits,
  AtengOtpInputSlots,
  AtengOtpInputExpose,
  OtpInputSize,
} from './types';

defineOptions({
  name: 'AtengOtpInput',
});

const props = withDefaults(defineProps<AtengOtpInputProps>(), {
  modelValue: '',
  length: 6,
  type: 'numeric',
  mask: false,
  disabled: false,
  readonly: false,
  error: false,
  size: undefined,
  autofocus: false,
  placeholder: '',
  uppercase: false,
  validateEvent: true,
  ariaLabel: '一次性验证码',
  customClass: '',
});

const emit = defineEmits<AtengOtpInputEmits>();
defineSlots<AtengOtpInputSlots>();

const { form, formItem } = useFormItem();

const rootRef = ref<HTMLElement | null>(null);
const inputRefs = ref<Array<HTMLInputElement | null>>([]);
const isGroupFocused = ref<boolean>(false);
const isComposing = ref<boolean>(false);

const normalizedLength = computed<number>(() => {
  const rawLen = Number(props.length);
  if (!Number.isFinite(rawLen) || rawLen < 1) {
    return 6;
  }
  return Math.max(1, Math.floor(rawLen));
});

const isDisabled = computed<boolean>(() => Boolean(props.disabled || form?.disabled));
const isReadonly = computed<boolean>(() => Boolean(props.readonly));
const isError = computed<boolean>(() =>
  Boolean(props.error || formItem?.validateState === 'error'),
);

const resolvedSize = computed<OtpInputSize>(
  () =>
    props.size ??
    (formItem?.size as OtpInputSize | undefined) ??
    (form?.size as OtpInputSize | undefined) ??
    'default',
);

const cells = ref<string[]>(
  buildOtpCells(props.modelValue, normalizedLength.value, props.type, props.uppercase),
);

function setInputRef(el: unknown, index: number): void {
  inputRefs.value[index] = el instanceof HTMLInputElement ? el : null;
}

function syncDomInputValues(): void {
  const len = normalizedLength.value;
  for (let i = 0; i < len; i += 1) {
    const el = inputRefs.value[i];
    const expected = cells.value[i] ?? '';
    if (el && el.value !== expected) {
      el.value = expected;
    }
  }
}

watch(
  () => [props.modelValue, normalizedLength.value, props.type, props.uppercase] as const,
  ([nextModelValue, nextLen, nextType, nextUppercase]) => {
    inputRefs.value.length = nextLen;
    const sanitizedProp = sanitizeOtpText(nextModelValue ?? '', nextType, nextUppercase).slice(
      0,
      nextLen,
    );
    const currentJoined = cells.value.join('');

    if (cells.value.length !== nextLen || sanitizedProp !== currentJoined) {
      cells.value = buildOtpCells(nextModelValue, nextLen, nextType, nextUppercase);
      void nextTick(syncDomInputValues);
    }
  },
);

function focusCell(index: number): void {
  if (isDisabled.value) return;
  const clamped = Math.max(0, Math.min(index, normalizedLength.value - 1));
  const target = inputRefs.value[clamped];
  if (!target) return;
  target.focus();
  if (typeof target.select === 'function' && (cells.value[clamped] ?? '') !== '') {
    target.select();
  }
}

function commitCells(nextCells: string[]): void {
  cells.value = nextCells;
  syncDomInputValues();

  const nextValue = nextCells.join('');
  emit('update:modelValue', nextValue);
  emit('change', nextValue);

  if (props.validateEvent) {
    void formItem?.validate?.('change').catch(() => undefined);
  }

  const isAllFilled =
    nextCells.length === normalizedLength.value && nextCells.every(item => item.length === 1);
  if (isAllFilled) {
    emit('complete', nextValue);
  }
}

function applyBulkText(startIndex: number, rawText: string): void {
  const sanitized = sanitizeOtpText(rawText, props.type, props.uppercase);
  if (!sanitized) {
    syncDomInputValues();
    return;
  }

  const len = normalizedLength.value;
  const effectiveStart = sanitized.length >= len ? 0 : startIndex;
  const nextCells = [...cells.value];
  const fillCount = Math.min(sanitized.length, len - effectiveStart);

  for (let offset = 0; offset < fillCount; offset += 1) {
    nextCells[effectiveStart + offset] = sanitized.charAt(offset);
  }

  commitCells(nextCells);
  focusCell(Math.min(effectiveStart + fillCount, len - 1));
}

function handleInput(index: number, event: Event): void {
  const target = event.target as HTMLInputElement | null;
  if (!target) return;

  if (isDisabled.value || isReadonly.value) {
    target.value = cells.value[index] ?? '';
    return;
  }

  if (isComposing.value) return;

  const rawValue = target.value;
  const prevChar = cells.value[index] ?? '';

  if (rawValue === '') {
    if (prevChar !== '') {
      const nextCells = [...cells.value];
      nextCells[index] = '';
      commitCells(nextCells);
    }
    return;
  }

  if (rawValue.length > 2 || (prevChar === '' && rawValue.length > 1)) {
    applyBulkText(index, rawValue);
    return;
  }

  const candidate = extractSingleTypedOtpChar(rawValue, prevChar);
  const sanitized = sanitizeOtpText(candidate, props.type, props.uppercase);
  if (sanitized.length !== 1) {
    target.value = prevChar;
    return;
  }

  const nextCells = [...cells.value];
  nextCells[index] = sanitized;
  commitCells(nextCells);

  if (index < normalizedLength.value - 1) {
    focusCell(index + 1);
  }
}

function handleCompositionStart(): void {
  isComposing.value = true;
}

function handleCompositionEnd(index: number, event: CompositionEvent): void {
  isComposing.value = false;
  handleInput(index, event);
}

function handlePaste(index: number, event: ClipboardEvent): void {
  event.preventDefault();
  if (isDisabled.value || isReadonly.value) return;

  const pastedText =
    event.clipboardData?.getData('text/plain') || event.clipboardData?.getData('text') || '';
  applyBulkText(index, pastedText);
}

function handleKeyDown(index: number, event: KeyboardEvent): void {
  if (isDisabled.value) return;

  const key = event.key;
  const len = normalizedLength.value;

  if (key === 'Backspace') {
    if (isReadonly.value) return;
    event.preventDefault();
    if ((cells.value[index] ?? '') !== '') {
      const nextCells = [...cells.value];
      nextCells[index] = '';
      commitCells(nextCells);
      return;
    }
    if (index > 0) {
      const nextCells = [...cells.value];
      nextCells[index - 1] = '';
      commitCells(nextCells);
      focusCell(index - 1);
    }
    return;
  }

  if (key === 'Delete') {
    if (isReadonly.value) return;
    event.preventDefault();
    if ((cells.value[index] ?? '') !== '') {
      const nextCells = [...cells.value];
      nextCells[index] = '';
      commitCells(nextCells);
    }
    return;
  }

  if (key === 'ArrowLeft') {
    event.preventDefault();
    if (index > 0) focusCell(index - 1);
    return;
  }

  if (key === 'ArrowRight') {
    event.preventDefault();
    if (index < len - 1) focusCell(index + 1);
    return;
  }

  if (key === 'Home') {
    event.preventDefault();
    focusCell(0);
    return;
  }

  if (key === 'End') {
    event.preventDefault();
    focusCell(len - 1);
    return;
  }

  if (key === 'Enter') {
    if (!isReadonly.value) emit('enter', cells.value.join(''));
    return;
  }

  if (isReadonly.value) return;

  // 对非组合快捷键的单键录入提前做字符合法性拦截，防止光标闪烁
  if (
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    key.length === 1 &&
    !isAllowedOtpChar(key, props.type)
  ) {
    event.preventDefault();
  }
}

function handleCellFocus(event: FocusEvent): void {
  const target = event.target as HTMLInputElement | null;
  if (target && target.value !== '' && typeof target.select === 'function') {
    target.select();
  }
}

function handleGroupFocusIn(event: FocusEvent): void {
  if (!isGroupFocused.value) {
    isGroupFocused.value = true;
    emit('focus', event);
  }
}

function handleGroupFocusOut(event: FocusEvent): void {
  const nextFocused = event.relatedTarget;
  if (rootRef.value && nextFocused instanceof Node && rootRef.value.contains(nextFocused)) {
    return;
  }
  isGroupFocused.value = false;
  emit('blur', event);

  if (props.validateEvent) {
    void formItem?.validate?.('blur').catch(() => undefined);
  }
}

function focus(index?: number): void {
  if (isDisabled.value) return;
  if (typeof index === 'number' && Number.isFinite(index)) {
    focusCell(Math.floor(index));
    return;
  }
  const firstEmptyIndex = cells.value.findIndex(item => item === '');
  focusCell(firstEmptyIndex >= 0 ? firstEmptyIndex : normalizedLength.value - 1);
}

function blur(): void {
  for (const el of inputRefs.value) {
    if (el && (typeof document === 'undefined' || document.activeElement === el)) {
      el.blur();
    }
  }
}

function clear(): void {
  if (isDisabled.value || isReadonly.value) return;
  const len = normalizedLength.value;
  commitCells(Array.from({ length: len }, () => ''));
  focusCell(0);
}

function select(index = 0): void {
  if (isDisabled.value) return;
  const clamped = Math.max(0, Math.min(Math.floor(index), normalizedLength.value - 1));
  const target = inputRefs.value[clamped];
  if (!target) return;
  target.focus();
  if (typeof target.select === 'function') {
    target.select();
  }
}

onMounted(() => {
  if (props.autofocus && !isDisabled.value) {
    focus();
  }
});

defineExpose<AtengOtpInputExpose>({
  focus,
  blur,
  clear,
  select,
});
</script>

<template>
  <div
    ref="rootRef"
    :class="[
      'at-otp-input',
      `at-otp-input--${resolvedSize}`,
      {
        'is-disabled': isDisabled,
        'is-readonly': isReadonly,
        'is-error': isError,
        'is-focused': isGroupFocused,
        'is-masked': mask,
      },
      customClass,
    ]"
    role="group"
    :aria-label="ariaLabel"
    :aria-disabled="isDisabled ? 'true' : undefined"
    :aria-invalid="isError ? 'true' : undefined"
    @focusin="handleGroupFocusIn"
    @focusout="handleGroupFocusOut"
  >
    <template v-for="(digit, index) in cells" :key="index">
      <div :class="['at-otp-input__cell', { 'is-filled': digit !== '' }]">
        <input
          :ref="el => setInputRef(el, index)"
          class="at-otp-input__input"
          :type="mask ? 'password' : 'text'"
          :value="digit"
          :inputmode="type === 'numeric' ? 'numeric' : 'text'"
          :pattern="type === 'numeric' ? '[0-9]*' : '[a-zA-Z0-9]*'"
          autocomplete="one-time-code"
          :autocapitalize="type === 'alphanumeric' && uppercase ? 'characters' : 'off'"
          autocorrect="off"
          :spellcheck="false"
          :disabled="isDisabled"
          :readonly="isReadonly"
          :placeholder="placeholder || undefined"
          :aria-label="`第 ${index + 1} 位验证码（共 ${normalizedLength} 位）`"
          :aria-invalid="isError ? 'true' : undefined"
          @input="handleInput(index, $event)"
          @keydown="handleKeyDown(index, $event)"
          @paste="handlePaste(index, $event)"
          @focus="handleCellFocus"
          @compositionstart="handleCompositionStart"
          @compositionend="handleCompositionEnd(index, $event)"
        />
      </div>

      <span v-if="$slots.separator && index < cells.length - 1" class="at-otp-input__separator">
        <slot name="separator" :index="index" />
      </span>
    </template>
  </div>
</template>

<style scoped lang="scss">
.at-otp-input {
  --at-otp-cell-width: 40px;
  --at-otp-cell-height: 40px;
  --at-otp-font-size: 18px;
  --at-otp-gap: 8px;
  --at-otp-border: var(--el-border-color);
  --at-otp-border-hover: var(--el-border-color-hover, var(--el-color-primary-light-5));
  --at-otp-border-filled: var(--el-border-color-darker, var(--el-border-color));
  --at-otp-disabled-border: var(--el-disabled-border-color, var(--el-border-color-light));

  display: inline-flex;
  align-items: center;
  gap: var(--at-otp-gap);
  vertical-align: middle;
  box-sizing: border-box;

  &--small {
    --at-otp-cell-width: 32px;
    --at-otp-cell-height: 32px;
    --at-otp-font-size: 15px;
    --at-otp-gap: 6px;
  }

  &--large {
    --at-otp-cell-width: 48px;
    --at-otp-cell-height: 48px;
    --at-otp-font-size: 22px;
    --at-otp-gap: 10px;
  }

  &__cell {
    position: relative;
    width: var(--at-otp-cell-width);
    height: var(--at-otp-cell-height);
    flex-shrink: 0;
    box-sizing: border-box;
  }

  &__input {
    width: 100%;
    height: 100%;
    padding: 0;
    margin: 0;
    box-sizing: border-box;
    text-align: center;
    font-family: var(
      --at-font-mono,
      ui-monospace,
      SFMono-Regular,
      Menlo,
      Monaco,
      Consolas,
      monospace
    );
    font-size: var(--at-otp-font-size);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    color: var(--el-text-color-primary);
    background-color: var(--at-otp-bg, var(--el-bg-color));
    border: 1px solid var(--at-otp-border);
    border-radius: var(--el-border-radius-base, 6px);
    outline: none;
    caret-color: var(--el-color-primary);
    transition:
      border-color 0.2s cubic-bezier(0.16, 1, 0.3, 1),
      box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1),
      background-color 0.2s cubic-bezier(0.16, 1, 0.3, 1),
      color 0.2s cubic-bezier(0.16, 1, 0.3, 1);

    &::placeholder {
      color: var(--el-text-color-placeholder);
      font-weight: 400;
    }

    &:hover:not(:disabled):not(:read-only) {
      border-color: var(--at-otp-border-hover);
    }

    &:focus:not(:disabled) {
      border-color: var(--el-color-primary);
      box-shadow: var(--at-shadow-focus-ring);
    }

    &:disabled {
      cursor: not-allowed;
      color: var(--el-disabled-text-color, var(--el-text-color-placeholder));
      background-color: var(
        --at-otp-disabled-bg,
        var(--el-disabled-bg-color, var(--el-fill-color-light))
      );
      border-color: var(--at-otp-disabled-border);
    }
  }

  &__cell.is-filled &__input:not(:disabled):not(:focus) {
    border-color: var(--at-otp-border-filled);
  }

  &.is-readonly &__input {
    cursor: default;
    background-color: var(--el-fill-color-lighter, var(--el-fill-color-light));
  }

  &.is-error &__input {
    border-color: var(--el-color-danger);

    &:focus:not(:disabled) {
      border-color: var(--el-color-danger);
      box-shadow:
        0 0 0 1px var(--el-color-danger),
        0 0 0 4px rgba(var(--el-color-danger-rgb, 245, 108, 108), 0.22);
    }
  }

  &__separator {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--el-text-color-secondary);
    font-weight: 600;
    user-select: none;
  }
}

@media (max-width: 480px) {
  .at-otp-input {
    --at-otp-cell-width: 34px;
    --at-otp-cell-height: 36px;
    --at-otp-font-size: 16px;
    --at-otp-gap: 6px;

    &--small {
      --at-otp-cell-width: 28px;
      --at-otp-cell-height: 30px;
      --at-otp-font-size: 14px;
      --at-otp-gap: 4px;
    }
  }
}
</style>
