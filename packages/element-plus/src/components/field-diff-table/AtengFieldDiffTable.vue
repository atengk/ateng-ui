<script setup lang="ts">
/**
 * AtengFieldDiffTable 零 Monaco 重依赖轻量结构化字段变更对比表格组件。
 *
 * 面向操作日志、审计追踪与配置变更详情场景，支持分列/紧凑双模对照、
 * 正交变更动作与脱敏禁复制保护、集合增删芯片及溢出折叠、超长文本展开/弹窗与仅看变更过滤。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { computed, onUnmounted, ref, shallowRef, watch } from 'vue';
import {
  ElButton,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  type TableInstance,
} from 'element-plus';
import AtengDialog from '../dialog/AtengDialog.vue';
import { AtengEmpty } from '../empty';
import { writeClipboard } from '../../directives/copy';
import FieldDiffCell, { type FieldDiffMixedChip } from './FieldDiffCell.vue';
import type {
  AtengFieldDiffTableEmits,
  AtengFieldDiffTableExpose,
  AtengFieldDiffTableProps,
  AtengFieldDiffTableSlots,
  FieldDiffLayout,
  FieldDiffSide,
  FieldDiffToolbarSlotScope,
} from './types';
import {
  computeDiffSummary,
  formatDialogPreviewText,
  normalizeFieldDiffItems,
  resolveActionMeta,
  type NormalizedFieldDiffItem,
} from './utils';

defineOptions({
  name: 'AtengFieldDiffTable',
});

const props = withDefaults(defineProps<AtengFieldDiffTableProps>(), {
  items: () => [],
  layout: undefined,
  onlyChanged: undefined,
  showToolbar: true,
  showSummary: true,
  showOnlyChangedToggle: true,
  showLayoutToggle: false,
  showFieldName: true,
  copyable: true,
  expandMode: 'inline',
  collapseLength: 120,
  collapseLines: 3,
  maxVisibleChips: 8,
  actionMap: undefined,
  emptyText: '暂无字段变更记录',
  filteredEmptyText: '当前无发生变更的字段',
  emptyValueText: '--',
  redactedText: '已脱敏保护',
  truncatedText: '已截断',
  onlyChangedLabel: '仅看变更字段',
  border: true,
  stripe: false,
  size: 'default',
  maxHeight: undefined,
  fieldColumnLabel: '字段名',
  actionColumnLabel: '变更动作',
  oldColumnLabel: '变更前',
  newColumnLabel: '变更后',
  inlineColumnLabel: '变更内容',
  fieldColumnWidth: 180,
  actionColumnWidth: 110,
  dialogWidth: '760px',
  appendDialogToBody: true,
  customClass: '',
});

const emit = defineEmits<AtengFieldDiffTableEmits>();
defineSlots<AtengFieldDiffTableSlots>();

const tableRef = shallowRef<TableInstance | null>(null);
const internalOnlyChanged = ref<boolean>(false);
const internalLayout = ref<FieldDiffLayout>('split');
const expandedMap = ref<Record<string, boolean>>({});
const copiedCellKey = ref<string>('');
const detailDialogVisible = ref<boolean>(false);
const detailDialogFieldName = ref<string>('');

let copiedTimer: ReturnType<typeof setTimeout> | null = null;
let isUnmounted = false;
let copySeq = 0;

const setTableRef = (el: unknown): void => {
  tableRef.value = (el as TableInstance | null) ?? null;
};

function clearCopiedTimer(): void {
  if (copiedTimer !== null) {
    clearTimeout(copiedTimer);
    copiedTimer = null;
  }
}

watch(
  () => props.onlyChanged,
  val => {
    if (typeof val === 'boolean') {
      internalOnlyChanged.value = val;
    }
  },
  { immediate: true },
);

watch(
  () => props.layout,
  val => {
    if (val === 'split' || val === 'inline') {
      internalLayout.value = val;
    }
  },
  { immediate: true },
);

const normalizedItems = computed<NormalizedFieldDiffItem[]>(() =>
  normalizeFieldDiffItems(props.items),
);

const summary = computed(() => computeDiffSummary(normalizedItems.value));

const visibleItems = computed<NormalizedFieldDiffItem[]>(() => {
  if (!internalOnlyChanged.value) {
    return normalizedItems.value;
  }
  return normalizedItems.value.filter(item => item.isChanged);
});

const isFilteredEmpty = computed<boolean>(
  () =>
    normalizedItems.value.length > 0 &&
    visibleItems.value.length === 0 &&
    internalOnlyChanged.value,
);

const dialogTarget = computed<NormalizedFieldDiffItem | undefined>(() => {
  if (!detailDialogFieldName.value) {
    return undefined;
  }
  return normalizedItems.value.find(item => item.fieldName === detailDialogFieldName.value);
});

const dialogOldText = computed<string>(() => {
  const row = dialogTarget.value;
  if (!row) return props.emptyValueText;
  return formatDialogPreviewText(
    row.raw.oldRawValue,
    row.oldDisplayText,
    props.emptyValueText,
    row.isMasked || row.isRedacted,
    props.redactedText,
  );
});

const dialogNewText = computed<string>(() => {
  const row = dialogTarget.value;
  if (!row) return props.emptyValueText;
  return formatDialogPreviewText(
    row.raw.newRawValue,
    row.newDisplayText,
    props.emptyValueText,
    row.isMasked || row.isRedacted,
    props.redactedText,
  );
});

watch(normalizedItems, list => {
  if (detailDialogVisible.value && detailDialogFieldName.value) {
    const exists = list.some(item => item.fieldName === detailDialogFieldName.value);
    if (!exists) {
      detailDialogVisible.value = false;
      detailDialogFieldName.value = '';
    }
  }
});

function setOnlyChanged(value?: boolean): void {
  const next = typeof value === 'boolean' ? value : !internalOnlyChanged.value;
  internalOnlyChanged.value = next;
  emit('update:onlyChanged', next);
}

function setLayout(nextLayout: FieldDiffLayout): void {
  if (nextLayout !== 'split' && nextLayout !== 'inline') {
    return;
  }
  internalLayout.value = nextLayout;
  emit('update:layout', nextLayout);
}

function handleSwitchChange(val: string | number | boolean): void {
  setOnlyChanged(Boolean(val));
}

function handleLayoutRadioChange(val: string | number | boolean | undefined): void {
  if (val === 'split' || val === 'inline') {
    setLayout(val);
  }
}

const toolbarScope = computed<FieldDiffToolbarSlotScope>(() => ({
  summary: summary.value,
  onlyChanged: internalOnlyChanged.value,
  layout: internalLayout.value,
  toggleOnlyChanged: setOnlyChanged,
  setLayout,
}));

function getRowKey(row: NormalizedFieldDiffItem): string {
  return row.rowKey;
}

function isValidRow(raw: unknown): raw is NormalizedFieldDiffItem {
  return Boolean(raw && typeof raw === 'object' && 'rowKey' in raw && 'raw' in raw);
}

function asRow(raw: unknown): NormalizedFieldDiffItem {
  return raw as NormalizedFieldDiffItem;
}

function getActionMeta(row: NormalizedFieldDiffItem) {
  return resolveActionMeta(row.changeType, props.actionMap);
}

function getElTagType(tagType: string): 'success' | 'warning' | 'danger' | 'info' | 'primary' {
  if (
    tagType === 'success' ||
    tagType === 'warning' ||
    tagType === 'danger' ||
    tagType === 'info' ||
    tagType === 'primary'
  ) {
    return tagType;
  }
  return 'info';
}

function getMixedChips(row: NormalizedFieldDiffItem): readonly FieldDiffMixedChip[] {
  const chips: FieldDiffMixedChip[] = [];
  for (const label of row.removedItems) {
    chips.push({ kind: 'removed', label });
  }
  for (const label of row.addedItems) {
    chips.push({ kind: 'added', label });
  }
  return chips;
}

function isCopiedCell(rowKey: string, side: FieldDiffSide): boolean {
  return copiedCellKey.value === `${rowKey}:${side}`;
}

async function copySideValue(row: NormalizedFieldDiffItem, side: FieldDiffSide): Promise<boolean> {
  // 脱敏或加密保护字段强制阻断剪贴板写入
  if (row.isMasked || row.isRedacted || !props.copyable || isUnmounted) {
    return false;
  }
  const text = side === 'old' ? row.oldCopyText : row.newCopyText;
  if (!text) {
    return false;
  }

  const mySeq = ++copySeq;
  try {
    await writeClipboard(text);
    if (isUnmounted || mySeq !== copySeq) {
      return false;
    }
    copiedCellKey.value = `${row.rowKey}:${side}`;
    clearCopiedTimer();
    copiedTimer = setTimeout(() => {
      copiedTimer = null;
      copiedCellKey.value = '';
    }, 2000);
    emit('copy', {
      fieldName: row.fieldName,
      fieldLabel: row.fieldLabel,
      side,
      text,
      item: row.raw,
    });
    ElMessage.success('已复制');
    return true;
  } catch (err: unknown) {
    if (isUnmounted || mySeq !== copySeq) {
      return false;
    }
    emit('copy-error', err);
    ElMessage.error('复制失败，请手动选择文本复制');
    return false;
  }
}

async function copyValue(fieldName: string, side: FieldDiffSide = 'new'): Promise<boolean> {
  const target = normalizedItems.value.find(item => item.fieldName === fieldName);
  if (!target) {
    return false;
  }
  return copySideValue(target, side);
}

function setRowExpanded(row: NormalizedFieldDiffItem, expanded: boolean): void {
  expandedMap.value[row.rowKey] = expanded;
  emit('expand-change', {
    fieldName: row.fieldName,
    expanded,
    mode: props.expandMode,
    item: row.raw,
  });
}

function toggleRowExpand(row: NormalizedFieldDiffItem): void {
  setRowExpanded(row, !expandedMap.value[row.rowKey]);
}

function expandRow(fieldName: string): boolean {
  const matched = normalizedItems.value.filter(item => item.fieldName === fieldName);
  if (matched.length === 0) {
    return false;
  }
  for (const row of matched) {
    setRowExpanded(row, true);
  }
  return true;
}

function collapseRow(fieldName: string): boolean {
  const matched = normalizedItems.value.filter(item => item.fieldName === fieldName);
  if (matched.length === 0) {
    return false;
  }
  for (const row of matched) {
    setRowExpanded(row, false);
  }
  return true;
}

function expandAll(): void {
  for (const row of normalizedItems.value) {
    setRowExpanded(row, true);
  }
}

function collapseAll(): void {
  for (const row of normalizedItems.value) {
    setRowExpanded(row, false);
  }
}

function openDetailDialog(fieldName: string): boolean {
  const target = normalizedItems.value.find(item => item.fieldName === fieldName);
  if (!target) {
    return false;
  }
  detailDialogFieldName.value = target.fieldName;
  detailDialogVisible.value = true;
  emit('expand-change', {
    fieldName: target.fieldName,
    expanded: true,
    mode: 'dialog',
    item: target.raw,
  });
  return true;
}

function closeDetailDialog(): void {
  if (!detailDialogVisible.value) {
    return;
  }
  const previous = dialogTarget.value;
  detailDialogVisible.value = false;
  detailDialogFieldName.value = '';
  if (previous) {
    emit('expand-change', {
      fieldName: previous.fieldName,
      expanded: false,
      mode: 'dialog',
      item: previous.raw,
    });
  }
}

function handleDialogVisibleChange(visible: boolean): void {
  if (!visible) {
    closeDetailDialog();
  }
}

onUnmounted(() => {
  isUnmounted = true;
  clearCopiedTimer();
});

defineExpose<AtengFieldDiffTableExpose>({
  copyValue,
  expandRow,
  collapseRow,
  expandAll,
  collapseAll,
  openDetailDialog,
  closeDetailDialog,
  getVisibleItems: () => visibleItems.value.map(item => item.raw),
  tableRef,
});
</script>

<template>
  <div class="at-field-diff-table" :class="[`at-field-diff-table--${internalLayout}`, customClass]">
    <!-- 顶部轻量工具栏 -->
    <div v-if="showToolbar || $slots.toolbar" class="at-field-diff-table__toolbar">
      <slot name="toolbar" v-bind="toolbarScope">
        <div v-if="showSummary" class="at-field-diff-table__summary">
          <span class="at-field-diff-table__summary-item">共 {{ summary.total }} 项</span>
          <span
            v-if="summary.added > 0"
            class="at-field-diff-table__summary-item at-field-diff-table__summary-item--added"
          >
            新增 {{ summary.added }}
          </span>
          <span
            v-if="summary.updated > 0"
            class="at-field-diff-table__summary-item at-field-diff-table__summary-item--updated"
          >
            修改 {{ summary.updated }}
          </span>
          <span
            v-if="summary.removed > 0"
            class="at-field-diff-table__summary-item at-field-diff-table__summary-item--removed"
          >
            移除 {{ summary.removed }}
          </span>
          <span
            v-if="summary.redacted > 0"
            class="at-field-diff-table__summary-item at-field-diff-table__summary-item--redacted"
          >
            脱敏保护 {{ summary.redacted }}
          </span>
        </div>

        <div class="at-field-diff-table__controls">
          <slot name="toolbar-extra" v-bind="toolbarScope" />
          <ElRadioGroup
            v-if="showLayoutToggle"
            :model-value="internalLayout"
            size="small"
            @update:model-value="handleLayoutRadioChange"
          >
            <ElRadioButton value="split">分列</ElRadioButton>
            <ElRadioButton value="inline">紧凑</ElRadioButton>
          </ElRadioGroup>
          <label v-if="showOnlyChangedToggle" class="at-field-diff-table__switch-wrap">
            <ElSwitch
              :model-value="internalOnlyChanged"
              size="small"
              @update:model-value="handleSwitchChange"
            />
            <span class="at-field-diff-table__switch-label">{{ onlyChangedLabel }}</span>
          </label>
        </div>
      </slot>
    </div>

    <!-- 主体结构化对比表格 -->
    <ElTable
      :ref="setTableRef"
      :data="visibleItems"
      :row-key="getRowKey"
      :border="border"
      :stripe="stripe"
      :size="size"
      :max-height="maxHeight"
      class="at-field-diff-table__table"
    >
      <template #empty>
        <slot
          name="empty"
          :is-filtered="isFilteredEmpty"
          :total-count="summary.total"
          :reset-filter="() => setOnlyChanged(false)"
        >
          <div class="at-field-diff-table__empty">
            <AtengEmpty
              :status="isFilteredEmpty ? 'search' : 'empty'"
              :description="isFilteredEmpty ? filteredEmptyText : emptyText"
              :image-size="100"
            >
              <ElButton
                v-if="isFilteredEmpty"
                size="small"
                type="primary"
                plain
                @click="setOnlyChanged(false)"
              >
                显示全部字段
              </ElButton>
            </AtengEmpty>
          </div>
        </slot>
      </template>

      <!-- 字段名列 -->
      <ElTableColumn :label="fieldColumnLabel" :width="fieldColumnWidth" min-width="140">
        <template #default="{ row, $index }">
          <template v-if="isValidRow(row)">
            <slot name="field" :item="asRow(row).raw" :row-index="$index">
              <div class="at-field-diff__field">
                <span class="at-field-diff__field-label">{{ asRow(row).fieldLabel }}</span>
                <span
                  v-if="showFieldName && asRow(row).showSubtitle"
                  class="at-field-diff__field-name"
                >
                  {{ asRow(row).fieldName }}
                </span>
                <span v-if="asRow(row).description" class="at-field-diff__field-desc">
                  {{ asRow(row).description }}
                </span>
              </div>
            </slot>
          </template>
        </template>
      </ElTableColumn>

      <!-- 变更动作列 -->
      <ElTableColumn
        :label="actionColumnLabel"
        :width="actionColumnWidth"
        align="center"
        min-width="96"
      >
        <template #default="{ row, $index }">
          <template v-if="isValidRow(row)">
            <slot
              name="action"
              :item="asRow(row).raw"
              :meta="getActionMeta(asRow(row))"
              :row-index="$index"
            >
              <ElTag
                size="small"
                effect="light"
                :type="getElTagType(getActionMeta(asRow(row)).tagType)"
                class="at-field-diff__tag"
                :class="{
                  'at-field-diff__tag--redacted': getActionMeta(asRow(row)).tagType === 'redacted',
                }"
              >
                {{ getActionMeta(asRow(row)).label }}
              </ElTag>
            </slot>
          </template>
        </template>
      </ElTableColumn>

      <!-- 分列对比模式 -->
      <template v-if="internalLayout === 'split'">
        <ElTableColumn :label="oldColumnLabel" min-width="200">
          <template #default="{ row, $index }">
            <template v-if="isValidRow(row)">
              <slot
                name="old-value"
                :item="asRow(row).raw"
                :value="asRow(row).oldDisplayText"
                :copy="() => copySideValue(asRow(row), 'old')"
                :is-masked="asRow(row).isMasked"
                :is-redacted="asRow(row).isRedacted"
                :row-index="$index"
              >
                <FieldDiffCell
                  side="old"
                  :field-label="asRow(row).fieldLabel"
                  :display-text="asRow(row).oldDisplayText"
                  :copy-text="asRow(row).oldCopyText"
                  :chips="asRow(row).removedItems"
                  :is-masked="asRow(row).isMasked"
                  :is-redacted="asRow(row).isRedacted"
                  :truncated="asRow(row).truncated"
                  :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                  :expand-mode="expandMode"
                  :collapse-length="collapseLength"
                  :collapse-lines="collapseLines"
                  :max-visible-chips="maxVisibleChips"
                  :copyable="copyable"
                  :is-copied="isCopiedCell(asRow(row).rowKey, 'old')"
                  :empty-value-text="emptyValueText"
                  :redacted-text="redactedText"
                  :truncated-text="truncatedText"
                  @copy="copySideValue(asRow(row), 'old')"
                  @toggle-expand="toggleRowExpand(asRow(row))"
                  @open-dialog="openDetailDialog(asRow(row).fieldName)"
                />
              </slot>
            </template>
          </template>
        </ElTableColumn>

        <ElTableColumn :label="newColumnLabel" min-width="200">
          <template #default="{ row, $index }">
            <template v-if="isValidRow(row)">
              <slot
                name="new-value"
                :item="asRow(row).raw"
                :value="asRow(row).newDisplayText"
                :copy="() => copySideValue(asRow(row), 'new')"
                :is-masked="asRow(row).isMasked"
                :is-redacted="asRow(row).isRedacted"
                :row-index="$index"
              >
                <FieldDiffCell
                  side="new"
                  :field-label="asRow(row).fieldLabel"
                  :display-text="asRow(row).newDisplayText"
                  :copy-text="asRow(row).newCopyText"
                  :chips="asRow(row).addedItems"
                  :is-masked="asRow(row).isMasked"
                  :is-redacted="asRow(row).isRedacted"
                  :truncated="asRow(row).truncated"
                  :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                  :expand-mode="expandMode"
                  :collapse-length="collapseLength"
                  :collapse-lines="collapseLines"
                  :max-visible-chips="maxVisibleChips"
                  :copyable="copyable"
                  :is-copied="isCopiedCell(asRow(row).rowKey, 'new')"
                  :empty-value-text="emptyValueText"
                  :redacted-text="redactedText"
                  :truncated-text="truncatedText"
                  @copy="copySideValue(asRow(row), 'new')"
                  @toggle-expand="toggleRowExpand(asRow(row))"
                  @open-dialog="openDetailDialog(asRow(row).fieldName)"
                />
              </slot>
            </template>
          </template>
        </ElTableColumn>
      </template>

      <!-- 紧凑同格对比模式 -->
      <ElTableColumn v-else :label="inlineColumnLabel" min-width="280">
        <template #default="{ row, $index }">
          <template v-if="isValidRow(row)">
            <slot
              name="inline-value"
              :item="asRow(row).raw"
              :old-value="asRow(row).oldDisplayText"
              :new-value="asRow(row).newDisplayText"
              :copy-old="() => copySideValue(asRow(row), 'old')"
              :copy-new="() => copySideValue(asRow(row), 'new')"
              :is-masked="asRow(row).isMasked"
              :is-redacted="asRow(row).isRedacted"
              :row-index="$index"
            >
              <FieldDiffCell
                v-if="asRow(row).addedItems.length > 0 || asRow(row).removedItems.length > 0"
                :side="asRow(row).addedItems.length > 0 ? 'new' : 'old'"
                :field-label="asRow(row).fieldLabel"
                :mixed-chips="getMixedChips(asRow(row))"
                :copy-text="asRow(row).newCopyText || asRow(row).oldCopyText"
                :is-masked="asRow(row).isMasked"
                :is-redacted="asRow(row).isRedacted"
                :truncated="asRow(row).truncated"
                :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                :expand-mode="expandMode"
                :collapse-length="collapseLength"
                :collapse-lines="collapseLines"
                :max-visible-chips="maxVisibleChips"
                :copyable="copyable"
                :is-copied="isCopiedCell(asRow(row).rowKey, asRow(row).newCopyText ? 'new' : 'old')"
                :empty-value-text="emptyValueText"
                :redacted-text="redactedText"
                :truncated-text="truncatedText"
                @copy="copySideValue(asRow(row), asRow(row).newCopyText ? 'new' : 'old')"
                @toggle-expand="toggleRowExpand(asRow(row))"
                @open-dialog="openDetailDialog(asRow(row).fieldName)"
              />

              <FieldDiffCell
                v-else-if="asRow(row).isRedacted"
                side="new"
                :field-label="asRow(row).fieldLabel"
                :display-text="asRow(row).newDisplayText || asRow(row).oldDisplayText"
                :is-masked="true"
                :is-redacted="true"
                :truncated="asRow(row).truncated"
                :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                :expand-mode="expandMode"
                :collapse-length="collapseLength"
                :collapse-lines="collapseLines"
                :copyable="false"
                :empty-value-text="emptyValueText"
                :redacted-text="redactedText"
                :truncated-text="truncatedText"
                @toggle-expand="toggleRowExpand(asRow(row))"
                @open-dialog="openDetailDialog(asRow(row).fieldName)"
              />

              <FieldDiffCell
                v-else-if="asRow(row).changeType === 'ADDED'"
                side="new"
                :field-label="asRow(row).fieldLabel"
                :display-text="asRow(row).newDisplayText"
                :copy-text="asRow(row).newCopyText"
                :is-masked="asRow(row).isMasked"
                :truncated="asRow(row).truncated"
                :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                :expand-mode="expandMode"
                :collapse-length="collapseLength"
                :collapse-lines="collapseLines"
                :copyable="copyable"
                :is-copied="isCopiedCell(asRow(row).rowKey, 'new')"
                :empty-value-text="emptyValueText"
                :redacted-text="redactedText"
                :truncated-text="truncatedText"
                @copy="copySideValue(asRow(row), 'new')"
                @toggle-expand="toggleRowExpand(asRow(row))"
                @open-dialog="openDetailDialog(asRow(row).fieldName)"
              />

              <FieldDiffCell
                v-else-if="asRow(row).changeType === 'REMOVED'"
                side="old"
                :field-label="asRow(row).fieldLabel"
                :display-text="asRow(row).oldDisplayText"
                :copy-text="asRow(row).oldCopyText"
                :is-masked="asRow(row).isMasked"
                :truncated="asRow(row).truncated"
                :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                :expand-mode="expandMode"
                :collapse-length="collapseLength"
                :collapse-lines="collapseLines"
                :copyable="copyable"
                :is-copied="isCopiedCell(asRow(row).rowKey, 'old')"
                :empty-value-text="emptyValueText"
                :redacted-text="redactedText"
                :truncated-text="truncatedText"
                @copy="copySideValue(asRow(row), 'old')"
                @toggle-expand="toggleRowExpand(asRow(row))"
                @open-dialog="openDetailDialog(asRow(row).fieldName)"
              />

              <div v-else class="at-field-diff__inline-pair">
                <FieldDiffCell
                  side="old"
                  :field-label="asRow(row).fieldLabel"
                  :display-text="asRow(row).oldDisplayText"
                  :copy-text="asRow(row).oldCopyText"
                  :is-masked="asRow(row).isMasked"
                  :truncated="false"
                  :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                  :expand-mode="expandMode"
                  :collapse-length="collapseLength"
                  :collapse-lines="collapseLines"
                  :copyable="copyable"
                  :is-copied="isCopiedCell(asRow(row).rowKey, 'old')"
                  :empty-value-text="emptyValueText"
                  :redacted-text="redactedText"
                  :truncated-text="truncatedText"
                  @copy="copySideValue(asRow(row), 'old')"
                  @toggle-expand="toggleRowExpand(asRow(row))"
                  @open-dialog="openDetailDialog(asRow(row).fieldName)"
                />
                <span class="at-field-diff__inline-arrow" aria-hidden="true">➔</span>
                <FieldDiffCell
                  side="new"
                  :field-label="asRow(row).fieldLabel"
                  :display-text="asRow(row).newDisplayText"
                  :copy-text="asRow(row).newCopyText"
                  :is-masked="asRow(row).isMasked"
                  :truncated="asRow(row).truncated"
                  :expanded="Boolean(expandedMap[asRow(row).rowKey])"
                  :expand-mode="expandMode"
                  :collapse-length="collapseLength"
                  :collapse-lines="collapseLines"
                  :copyable="copyable"
                  :is-copied="isCopiedCell(asRow(row).rowKey, 'new')"
                  :empty-value-text="emptyValueText"
                  :redacted-text="redactedText"
                  :truncated-text="truncatedText"
                  @copy="copySideValue(asRow(row), 'new')"
                  @toggle-expand="toggleRowExpand(asRow(row))"
                  @open-dialog="openDetailDialog(asRow(row).fieldName)"
                />
              </div>
            </slot>
          </template>
        </template>
      </ElTableColumn>
    </ElTable>

    <!-- 超长内容全文对照弹窗 -->
    <AtengDialog
      :model-value="detailDialogVisible"
      :title="dialogTarget ? `${dialogTarget.fieldLabel} - 变更详情对照` : '变更详情对照'"
      :width="dialogWidth"
      :show-confirm="false"
      cancel-text="关闭"
      :append-to-body="appendDialogToBody"
      destroy-on-close
      @update:model-value="handleDialogVisibleChange"
    >
      <div v-if="dialogTarget" class="at-field-diff__dialog-body">
        <div class="at-field-diff__dialog-meta">
          <span class="at-field-diff__field-name">{{ dialogTarget.fieldName }}</span>
          <ElTag
            size="small"
            effect="light"
            :type="getElTagType(getActionMeta(dialogTarget).tagType)"
            :class="{
              'at-field-diff__tag--redacted': getActionMeta(dialogTarget).tagType === 'redacted',
            }"
          >
            {{ getActionMeta(dialogTarget).label }}
          </ElTag>
          <span v-if="dialogTarget.truncated" class="at-field-diff__truncated-badge">
            {{ truncatedText }}（服务端已截断）
          </span>
        </div>

        <div class="at-field-diff__dialog-grid">
          <div class="at-field-diff__dialog-pane">
            <div class="at-field-diff__dialog-pane-header">
              <span>{{ oldColumnLabel }}</span>
              <ElButton
                v-if="
                  copyable &&
                  !dialogTarget.isMasked &&
                  !dialogTarget.isRedacted &&
                  dialogTarget.oldCopyText
                "
                size="small"
                text
                type="primary"
                @click="copySideValue(dialogTarget, 'old')"
              >
                {{ isCopiedCell(dialogTarget.rowKey, 'old') ? '✓ 已复制' : '复制' }}
              </ElButton>
            </div>
            <pre class="at-field-diff__dialog-pre">{{ dialogOldText }}</pre>
          </div>

          <div class="at-field-diff__dialog-pane">
            <div class="at-field-diff__dialog-pane-header">
              <span>{{ newColumnLabel }}</span>
              <ElButton
                v-if="
                  copyable &&
                  !dialogTarget.isMasked &&
                  !dialogTarget.isRedacted &&
                  dialogTarget.newCopyText
                "
                size="small"
                text
                type="primary"
                @click="copySideValue(dialogTarget, 'new')"
              >
                {{ isCopiedCell(dialogTarget.rowKey, 'new') ? '✓ 已复制' : '复制' }}
              </ElButton>
            </div>
            <pre class="at-field-diff__dialog-pre">{{ dialogNewText }}</pre>
          </div>
        </div>
      </div>
    </AtengDialog>
  </div>
</template>

<style scoped lang="scss" src="./style.scss"></style>
