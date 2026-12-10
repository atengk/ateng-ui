/**
 * AtengTemplateEditor 轻量变量模板输入框组件类型定义。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import type { ShallowRef } from 'vue';
import type { ElInput } from 'element-plus';
import type { TemplateSyntax, TemplateValidationResult } from '@atengk/core';

/**
 * 声明的可用模板变量描述对象。
 */
export interface TemplateVariableItem {
  /**
   * 占位符变量键名（如 `'code'`、`'userName'`）。
   */
  key: string;

  /**
   * 展示给用户的中文语义标签（如 `'验证码'`）。
   */
  label?: string;

  /**
   * 可选变量说明，hover 时作为 title 提示。
   */
  description?: string;

  /**
   * 是否禁用该变量芯片点击插入。
   * @default false
   */
  disabled?: boolean;
}

/**
 * 归一化后的模板变量入参类型（支持字符串简写或完整描述对象）。
 */
export type TemplateVariableInput = string | TemplateVariableItem;

/**
 * AtengTemplateEditor 组件尺寸规格。
 */
export type TemplateEditorSize = 'large' | 'default' | 'small';

/**
 * AtengTemplateEditor 组件属性接口。
 */
export interface AtengTemplateEditorProps {
  /**
   * 受控绑定的模板文本内容。
   * @default ''
   */
  modelValue?: string;

  /**
   * 已声明的可用变量列表（支持字符串或 `{ key, label, description, disabled }` 对象）。
   * @default []
   */
  variables?: TemplateVariableInput[];

  /**
   * 变量占位符语法，默认 `'dollar-brace'`（`${var}`）。
   * @default 'dollar-brace'
   */
  syntax?: TemplateSyntax;

  /**
   * 是否允许包含 `.` 的嵌套反射路径变量。
   * @default false
   */
  allowNestedPath?: boolean;

  /**
   * 文本域占位提示文案。
   * @default '请输入模板内容，点击上方变量标签可插入占位符'
   */
  placeholder?: string;

  /**
   * 文本域行数（透传给 ElInput type="textarea"）。
   * @default 4
   */
  rows?: number;

  /**
   * 自适应内容高度配置（透传给 ElInput）。
   * @default false
   */
  autosize?: boolean | { minRows?: number; maxRows?: number };

  /**
   * 最大输入字符长度限制（透传给 ElInput）。
   */
  maxlength?: number | string;

  /**
   * 是否展示字数统计限制（透传给 ElInput）。
   * @default false
   */
  showWordLimit?: boolean;

  /**
   * 文本域缩放方向控制（透传给 ElInput）。
   * @default 'vertical'
   */
  resize?: 'none' | 'both' | 'horizontal' | 'vertical';

  /**
   * 是否禁用输入框与变量点击插入（同时继承外层 ElForm 禁用状态）。
   * @default false
   */
  disabled?: boolean;

  /**
   * 是否设为只读状态（阻止输入与点击插入）。
   * @default false
   */
  readonly?: boolean;

  /**
   * 组件尺寸规格（默认继承 ElFormItem / ElForm 尺寸）。
   */
  size?: TemplateEditorSize;

  /**
   * 是否展示顶部可用变量点击插入工具条。
   * @default true
   */
  showToolbar?: boolean;

  /**
   * 是否展示底部已引用变量统计与未声明变量告警条。
   * @default true
   */
  showStats?: boolean;

  /**
   * 顶部可用变量工具条标题文本。
   * @default '可用变量'
   */
  variablePanelTitle?: string;

  /**
   * 输入变更或失焦时是否触发外层 ElFormItem 表单校验。
   * @default true
   */
  validateEvent?: boolean;

  /**
   * 根容器自定义样式类名。
   * @default ''
   */
  customClass?: string;
}

/**
 * 变量插入事件载荷。
 */
export interface TemplateVariableInsertPayload {
  /** 被插入的变量键名 */
  variable: string;
  /** 实际插入的完整占位符文本（如 `'${code}'`） */
  token: string;
  /** 插入后的完整模板文本 */
  content: string;
  /** 插入后的新光标下标 */
  cursor: number;
}

/**
 * AtengTemplateEditor 组件事件接口。
 */
export interface AtengTemplateEditorEmits {
  /**
   * 模板文本更新时触发（支持 `v-model`）。
   */
  (e: 'update:modelValue', value: string): void;

  /**
   * 输入或点击插入导致值发生变更时触发。
   */
  (e: 'change', value: string): void;

  /**
   * 实时输入文本时触发。
   */
  (e: 'input', value: string): void;

  /**
   * 点击变量 Chip 或调用 `insertVariable` 成功插入变量时触发。
   */
  (e: 'insert', payload: TemplateVariableInsertPayload): void;

  /**
   * 实时变量诊断结果发生变化时触发。
   */
  (e: 'validation-change', result: TemplateValidationResult): void;

  /**
   * 文本域获焦时触发。
   */
  (e: 'focus', event: FocusEvent): void;

  /**
   * 文本域失焦时触发。
   */
  (e: 'blur', event: FocusEvent): void;
}

/**
 * AtengTemplateEditor 组件插槽接口。
 */
export interface AtengTemplateEditorSlots {
  /**
   * 自定义顶部可用变量工具条区域。
   */
  toolbar?: (scope: {
    variables: TemplateVariableItem[];
    insertVariable: (key: string) => boolean;
    disabled: boolean;
  }) => unknown;

  /**
   * 自定义底部实时统计与诊断告警区域。
   */
  stats?: (scope: {
    validation: TemplateValidationResult;
    referenced: string[];
    undeclared: string[];
    unused: string[];
    nestedPaths: string[];
  }) => unknown;
}

/**
 * AtengTemplateEditor 组件对外暴露的实例方法接口。
 */
export interface AtengTemplateEditorExpose {
  /**
   * 在当前光标或最后记忆的选区位置插入指定变量占位符。
   */
  insertVariable: (variableName: string) => boolean;

  /**
   * 聚焦底层文本域。
   */
  focus: () => void;

  /**
   * 使底层文本域失焦。
   */
  blur: () => void;

  /**
   * 清空模板文本内容。
   */
  clear: () => void;

  /**
   * 获取当前模板正文的实时变量诊断结果。
   */
  getValidationResult: () => TemplateValidationResult;

  /**
   * 底层 ElInput 组件实例引用。
   */
  inputRef: ShallowRef<InstanceType<typeof ElInput> | null>;
}
