<script setup lang="ts">
/**
 * PropertyOptionsEditor 控件选项与动态数据源可视化编辑器（纯原生 HTML/CSS，零第三方 UI 依赖）。
 *
 * 遵循 ADR-0044 规约：
 * 1. 静态选项统一写入 `widget.props.options` 并清除旧版顶层 `widget.options`；
 * 2. 支持静态选项 (static)、数据字典 (dict) 与远程接口 (api) 三态切换配置。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { computed, ref, watch } from 'vue';
import type { FormWidget } from '../../types';
import type { DataSourceConfig, DataSourceOption } from '../../datasource/types';
import { getWidgetOptions } from '../../utils/widget';

interface Props {
  /** 当前编辑的控件 AST */
  widget: FormWidget;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update-widget': [patch: Partial<FormWidget>, debounced?: boolean];
}>();

type SourceMode = 'static' | 'dict' | 'api';

const dataSource = computed<DataSourceConfig | undefined>(() => {
  const ds = props.widget.props?.dataSource;
  if (ds && typeof ds === 'object' && 'type' in ds) {
    return ds as DataSourceConfig;
  }
  return undefined;
});

const sourceMode = computed<SourceMode>(() => {
  const type = dataSource.value?.type;
  if (type === 'dict' || type === 'api') {
    return type;
  }
  return 'static';
});

const activeMode = ref<SourceMode>(sourceMode.value);

watch(
  () => [props.widget.id, props.widget.props?.dataSource],
  () => {
    activeMode.value = sourceMode.value;
  },
  { immediate: true, deep: true },
);

const staticOptions = computed<DataSourceOption[]>(() => getWidgetOptions(props.widget));

const commitStaticOptions = (nextOptions: DataSourceOption[], debounced = true): void => {
  const nextProps: Record<string, unknown> = {
    ...(props.widget.props || {}),
    options: nextOptions,
  };
  delete nextProps.dataSource;
  emit('update-widget', { props: nextProps, options: undefined }, debounced);
};

const commitDataSource = (nextDs: DataSourceConfig, debounced = true): void => {
  const nextProps: Record<string, unknown> = {
    ...(props.widget.props || {}),
    dataSource: nextDs,
  };
  emit('update-widget', { props: nextProps, options: undefined }, debounced);
};

const switchSourceMode = (mode: SourceMode): void => {
  if (mode === activeMode.value) return;
  activeMode.value = mode;
  if (mode === 'static') {
    const existing = staticOptions.value;
    commitStaticOptions(
      existing.length > 0
        ? existing
        : [
            { label: '选项一', value: '1' },
            { label: '选项二', value: '2' },
          ],
      false,
    );
    return;
  }
  if (mode === 'dict') {
    commitDataSource(
      {
        type: 'dict',
        dictCode: dataSource.value?.dictCode || '',
        fieldMapping: dataSource.value?.fieldMapping,
      },
      false,
    );
    return;
  }
  commitDataSource(
    {
      type: 'api',
      url: dataSource.value?.url || '',
      method: dataSource.value?.method || 'GET',
      dependencies: dataSource.value?.dependencies || [],
      fieldMapping: dataSource.value?.fieldMapping || { label: 'label', value: 'value' },
    },
    false,
  );
};

const handleOptionLabelInput = (index: number, label: string): void => {
  const next = staticOptions.value.map((opt, idx) => (idx === index ? { ...opt, label } : opt));
  commitStaticOptions(next, true);
};

const handleOptionValueInput = (index: number, value: string): void => {
  const next = staticOptions.value.map((opt, idx) => (idx === index ? { ...opt, value } : opt));
  commitStaticOptions(next, true);
};

const handleAddOption = (): void => {
  const idx = staticOptions.value.length + 1;
  commitStaticOptions(
    [...staticOptions.value, { label: `选项${idx}`, value: `opt_${idx}` }],
    false,
  );
};

const handleRemoveOption = (index: number): void => {
  const next = staticOptions.value.filter((_, idx) => idx !== index);
  commitStaticOptions(next, false);
};

