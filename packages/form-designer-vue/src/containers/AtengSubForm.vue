<script setup lang="ts">
/**
 * @atengk/form-designer-vue 动态明细子表单容器控件 (AtengSubForm)。
 *
 * 遵循 ADR-0044 规约，属于 DataContainer 数据容器：
 * 1. 支持 table 紧凑表格与 dialog-list 卡片弹窗双模交互；
 * 2. 原生支持二级列权限矩阵（items.childKey 的 hidden/readonly/editable/required 仲裁）；
 * 3. 表格编辑实时发射 cell-change / cell-blur 精细校验，弹窗模式保存前触发草稿字段全校验拦截。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, watch, onUnmounted } from 'vue';
import type { FormRule, FormWidget } from '../types';
import { defaultWidgetRegistry } from '../registry';
import type { FormWidgetRegistry } from '../registry';
import { formatReadonlyValue, type ReadonlyFormatOptions } from '../utils/format';
import { getWidgetOptions } from '../utils/widget';
import { AsyncValidatorEngine } from '../validator/AsyncValidatorEngine';

interface Props {
  widget: FormWidget;
  modelValue?: Array<Record<string, unknown>>;
  formData?: Record<string, unknown>;
  disabled?: boolean;
  readonly?: boolean;
  errors?: Record<string, string>;
  registry?: FormWidgetRegistry;
  isColumnVisible?: (child: FormWidget, rowIndex?: number) => boolean;
  isColumnReadonly?: (child: FormWidget, rowIndex?: number) => boolean;
  isColumnRequired?: (child: FormWidget, rowIndex?: number) => boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  formData: () => ({}),
  disabled: false,
  readonly: false,
  errors: () => ({}),
  registry: () => defaultWidgetRegistry,
  isColumnVisible: undefined,
  isColumnReadonly: undefined,
  isColumnRequired: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [rows: Array<Record<string, unknown>>];
  change: [rows: Array<Record<string, unknown>>];
  'row-add': [row: Record<string, unknown>, index: number];
  'row-delete': [row: Record<string, unknown>, index: number];
  'cell-change': [rowIndex: number, childModelKey: string, value: unknown];
  'cell-blur': [rowIndex: number, childModelKey: string];
}>();

const modalValidator = new AsyncValidatorEngine();
const dialogRef = ref<HTMLDialogElement | null>(null);
const supportsClosedBy =
  typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

onUnmounted(() => {
  const el = dialogRef.value;
  if (el?.open && typeof el.close === 'function') {
    el.close();
  }
  modalValidator.clearAll();
});

const rows = computed<Array<Record<string, unknown>>>(() => {
  return Array.isArray(props.modelValue) ? props.modelValue : [];
});

const children = computed<FormWidget[]>(() => {
  return props.widget.children || [];
});

const resolveColumnVisible = (child: FormWidget, rowIndex?: number): boolean => {
  if (props.isColumnVisible) {
    return props.isColumnVisible(child, rowIndex);
  }
  return child.props?.visible !== false;
};

const visibleChildren = computed<FormWidget[]>(() => {
  return children.value.filter(child => resolveColumnVisible(child));
});

const resolveColumnReadonly = (child: FormWidget, rowIndex?: number): boolean => {
  if (props.disabled) {
    return true;
  }
  if (props.isColumnReadonly) {
    return props.isColumnReadonly(child, rowIndex);
  }
  return props.readonly;
};

const resolveColumnRequired = (child: FormWidget, rowIndex?: number): boolean => {
  if (resolveColumnReadonly(child, rowIndex) || !resolveColumnVisible(child, rowIndex)) {
    return false;
  }
  if (props.isColumnRequired) {
    return props.isColumnRequired(child, rowIndex);
  }
  return Boolean(child.rules?.some(r => r.required));
};

const hasAnyEditableColumn = computed<boolean>(() => {
  if (props.disabled) return false;
  return visibleChildren.value.some(child => !resolveColumnReadonly(child));
});

const displayMode = computed<'table' | 'dialog-list'>(() => {
  return (props.widget.props?.displayMode as 'table' | 'dialog-list') || 'table';
});

const allowAdd = computed<boolean>(() => {
  if (props.readonly || props.disabled) return false;
  if (props.widget.props?.allowAdd === false) return false;
  const max = Number(props.widget.props?.maxRows);
  if (max > 0 && rows.value.length >= max) return false;
  return true;
});

const allowDelete = computed<boolean>(() => {
  if (props.readonly || props.disabled) return false;
  if (props.widget.props?.allowDelete === false) return false;
  const min = Number(props.widget.props?.minRows);
  if (min > 0 && rows.value.length <= min) return false;
  return true;
});

const formatCellReadonly = (child: FormWidget, value: unknown): string => {
  const opts = getWidgetOptions(child);
  if (opts.length > 0) {
    if (value == null || value === '') return '-';
    if (Array.isArray(value)) {
      if (value.length === 0) return '-';
      return value
        .map(v => {
          const hit = opts.find(opt => opt.value === v);
          return hit ? hit.label : String(v);
        })
        .join('，');
    }
    const matched = opts.find(opt => opt.value === value);
    if (matched) return matched.label;
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(' 至 ') : '-';
  }
  return formatReadonlyValue(value, (child.props || {}) as ReadonlyFormatOptions);
};

const createDefaultRow = (): Record<string, unknown> => {
  const row: Record<string, unknown> = {};
  for (const child of children.value) {
    if (child.modelKey) {
      row[child.modelKey] = child.defaultValue !== undefined ? child.defaultValue : '';
    }
  }
  return row;
};

const handleAddRow = (): void => {
  const newRow = createDefaultRow();
  const nextRows = [...rows.value, newRow];
  emit('update:modelValue', nextRows);
  emit('change', nextRows);
  emit('row-add', newRow, nextRows.length - 1);
};

const handleDeleteRow = (index: number): void => {
  const deletedRow = rows.value[index] || {};
  const nextRows = rows.value.filter((_, idx) => idx !== index);
  emit('row-delete', deletedRow, index);
  emit('update:modelValue', nextRows);
  emit('change', nextRows);
};

const handleCellChange = (rowIndex: number, modelKey: string, val: unknown): void => {
  const nextRows = rows.value.map((r, idx) => (idx === rowIndex ? { ...r, [modelKey]: val } : r));
  emit('update:modelValue', nextRows);
  emit('change', nextRows);
  emit('cell-change', rowIndex, modelKey, val);
};

const handleCellBlur = (rowIndex: number, modelKey: string): void => {
  emit('cell-blur', rowIndex, modelKey);
};

const getCellError = (rowIndex: number, childModelKey?: string): string | undefined => {
  if (!childModelKey || !props.widget.modelKey) return undefined;
  return props.errors?.[`${props.widget.modelKey}[${rowIndex}].${childModelKey}`];
};

// 弹窗表单交互状态与独立草稿校验状态 (dialog-list 模式，升级原生 <dialog closedby="any">)
const isModalOpen = ref<boolean>(false);
const editingRowIndex = ref<number>(-1);
const editingRowDraft = ref<Record<string, unknown>>({});
const modalErrors = ref<Record<string, string>>({});

watch(isModalOpen, open => {
  const el = dialogRef.value;
  if (!el) return;
  if (open) {
    if (!el.open && typeof el.showModal === 'function') {
      el.showModal();
    }
  } else if (el.open && typeof el.close === 'function') {
    el.close();
  }
});

const handleDialogClose = (): void => {
  if (isModalOpen.value) {
    isModalOpen.value = false;
  }
};

// Safari closedby="any" 回退：点击坐标落在弹窗内容盒外时关闭
const handleDialogBackdropClick = (event: MouseEvent): void => {
  if (supportsClosedBy) return;
  const dialog = dialogRef.value;
  if (!dialog || event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  const isInside =
    rect.top <= event.clientY &&
    event.clientY <= rect.top + rect.height &&
    rect.left <= event.clientX &&
    event.clientX <= rect.left + rect.width;
  if (!isInside) {
    isModalOpen.value = false;
  }
};

const openAddModal = (): void => {
  editingRowIndex.value = -1;
  editingRowDraft.value = createDefaultRow();
  modalErrors.value = {};
  isModalOpen.value = true;
};

const openEditModal = (index: number): void => {
  editingRowIndex.value = index;
  editingRowDraft.value = { ...(rows.value[index] || {}) };
  modalErrors.value = {};
  isModalOpen.value = true;
};

const validateModalDraft = async (): Promise<boolean> => {
  const rowIdx = editingRowIndex.value >= 0 ? editingRowIndex.value : undefined;
  const nextErrors: Record<string, string> = {};

  for (const child of visibleChildren.value) {
    const key = child.modelKey;
    if (!key || resolveColumnReadonly(child, rowIdx)) continue;

    const rules: FormRule[] = Array.isArray(child.rules) ? [...child.rules] : [];
    if (resolveColumnRequired(child, rowIdx) && !rules.some(r => Boolean(r.required))) {
      rules.unshift({
        required: true,
        message: `${child.label || key}为必填项`,
      });
    }
    if (rules.length === 0) continue;

    const res = await modalValidator.validateField(
      `modal_${key}`,
      rules,
      editingRowDraft.value[key],
      editingRowDraft.value,
    );
    if (!res.valid && res.error) {
      nextErrors[key] = res.error;
    }
  }

  modalErrors.value = nextErrors;
  return Object.keys(nextErrors).length === 0;
};

const saveModalDraft = async (): Promise<void> => {
  const isValid = await validateModalDraft();
  if (!isValid) return;

  if (editingRowIndex.value === -1) {
    const nextRows = [...rows.value, { ...editingRowDraft.value }];
    emit('update:modelValue', nextRows);
    emit('change', nextRows);
    emit('row-add', editingRowDraft.value, nextRows.length - 1);
  } else {
    const nextRows = rows.value.map((r, idx) =>
      idx === editingRowIndex.value ? { ...editingRowDraft.value } : r,
    );
    emit('update:modelValue', nextRows);
    emit('change', nextRows);
  }
  isModalOpen.value = false;
};
</script>

<template>
  <div class="at-subform" :class="[`mode-${displayMode}`, { 'is-readonly': readonly }]">
    <div class="at-subform-header">
      <div class="at-subform-title">
        <span>{{ widget.label || '明细子表单' }}</span>
        <span class="at-subform-count">({{ rows.length }} 条明细)</span>
      </div>
      <button
        v-if="allowAdd"
        type="button"
        class="at-subform-btn at-subform-btn-add"
        @click="displayMode === 'dialog-list' ? openAddModal() : handleAddRow()"
      >
        + {{ widget.props?.addButtonText || '新增一行' }}
      </button>
    </div>

    <!-- 模式一：紧凑表格模式 (table) -->
    <div v-if="displayMode === 'table'" class="at-subform-table-wrapper">
      <table class="at-subform-table">
        <thead>
          <tr>
            <th class="col-index">#</th>
            <th v-for="child in visibleChildren" :key="child.id">
              <span v-if="resolveColumnRequired(child)" class="at-subform-required-asterisk"
                >*</span
              >
              {{ child.label || child.modelKey }}
            </th>
            <th v-if="allowDelete" class="col-action">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0" class="at-subform-empty-row">
            <td :colspan="visibleChildren.length + (allowDelete ? 2 : 1)">
              <div class="at-subform-empty-text">
                {{ widget.props?.emptyText || '暂无明细数据' }}
              </div>
            </td>
          </tr>
          <tr v-for="(row, rIdx) in rows" :key="rIdx">
            <td class="col-index">{{ rIdx + 1 }}</td>
            <td
              v-for="child in visibleChildren"
              :key="child.id"
              class="at-subform-cell"
              :class="{ 'has-error': Boolean(getCellError(rIdx, child.modelKey)) }"
            >
              <!-- 只读脱壳渲染 -->
              <span v-if="resolveColumnReadonly(child, rIdx)" class="at-subform-readonly-cell">
                {{ formatCellReadonly(child, child.modelKey ? row[child.modelKey] : '') }}
              </span>

              <!-- 编辑控件渲染 -->
              <div v-else class="at-subform-cell-editor">
                <component
                  :is="registry.get(child.type)?.component"
                  v-if="registry.get(child.type) && child.modelKey"
                  :widget="child"
                  :model-value="row[child.modelKey]"
                  :form-data="formData"
                  :disabled="disabled"
                  size="small"
                  @update:model-value="
                    (val: unknown) => child.modelKey && handleCellChange(rIdx, child.modelKey, val)
                  "
                  @blur="() => child.modelKey && handleCellBlur(rIdx, child.modelKey)"
                />
                <span v-else>{{ child.modelKey ? row[child.modelKey] : '-' }}</span>

                <div v-if="getCellError(rIdx, child.modelKey)" class="at-subform-cell-error">
                  {{ getCellError(rIdx, child.modelKey) }}
                </div>
              </div>
            </td>

            <td v-if="allowDelete" class="col-action">
              <button
                type="button"
                class="at-subform-btn-delete"
                title="删除此行"
                @click="handleDeleteRow(rIdx)"
              >
                删除
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 模式二：卡片列表与弹窗填报 (dialog-list) -->
    <div v-else class="at-subform-list-wrapper">
      <div v-if="rows.length === 0" class="at-subform-empty-box">
        {{ widget.props?.emptyText || '暂无明细卡片数据' }}
      </div>
      <div v-for="(row, rIdx) in rows" :key="rIdx" class="at-subform-card-item">
        <div class="card-item-header">
          <span class="card-item-badge">#{{ rIdx + 1 }}</span>
          <div class="card-item-actions">
            <button
              v-if="!disabled && (!readonly || hasAnyEditableColumn)"
              type="button"
              class="at-subform-btn-link"
              @click="openEditModal(rIdx)"
            >
              编辑
            </button>
            <button
              v-if="allowDelete"
              type="button"
              class="at-subform-btn-link is-danger"
              @click="handleDeleteRow(rIdx)"
            >
              删除
            </button>
          </div>
        </div>

        <div class="card-item-fields">
          <div v-for="child in visibleChildren" :key="child.id" class="card-field-row">
            <span class="card-field-label">{{ child.label || child.modelKey }}:</span>
            <span class="card-field-val">
              {{ formatCellReadonly(child, child.modelKey ? row[child.modelKey] : '') }}
            </span>
            <div v-if="getCellError(rIdx, child.modelKey)" class="at-subform-cell-error">
              {{ getCellError(rIdx, child.modelKey) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 弹窗填报原生 dialog (dialog-list 专用，支持 Esc 与遮罩轻点关闭) -->
    <dialog
      ref="dialogRef"
      class="at-form-dialog at-subform-dialog"
      closedby="any"
      :aria-label="editingRowIndex === -1 ? '新增明细条目' : `编辑第 ${editingRowIndex + 1} 行条目`"
      @close="handleDialogClose"
      @click="handleDialogBackdropClick"
    >
      <div v-if="isModalOpen" class="at-subform-modal-content">
        <div class="modal-header">
          <h4>
            {{ editingRowIndex === -1 ? '新增明细条目' : `编辑第 ${editingRowIndex + 1} 行条目` }}
          </h4>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="关闭明细弹窗"
            @click="isModalOpen = false"
          >
            ×
          </button>
        </div>
        <div class="modal-body">
          <div
            v-for="child in visibleChildren"
            :key="child.id"
            class="modal-form-item"
            :class="{ 'has-error': Boolean(child.modelKey && modalErrors[child.modelKey]) }"
          >
            <label class="modal-form-label">
              <span
                v-if="
                  resolveColumnRequired(child, editingRowIndex >= 0 ? editingRowIndex : undefined)
                "
                class="at-subform-required-asterisk"
              >
                *
              </span>
              {{ child.label || child.modelKey }}
            </label>
            <span
              v-if="
                resolveColumnReadonly(child, editingRowIndex >= 0 ? editingRowIndex : undefined)
              "
              class="at-subform-readonly-cell"
            >
              {{ formatCellReadonly(child, child.modelKey ? editingRowDraft[child.modelKey] : '') }}
            </span>
            <component
              :is="registry.get(child.type)?.component"
              v-else-if="registry.get(child.type) && child.modelKey"
              :widget="child"
              :model-value="editingRowDraft[child.modelKey]"
              :form-data="formData"
              @update:model-value="
                (val: unknown) => {
                  if (child.modelKey) {
                    editingRowDraft[child.modelKey] = val;
                    if (modalErrors[child.modelKey]) {
                      delete modalErrors[child.modelKey];
                    }
                  }
                }
              "
            />
            <div v-if="child.modelKey && modalErrors[child.modelKey]" class="at-subform-cell-error">
              {{ modalErrors[child.modelKey] }}
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="at-subform-btn" @click="isModalOpen = false">取消</button>
          <button
            type="button"
            class="at-subform-btn at-subform-btn-primary"
            @click="saveModalDraft"
          >
            保存
          </button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.at-subform {
  width: 100%;
  margin-bottom: 20px;
  box-sizing: border-box;
}

.at-subform-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.at-subform-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--at-form-text-color, #1e293b);
  display: flex;
  align-items: center;
  gap: 8px;
}

.at-subform-count {
  font-size: 13px;
  font-weight: normal;
  color: var(--at-form-subtext-color, #64748b);
}

.at-subform-required-asterisk {
  color: var(--el-color-danger, #ef4444);
  margin-right: 3px;
  font-weight: 700;
}

.at-subform-btn {
  padding: 6px 14px;
  font-size: 13px;
  border-radius: 6px;
  cursor: pointer;
  border: 1px solid var(--at-form-border-color, #cbd5e1);
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-text-color, #334155);
}

.at-subform-btn-add,
.at-subform-btn-primary {
  background: var(--at-form-primary-color, #3b82f6);
  color: #ffffff;
  border-color: var(--at-form-primary-color, #3b82f6);
}

.at-subform-table-wrapper {
  overflow-x: auto;
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 8px;
}

.at-subform-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

.at-subform-table th {
  background: var(--at-form-header-bg, #f8fafc);
  padding: 10px 12px;
  font-weight: 600;
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
  color: var(--at-form-text-color, #1e293b);
}

.at-subform-table td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--at-form-border-color, #f1f5f9);
  vertical-align: middle;
}

.col-index {
  width: 44px;
  text-align: center;
}

.col-action {
  width: 70px;
  text-align: center;
}

.at-subform-cell.has-error {
  background-color: var(--el-color-danger-light-9, #fef2f2);
}

.at-subform-readonly-cell {
  color: var(--at-form-text-color, #1e293b);
  user-select: text;
}

.at-subform-cell-error {
  color: var(--el-color-danger, #ef4444);
  font-size: 12px;
  margin-top: 4px;
}

.at-subform-btn-delete {
  background: none;
  border: none;
  color: var(--el-color-danger, #ef4444);
  cursor: pointer;
  font-size: 12px;
}

.at-subform-empty-text,
.at-subform-empty-box {
  text-align: center;
  color: var(--at-form-placeholder-color, #94a3b8);
  padding: 24px;
  font-size: 13px;
}

.at-subform-list-wrapper {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.at-subform-card-item {
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 8px;
  padding: 12px 16px;
  background: var(--at-form-bg-color, #ffffff);
}

.card-item-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.card-item-badge {
  font-weight: 600;
  font-size: 13px;
  color: var(--at-form-primary-color, #3b82f6);
}

.card-item-actions {
  display: flex;
  gap: 12px;
}

.at-subform-btn-link {
  background: none;
  border: none;
  color: var(--at-form-primary-color, #3b82f6);
  font-size: 13px;
  cursor: pointer;
}

.at-subform-btn-link.is-danger {
  color: var(--at-form-danger-color, #ef4444);
}

.card-field-row {
  display: flex;
  gap: 8px;
  font-size: 13px;
  margin-bottom: 4px;
}

.card-field-label {
  color: var(--at-form-subtext-color, #64748b);
  min-width: 80px;
}

.card-field-val {
  color: var(--at-form-text-color, #1e293b);
  font-weight: 500;
}

.at-subform-dialog {
  padding: 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  width: min(520px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-shadow: var(--at-form-shadow-md, 0 10px 25px rgba(0, 0, 0, 0.2));
}

.at-subform-dialog[open] {
  display: flex;
}

.at-subform-modal-content {
  width: 100%;
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-text-color, #0f172a);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 10px;
  padding: 20px;
  box-sizing: border-box;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.modal-header h4 {
  margin: 0;
  font-size: 16px;
  color: var(--at-form-text-color, #0f172a);
}

.modal-close-btn {
  background: none;
  border: none;
  color: var(--at-form-subtext-color, #64748b);
  font-size: 20px;
  cursor: pointer;
}

.modal-close-btn:hover {
  color: var(--at-form-text-color, #0f172a);
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 20px;
}

.modal-form-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-form-label {
  font-size: 13px;
  color: var(--at-form-label-color, #475569);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
