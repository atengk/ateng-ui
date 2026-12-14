/**
 * Element Plus 官方标准表单控件适配器集合。
 *
 * 遵循 ADR-0005、ADR-0006、ADR-0013 与 ADR-0044 规约：
 * 1. 覆盖 15 种 Element Plus 高频表单控件并统一挂接短名 aliases，确保短名与 el-* 双模无缝解析；
 * 2. 严格解耦 readonly（脱壳纯文本/标签映射/日期区间/色块预览）与 disabled（控件禁用态）；
 * 3. 采用组件实例作用域动态选项解析与 AbortController 清理，根除模块级缓存泄漏。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { h } from 'vue';
import type { Component, VNode } from 'vue';
import {
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElRadioGroup,
  ElRadio,
  ElCheckbox,
  ElCheckboxGroup,
  ElSwitch,
  ElDatePicker,
  ElTimePicker,
  ElRate,
  ElSlider,
  ElColorPicker,
  ElCascader,
  ElTransfer,
} from 'element-plus';
import type { FormWidgetAdapter, WidgetRenderContext } from '../../types';
import {
  createElAdapterComponent,
  resolveAdapterOptions,
  renderReadonlyText,
  renderReadonlyMultiline,
  renderReadonlyOptionLabels,
  resolveDatePickerConfig,
  renderReadonlyDate,
  renderReadonlySwitch,
  renderReadonlyColor,
  type AdapterOptionState,
} from './helpers';

/**
 * 解析可选数值配置项，兼容数字与数字字符串输入。
 */
function toOptionalNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') {
    return undefined;
  }
  const num = Number(val);
  return Number.isNaN(num) ? undefined : num;
}

// 1. 单行文本 ElInput
const renderInput = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyText(ctx.modelValue, ctx.widget.props);
  }
  return h(ElInput, {
    modelValue: ctx.modelValue == null ? '' : String(ctx.modelValue),
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    onBlur: ctx.onBlur,
    disabled: ctx.disabled,
    type: (ctx.widget.props?.type as string) || 'text',
    placeholder: (ctx.widget.props?.placeholder as string) ?? ctx.widget.placeholder ?? '请输入',
    clearable: (ctx.widget.props?.clearable as boolean) ?? true,
    showPassword: Boolean(ctx.widget.props?.showPassword),
    maxlength: toOptionalNumber(ctx.widget.props?.maxlength),
  });
};

export const elInputAdapter: FormWidgetAdapter = {
  type: 'el-input',
  aliases: ['input'],
  label: '单行文本',
  category: 'basic',
  icon: 'Text',
  render: ctx => renderInput(ctx),
  component: createElAdapterComponent(renderInput, 'ElInputAdapter'),
};

// 2. 多行文本 ElInput (textarea)
const renderTextarea = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyMultiline(ctx.modelValue);
  }
  return h(ElInput, {
    type: 'textarea',
    modelValue: ctx.modelValue == null ? '' : String(ctx.modelValue),
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    onBlur: ctx.onBlur,
    disabled: ctx.disabled,
    placeholder:
      (ctx.widget.props?.placeholder as string) ?? ctx.widget.placeholder ?? '请输入描述',
    rows: toOptionalNumber(ctx.widget.props?.rows) ?? 3,
    maxlength: toOptionalNumber(ctx.widget.props?.maxlength),
    showWordLimit: Boolean(ctx.widget.props?.showWordLimit),
  });
};

export const elTextareaAdapter: FormWidgetAdapter = {
  type: 'el-textarea',
  aliases: ['textarea'],
  label: '多行文本',
  category: 'basic',
  icon: 'Document',
  render: ctx => renderTextarea(ctx),
  component: createElAdapterComponent(renderTextarea, 'ElTextareaAdapter'),
};

// 3. 数字计数器 ElInputNumber
const renderInputNumber = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyText(ctx.modelValue, ctx.widget.props);
  }
  const numericVal = toOptionalNumber(ctx.modelValue);
  return h(ElInputNumber, {
    modelValue: numericVal,
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    onBlur: ctx.onBlur,
    disabled: ctx.disabled,
    min: toOptionalNumber(ctx.widget.props?.min),
    max: toOptionalNumber(ctx.widget.props?.max),
    step: toOptionalNumber(ctx.widget.props?.step) ?? 1,
    precision: toOptionalNumber(ctx.widget.props?.precision),
  });
};

export const elInputNumberAdapter: FormWidgetAdapter = {
  type: 'el-input-number',
  aliases: ['input-number'],
  label: '数字计数器',
  category: 'basic',
  icon: 'Edit',
  render: ctx => renderInputNumber(ctx),
  component: createElAdapterComponent(renderInputNumber, 'ElInputNumberAdapter'),
};

