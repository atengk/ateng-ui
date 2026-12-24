<script setup lang="ts">
/**
 * AtengFormCodeDrawer 代码与 Schema 导出抽屉。
 *
 * 提供四目标（SFC / AST / JSON Schema / Mock）高对比度 IDE 带行号即时预览、行数与体积统计、
 * 一键复制、原生 Blob 安全下载与编辑器插槽条件透传，并在卸载时 100% 清理定时器与临时 Blob URL。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, ref, useSlots, onUnmounted } from 'vue';
import { ElDrawer, ElRadioGroup, ElRadioButton, ElButton, ElMessage } from 'element-plus';
import type { FormSchema, CodeGeneratorTarget } from '../types';
import { CodeGenerator } from '../generator';

const props = withDefaults(
  defineProps<{
    /** 表单 AST Schema 对象 */
    schema: FormSchema;
    /** 抽屉标题 */
    title?: string;
  }>(),
  {
    title: '表单代码与 Schema 导出',
  },
);

const visible = defineModel<boolean>({ default: false });
const slots: ReturnType<typeof useSlots> = useSlots();
const hasCustomEditorSlot = computed<boolean>(() => Boolean(slots['code-editor']));

const activeTab = ref<CodeGeneratorTarget>('sfc');
const copySuccess = ref(false);
let copyResetTimer: ReturnType<typeof setTimeout> | null = null;
const activeRevokeTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** 当前选中的生成目标代码 */
const generatedCode = computed<string>(() => {
  if (!props.schema) return '';
  switch (activeTab.value) {
    case 'sfc':
      return CodeGenerator.toVueSfc(props.schema, {
        componentName: props.schema.id
          ? props.schema.id.replace(/[^a-zA-Z0-9]/g, '') || 'DynamicForm'
          : 'DynamicForm',
      });
    case 'ast':
      return CodeGenerator.toSchemaJson(props.schema);
    case 'json-schema':
      return JSON.stringify(CodeGenerator.toStandardJsonSchema(props.schema), null, 2);
    case 'mock':
      return JSON.stringify(CodeGenerator.toMockData(props.schema), null, 2);
    default:
      return '';
  }
});

const codeLines = computed<string[]>(() => {
  if (!generatedCode.value) return [];
  return generatedCode.value.split('\n');
});

const codeSizeLabel = computed<string>(() => {
  const bytes = new TextEncoder().encode(generatedCode.value).length;
  return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
});

/** 当前代码语言 */
const currentLanguage = computed<string>(() => {
  return activeTab.value === 'sfc' ? 'html' : 'json';
});

/** 当前文件导出下载默认文件名 */
const downloadFileName = computed<string>(() => {
  const baseName = props.schema.id || 'form';
  switch (activeTab.value) {
    case 'sfc':
      return `${baseName}.vue`;
    case 'ast':
      return `${baseName}.schema.json`;
    case 'json-schema':
      return `${baseName}.draft07.json`;
    case 'mock':
      return `${baseName}.mock.json`;
    default:
      return `${baseName}.txt`;
  }
});

