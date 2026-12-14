/**
 * Element Plus 控件适配器实例级数据源解析与只读态脱壳渲染辅助模块。
 *
 * 遵循 ADR-0013（AbortController 实例级生命周期销毁）与 ADR-0017（只读态脱壳清晰可读展示）规约：
 * 1. 移除模块级缓存泄漏，将远程 DataSource 拉取与取消收敛于组件实例作用域；
 * 2. 统一处理 readonly 脱壳可读文本/标签映射/日期区间/颜色色块/多行滚动容器，与 disabled 严格解耦；
 * 3. 静态选项通过 getWidgetOptions 实时读取，支持设计器属性面板即时变更响应。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { h, ref, inject, defineComponent, onUnmounted } from 'vue';
import type { Component, VNode, ComputedRef, Ref } from 'vue';
import type { FormWidget, WidgetRenderContext } from '../../types';
import { DataSourceResolver, type DataSourceConfig, type DataSourceOption } from '../../datasource';
import { formatReadonlyValue, type ReadonlyFormatOptions } from '../../utils/format';
import { getWidgetOptions } from '../../utils/widget';

/**
 * 控件组件实例作用域内的动态选项状态。
 */
export interface AdapterOptionState {
  /** 异步拉取的动态候选选项集合 */
  optionsRef: Ref<DataSourceOption[]>;
  /** 最近一次拉取的依赖与数据源指纹，防止无变化重复请求 */
  lastFetchSignature?: string;
  /** 当前在途请求的取消控制器 */
  controller: AbortController | null;
}

/**
 * 创建组件实例级动态选项状态容器。
 */
export function createAdapterOptionState(): AdapterOptionState {
  return {
    optionsRef: ref<DataSourceOption[]>([]),
    lastFetchSignature: undefined,
    controller: null,
  };
}

/**
 * 销毁并中止组件实例作用域内所有在途请求。
 */
export function disposeAdapterOptionState(state: AdapterOptionState): void {
  if (state.controller) {
    state.controller.abort();
    state.controller = null;
  }
}

/**
 * 解析并实时同步控件候选选项（支持静态选项实时读取与实例级 DataSource 异步驱动）。
 * 注意：在 readonly 模式下同样拉取远端选项，确保编码值准确映射为展示标签。
 *
 * @param ctx 控件渲染上下文
 * @param state 组件实例作用域选项状态（未传入时退化读取静态选项）
 */
export function resolveAdapterOptions(
  ctx: WidgetRenderContext,
  state?: AdapterOptionState,
): DataSourceOption[] {
  const ds = ctx.widget.props?.dataSource as DataSourceConfig | undefined;
  const staticOptions = getWidgetOptions(ctx.widget);

  if (!ds) {
    return staticOptions;
  }

  if (ds.type === 'static') {
    return Array.isArray(ds.staticOptions) && ds.staticOptions.length > 0
      ? ds.staticOptions
      : staticOptions;
  }

  if (!state) {
    return staticOptions;
  }

  const depValues = (ds.dependencies || []).map(dep => {
    const cleanKey = dep.startsWith('formData.') ? dep.slice(9) : dep;
    return ctx.formData?.[cleanKey];
  });
  const signature = JSON.stringify({
    type: ds.type,
    url: ds.url ?? '',
    dictCode: ds.dictCode ?? '',
    method: ds.method ?? 'GET',
    deps: depValues,
  });

  if (state.lastFetchSignature !== signature) {
    state.lastFetchSignature = signature;
    if (state.controller) {
      state.controller.abort();
    }
    const controller = new AbortController();
    state.controller = controller;

    DataSourceResolver.fetchOptions(ds, ctx.formData, controller.signal)
      .then(opts => {
        if (!controller.signal.aborted && state.controller === controller) {
          state.optionsRef.value = Array.isArray(opts) ? opts : [];
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && state.controller === controller) {
          state.optionsRef.value = [];
        }
      });
  }

  return state.optionsRef.value.length > 0 ? state.optionsRef.value : staticOptions;
}

/**
 * 创建带实例级 DataSource 生命周期管理的 Element Plus 适配器包装组件。
 *
 * @param renderFn 带可选实例状态参数的渲染函数
 * @param componentName 组件调试名称
 */