// 4. 下拉选择器 ElSelect
const renderSelect = (ctx: WidgetRenderContext, optionState?: AdapterOptionState): VNode => {
  const opts = resolveAdapterOptions(ctx, optionState);
  if (ctx.readonly) {
    return renderReadonlyOptionLabels(ctx.modelValue, opts);
  }
  return h(
    ElSelect as unknown as Component,
    {
      modelValue: ctx.modelValue,
      'onUpdate:modelValue': ctx['onUpdate:modelValue'],
      onBlur: ctx.onBlur,
      disabled: ctx.disabled,
      placeholder: (ctx.widget.props?.placeholder as string) ?? ctx.widget.placeholder ?? '请选择',
      clearable: (ctx.widget.props?.clearable as boolean) ?? true,
      multiple: Boolean(ctx.widget.props?.multiple),
      filterable: (ctx.widget.props?.filterable as boolean) ?? true,
    },
    () =>
      opts.map(opt =>
        h(ElOption, {
          key: String(opt.value),
          label: opt.label,
          value: opt.value as string | number | boolean | object,
          disabled: opt.disabled,
        }),
      ),
  );
};

export const elSelectAdapter: FormWidgetAdapter = {
  type: 'el-select',
  aliases: ['select'],
  label: '下拉选择',
  category: 'basic',
  icon: 'Select',
  render: ctx => renderSelect(ctx),
  component: createElAdapterComponent(renderSelect, 'ElSelectAdapter'),
};

// 5. 单选框组 ElRadioGroup
const renderRadio = (ctx: WidgetRenderContext, optionState?: AdapterOptionState): VNode => {
  const opts = resolveAdapterOptions(ctx, optionState);
  if (ctx.readonly) {
    return renderReadonlyOptionLabels(ctx.modelValue, opts);
  }
  return h(
    ElRadioGroup,
    {
      modelValue: ctx.modelValue as string | number | boolean | undefined,
      'onUpdate:modelValue': ctx['onUpdate:modelValue'],
      disabled: ctx.disabled,
    },
    () =>
      opts.map(opt =>
        h(
          ElRadio,
          {
            key: String(opt.value),
            value: opt.value as string | number | boolean | undefined,
            disabled: opt.disabled,
          },
          () => opt.label,
        ),
      ),
  );
};

export const elRadioAdapter: FormWidgetAdapter = {
  type: 'el-radio',
  aliases: ['radio'],
  label: '单选按钮组',
  category: 'basic',
  icon: 'CircleCheck',
  render: ctx => renderRadio(ctx),
  component: createElAdapterComponent(renderRadio, 'ElRadioAdapter'),
};

// 6. 双态复选框（有选项渲染 ElCheckboxGroup，无选项渲染单个布尔 ElCheckbox）
const renderCheckbox = (ctx: WidgetRenderContext, optionState?: AdapterOptionState): VNode => {
  const opts = resolveAdapterOptions(ctx, optionState);
  if (opts.length > 0) {
    if (ctx.readonly) {
      return renderReadonlyOptionLabels(ctx.modelValue, opts);
    }
    return h(
      ElCheckboxGroup,
      {
        modelValue: Array.isArray(ctx.modelValue) ? (ctx.modelValue as (string | number)[]) : [],
        'onUpdate:modelValue': ctx['onUpdate:modelValue'],
        disabled: ctx.disabled,
      },
      () =>
        opts.map(opt =>
          h(
            ElCheckbox,
            {
              key: String(opt.value),
              value: opt.value as string | number | boolean | undefined,
              disabled: opt.disabled,
            },
            () => opt.label,
          ),
        ),
    );
  }

  if (ctx.readonly) {
    if (ctx.widget.props?.activeText || ctx.widget.props?.inactiveText) {
      return renderReadonlySwitch(ctx.modelValue, ctx.widget);
    }
    const labelText = (ctx.widget.props?.content as string) || ctx.widget.label || '已勾选';
    return renderReadonlyText(ctx.modelValue ? labelText : '未勾选');
  }

  return h(
    ElCheckbox,
    {
      modelValue: Boolean(ctx.modelValue),
      'onUpdate:modelValue': ctx['onUpdate:modelValue'],
      disabled: ctx.disabled,
    },
    () => (ctx.widget.props?.content as string) || ctx.widget.label || '同意并确认',
  );
};

export const elCheckboxAdapter: FormWidgetAdapter = {
  type: 'el-checkbox',
  aliases: ['checkbox'],
  label: '复选框',
  category: 'basic',
  icon: 'Select',
  render: ctx => renderCheckbox(ctx),
  component: createElAdapterComponent(renderCheckbox, 'ElCheckboxAdapter'),
};

