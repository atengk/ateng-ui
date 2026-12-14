<script setup lang="ts">
/**
 * PropertyRulesEditor 字段校验规则可视化配置器（纯原生 HTML/CSS，零第三方 UI 依赖）。
 *
 * 遵循 ADR-0044 规约：
 * 可视化配置必填、内置数据类型（邮箱/URL/数字/整数）、长度/数值区间、正则与触发时机，
 * 并完整保留通过代码挂接的自定义 validator / asyncValidator 函数规则。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { ref, watch } from 'vue';
import type { FormRule, FormWidget } from '../../types';

interface Props {
  /** 当前编辑的控件 AST */
  widget: FormWidget;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update-widget': [patch: Partial<FormWidget>, debounced?: boolean];
}>();

const required = ref(false);
const requiredMessage = ref('');
const ruleType = ref('');
const typeMessage = ref('');
const minVal = ref('');
const maxVal = ref('');
const rangeMessage = ref('');
const patternStr = ref('');
const patternMessage = ref('');
const triggerMode = ref<'blur' | 'change' | 'both'>('blur');

const syncFromWidget = (widget: FormWidget): void => {
  const rules = Array.isArray(widget.rules) ? widget.rules : [];
  const declarativeRules = rules.filter(
    r => typeof r.validator !== 'function' && typeof r.asyncValidator !== 'function',
  );

  const reqRule = declarativeRules.find(r => Boolean(r.required));
  required.value = Boolean(reqRule);
  requiredMessage.value = reqRule?.message || '';

  const typeRule =
    declarativeRules.find(r => Boolean(r.type) && !r.required) ||
    declarativeRules.find(r => Boolean(r.type));
  ruleType.value = typeRule?.type || '';
  typeMessage.value = typeRule && !typeRule.required ? typeRule.message || '' : '';

  const rangeRule =
    declarativeRules.find(
      r => (typeof r.min === 'number' || typeof r.max === 'number') && !r.pattern && !r.required,
    ) ||
    declarativeRules.find(
      r => (typeof r.min === 'number' || typeof r.max === 'number') && !r.pattern,
    );
  minVal.value = rangeRule?.min !== undefined ? String(rangeRule.min) : '';
  maxVal.value = rangeRule?.max !== undefined ? String(rangeRule.max) : '';
  rangeMessage.value = rangeRule && !rangeRule.required ? rangeRule.message || '' : '';

  const patRule = declarativeRules.find(r => Boolean(r.pattern));
  patternStr.value = patRule?.pattern
    ? patRule.pattern instanceof RegExp
      ? patRule.pattern.source
      : String(patRule.pattern)
    : '';
  patternMessage.value = patRule?.message || '';

  const trigRule = declarativeRules.find(r => Boolean(r.trigger));
  if (Array.isArray(trigRule?.trigger)) {
    triggerMode.value = trigRule.trigger.length >= 2 ? 'both' : (trigRule.trigger[0] ?? 'blur');
  } else if (trigRule?.trigger === 'change') {
    triggerMode.value = 'change';
  } else {
    triggerMode.value = 'blur';
  }
};

watch(
  () => [props.widget.id, props.widget.rules],
  () => syncFromWidget(props.widget),
  { immediate: true, deep: true },
);

const customRuleCount = (): number => {
  const rules = Array.isArray(props.widget.rules) ? props.widget.rules : [];
  return rules.filter(
    r => typeof r.validator === 'function' || typeof r.asyncValidator === 'function',
  ).length;
};

const commitRules = (debounced = true): void => {
  const existing = Array.isArray(props.widget.rules) ? props.widget.rules : [];
  const preservedCustomRules = existing.filter(
    r => typeof r.validator === 'function' || typeof r.asyncValidator === 'function',
  );

  const trigger: FormRule['trigger'] =
    triggerMode.value === 'both' ? ['blur', 'change'] : triggerMode.value;

  const nextDeclarative: FormRule[] = [];

  if (required.value) {
    nextDeclarative.push({
      required: true,
      message: requiredMessage.value.trim() || `${props.widget.label || '此项'}不能为空`,
      trigger,
    });
  }

  if (ruleType.value) {
    nextDeclarative.push({
      type: ruleType.value,
      message: typeMessage.value.trim() || `请输入有效的${ruleType.value}格式`,
      trigger,
    });
  }

  const parsedMin = minVal.value !== '' ? Number(minVal.value) : undefined;
  const parsedMax = maxVal.value !== '' ? Number(maxVal.value) : undefined;
  const hasValidMin = parsedMin !== undefined && !Number.isNaN(parsedMin);
  const hasValidMax = parsedMax !== undefined && !Number.isNaN(parsedMax);
  if (hasValidMin || hasValidMax) {
    const rangeRule: FormRule = { trigger };
    if (hasValidMin) rangeRule.min = parsedMin;
    if (hasValidMax) rangeRule.max = parsedMax;
    if (rangeMessage.value.trim()) {
      rangeRule.message = rangeMessage.value.trim();
    }
    nextDeclarative.push(rangeRule);
  }

  if (patternStr.value.trim()) {
    nextDeclarative.push({
      pattern: patternStr.value.trim(),
      message: patternMessage.value.trim() || '格式不符合正则表达式要求',
      trigger,
    });
  }

  emit('update-widget', { rules: [...nextDeclarative, ...preservedCustomRules] }, debounced);
};
</script>