const handleDictFieldInput = (
  field: 'dictCode' | 'labelField' | 'valueField',
  val: string,
): void => {
  const current = dataSource.value || { type: 'dict' as const };
  if (field === 'dictCode') {
    commitDataSource({ ...current, type: 'dict', dictCode: val }, true);
    return;
  }
  const nextMapping = { ...(current.fieldMapping || {}) };
  if (field === 'labelField') {
    nextMapping.label = val || undefined;
  } else {
    nextMapping.value = val || undefined;
  }
  commitDataSource({ ...current, type: 'dict', fieldMapping: nextMapping }, true);
};

const handleApiFieldInput = (
  field: 'url' | 'method' | 'dependencies' | 'labelField' | 'valueField',
  val: string,
): void => {
  const current = dataSource.value || { type: 'api' as const, method: 'GET' as const };
  if (field === 'url') {
    commitDataSource({ ...current, type: 'api', url: val }, true);
  } else if (field === 'method') {
    commitDataSource({ ...current, type: 'api', method: val === 'POST' ? 'POST' : 'GET' }, false);
  } else if (field === 'dependencies') {
    const deps = val
      .split(/[,，]/)
      .map(s => s.trim())
      .filter(Boolean);
    commitDataSource({ ...current, type: 'api', dependencies: deps }, true);
  } else {
    const nextMapping = { ...(current.fieldMapping || {}) };
    if (field === 'labelField') {
      nextMapping.label = val || undefined;
    } else {
      nextMapping.value = val || undefined;
    }
    commitDataSource({ ...current, type: 'api', fieldMapping: nextMapping }, true);
  }
};
</script>

<template>
  <div class="at-prop-section">
    <div class="at-prop-section__title">候选项与数据源配置</div>

    <div class="at-prop-mode-group">
      <button
        type="button"
        class="at-prop-mode-btn"
        :class="{ 'is-active': activeMode === 'static' }"
        @click="switchSourceMode('static')"
      >
        静态选项
      </button>
      <button
        type="button"
        class="at-prop-mode-btn"
        :class="{ 'is-active': activeMode === 'dict' }"
        @click="switchSourceMode('dict')"
      >
        数据字典
      </button>
      <button
        type="button"
        class="at-prop-mode-btn"
        :class="{ 'is-active': activeMode === 'api' }"
        @click="switchSourceMode('api')"
      >
        远程接口
      </button>
    </div>

    <!-- 1. 静态选项编辑器 -->
    <div v-if="activeMode === 'static'" class="at-prop-opts-list">
      <div v-for="(opt, idx) in staticOptions" :key="idx" class="at-prop-opt-row">
        <input
          class="at-prop-mini-input"
          :value="opt.label"
          placeholder="展示标签 label"
          @input="handleOptionLabelInput(idx, ($event.target as HTMLInputElement).value)"
        />
        <input
          class="at-prop-mini-input"
          :value="opt.value == null ? '' : String(opt.value)"
          placeholder="选项值 value"
          @input="handleOptionValueInput(idx, ($event.target as HTMLInputElement).value)"
        />
        <button
          type="button"
          class="at-prop-del-btn"
          title="删除选项"
          @click="handleRemoveOption(idx)"
        >
          ×
        </button>
      </div>

      <button type="button" class="at-prop-add-btn" @click="handleAddOption">+ 添加选项</button>
    </div>

    <!-- 2. 数据字典配置 -->
    <div v-else-if="activeMode === 'dict'" class="at-prop-ds-form">
      <div class="at-prop-field">
        <label class="at-prop-label">字典编码 (dictCode)</label>
        <input
          class="at-prop-mini-input"
          :value="dataSource?.dictCode || ''"
          placeholder="例如: sys_user_status"
          @input="handleDictFieldInput('dictCode', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="at-prop-field-grid">
        <div class="at-prop-field">
          <label class="at-prop-label">Label 键名</label>
          <input
            class="at-prop-mini-input"
            :value="dataSource?.fieldMapping?.label || ''"
            placeholder="默认: label"
            @input="handleDictFieldInput('labelField', ($event.target as HTMLInputElement).value)"
          />
        </div>
        <div class="at-prop-field">
          <label class="at-prop-label">Value 键名</label>
          <input
            class="at-prop-mini-input"
            :value="dataSource?.fieldMapping?.value || ''"
            placeholder="默认: value"
            @input="handleDictFieldInput('valueField', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </div>

    <!-- 3. 远程 API 配置 -->
    <div v-else class="at-prop-ds-form">
      <div class="at-prop-field">
        <label class="at-prop-label">接口 URL（支持 &#123;&#123; 变量 &#125;&#125; 插值）</label>
        <input
          class="at-prop-mini-input"
          :value="dataSource?.url || ''"
          placeholder="例如: /api/cities?province={{province}}"
          @input="handleApiFieldInput('url', ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="at-prop-field-grid">
        <div class="at-prop-field">
          <label class="at-prop-label">请求方式</label>
          <select
            class="at-prop-mini-input"
            :value="dataSource?.method || 'GET'"
            @change="handleApiFieldInput('method', ($event.target as HTMLSelectElement).value)"
          >
            <option value="GET">GET</option>
            <option value="POST">POST</option>
          </select>
        </div>
        <div class="at-prop-field">
          <label class="at-prop-label">级联依赖字段</label>
          <input
            class="at-prop-mini-input"
            :value="(dataSource?.dependencies || []).join(', ')"
            placeholder="如: deptId, roleId"
            @input="handleApiFieldInput('dependencies', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
      <div class="at-prop-field-grid">
        <div class="at-prop-field">
          <label class="at-prop-label">Label 字段映射</label>
          <input
            class="at-prop-mini-input"
            :value="dataSource?.fieldMapping?.label || ''"
            placeholder="默认: label"
            @input="handleApiFieldInput('labelField', ($event.target as HTMLInputElement).value)"
          />
        </div>
        <div class="at-prop-field">
          <label class="at-prop-label">Value 字段映射</label>
          <input
            class="at-prop-mini-input"
            :value="dataSource?.fieldMapping?.value || ''"
            placeholder="默认: value"
            @input="handleApiFieldInput('valueField', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-prop-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter, #ebeef5);
  border-radius: 6px;
  background: var(--el-fill-color-lighter, #fafafa);
}