/** 复制到剪贴板 */
const handleCopy = async () => {
  const code = generatedCode.value;
  if (!code) return;

  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
    } else {
      const textArea = document.createElement('textarea');
      textArea.value = code;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    copySuccess.value = true;
    ElMessage.success('代码已成功复制到剪贴板');
    if (copyResetTimer !== null) clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      copySuccess.value = false;
      copyResetTimer = null;
    }, 2000);
  } catch (error) {
    ElMessage.error(`复制失败: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/** 原生 Blob 文件安全下载 */
const handleDownload = () => {
  const code = generatedCode.value;
  if (!code) return;

  try {
    const mime =
      activeTab.value === 'sfc' ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([code], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadFileName.value;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    const revokeTimer = setTimeout(() => {
      URL.revokeObjectURL(url);
      activeRevokeTimers.delete(url);
    }, 1000);
    activeRevokeTimers.set(url, revokeTimer);
    ElMessage.success(`文件 ${downloadFileName.value} 下载已就绪`);
  } catch (error) {
    ElMessage.error(`下载文件失败: ${error instanceof Error ? error.message : String(error)}`);
  }
};

onUnmounted(() => {
  if (copyResetTimer !== null) {
    clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }
  activeRevokeTimers.forEach((timer, url) => {
    clearTimeout(timer);
    URL.revokeObjectURL(url);
  });
  activeRevokeTimers.clear();
});
</script>

<template>
  <ElDrawer
    v-model="visible"
    :title="title"
    size="min(760px, 100vw)"
    direction="rtl"
    destroy-on-close
    class="at-form-code-drawer"
  >
    <div class="at-form-code-drawer__body">
      <!-- 头部控制条 -->
      <div class="at-form-code-drawer__toolbar">
        <ElRadioGroup v-model="activeTab" size="small">
          <ElRadioButton value="sfc">Vue 3 SFC</ElRadioButton>
          <ElRadioButton value="ast">AST JSON</ElRadioButton>
          <ElRadioButton value="json-schema">JSON Schema</ElRadioButton>
          <ElRadioButton value="mock">Mock 数据</ElRadioButton>
        </ElRadioGroup>

        <div class="at-form-code-drawer__actions">
          <ElButton size="small" type="primary" plain @click="handleCopy">
            {{ copySuccess ? '已复制' : '一键复制' }}
          </ElButton>
          <ElButton size="small" type="success" plain @click="handleDownload">导出下载</ElButton>
        </div>
      </div>

      <!-- IDE 状态栏 -->
      <div class="at-code-meta-bar">
        <span class="at-code-filename">{{ downloadFileName }}</span>
        <span class="at-code-stats">{{ codeLines.length }} 行 · {{ codeSizeLabel }}</span>
      </div>

      <!-- 代码内容展示区：仅在外部显式传递时启用 #code-editor 插槽 -->
      <div class="at-form-code-drawer__content">
        <slot
          v-if="hasCustomEditorSlot"
          name="code-editor"
          :code="generatedCode"
          :language="currentLanguage"
          :tab="activeTab"
        />
        <div v-else class="at-code-ide-view">
          <div class="at-code-gutter" aria-hidden="true">
            <span v-for="lineNo in codeLines.length" :key="lineNo" class="at-code-lineno">
              {{ lineNo }}
            </span>
          </div>
          <pre class="at-form-code-pre"><code>{{ generatedCode }}</code></pre>
        </div>
      </div>
    </div>
  </ElDrawer>
</template>

<style scoped>
.at-form-code-drawer__body {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 10px;
}

.at-form-code-drawer__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-form-code-drawer__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.at-code-meta-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-radius: 6px 6px 0 0;
  background: var(--at-code-gutter-bg, #0b1120);
  border: 1px solid var(--at-code-border, #1e293b);
  border-bottom: none;
  margin-bottom: -10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
}

.at-code-filename {
  color: var(--at-code-key, #7dd3fc);
  font-weight: 600;
}

.at-code-stats {
  color: var(--at-code-gutter-fg, #64748b);
}

.at-form-code-drawer__content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border-radius: 0 0 6px 6px;
  background-color: var(--at-code-bg, #0f172a);
  border: 1px solid var(--at-code-border, #1e293b);
}

.at-code-ide-view {
  display: flex;
  min-height: 100%;
}

.at-code-gutter {
  display: flex;
  flex-direction: column;
  padding: 14px 10px;
  min-width: 34px;
  text-align: right;
  user-select: none;
  background: var(--at-code-gutter-bg, #0b1120);
  border-right: 1px solid var(--at-code-border, #1e293b);
  color: var(--at-code-gutter-fg, #64748b);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.65;
  flex-shrink: 0;
}

.at-form-code-pre {
  flex: 1;
  margin: 0;
  padding: 14px 16px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.65;
  color: var(--at-code-fg, #e2e8f0);
  white-space: pre;
  user-select: text;
}
</style>
