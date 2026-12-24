/**
 * @atengk/form-designer-vue/renderer 纯运行态轻量子路径导出入口。
 *
 * 遵循 ADR-0009、ADR-0015 与 ADR-0044 规约：
 * 仅包含表单运行态渲染容器、状态机与规则/校验/数据源引擎，彻底剔除设计态画板、
 * SortableJS、CodeGenerator、历史快照栈及 Element Plus 强绑定，便于生产审签端轻量接入。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import './styles/index.css';
import type { App } from 'vue';
import AtengFormRenderer from './components/AtengFormRenderer.vue';
import AtengFormItemRenderer from './components/AtengFormItemRenderer.vue';
import { AtengFormGrid, AtengFormCard, AtengSubForm } from './containers';

// 运行态渲染组件
export { AtengFormRenderer, AtengFormItemRenderer, AtengFormGrid, AtengFormCard, AtengSubForm };

// 运行态无头状态机 Hooks
export { useFormRenderer } from './composables/useFormRenderer';
export type { UseFormRendererOptions } from './composables/useFormRenderer';

// 异步校验、零 eval 动态规则与数据源引擎
export { AsyncValidatorEngine } from './validator/AsyncValidatorEngine';
export type { ValidationResult } from './validator/AsyncValidatorEngine';
export { SafeMathEvaluator, DynamicRuleEngine } from './rules';
export type { WidgetBaselineState, EvaluatedWidgetState } from './rules';
export * from './datasource';
export { DraftManager, createDraftManager } from './storage';

// 控件注册中心与零依赖原生保底控件
export { FormWidgetRegistry, defaultWidgetRegistry } from './registry';
export {
  registerNativeWidgets,
  nativeWidgetAdapters,
  nativeInputAdapter,
  nativeTextareaAdapter,
  nativeSelectAdapter,
  nativeCheckboxAdapter,
  nativeRadioAdapter,
} from './widgets/native';

// 运行态辅助工具
export { getByPath, setByPath, parsePath, safeClone } from './utils/path';
export { sanitizeHtml, escapeHtml } from './utils/sanitize';
export {
  getWidgetOptions,
  isSubFormWidget,
  isOptionWidgetType,
  normalizeWidgetShortType,
} from './utils/widget';
export {
  formatReadonlyValue,
  formatCurrency,
  formatPhone,
  formatIdCard,
  formatEmail,
  formatDate,
} from './utils/format';
export type { ReadonlyFormatType, ReadonlyFormatOptions } from './utils/format';

// 运行态强类型契约声明
export type {
  FieldPermission,
  FieldPermissionMatrix,
  ContainerType,
  LayoutContainerProps,
  SubFormProps,
  WidgetLayout,
  FormRule,
  DynamicCondition,
  DynamicAction,
  DynamicRule,
  FormWidget,
  FormConfig,
  FormSchema,
  FormWidgetCategory,
  WidgetRenderContext,
  FormWidgetAdapter,
  FormValidationErrors,
  FormRendererInstance,
  DraftRecord,
  DraftManagerOptions,
  FormUploadFileItem,
  FormUploadRequestOptions,
  UploadWidgetOptions,
} from './types';

/**
 * 纯运行态 Vue 插件显式安装入口（不注册设计器相关组件）。
 */
export function install(app: App): void {
  app.component('AtengFormRenderer', AtengFormRenderer);
  app.component('AtengFormItemRenderer', AtengFormItemRenderer);
  app.component('AtengFormGrid', AtengFormGrid);
  app.component('AtengFormCard', AtengFormCard);
  app.component('AtengSubForm', AtengSubForm);
}

export default {
  install,
};