.at-prop-section__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-primary, #303133);
}

.at-prop-mode-group {
  display: flex;
  gap: 4px;
}

.at-prop-mode-btn {
  flex: 1;
  height: 26px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  background: var(--el-bg-color, #ffffff);
  color: var(--el-text-color-regular, #606266);
  font-size: 11px;
  cursor: pointer;
}

.at-prop-mode-btn.is-active {
  border-color: var(--el-color-primary, #409eff);
  background: var(--el-color-primary-light-9, #ecf5ff);
  color: var(--el-color-primary, #409eff);
  font-weight: 600;
}

.at-prop-opts-list,
.at-prop-ds-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.at-prop-opt-row {
  display: grid;
  grid-template-columns: 1fr 1fr 24px;
  gap: 4px;
  align-items: center;
}

.at-prop-field-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.at-prop-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.at-prop-label {
  font-size: 11px;
  color: var(--el-text-color-regular, #606266);
}

.at-prop-mini-input {
  width: 100%;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  box-sizing: border-box;
  font-size: 11px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  background: var(--el-bg-color, #ffffff);
  color: var(--el-text-color-primary, #303133);
}

.at-prop-del-btn {
  height: 24px;
  border: 1px solid var(--el-border-color-light, #e4e7ed);
  border-radius: 4px;
  background: var(--el-bg-color, #ffffff);
  color: var(--el-color-danger, #f56c6c);
  cursor: pointer;
  line-height: 1;
}

.at-prop-add-btn {
  height: 26px;
  border: 1px dashed var(--el-color-primary, #409eff);
  border-radius: 4px;
  background: transparent;
  color: var(--el-color-primary, #409eff);
  font-size: 11px;
  cursor: pointer;
}
</style>
