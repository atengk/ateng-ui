<script setup lang="ts">
/**
 * PropertyDynamicRulesEditor 控件动态联动规则可视化配置器（纯原生，零 UI 库依赖）。
 *
 * 支持可视化配置显隐 (visible)、禁用 (disabled)、必填 (required) 与零 eval 安全算术公式 (value)，
 * 与 DynamicRuleEngine 声明式规则树协议严格对齐。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { computed } from 'vue';
import type { DynamicAction, DynamicCondition, DynamicRule, FormWidget } from '../../types';

interface Props {
  /** 当前编辑的控件 AST */
  widget: FormWidget;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update-widget': [patch: Partial<FormWidget>, debounced?: boolean];
}>();

const rules = computed<DynamicRule[]>(() => {
  return Array.isArray(props.widget.dynamicRules) ? props.widget.dynamicRules : [];
});

const OPERATOR_OPTIONS: Array<{ label: string; value: DynamicCondition['operator'] }> = [
  { label: '等于 (eq)', value: 'eq' },
  { label: '不等于 (ne)', value: 'ne' },
  { label: '大于 (gt)', value: 'gt' },
  { label: '大于等于 (gte)', value: 'gte' },
  { label: '小于 (lt)', value: 'lt' },
  { label: '小于等于 (lte)', value: 'lte' },
  { label: '为空 (empty)', value: 'empty' },
  { label: '非空 (notEmpty)', value: 'notEmpty' },
];

const ACTION_OPTIONS: Array<{ label: string; value: DynamicAction['target'] }> = [
  { label: '显示/隐藏 (visible)', value: 'visible' },
  { label: '禁用/启用 (disabled)', value: 'disabled' },
  { label: '是否必填 (required)', value: 'required' },
  { label: '安全公式赋值 (value)', value: 'value' },
];

const commitRules = (next: DynamicRule[], debounced = false): void => {
  emit('update-widget', { dynamicRules: next }, debounced);
};

const handleAddRule = (): void => {
  const newRule: DynamicRule = {
    logic: 'and',
    conditions: [{ sourceKey: '', operator: 'eq', value: '' }],
    actions: [{ target: 'visible', value: true }],
  };
  commitRules([...rules.value, newRule], false);
};

const handleRemoveRule = (ruleIdx: number): void => {
  commitRules(
    rules.value.filter((_, idx) => idx !== ruleIdx),
    false,
  );
};

const updateCondition = (
  ruleIdx: number,
  patch: Partial<DynamicCondition>,
  debounced = true,
): void => {
  const next = rules.value.map((r, idx) => {
    if (idx !== ruleIdx) return r;
    const conds =
      r.conditions.length > 0
        ? [...r.conditions]
        : [{ sourceKey: '', operator: 'eq' as const, value: '' }];
    conds[0] = { ...conds[0]!, ...patch };
    return { ...r, conditions: conds };
  });
  commitRules(next, debounced);
};

const updateAction = (ruleIdx: number, patch: Partial<DynamicAction>, debounced = true): void => {
  const next = rules.value.map((r, idx) => {
    if (idx !== ruleIdx) return r;
    const acts =
      r.actions.length > 0 ? [...r.actions] : [{ target: 'visible' as const, value: true }];
    acts[0] = { ...acts[0]!, ...patch };
    return { ...r, actions: acts };
  });
  commitRules(next, debounced);
};

const handleTargetChange = (ruleIdx: number, target: DynamicAction['target']): void => {
  updateAction(ruleIdx, { target, value: target === 'value' ? '' : true }, false);
};

const handleBoolValueChange = (ruleIdx: number, raw: string): void => {
  updateAction(ruleIdx, { value: raw === 'true' }, false);
};
</script>