export function createElAdapterComponent(
  renderFn: (ctx: WidgetRenderContext, optionState?: AdapterOptionState) => VNode,
  componentName = 'ElWidgetAdapterWrapper',
): Component {
  return defineComponent({
    name: componentName,
    props: {
      widget: { type: Object, required: true },
      modelValue: { type: null, default: undefined },
      disabled: { type: Boolean, default: false },
      readonly: { type: Boolean, default: false },
      size: { type: String, default: 'default' },
      formData: { type: Object, default: undefined },
    },
    emits: ['update:modelValue', 'blur'],
    setup(props, { emit }) {
      const injectedFormData = inject<ComputedRef<Record<string, unknown>> | null>(
        'ateng_form_data',
        null,
      );
      const optionState = createAdapterOptionState();

      onUnmounted(() => {
        disposeAdapterOptionState(optionState);
      });

      return () => {
        const currentFormData =
          (props.formData as Record<string, unknown>) || injectedFormData?.value || {};
        const ctx: WidgetRenderContext = {
          widget: props.widget as FormWidget,
          modelValue: props.modelValue,
          'onUpdate:modelValue': (val: unknown) => emit('update:modelValue', val),
          onBlur: () => emit('blur'),
          formData: currentFormData,
          disabled: props.disabled,
          readonly: props.readonly,
          size: props.size as 'large' | 'default' | 'small',
        };
        return renderFn(ctx, optionState);
      };
    },
  });
}

const READONLY_BASE_STYLE = {
  color: 'var(--el-text-color-primary, #303133)',
  fontSize: '14px',
  lineHeight: '1.6',
  userSelect: 'text' as const,
  wordBreak: 'break-word' as const,
};

/**
 * 渲染通用只读脱壳单行文本（支持 ADR-0017 金额/日期/敏感信息脱敏）。
 */
export function renderReadonlyText(value: unknown, widgetProps?: Record<string, unknown>): VNode {
  const formatted = formatReadonlyValue(value, (widgetProps || {}) as ReadonlyFormatOptions);
  return h(
    'span',
    {
      class: 'at-ep-readonly-text',
      style: READONLY_BASE_STYLE,
    },
    formatted,
  );
}

/**
 * 渲染长文本只读脱壳容器（支持换行保留、文字选中与受控最大高度滚动）。
 */
export function renderReadonlyMultiline(value: unknown): VNode {
  const text = value == null || value === '' ? '-' : String(value);
  return h(
    'div',
    {
      class: 'at-ep-readonly-text at-ep-readonly-multiline',
      style: {
        ...READONLY_BASE_STYLE,
        whiteSpace: 'pre-wrap',
        maxHeight: 'var(--at-form-readonly-max-height, 240px)',
        overflowY: 'auto',
      },
    },
    text,
  );
}

/**
 * 在级联树中逐层解析路径值对应的标签链。
 */
function resolveCascaderPathLabel(path: unknown[], options: DataSourceOption[]): string {
  const labels: string[] = [];
  let levelOptions = options;
  for (const segment of path) {
    const matched = levelOptions.find(opt => opt.value === segment);
    if (matched) {
      labels.push(matched.label);
      levelOptions = Array.isArray(matched.children) ? matched.children : [];
    } else {
      labels.push(String(segment));
      levelOptions = [];
    }
  }
  return labels.join(' / ');
}

/**
 * 将单值、多选数组或级联路径数组映射为可读标签文本。
 */
export function resolveOptionLabels(
  value: unknown,
  options: DataSourceOption[],
  isCascader = false,
): string {
  if (value == null || value === '') {
    return '-';
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '-';
    }
    if (isCascader) {
      // 兼容级联单选一维路径与级联多选二维路径
      if (Array.isArray(value[0])) {
        return value
          .map(path =>
            Array.isArray(path) ? resolveCascaderPathLabel(path, options) : String(path),
          )
          .join('，');
      }
      return resolveCascaderPathLabel(value, options);
    }
    return value
      .map(item => {
        const matched = options.find(opt => opt.value === item);
        return matched ? matched.label : String(item);
      })
      .join('，');
  }

  const matched = options.find(opt => opt.value === value);
  return matched ? matched.label : String(value);
}

/**
 * 渲染选项编码到可读标签映射的只读脱壳文本。
 */
export function renderReadonlyOptionLabels(
  value: unknown,
  options: DataSourceOption[],
  isCascader = false,
): VNode {
  return h(
    'span',
    {
      class: 'at-ep-readonly-text',
      style: READONLY_BASE_STYLE,
    },
    resolveOptionLabels(value, options, isCascader),
  );
}

