<script setup lang="ts">
/**
 * AtengFormPropertyPanel 属性面板自举渲染组件。
 *
 * 1. 内部直接调用 <AtengFormRenderer /> 递归自举渲染控件专有 Props 配置面板与全局 FormConfig；
 * 2. 具备“基础、扩展、校验、联动、布局”五段式 Tab；
 * 3. 基础面板内置默认值、disabled/readonly 开关与重名 modelKey 实时告警；
 * 4. 仅在外部传入 #custom-property 时条件渲染自定义逃生门插槽。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, watch, useSlots } from 'vue';
import type { FormWidget, FormConfig, FormSchema } from '../types';
import { defaultWidgetRegistry } from '../registry';
import type { FormWidgetRegistry } from '../registry';
import { getWidgetPropsConfigSchema, globalFormConfigSchema } from '../utils/propertyPresets';
import { isOptionWidgetType, isSubFormWidget } from '../utils/widget';
import AtengFormRenderer from './AtengFormRenderer.vue';
import PropertyOptionsEditor from './property/PropertyOptionsEditor.vue';
import PropertyRulesEditor from './property/PropertyRulesEditor.vue';
import PropertyDynamicRulesEditor from './property/PropertyDynamicRulesEditor.vue';

interface Props {
  /** 当前活动选中的控件实体 */
  activeWidget?: FormWidget | null;
  /** 全局表单配置 */
  formConfig?: FormConfig;
  /** 控件注册中心 */
  registry?: FormWidgetRegistry;
  /** 当前重复出现的 modelKey 列表（用于设计态重名告警） */
  duplicateModelKeys?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  activeWidget: null,
  formConfig: () => ({}),
  registry: () => defaultWidgetRegistry,
  duplicateModelKeys: () => [],
});

const emit = defineEmits<{
  'update-widget': [patch: Partial<FormWidget>, debounced?: boolean];
  'update-form-config': [patch: Partial<FormConfig>];
}>();

const slots: ReturnType<typeof useSlots> = useSlots();
const hasCustomPropertySlot = computed<boolean>(() => Boolean(slots['custom-property']));

type PropTab = 'basic' | 'props' | 'rules' | 'logic' | 'layout';
const activePropTab = ref<PropTab>('basic');

const isFieldWidget = computed<boolean>(() => {
  if (!props.activeWidget) return false;
  return !props.activeWidget.isContainer && !isSubFormWidget(props.activeWidget);
});

const supportsOptions = computed<boolean>(() => {
  return Boolean(props.activeWidget && isOptionWidgetType(props.activeWidget.type));
});

const isDuplicateKey = computed<boolean>(() => {
  const key = props.activeWidget?.modelKey?.trim();
  if (!key) return false;
  return props.duplicateModelKeys.includes(key);
});

const widgetPropsSchema = computed<FormSchema | null>(() => {
  if (!props.activeWidget) {
    return null;
  }
  const registered = props.registry.get(props.activeWidget.type);
  if (registered && registered.propsConfigSchema) {
    return registered.propsConfigSchema;
  }
  return getWidgetPropsConfigSchema(props.activeWidget);
});

const widgetPropsData = ref<Record<string, unknown>>({});
const formConfigData = ref<Record<string, unknown>>({});

watch(
  () => props.activeWidget,
  widget => {
    if (widget) {
      widgetPropsData.value = { ...(widget.props || {}) };
      if (!isFieldWidget.value && activePropTab.value === 'rules') {
        activePropTab.value = 'basic';
      }
    }
  },
  { immediate: true, deep: true },
);

watch(
  () => props.formConfig,
  cfg => {
    // 为全局配置补齐默认 size / layout / labelPosition，防止下拉框呈现空占位“请选择”
    formConfigData.value = {
      layout: 'vertical',
      labelPosition: 'top',
      size: 'default',
      colon: true,
      scrollToError: true,
      ...cfg,
    };
  },
  { immediate: true, deep: true },
);

const handleBasicFieldInput = (key: string, value: unknown): void => {
  if (!props.activeWidget) return;
  emit('update-widget', { [key]: value }, true);
};