<template>
  <div class="at-prop-rules">
    <div class="at-prop-rule-row">
      <label class="at-prop-rule-label">必填校验 (required)</label>
      <input v-model="required" type="checkbox" @change="commitRules(false)" />
    </div>

    <div v-if="required" class="at-prop-field">
      <label class="at-prop-label">必填失败提示</label>
      <input
        v-model="requiredMessage"
        class="at-prop-mini-input"
        placeholder="例如: 用户名不能为空"
        @input="commitRules(true)"
      />
    </div>

    <div class="at-prop-field">
      <label class="at-prop-label">触发时机 (trigger)</label>
      <select v-model="triggerMode" class="at-prop-mini-input" @change="commitRules(false)">
        <option value="blur">失焦校验 (blur)</option>
        <option value="change">值变化校验 (change)</option>
        <option value="both">失焦与变更 (blur + change)</option>
      </select>
    </div>

    <div class="at-prop-field">
      <label class="at-prop-label">内置格式类型 (type)</label>
      <select v-model="ruleType" class="at-prop-mini-input" @change="commitRules(false)">
        <option value="">不限格式</option>
        <option value="email">电子邮箱 (email)</option>
        <option value="url">网址链接 (url)</option>
        <option value="number">数字类型 (number)</option>
        <option value="integer">整数类型 (integer)</option>
      </select>
    </div>

    <div v-if="ruleType" class="at-prop-field">
      <label class="at-prop-label">格式校验错误提示</label>
      <input
        v-model="typeMessage"
        class="at-prop-mini-input"
        placeholder="例如: 请输入合法的邮箱地址"
        @input="commitRules(true)"
      />
    </div>

    <div class="at-prop-field-grid">
      <div class="at-prop-field">
        <label class="at-prop-label">最小长度/数值 (min)</label>
        <input
          v-model="minVal"
          type="number"
          class="at-prop-mini-input"
          placeholder="不限"
          @input="commitRules(true)"
        />
      </div>
      <div class="at-prop-field">
        <label class="at-prop-label">最大长度/数值 (max)</label>
        <input
          v-model="maxVal"
          type="number"
          class="at-prop-mini-input"
          placeholder="不限"
          @input="commitRules(true)"
        />
      </div>
    </div>

    <div v-if="minVal !== '' || maxVal !== ''" class="at-prop-field">
      <label class="at-prop-label">范围校验提示</label>
      <input
        v-model="rangeMessage"
        class="at-prop-mini-input"
        placeholder="留空则使用默认提示"
        @input="commitRules(true)"
      />
    </div>

    <div class="at-prop-field">
      <label class="at-prop-label">正则表达式 (pattern)</label>
      <input
        v-model="patternStr"
        class="at-prop-mini-input"
        placeholder="例如: ^1[3-9]\d{9}$"
        @input="commitRules(true)"
      />
    </div>

    <div v-if="patternStr.trim()" class="at-prop-field">
      <label class="at-prop-label">正则失败提示</label>
      <input
        v-model="patternMessage"
        class="at-prop-mini-input"
        placeholder="例如: 请输入有效的 11 位手机号"
        @input="commitRules(true)"
      />
    </div>

    <div v-if="customRuleCount() > 0" class="at-prop-custom-hint">
      已保留 {{ customRuleCount() }} 条代码注入的自定义 validator / asyncValidator 规则
    </div>
  </div>
</template>

<style scoped>
.at-prop-rules {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.at-prop-rule-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.at-prop-rule-label {
  font-size: 12px;
  color: var(--el-text-color-regular, #606266);
}

.at-prop-field-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.at-prop-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.at-prop-label {
  font-size: 11px;
  color: var(--el-text-color-regular, #606266);
}

.at-prop-mini-input {
  width: 100%;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  box-sizing: border-box;
  font-size: 12px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  background: var(--el-bg-color, #ffffff);
  color: var(--el-text-color-primary, #303133);
}

.at-prop-custom-hint {
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--el-color-info-light-9, #f4f4f5);
  color: var(--el-text-color-secondary, #909399);
  font-size: 11px;
}
</style>
