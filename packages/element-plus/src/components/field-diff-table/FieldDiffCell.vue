<script setup lang="ts">
/**
 * AtengFieldDiffTable 单元格内容展示内部子组件。
 *
 * 统一承载受保护脱敏标识、集合增删标签芯片与溢出折叠、超长文本折叠及安全一键复制逻辑。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { computed, ref, watch } from 'vue';
import { ElTag } from 'element-plus';
import type { FieldDiffExpandMode, FieldDiffSide } from './types';
import { buildCollapsedPreview, shouldCollapseText } from './utils';

export interface FieldDiffMixedChip {
  kind: 'added' | 'removed';
  label: string;
}

const props = withDefaults(
  defineProps<{
    side: FieldDiffSide;
    fieldLabel?: string;
    displayText?: string;
    copyText?: string;
    chips?: readonly string[];
    mixedChips?: readonly FieldDiffMixedChip[];
    isMasked?: boolean;
    isRedacted?: boolean;
    truncated?: boolean;
    expanded?: boolean;
    expandMode?: FieldDiffExpandMode;
    collapseLength?: number;
    collapseLines?: number;
    maxVisibleChips?: number;
    copyable?: boolean;
    isCopied?: boolean;
    emptyValueText?: string;
    redactedText?: string;
    truncatedText?: string;
  }>(),
  {
    fieldLabel: '',
    displayText: '',
    copyText: '',
    chips: () => [],
    mixedChips: () => [],
    isMasked: false,
    isRedacted: false,
    truncated: false,
    expanded: false,
    expandMode: 'inline',
    collapseLength: 120,
    collapseLines: 3,
    maxVisibleChips: 8,
    copyable: true,
    isCopied: false,
    emptyValueText: '--',
    redactedText: '已脱敏保护',
    truncatedText: '已截断',
  },
);

const emit = defineEmits<{
  (e: 'copy'): void;
  (e: 'toggle-expand'): void;
  (e: 'open-dialog'): void;
}>();

const localChipsExpanded = ref<boolean>(props.expanded);

watch(
  () => props.expanded,
  val => {
    localChipsExpanded.value = val;
  },
);

const effectiveChips = computed<readonly FieldDiffMixedChip[]>(() => {
  if (props.mixedChips.length > 0) {
    return props.mixedChips;
  }
  const kind: 'added' | 'removed' = props.side === 'new' ? 'added' : 'removed';
  return props.chips.map(label => ({ kind, label }));
});

const hasChips = computed<boolean>(() => effectiveChips.value.length > 0);
const isProtected = computed<boolean>(() => props.isMasked || props.isRedacted);
const canCopy = computed<boolean>(
  () => !isProtected.value && props.copyable && props.copyText.length > 0,
);

const safeMaxChips = computed<number>(() =>
  props.maxVisibleChips > 0 ? Math.floor(props.maxVisibleChips) : 0,
);

const hasChipOverflow = computed<boolean>(
  () => safeMaxChips.value > 0 && effectiveChips.value.length > safeMaxChips.value,
);

const visibleChips = computed<readonly FieldDiffMixedChip[]>(() => {
  if (!hasChipOverflow.value || localChipsExpanded.value) {
    return effectiveChips.value;
  }
  return effectiveChips.value.slice(0, safeMaxChips.value);
});

const hiddenChipCount = computed<number>(() =>
  Math.max(0, effectiveChips.value.length - visibleChips.value.length),
);

const isTextCollapsible = computed<boolean>(() =>
  shouldCollapseText(props.displayText, props.collapseLength, props.collapseLines),
);

const renderedText = computed<string>(() => {
  if (!props.displayText) {
    return '';
  }
  if (isTextCollapsible.value && !props.expanded) {
    return buildCollapsedPreview(props.displayText, props.collapseLength, props.collapseLines);
  }
  return props.displayText;
});

function toggleChipsExpanded(): void {
  localChipsExpanded.value = !localChipsExpanded.value;
}
</script>

<template>
  <div class="at-field-diff__cell" :class="{ 'is-protected': isProtected }">
    <div class="at-field-diff__cell-main">
      <!-- 脱敏/加密保护锁盾标识 -->
      <svg
        v-if="isProtected"
        class="at-field-diff__lock-icon"
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <rect x="9" y="11" width="6" height="5" rx="1" />
        <path d="M10 11V9a2 2 0 1 1 4 0v2" />
      </svg>

      <!-- 1. 集合标签芯片视图 -->
      <div v-if="hasChips" class="at-field-diff__chips">
        <ElTag
          v-for="(chip, idx) in visibleChips"
          :key="`${chip.kind}_${idx}_${chip.label}`"
          size="small"
          :type="chip.kind === 'added' ? 'success' : 'danger'"
          effect="light"
          class="at-field-diff__chip"
        >
          {{ chip.kind === 'added' ? '+ ' : '- ' }}{{ chip.label }}
        </ElTag>
        <button
          v-if="hasChipOverflow"
          type="button"
          class="at-field-diff__action-btn at-field-diff__chip-toggle"
          @click="toggleChipsExpanded"
        >
          {{ localChipsExpanded ? '收起' : `+${hiddenChipCount} 项` }}
        </button>
      </div>

      <!-- 2. 受保护占位文案 -->
      <span
        v-else-if="isProtected"
        class="at-field-diff__text at-field-diff__redacted-text"
        :class="{ 'is-expanded': expanded }"
      >
        {{ renderedText || redactedText }}
      </span>

      <!-- 3. 普通文本视图 -->
      <span
        v-else-if="displayText"
        class="at-field-diff__text"
        :class="{ 'is-expanded': expanded }"
      >
        {{ renderedText }}
      </span>

      <!-- 4. 空值占位 -->
      <span v-else class="at-field-diff__empty-val">{{ emptyValueText }}</span>

      <!-- 超长文本折叠/弹窗查看操作 -->
      <template v-if="!hasChips && isTextCollapsible">
        <button
          v-if="expandMode === 'dialog'"
          type="button"
          class="at-field-diff__action-btn"
          @click="emit('open-dialog')"
        >
          查看全文
        </button>
        <button
          v-else
          type="button"
          class="at-field-diff__action-btn"
          @click="emit('toggle-expand')"
        >
          {{ expanded ? '收起' : '展开' }}
        </button>
      </template>

      <!-- 服务端已截断标识 -->
      <span v-if="truncated" class="at-field-diff__truncated-badge">
        {{ truncatedText }}
      </span>
    </div>

    <!-- 一键复制（脱敏或空值强制隐藏） -->
    <button
      v-if="canCopy"
      type="button"
      class="at-field-diff__copy-btn"
      :class="{ 'is-copied': isCopied }"
      :aria-label="isCopied ? `已复制${fieldLabel}` : `复制${fieldLabel}`"
      @click="emit('copy')"
    >
      {{ isCopied ? '✓ 已复制' : '复制' }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.at-field-diff__cell {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  width: 100%;
}

.at-field-diff__cell-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.at-field-diff__lock-icon {
  flex-shrink: 0;
  color: var(--el-color-warning);
}

.at-field-diff__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.at-field-diff__chip {
  max-width: 100%;
  word-break: break-word;
}

.at-field-diff__text {
  font-size: 13px;
  line-height: 1.55;
  color: var(--el-text-color-primary);
  white-space: pre-wrap;
  word-break: break-word;
  min-width: 0;
}

.at-field-diff__redacted-text {
  color: var(--el-text-color-secondary);
  font-style: italic;
}

.at-field-diff__empty-val {
  color: var(--el-text-color-placeholder);
  font-size: 13px;
  user-select: none;
}

.at-field-diff__truncated-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: var(--el-border-radius-small, 4px);
  font-size: 11px;
  line-height: 1.4;
  color: var(--el-color-warning);
  background-color: var(--el-color-warning-light-9);
  border: 1px solid var(--el-color-warning-light-7);
  flex-shrink: 0;
}

.at-field-diff__action-btn,
.at-field-diff__copy-btn {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--el-border-radius-small, 4px);
  border: 1px solid var(--el-border-color-light);
  background-color: var(--el-fill-color-lighter);
  color: var(--el-text-color-secondary);
  font-size: 11.5px;
  line-height: 1.4;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    color 0.15s ease,
    border-color 0.15s ease,
    background-color 0.15s ease;

  &:hover {
    color: var(--el-color-primary);
    border-color: var(--el-color-primary-light-5);
    background-color: var(--el-color-primary-light-9);
  }
}

.at-field-diff__action-btn {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-7);
  background-color: var(--el-color-primary-light-9);
}

.at-field-diff__copy-btn.is-copied {
  color: var(--el-color-success);
  border-color: var(--el-color-success-light-5);
  background-color: var(--el-color-success-light-9);
}

@media (prefers-reduced-motion: reduce) {
  .at-field-diff__action-btn,
  .at-field-diff__copy-btn {
    transition: none;
  }
}
</style>
