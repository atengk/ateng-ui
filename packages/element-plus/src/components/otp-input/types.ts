/**
 * AtengOtpInput 纯受控分段验证码输入框类型定义。
 *
 * @author Ateng
 * @since 2026-12-10
 */

/**
 * 分段验证码输入字符校验模式。
 * - `numeric`: 仅允许数字 `0-9`（移动端自动触发 `inputmode="numeric"`）
 * - `alphanumeric`: 允许英文字母与数字 `a-zA-Z0-9`
 */
export type OtpInputType = 'numeric' | 'alphanumeric';

/**
 * 分段验证码输入格尺寸规格。
 */
export type OtpInputSize = 'large' | 'default' | 'small';

/**
 * AtengOtpInput 组件属性接口。
 */
export interface AtengOtpInputProps {
  /**
   * 受控绑定的验证码字符串值。
   * @default ''
   */
  modelValue?: string;

  /**
   * 验证码位数（支持 4 / 6 / 8 等任意正整数）。
   * @default 6
   */
  length?: number;

  /**
   * 输入字符校验与键盘输入模式。
   * @default 'numeric'
   */
  type?: OtpInputType;

  /**
   * 是否开启掩码脱敏模式（如一次性恢复码/私密 PIN 输入）。
   * @default false
   */
  mask?: boolean;

  /**
   * 是否禁用所有输入格（同时继承外层 ElForm 禁用状态）。
   * @default false
   */
  disabled?: boolean;

  /**
   * 是否设为只读状态（允许方向键导航，禁止编辑与粘贴）。
   * @default false
   */
  readonly?: boolean;

  /**
   * 是否展示错误高亮状态（同时自动感知外层 ElFormItem 校验错误态）。
   * @default false
   */
  error?: boolean;

  /**
   * 输入格尺寸规格（默认继承 ElFormItem / ElForm 尺寸）。
   */
  size?: OtpInputSize;

  /**
   * 组件挂载后是否自动聚焦至首个空位输入格。
   * @default false
   */
  autofocus?: boolean;

  /**
   * 单格空态占位提示字符（如 `'-'` 或 `'○'`）。
   * @default ''
   */
  placeholder?: string;

  /**
   * `alphanumeric` 模式下是否自动将输入字母转换为大写。
   * @default false
   */
  uppercase?: boolean;

  /**
   * 输入变化或失焦时是否自动触发表单校验（ElFormItem）。
   * @default true
   */
  validateEvent?: boolean;

  /**
   * 外层分组容器的 ARIA 无障碍语义标签。
   * @default '一次性验证码'
   */
  ariaLabel?: string;

  /**
   * 根容器自定义样式类名。
   * @default ''
   */
  customClass?: string;
}

/**
 * AtengOtpInput 组件事件接口。
 */
export interface AtengOtpInputEmits {
  /**
   * 绑定值发生变更时触发（同步更新 `v-model`）。
   */
  (e: 'update:modelValue', value: string): void;

  /**
   * 用户交互导致验证码值变更时触发。
   */
  (e: 'change', value: string): void;

  /**
   * 所有输入格均已填满时自动触发，携带完整验证码字符串。
   */
  (e: 'complete', value: string): void;

  /**
   * 在输入格内按下回车键时触发，便于与表单自动提交联动。
   */
  (e: 'enter', value: string): void;

  /**
   * 焦点进入验证码组件组时触发。
   */
  (e: 'focus', event: FocusEvent): void;

  /**
   * 焦点离开整个验证码组件组时触发。
   */
  (e: 'blur', event: FocusEvent): void;
}

/**
 * AtengOtpInput 组件插槽接口。
 */
export interface AtengOtpInputSlots {
  /**
   * 格间自定义分隔符插槽（在相邻输入格之间渲染，index 为左侧格索引，范围 `0 ~ length - 2`）。
   */
  separator?: (scope: { index: number }) => unknown;
}

/**
 * AtengOtpInput 组件对外暴露的实例方法接口。
 */
export interface AtengOtpInputExpose {
  /**
   * 聚焦指定输入格；未传入索引时自动聚焦首个空位（若已填满则聚焦末位）。
   */
  focus: (index?: number) => void;

  /**
   * 使当前处于激活态的输入格失焦。
   */
  blur: () => void;

  /**
   * 清空全部输入格并触发受控更新，同时将焦点复位至第 1 格。
   */
  clear: () => void;

  /**
   * 选中指定输入格内容；未传入索引时选中第 1 格。
   */
  select: (index?: number) => void;
}
