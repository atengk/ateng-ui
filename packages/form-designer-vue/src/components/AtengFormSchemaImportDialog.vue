<script setup lang="ts">
/**
 * AtengFormSchemaImportDialog Schema JSON 导入弹窗。
 *
 * 采用原生 <dialog closedby="any"> + showModal() 实现无障碍聚焦陷阱与 Esc/遮罩关闭，
 * 附带 Safari closedby 回退判定，支持粘贴或上传 .json 文件并自动识别 AST Schema 与 Draft-07 JSON Schema。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref, watch, onUnmounted } from 'vue';
import type { FormSchema } from '../types';
import { safeParseSchemaJson } from '../generator';

const visible = defineModel<boolean>({ default: false });

const emit = defineEmits<{
  import: [schema: FormSchema, source: 'ast' | 'json-schema'];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const rawText = ref<string>('');
const errorMsg = ref<string>('');
const detectedHint = ref<string>('');

const supportsClosedBy =
  typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

const sampleDraft07 = JSON.stringify(
  {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    title: '客户线索登记表',
    properties: {
      customerName: { type: 'string', title: '客户姓名', minLength: 2 },
      contactEmail: { type: 'string', title: '联系邮箱', format: 'email' },
      budget: { type: 'number', title: '预期预算（元）', minimum: 1000 },
      stage: { type: 'string', title: '跟进阶段', enum: ['线索', '方案', '商务', '签约'] },
    },
    required: ['customerName', 'contactEmail'],
  },
  null,
  2,
);

const syncDialogState = (open: boolean): void => {
  const el = dialogRef.value;
  if (!el) return;
  if (open) {
    errorMsg.value = '';
    detectedHint.value = '';
    if (!el.open && typeof el.showModal === 'function') {
      el.showModal();
    }
  } else if (el.open && typeof el.close === 'function') {
    el.close();
  }
};

watch(visible, open => {
  syncDialogState(open);
});

const handleDialogClose = (): void => {
  if (visible.value) {
    visible.value = false;
  }
};

// Safari closedby="any" 回退：仅当点击坐标落在内容框外部时关闭
const handleBackdropClick = (event: MouseEvent): void => {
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
    visible.value = false;
  }
};

const handlePreviewParse = (): void => {
  const res = safeParseSchemaJson(rawText.value);
  if (!res.ok || !res.schema || !res.source) {
    errorMsg.value = res.error || '解析失败';
    detectedHint.value = '';
    return;
  }
  errorMsg.value = '';
  detectedHint.value =
    res.source === 'json-schema'
      ? `识别为标准 JSON Schema Draft-07，共 ${res.schema.widgetList.length} 个顶级字段`
      : `识别为三段式 FormSchema AST，共 ${res.schema.widgetList.length} 个顶级节点`;
};

const handleFillSample = (): void => {
  rawText.value = sampleDraft07;
  handlePreviewParse();
};

const handleFileSelected = async (evt: Event): Promise<void> => {
  const input = evt.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    rawText.value = await file.text();
    handlePreviewParse();
  } catch (err) {
    errorMsg.value = `读取文件失败：${err instanceof Error ? err.message : String(err)}`;
  } finally {
    input.value = '';
  }
};

const handleConfirmImport = (): void => {
  const res = safeParseSchemaJson(rawText.value);
  if (!res.ok || !res.schema || !res.source) {
    errorMsg.value = res.error || '解析失败，请检查 JSON 格式';
    return;
  }
  emit('import', res.schema, res.source);
  visible.value = false;
  rawText.value = '';
  detectedHint.value = '';
};

onUnmounted(() => {
  const el = dialogRef.value;
  if (el?.open && typeof el.close === 'function') {
    el.close();
  }
});
</script>

<template>
  <dialog
    ref="dialogRef"
    class="at-form-dialog at-import-dialog"
    closedby="any"
    aria-labelledby="at-import-dialog-title"
    @close="handleDialogClose"
    @click="handleBackdropClick"
  >
    <div class="at-import-dialog__panel">
      <header class="at-import-dialog__header">
        <div>
          <h3 id="at-import-dialog-title" class="at-import-dialog__title">导入表单 Schema</h3>
          <p class="at-import-dialog__subtitle">
            支持三段式 FormSchema AST 与标准 JSON Schema Draft-07 自动识别逆向解析
          </p>
        </div>
        <button
          type="button"
          class="at-import-dialog__close"
          aria-label="关闭导入弹窗"
          @click="visible = false"
        >
          ×
        </button>
      </header>

      <div class="at-import-dialog__toolbar">
        <button type="button" class="at-import-btn" @click="fileInputRef?.click()">
          选择 .json 文件
        </button>
        <button type="button" class="at-import-btn" @click="handleFillSample">
          填入 Draft-07 示例
        </button>
        <button type="button" class="at-import-btn" @click="handlePreviewParse">校验语法</button>
        <input
          ref="fileInputRef"
          type="file"
          accept=".json,application/json"
          class="at-import-file-input"
          @change="handleFileSelected"
        />
      </div>

      <textarea
        v-model="rawText"
        class="at-import-textarea"
        spellcheck="false"
        placeholder='请在此粘贴 FormSchema JSON（含 "widgetList"）或 JSON Schema Draft-07（含 "properties"）...'
        @input="errorMsg = ''"
      />

      <div v-if="errorMsg" class="at-import-msg is-error" role="alert">{{ errorMsg }}</div>
      <div v-else-if="detectedHint" class="at-import-msg is-success" role="status">
        {{ detectedHint }}
      </div>

      <footer class="at-import-dialog__footer">
        <button type="button" class="at-import-btn" @click="visible = false">取消</button>
        <button type="button" class="at-import-btn is-primary" @click="handleConfirmImport">
          导入并覆盖画布
        </button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.at-import-dialog {
  padding: 0;
  border: none;
  border-radius: 12px;
  background: transparent;
  width: min(680px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-shadow: 0 20px 48px rgba(15, 23, 42, 0.28);
}

.at-import-dialog[open] {
  display: flex;
}

.at-import-dialog__panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 12px;
  padding: 20px;
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-text-color, #0f172a);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 12px;
  box-sizing: border-box;
}

.at-import-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.at-import-dialog__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.at-import-dialog__subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--at-form-subtext-color, #64748b);
}

.at-import-dialog__close {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--at-form-subtext-color, #64748b);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.at-import-dialog__close:hover {
  background: var(--at-form-fill-subtle, #f1f5f9);
  color: var(--at-form-text-color, #0f172a);
}

.at-import-dialog__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.at-import-file-input {
  display: none;
}

.at-import-textarea {
  width: 100%;
  min-height: 260px;
  max-height: 48vh;
  padding: 12px;
  box-sizing: border-box;
  border-radius: 8px;
  border: 1px solid var(--at-code-border, #1e293b);
  background: var(--at-code-bg, #0f172a);
  color: var(--at-code-fg, #e2e8f0);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
}

.at-import-textarea:focus-visible {
  box-shadow: 0 0 0 2px var(--at-form-primary-color, #3b82f6);
}

.at-import-msg {
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
}

.at-import-msg.is-error {
  background: var(--at-form-danger-soft-bg, #fef2f2);
  border: 1px solid var(--at-form-danger-soft-border, #fecaca);
  color: var(--at-form-danger-color, #dc2626);
}

.at-import-msg.is-success {
  background: var(--at-form-success-soft-bg, #f0fdf4);
  border: 1px solid var(--at-form-success-soft-border, #bbf7d0);
  color: var(--at-form-success-color, #16a34a);
}

.at-import-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.at-import-btn {
  height: 32px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid var(--at-form-border-strong, #cbd5e1);
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-label-color, #334155);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.at-import-btn:hover {
  border-color: var(--at-form-primary-color, #3b82f6);
  color: var(--at-form-primary-color, #3b82f6);
}

.at-import-btn.is-primary {
  background: var(--at-form-primary-color, #3b82f6);
  border-color: var(--at-form-primary-color, #3b82f6);
  color: #ffffff;
}

.at-import-btn.is-primary:hover {
  filter: brightness(1.08);
  color: #ffffff;
}
</style>