// 7. 多选复选框组 ElCheckboxGroup
const renderCheckboxGroup = (ctx: WidgetRenderContext, optionState?: AdapterOptionState): VNode => {
  const opts = resolveAdapterOptions(ctx, optionState);
  if (ctx.readonly) {
    return renderReadonlyOptionLabels(ctx.modelValue, opts);
  }
  return h(
    ElCheckboxGroup,
    {
      modelValue: Array.isArray(ctx.modelValue) ? (ctx.modelValue as (string | number)[]) : [],
      'onUpdate:modelValue': ctx['onUpdate:modelValue'],
      disabled: ctx.disabled,
    },
    () =>
      opts.map(opt =>
        h(
          ElCheckbox,
          {
            key: String(opt.value),
            value: opt.value as string | number | boolean | undefined,
            disabled: opt.disabled,
          },
          () => opt.label,
        ),
      ),
  );
};

export const elCheckboxGroupAdapter: FormWidgetAdapter = {
  type: 'el-checkbox-group',
  aliases: ['checkbox-group'],
  label: '多选复选框组',
  category: 'basic',
  icon: 'Finished',
  render: ctx => renderCheckboxGroup(ctx),
  component: createElAdapterComponent(renderCheckboxGroup, 'ElCheckboxGroupAdapter'),
};

// 8. 开关 ElSwitch
const renderSwitch = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlySwitch(ctx.modelValue, ctx.widget);
  }
  return h(ElSwitch, {
    modelValue: Boolean(ctx.modelValue),
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled,
    activeText: ctx.widget.props?.activeText as string,
    inactiveText: ctx.widget.props?.inactiveText as string,
  });
};

export const elSwitchAdapter: FormWidgetAdapter = {
  type: 'el-switch',
  aliases: ['switch'],
  label: '开关',
  category: 'basic',
  icon: 'Open',
  render: ctx => renderSwitch(ctx),
  component: createElAdapterComponent(renderSwitch, 'ElSwitchAdapter'),
};

// 9. 日期选择器 ElDatePicker（全类型日期/时间/区间支持）
const renderDatePicker = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyDate(ctx.modelValue, ctx.widget);
  }
  const dateCfg = resolveDatePickerConfig(ctx.widget);
  return h(ElDatePicker, {
    modelValue: ctx.modelValue as string | [string, string],
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled,
    type: dateCfg.dateType,
    valueFormat: dateCfg.valueFormat,
    placeholder: dateCfg.placeholder,
    startPlaceholder: dateCfg.startPlaceholder,
    endPlaceholder: dateCfg.endPlaceholder,
    rangeSeparator: dateCfg.rangeSeparator,
  });
};

export const elDatePickerAdapter: FormWidgetAdapter = {
  type: 'el-date-picker',
  aliases: ['date-picker'],
  label: '日期选择',
  category: 'basic',
  icon: 'Calendar',
  render: ctx => renderDatePicker(ctx),
  component: createElAdapterComponent(renderDatePicker, 'ElDatePickerAdapter'),
};

// 10. 时间选择器 ElTimePicker
const renderTimePicker = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyDate(ctx.modelValue, ctx.widget);
  }
  return h(ElTimePicker, {
    modelValue: ctx.modelValue as string | [string, string],
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled,
    isRange: Boolean(ctx.widget.props?.isRange),
    valueFormat: (ctx.widget.props?.valueFormat as string) || 'HH:mm:ss',
    placeholder:
      (ctx.widget.props?.placeholder as string) || ctx.widget.placeholder || '请选择时间',
    startPlaceholder: (ctx.widget.props?.startPlaceholder as string) || '开始时间',
    endPlaceholder: (ctx.widget.props?.endPlaceholder as string) || '结束时间',
    rangeSeparator: (ctx.widget.props?.rangeSeparator as string) || '至',
  });
};

export const elTimePickerAdapter: FormWidgetAdapter = {
  type: 'el-time-picker',
  aliases: ['time-picker'],
  label: '时间选择',
  category: 'basic',
  icon: 'Clock',
  render: ctx => renderTimePicker(ctx),
  component: createElAdapterComponent(renderTimePicker, 'ElTimePickerAdapter'),
};

// 11. 评分 ElRate
const renderRate = (ctx: WidgetRenderContext): VNode =>
  h(ElRate, {
    modelValue: Number(ctx.modelValue) || 0,
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled || ctx.readonly,
    class: ctx.readonly ? 'at-ep-readonly-rate' : undefined,
    allowHalf: Boolean(ctx.widget.props?.allowHalf),
    showScore: Boolean(ctx.widget.props?.showScore),
  });

export const elRateAdapter: FormWidgetAdapter = {
  type: 'el-rate',
  aliases: ['rate'],
  label: '评分星级',
  category: 'advanced',
  icon: 'Star',
  render: ctx => renderRate(ctx),
  component: createElAdapterComponent(renderRate, 'ElRateAdapter'),
};