<template>
  <div class="at-prop-logic">
    <div class="at-prop-logic__head">
      <span class="at-prop-logic__title">动态联动规则 ({{ rules.length }})</span>
      <button type="button" class="at-prop-logic__add" @click="handleAddRule">+ 新增规则</button>
    </div>

    <div v-if="rules.length === 0" class="at-prop-logic__empty">
      尚未配置动态规则，可基于其他字段值控制本控件的显隐、禁用、必填或公式计算。
    </div>

    <div v-for="(rule, rIdx) in rules" :key="rIdx" class="at-logic-card">
      <div class="at-logic-card__top">
        <span class="at-logic-card__idx">规则 #{{ rIdx + 1 }}</span>
        <button
          type="button"
          class="at-logic-card__del"
          title="删除此规则"
          @click="handleRemoveRule(rIdx)"
        >
          删除
        </button>
      </div>

      <div class="at-logic-row">
        <label class="at-logic-label">当源字段 (sourceKey)</label>
        <input
          class="at-logic-input"
          :value="rule.conditions[0]?.sourceKey || ''"
          placeholder="如: needInvoice 或 price"
          @input="updateCondition(rIdx, { sourceKey: ($event.target as HTMLInputElement).value })"
        />
      </div>

      <div class="at-logic-grid">
        <div class="at-logic-row">
          <label class="at-logic-label">比较运算符</label>
          <select
            class="at-logic-input"
            :value="rule.conditions[0]?.operator || 'eq'"
            @change="
              updateCondition(
                rIdx,
                {
                  operator: ($event.target as HTMLSelectElement)
                    .value as DynamicCondition['operator'],
                },
                false,
              )
            "
          >
            <option v-for="op in OPERATOR_OPTIONS" :key="op.value" :value="op.value">
              {{ op.label }}
            </option>
          </select>
        </div>

        <div
          v-if="
            rule.conditions[0]?.operator !== 'empty' && rule.conditions[0]?.operator !== 'notEmpty'
          "
          class="at-logic-row"
        >
          <label class="at-logic-label">比较目标值</label>
          <input
            class="at-logic-input"
            :value="rule.conditions[0]?.value == null ? '' : String(rule.conditions[0]?.value)"
            placeholder="如: true / 100"
            @input="updateCondition(rIdx, { value: ($event.target as HTMLInputElement).value })"
          />
        </div>
      </div>

      <div class="at-logic-row">
        <label class="at-logic-label">执行动作</label>
        <select
          class="at-logic-input"
          :value="rule.actions[0]?.target || 'visible'"
          @change="
            handleTargetChange(
              rIdx,
              ($event.target as HTMLSelectElement).value as DynamicAction['target'],
            )
          "
        >
          <option v-for="act in ACTION_OPTIONS" :key="act.value" :value="act.value">
            {{ act.label }}
          </option>
        </select>
      </div>

      <div v-if="rule.actions[0]?.target === 'value'" class="at-logic-row">
        <label class="at-logic-label">安全算术公式（零 eval AST）</label>
        <input
          class="at-logic-input is-mono"
          :value="typeof rule.actions[0]?.value === 'string' ? rule.actions[0].value : ''"
          placeholder="如: price * quantity * (1 - discount)"
          @input="updateAction(rIdx, { value: ($event.target as HTMLInputElement).value })"
        />
      </div>
      <div v-else class="at-logic-row">
        <label class="at-logic-label">目标状态值</label>
        <select
          class="at-logic-input"
          :value="String(Boolean(rule.actions[0]?.value))"
          @change="handleBoolValueChange(rIdx, ($event.target as HTMLSelectElement).value)"
        >
          <option value="true">开启 (true)</option>
          <option value="false">关闭 (false)</option>
        </select>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-prop-logic {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.at-prop-logic__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.at-prop-logic__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.at-prop-logic__add {
  height: 24px;
  padding: 0 8px;
  border: 1px dashed var(--at-form-primary-color, #3b82f6);
  border-radius: 4px;
  background: var(--at-form-primary-soft-bg, #eff6ff);
  color: var(--at-form-primary-color, #3b82f6);
  font-size: 11px;
  cursor: pointer;
}

.at-prop-logic__empty {
  padding: 16px 12px;
  border: 1px dashed var(--at-form-border-strong, #cbd5e1);
  border-radius: 6px;
  color: var(--at-form-subtext-color, #64748b);
  font-size: 11px;
  line-height: 1.5;
  text-align: center;
}

.at-logic-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 6px;
  background: var(--at-form-header-bg, #f8fafc);
}

.at-logic-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.at-logic-card__idx {
  font-size: 11px;
  font-weight: 600;
  color: var(--at-form-primary-color, #3b82f6);
}

.at-logic-card__del {
  border: none;
  background: transparent;
  color: var(--at-form-danger-color, #dc2626);
  font-size: 11px;
  cursor: pointer;
  padding: 2px 4px;
}

.at-logic-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.at-logic-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.at-logic-label {
  font-size: 11px;
  color: var(--at-form-subtext-color, #64748b);
}

.at-logic-input {
  width: 100%;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  box-sizing: border-box;
  border: 1px solid var(--at-form-border-strong, #cbd5e1);
  border-radius: 4px;
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-text-color, #0f172a);
  font-size: 11px;
  outline: none;
}

.at-logic-input:focus {
  border-color: var(--at-form-primary-color, #3b82f6);
}

.at-logic-input.is-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
</style>