const handlePropFlagChange = (key: 'disabled' | 'readonly', checked: boolean): void => {
  if (!props.activeWidget) return;
  emit('update-widget', { props: { ...(props.activeWidget.props || {}), [key]: checked } }, false);
};

const handleRequiredChange = (checked: boolean): void => {
  if (!props.activeWidget) return;
  const currentRules = props.activeWidget.rules ? [...props.activeWidget.rules] : [];
  const reqIdx = currentRules.findIndex(r => r.required);
  if (checked) {
    if (reqIdx < 0) {
      currentRules.unshift({
        required: true,
        message: `${props.activeWidget.label || '此项'}不能为空`,
      });
    }
  } else if (reqIdx >= 0) {
    currentRules.splice(reqIdx, 1);
  }
  emit('update-widget', { rules: currentRules }, false);
};

const handleLayoutChange = (key: 'span' | 'offset', val: number): void => {
  if (!props.activeWidget) return;
  const clamped =
    key === 'span' ? Math.min(24, Math.max(1, val || 24)) : Math.min(24, Math.max(0, val || 0));
  const newLayout = { ...(props.activeWidget.layout || {}), [key]: clamped };
  emit('update-widget', { layout: newLayout }, false);
};

const handlePropsFormUpdate = (data: Record<string, unknown>): void => {
  widgetPropsData.value = data;
  emit('update-widget', { props: { ...(props.activeWidget?.props || {}), ...data } }, true);
};

const handleGlobalConfigFormUpdate = (data: Record<string, unknown>): void => {
  formConfigData.value = data;
  emit('update-form-config', { ...data });
};
</script>

