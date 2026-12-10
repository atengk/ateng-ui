/**
 * 纯 TypeScript 字符串模板变量占位符解析、校验与光标插入类型契约。
 *
 * @author Ateng
 * @since 2026-12-10
 */

/**
 * 内置模板变量占位符语法类型。
 * - `dollar-brace`: `${var}`（后端默认标准占位符）
 * - `double-brace`: `{{var}}`
 * - `single-brace`: `{var}`
 */
export type TemplatePlaceholderSyntax = 'dollar-brace' | 'double-brace' | 'single-brace';

/**
 * 自定义模板占位符起止定界符描述符。
 */
export interface TemplateSyntaxDescriptor {
  /** 占位符前缀，如 `'${'` 或 `'<%='` */
  prefix: string;
  /** 占位符后缀，如 `'}'` 或 `'%>'` */
  suffix: string;
}

/**
 * 模板占位符语法参数联合类型。
 */
export type TemplateSyntax = TemplatePlaceholderSyntax | TemplateSyntaxDescriptor;

/**
 * 解析模板变量占位符的可选配置项。
 */
export interface ParseTemplateVariablesOptions {
  /**
   * 占位符语法格式，默认为 `'dollar-brace'`（`${var}`）。
   * @default 'dollar-brace'
   */
  syntax?: TemplateSyntax;

  /**
   * 是否允许包含 `.` 的嵌套反射路径变量（如 `${user.name}`）。
   * 默认 `false`，即仅识别扁平变量名以阻断表达式/反射注入风险。
   * @default false
   */
  allowNestedPath?: boolean;

  /**
   * 当 `allowNestedPath` 为 `false` 且正文出现 `.` 嵌套路径占位符时，是否立即抛出 BusinessException。
   * @default false
   */
  throwOnNestedPath?: boolean;
}

/**
 * 校验模板变量声明与引用一致性的可选配置项。
 */
export interface ValidateTemplateVariablesOptions {
  /**
   * 占位符语法格式，默认为 `'dollar-brace'`。
   * @default 'dollar-brace'
   */
  syntax?: TemplateSyntax;

  /**
   * 是否允许包含 `.` 的嵌套反射路径变量。
   * @default false
   */
  allowNestedPath?: boolean;
}

/**
 * 模板变量声明与引用一致性校验诊断结果。
 */
export interface TemplateValidationResult {
  /** 模板是否通过校验（无未声明变量且无非法嵌套路径） */
  valid: boolean;
  /** 模板正文中提取到的全部合法引用变量名（去重、保持首次出现顺序） */
  referenced: string[];
  /** 模板中引用了但未在参数声明表 `declaredKeys` 中定义的变量列表 */
  undeclared: string[];
  /** 参数声明表 `declaredKeys` 中已声明但未在模板正文引用的变量列表 */
  unused: string[];
  /** 模板中出现但不被允许的 `.` 嵌套反射路径占位符列表 */
  nestedPaths: string[];
}

/**
 * 纯字符串光标位置插入变量的计算结果。
 */
export interface InsertVariableResult {
  /** 插入占位符后的完整新字符串 */
  content: string;
  /** 插入后的新光标位置下标 */
  cursor: number;
  /** 兼容 HTMLInputElement/HTMLTextAreaElement 的新选区起点 */
  selectionStart: number;
  /** 兼容 HTMLInputElement/HTMLTextAreaElement 的新选区终点 */
  selectionEnd: number;
  /** 实际插入的完整占位符文本（如 `'${code}'`） */
  token: string;
}