// 12. 滑块 ElSlider
const renderSlider = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyText(ctx.modelValue, ctx.widget.props);
  }
  return h(ElSlider, {
    modelValue: toOptionalNumber(ctx.modelValue) ?? 0,
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled,
    min: toOptionalNumber(ctx.widget.props?.min) ?? 0,
    max: toOptionalNumber(ctx.widget.props?.max) ?? 100,
    step: toOptionalNumber(ctx.widget.props?.step) ?? 1,
  });
};

export const elSliderAdapter: FormWidgetAdapter = {
  type: 'el-slider',
  aliases: ['slider'],
  label: '滑动条',
  category: 'advanced',
  icon: 'Operation',
  render: ctx => renderSlider(ctx),
  component: createElAdapterComponent(renderSlider, 'ElSliderAdapter'),
};

// 13. 颜色选择器 ElColorPicker
const renderColorPicker = (ctx: WidgetRenderContext): VNode => {
  if (ctx.readonly) {
    return renderReadonlyColor(ctx.modelValue);
  }
  return h(ElColorPicker, {
    modelValue: (ctx.modelValue as string) || '',
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled,
    showAlpha: Boolean(ctx.widget.props?.showAlpha),
  });
};

export const elColorPickerAdapter: FormWidgetAdapter = {
  type: 'el-color-picker',
  aliases: ['color-picker'],
  label: '颜色选择',
  category: 'advanced',
  icon: 'Brush',
  render: ctx => renderColorPicker(ctx),
  component: createElAdapterComponent(renderColorPicker, 'ElColorPickerAdapter'),
};

// 14. 级联选择器 ElCascader
const renderCascader = (ctx: WidgetRenderContext, optionState?: AdapterOptionState): VNode => {
  const opts = resolveAdapterOptions(ctx, optionState);
  if (ctx.readonly) {
    return renderReadonlyOptionLabels(ctx.modelValue, opts, true);
  }
  return h(ElCascader as unknown as Component, {
    modelValue: (ctx.modelValue as string[]) || [],
    'onUpdate:modelValue': ctx['onUpdate:modelValue'],
    disabled: ctx.disabled,
    options: opts,
    placeholder:
      (ctx.widget.props?.placeholder as string) || ctx.widget.placeholder || '请选择层级',
    clearable: (ctx.widget.props?.clearable as boolean) ?? true,
  });
};

export const elCascaderAdapter: FormWidgetAdapter = {
  type: 'el-cascader',
  aliases: ['cascader'],
  label: '级联选择',
  category: 'advanced',
  icon: 'Share',
  render: ctx => renderCascader(ctx),
  component: createElAdapterComponent(renderCascader, 'ElCascaderAdapter'),
};

// 15. 穿梭框 ElTransfer
const renderTransfer = (ctx: WidgetRenderContext, optionState?: AdapterOptionState): VNode => {
  const opts = resolveAdapterOptions(ctx, optionState);
  if (ctx.readonly) {
    return renderReadonlyOptionLabels(ctx.modelValue, opts);
  }
  const transferData = opts.map(opt => ({
    key: opt.value as string | number,
    label: opt.label,
    disabled: ctx.disabled || Boolean(opt.disabled),
  }));

  return h(ElTransfer, {
    modelValue: Array.isArray(ctx.modelValue) ? (ctx.modelValue as (string | number)[]) : [],
    'onUpdate:modelValue': ctx.disabled ? () => undefined : ctx['onUpdate:modelValue'],
    class: ctx.disabled ? 'at-ep-transfer-disabled' : undefined,
    data: transferData,
    titles: (ctx.widget.props?.titles as [string, string]) || ['待选列表', '已选列表'],
  });
};

export const elTransferAdapter: FormWidgetAdapter = {
  type: 'el-transfer',
  aliases: ['transfer'],
  label: '穿梭框',
  category: 'advanced',
  icon: 'Switch',
  render: ctx => renderTransfer(ctx),
  component: createElAdapterComponent(renderTransfer, 'ElTransferAdapter'),
};

/**
 * Element Plus 适配器列表。
 */
export const elementPlusAdapters: FormWidgetAdapter[] = [
  elInputAdapter,
  elTextareaAdapter,
  elInputNumberAdapter,
  elSelectAdapter,
  elRadioAdapter,
  elCheckboxAdapter,
  elCheckboxGroupAdapter,
  elSwitchAdapter,
  elDatePickerAdapter,
  elTimePickerAdapter,
  elRateAdapter,
  elSliderAdapter,
  elColorPickerAdapter,
  elCascaderAdapter,
  elTransferAdapter,
];