export type SupportedDatePickerType =
  'date' | 'datetime' | 'daterange' | 'datetimerange' | 'month' | 'year' | 'monthrange';

export interface ResolvedDatePickerConfig {
  dateType: SupportedDatePickerType;
  valueFormat: string;
  isRange: boolean;
  rangeSeparator: string;
  placeholder: string;
  startPlaceholder: string;
  endPlaceholder: string;
}

/**
 * 解析日期选择器全类型配置与匹配默认值格式。
 */
export function resolveDatePickerConfig(widget: FormWidget): ResolvedDatePickerConfig {
  const rawType = (widget.props?.dateType as string) || (widget.props?.type as string) || 'date';
  const supportedTypes: SupportedDatePickerType[] = [
    'date',
    'datetime',
    'daterange',
    'datetimerange',
    'month',
    'year',
    'monthrange',
  ];
  const dateType: SupportedDatePickerType = supportedTypes.includes(
    rawType as SupportedDatePickerType,
  )
    ? (rawType as SupportedDatePickerType)
    : 'date';

  let defaultFormat = 'YYYY-MM-DD';
  if (dateType === 'datetime' || dateType === 'datetimerange') {
    defaultFormat = 'YYYY-MM-DD HH:mm:ss';
  } else if (dateType === 'month' || dateType === 'monthrange') {
    defaultFormat = 'YYYY-MM';
  } else if (dateType === 'year') {
    defaultFormat = 'YYYY';
  }

  return {
    dateType,
    valueFormat: (widget.props?.valueFormat as string) || defaultFormat,
    isRange: dateType === 'daterange' || dateType === 'datetimerange' || dateType === 'monthrange',
    rangeSeparator: (widget.props?.rangeSeparator as string) || '至',
    placeholder:
      (widget.props?.placeholder as string) ||
      widget.placeholder ||
      (dateType === 'datetime' ? '请选择日期时间' : '请选择日期'),
    startPlaceholder:
      (widget.props?.startPlaceholder as string) ||
      (dateType === 'monthrange' ? '开始月份' : '开始日期'),
    endPlaceholder:
      (widget.props?.endPlaceholder as string) ||
      (dateType === 'monthrange' ? '结束月份' : '结束日期'),
  };
}

/**
 * 渲染日期选择器只读态脱壳文本（兼容单值与日期/时间区间数组）。
 */
export function renderReadonlyDate(value: unknown, widget: FormWidget): VNode {
  const cfg = resolveDatePickerConfig(widget);
  if (Array.isArray(value)) {
    if (value.length === 0 || (value[0] == null && value[1] == null)) {
      return renderReadonlyText('', widget.props);
    }
    const formatOpts = (widget.props || {}) as ReadonlyFormatOptions;
    const start = formatReadonlyValue(value[0], formatOpts);
    const end = formatReadonlyValue(value[1], formatOpts);
    return h(
      'span',
      {
        class: 'at-ep-readonly-text',
        style: READONLY_BASE_STYLE,
      },
      `${start} ${cfg.rangeSeparator} ${end}`,
    );
  }
  return renderReadonlyText(value, widget.props);
}

/**
 * 渲染开关控件只读脱壳文本。
 */
export function renderReadonlySwitch(value: unknown, widget: FormWidget): VNode {
  const activeText = (widget.props?.activeText as string) || '是';
  const inactiveText = (widget.props?.inactiveText as string) || '否';
  return h(
    'span',
    {
      class: 'at-ep-readonly-text',
      style: READONLY_BASE_STYLE,
    },
    value ? activeText : inactiveText,
  );
}

/**
 * 渲染颜色选择器只读态色块与十六进制文本组合视图。
 */
export function renderReadonlyColor(value: unknown): VNode {
  const colorStr = value == null ? '' : String(value).trim();
  if (!colorStr) {
    return renderReadonlyText('', undefined);
  }
  return h(
    'span',
    {
      class: 'at-ep-readonly-text at-ep-readonly-color',
      style: {
        ...READONLY_BASE_STYLE,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
      },
    },
    [
      h('span', {
        class: 'at-ep-readonly-color__swatch',
        style: {
          display: 'inline-block',
          width: '14px',
          height: '14px',
          borderRadius: '3px',
          backgroundColor: colorStr,
          border: '1px solid var(--el-border-color, #dcdfe6)',
          flexShrink: 0,
        },
      }),
      h('span', { class: 'at-ep-readonly-color__value' }, colorStr),
    ],
  );
}