<template>
  <aside class="at-form-property-panel">
    <div class="at-prop-header">
      <div class="at-prop-header__left">
        <span class="at-prop-header__title">
          {{ activeWidget ? '控件属性' : '表单全局配置' }}
        </span>
        <span v-if="activeWidget" class="at-prop-badge" :data-type="activeWidget.type">
          {{ activeWidget.type }}
        </span>
        <span v-else class="at-prop-badge is-global">Global Config</span>
      </div>
    </div>

    <div v-if="activeWidget" class="at-prop-content">
      <div class="at-prop-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="at-prop-tab-btn"
          :class="{ 'is-active': activePropTab === 'basic' }"
          :aria-selected="activePropTab === 'basic'"
          @click="activePropTab = 'basic'"
        >
          基础参数
        </button>
        <button
          type="button"
          role="tab"
          class="at-prop-tab-btn"
          :class="{ 'is-active': activePropTab === 'props' }"
          :aria-selected="activePropTab === 'props'"
          @click="activePropTab = 'props'"
        >
          专用扩展
        </button>
        <button
          v-if="isFieldWidget"
          type="button"
          role="tab"
          class="at-prop-tab-btn"
          :class="{ 'is-active': activePropTab === 'rules' }"
          :aria-selected="activePropTab === 'rules'"
          @click="activePropTab = 'rules'"
        >
          校验规则
        </button>
        <button
          type="button"
          role="tab"
          class="at-prop-tab-btn"
          :class="{ 'is-active': activePropTab === 'logic' }"
          :aria-selected="activePropTab === 'logic'"
          @click="activePropTab = 'logic'"
        >
          动态联动
        </button>
        <button
          type="button"
          role="tab"
          class="at-prop-tab-btn"
          :class="{ 'is-active': activePropTab === 'layout' }"
          :aria-selected="activePropTab === 'layout'"
          @click="activePropTab = 'layout'"
        >
          布局几何
        </button>
      </div>

      <!-- Tab 1: 基础属性 -->
      <div v-if="activePropTab === 'basic'" class="at-prop-pane">
        <div class="at-prop-field">
          <label class="at-prop-label">控件唯一标识 (id)</label>
          <input class="at-prop-input is-readonly" :value="activeWidget.id" readonly />
        </div>

        <div v-if="!activeWidget.isContainer" class="at-prop-field">
          <label class="at-prop-label">模型绑定键 (modelKey)</label>
          <input
            class="at-prop-input"
            :class="{ 'is-warn': isDuplicateKey }"
            :value="activeWidget.modelKey"
            placeholder="例如: username 或 order.code"
            @input="handleBasicFieldInput('modelKey', ($event.target as HTMLInputElement).value)"
          />
          <span v-if="isDuplicateKey" class="at-prop-warn-tip" role="alert">
            检测到重名 modelKey，可能导致数据串值
          </span>
        </div>

        <div class="at-prop-field">
          <label class="at-prop-label">展示标签名称 (label)</label>
          <input
            class="at-prop-input"
            :value="activeWidget.label"
            placeholder="字段标签名"
            @input="handleBasicFieldInput('label', ($event.target as HTMLInputElement).value)"
          />
        </div>

        <div v-if="!activeWidget.isContainer" class="at-prop-field">
          <label class="at-prop-label">占位提示文案 (placeholder)</label>
          <input
            class="at-prop-input"
            :value="activeWidget.placeholder"
            placeholder="提示文本"
            @input="handleBasicFieldInput('placeholder', ($event.target as HTMLInputElement).value)"
          />
        </div>

        <div v-if="isFieldWidget" class="at-prop-field">
          <label class="at-prop-label">默认值 (defaultValue)</label>
          <input
            class="at-prop-input"
            :value="activeWidget.defaultValue == null ? '' : String(activeWidget.defaultValue)"
            placeholder="可选初始值"
            @input="
              handleBasicFieldInput('defaultValue', ($event.target as HTMLInputElement).value)
            "
          />
        </div>

        <div v-if="!activeWidget.isContainer" class="at-prop-switch-group">
          <label class="at-prop-field is-row">
            <span class="at-prop-label">是否强制必填</span>
            <input
              type="checkbox"
              :checked="activeWidget.rules?.some(r => r.required)"
              @change="handleRequiredChange(($event.target as HTMLInputElement).checked)"
            />
          </label>
          <label class="at-prop-field is-row">
            <span class="at-prop-label">默认禁用 (disabled)</span>
            <input
              type="checkbox"
              :checked="Boolean(activeWidget.props?.disabled)"
              @change="
                handlePropFlagChange('disabled', ($event.target as HTMLInputElement).checked)
              "
            />
          </label>
          <label class="at-prop-field is-row">
            <span class="at-prop-label">默认只读 (readonly)</span>
            <input
              type="checkbox"
              :checked="Boolean(activeWidget.props?.readonly)"
              @change="
                handlePropFlagChange('readonly', ($event.target as HTMLInputElement).checked)
              "
            />
          </label>
        </div>
      </div>

      <!-- Tab 2: 专有属性、选项数据源编辑器与自定义插槽 -->
      <div v-else-if="activePropTab === 'props'" class="at-prop-pane">
        <slot
          v-if="hasCustomPropertySlot"
          name="custom-property"
          :widget="activeWidget"
          :update-property="
            (k: string, v: unknown) =>
              emit('update-widget', { props: { ...activeWidget?.props, [k]: v } }, true)
          "
        />

        <PropertyOptionsEditor
          v-if="supportsOptions"
          :widget="activeWidget"
          @update-widget="(patch, debounced) => emit('update-widget', patch, debounced)"
        />

        <div v-if="widgetPropsSchema" class="at-prop-bootstrap-form">
          <AtengFormRenderer
            :schema="widgetPropsSchema"
            :form-data="widgetPropsData"
            @update:form-data="handlePropsFormUpdate"
          />
        </div>

        <div v-else-if="!supportsOptions && !hasCustomPropertySlot" class="at-prop-empty-hint">
          <span>该控件类型无需额外专有配置</span>
        </div>
      </div>

      <!-- Tab 3: 字段校验规则可视化配置 -->
      <div v-else-if="activePropTab === 'rules' && isFieldWidget" class="at-prop-pane">
        <PropertyRulesEditor
          :widget="activeWidget"
          @update-widget="(patch, debounced) => emit('update-widget', patch, debounced)"
        />
      </div>

      <!-- Tab 4: 动态联动规则可视化配置 -->
      <div v-else-if="activePropTab === 'logic'" class="at-prop-pane">
        <PropertyDynamicRulesEditor
          :widget="activeWidget"
          @update-widget="(patch, debounced) => emit('update-widget', patch, debounced)"
        />
      </div>

      <!-- Tab 5: 布局几何排版 -->
      <div v-else-if="activePropTab === 'layout'" class="at-prop-pane">
        <div class="at-prop-field">
          <label class="at-prop-label">24 栅格所占列数 (span: 1~24)</label>
          <input
            type="number"
            class="at-prop-input"
            min="1"
            max="24"
            :value="activeWidget.layout?.span ?? 24"
            @change="handleLayoutChange('span', Number(($event.target as HTMLInputElement).value))"
          />
        </div>

        <div class="at-prop-field">
          <label class="at-prop-label">左侧偏移格数 (offset: 0~24)</label>
          <input
            type="number"
            class="at-prop-input"
            min="0"
            max="24"
            :value="activeWidget.layout?.offset ?? 0"
            @change="
              handleLayoutChange('offset', Number(($event.target as HTMLInputElement).value))
            "
          />
        </div>
      </div>
    </div>

    <div v-else class="at-prop-global-wrap">
      <div class="at-prop-global-intro">
        <span class="at-prop-global-title">全局表单排版参数</span>
        <span class="at-prop-global-desc">针对当前画板所有控件生效的默认排版与尺寸</span>
      </div>

      <div class="at-prop-bootstrap-form">
        <AtengFormRenderer
          :schema="globalFormConfigSchema"
          :form-data="formConfigData"
          @update:form-data="handleGlobalConfigFormUpdate"
        />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.at-form-property-panel {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--at-form-bg-color, #ffffff);
  border-left: 1px solid var(--at-form-border-color, #e2e8f0);
  overflow-y: auto;
  box-sizing: border-box;
}

.at-prop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--at-form-header-bg, #f8fafc);
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-prop-header__left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.at-prop-header__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.at-prop-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--at-form-primary-soft-bg, #eff6ff);
  color: var(--at-form-primary-color, #3b82f6);
  border: 1px solid var(--at-form-primary-soft-border, #bfdbfe);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.at-prop-badge.is-global {
  background: var(--at-form-success-soft-bg, #f0fdf4);
  border-color: var(--at-form-success-soft-border, #bbf7d0);
  color: var(--at-form-success-color, #16a34a);
}

.at-prop-content {
  display: flex;
  flex-direction: column;
}

.at-prop-tabs {
  display: flex;
  background: var(--at-form-header-bg, #f8fafc);
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-prop-tab-btn {
  flex: 1;
  height: 34px;
  padding: 0 2px;
  border: none;
  background: transparent;
  font-size: 11px;
  color: var(--at-form-subtext-color, #64748b);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.at-prop-tab-btn.is-active {
  color: var(--at-form-primary-color, #3b82f6);
  border-bottom-color: var(--at-form-primary-color, #3b82f6);
  background: var(--at-form-bg-color, #ffffff);
  font-weight: 600;
}

.at-prop-pane {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.at-prop-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.at-prop-switch-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 6px;
  background: var(--at-form-header-bg, #f8fafc);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-prop-field.is-row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
}

.at-prop-label {
  font-size: 12px;
  color: var(--at-form-label-color, #334155);
}

.at-prop-input {
  height: 30px;
  padding: 0 8px;
  font-size: 12px;
  border: 1px solid var(--at-form-border-strong, #cbd5e1);
  border-radius: 5px;
  outline: none;
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-text-color, #0f172a);
}

.at-prop-input.is-readonly {
  background: var(--at-form-disabled-bg, #f1f5f9);
  color: var(--at-form-subtext-color, #64748b);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  cursor: default;
}

.at-prop-input.is-warn {
  border-color: var(--at-form-warning-color, #b45309);
}

.at-prop-warn-tip {
  font-size: 11px;
  color: var(--at-form-warning-color, #b45309);
}

.at-prop-input:focus:not(.is-readonly) {
  border-color: var(--at-form-primary-color, #3b82f6);
}

.at-prop-bootstrap-form {
  padding-top: 4px;
}

.at-prop-empty-hint {
  padding: 24px 8px;
  text-align: center;
  font-size: 12px;
  color: var(--at-form-placeholder-color, #94a3b8);
}

.at-prop-global-wrap {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.at-prop-global-intro {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--at-form-border-color, #e2e8f0);
}

.at-prop-global-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.at-prop-global-desc {
  font-size: 11px;
  color: var(--at-form-subtext-color, #64748b);
}
</style>
