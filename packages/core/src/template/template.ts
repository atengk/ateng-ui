/**
 * 框架无关的纯 TypeScript 模板占位符解析、校验与选区插入工具域。
 *
 * 严格遵循 L0 纯净律（零 UI/Vue/React 依赖）、空安全保底返回与扁平占位符防反射安全基线。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { BusinessException } from '../contracts';
import type {
  InsertVariableResult,
  ParseTemplateVariablesOptions,
  TemplateSyntax,
  TemplateSyntaxDescriptor,
  TemplateValidationResult,
  ValidateTemplateVariablesOptions,
} from './types';

const BUILTIN_SYNTAX_MAP: Record<string, TemplateSyntaxDescriptor> = {
  'dollar-brace': { prefix: '${', suffix: '}' },
  'double-brace': { prefix: '{{', suffix: '}}' },
  'single-brace': { prefix: '{', suffix: '}' },
};

const FLAT_VAR_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const NESTED_VAR_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+$/;

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 解析并规范化模板语法定界符。
 */
export function resolveTemplateSyntax(syntax?: TemplateSyntax): TemplateSyntaxDescriptor {
  if (!syntax) {
    return BUILTIN_SYNTAX_MAP['dollar-brace'] as TemplateSyntaxDescriptor;
  }

  if (typeof syntax === 'string') {
    const preset = BUILTIN_SYNTAX_MAP[syntax];
    if (!preset) {
      throw new BusinessException(400, `不支持的模板占位符语法: ${syntax}`);
    }
    return preset;
  }

  const prefix = syntax.prefix.trim();
  const suffix = syntax.suffix.trim();
  if (!prefix || !suffix) {
    throw new BusinessException(400, '自定义模板占位符定界符 prefix 与 suffix 不能为空');
  }
  return { prefix, suffix };
}

/**
 * 格式化单个变量名为对应语法的占位符文本（如 `'${code}'`）。
 *
 * @param variableName 变量名称
 * @param syntax 占位符语法，默认为 `'dollar-brace'`
 * @returns 完整占位符字符串
 */
export function formatTemplatePlaceholder(variableName: string, syntax?: TemplateSyntax): string {
  const trimmedName = (variableName ?? '').trim();
  if (!trimmedName) {
    throw new BusinessException(400, '模板变量名称不能为空');
  }
  const { prefix, suffix } = resolveTemplateSyntax(syntax);
  return `${prefix}${trimmedName}${suffix}`;
}

/**
 * 从模板文本中扫描定界符内部的候选占位符令牌（去重保序）。
 */
function scanRawTokens(template: string, descriptor: TemplateSyntaxDescriptor): string[] {
  const escapedPrefix = escapeRegExp(descriptor.prefix);
  const escapedSuffix = escapeRegExp(descriptor.suffix);
  const pattern = new RegExp(`${escapedPrefix}\\s*([^{}\\r\\n]+?)\\s*${escapedSuffix}`, 'g');
  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const match of template.matchAll(pattern)) {
    const rawToken = match[1]?.trim() ?? '';
    if (rawToken && !seen.has(rawToken)) {
      seen.add(rawToken);
      tokens.push(rawToken);
    }
  }

  return tokens;
}

function isParseOptionsObject(
  input: TemplateSyntax | ParseTemplateVariablesOptions | undefined,
): input is ParseTemplateVariablesOptions {
  return typeof input === 'object' && input !== null && !('prefix' in input && 'suffix' in input);
}

/**
 * 从模板正文高效提取去重后的变量占位符名称列表。
 *
 * 默认仅匹配后端规范的扁平 `${var}` 占位符（`[A-Za-z_][A-Za-z0-9_]*`），
 * 兼容 `double-brace`（`{{var}}`）、`single-brace`（`{var}`）或自定义起止定界符，
 * 并默认禁止 `.` 嵌套反射路径提取。
 *
 * @param template 模板正文文本
 * @param syntaxOrOptions 占位符语法或解析配置项
 * @returns 去重且保持首次出现顺序的变量名列表
 */
export function parseTemplateVariables(
  template: string | null | undefined,
  syntaxOrOptions?: TemplateSyntax | ParseTemplateVariablesOptions,
): string[] {
  if (template == null || template === '') {
    return [];
  }

  const opts: ParseTemplateVariablesOptions = isParseOptionsObject(syntaxOrOptions)
    ? syntaxOrOptions
    : { syntax: syntaxOrOptions };

  const descriptor = resolveTemplateSyntax(opts.syntax);
  const allowNestedPath = opts.allowNestedPath ?? false;
  const throwOnNestedPath = opts.throwOnNestedPath ?? false;

  const rawTokens = scanRawTokens(String(template), descriptor);
  const result: string[] = [];

  for (const token of rawTokens) {
    if (FLAT_VAR_PATTERN.test(token)) {
      result.push(token);
      continue;
    }

    if (NESTED_VAR_PATTERN.test(token)) {
      if (allowNestedPath) {
        result.push(token);
      } else if (throwOnNestedPath) {
        throw new BusinessException(400, `模板禁止使用嵌套反射路径变量: ${token}`);
      }
    }
  }

  return result;
}

/**
 * 扫描模板中出现的 `.` 嵌套反射路径占位符列表（去重保序）。
 *
 * @param template 模板正文文本
 * @param syntax 占位符语法
 * @returns 嵌套路径变量列表
 */
export function findNestedTemplatePaths(
  template: string | null | undefined,
  syntax?: TemplateSyntax,
): string[] {
  if (template == null || template === '') {
    return [];
  }
  const descriptor = resolveTemplateSyntax(syntax);
  return scanRawTokens(String(template), descriptor).filter(token =>
    NESTED_VAR_PATTERN.test(token),
  );
}

/**
 * 校验模板正文变量引用与参数声明表的一致性。
 *
 * 返回模板中“引用了但未在声明表定义的变量（`undeclared`）”、“已声明但未使用的变量（`unused`）”
 * 以及 disallowed 的嵌套反射路径（`nestedPaths`）。
 *
 * @param template 模板正文文本
 * @param declaredKeys 已声明的可用变量键集合
 * @param options 校验选项
 * @returns 诊断结果对象
 */
export function validateTemplateVariables(
  template: string | null | undefined,
  declaredKeys: readonly string[] | null | undefined,
  options?: ValidateTemplateVariablesOptions,
): TemplateValidationResult {
  const syntax = options?.syntax;
  const allowNestedPath = options?.allowNestedPath ?? false;

  const normalizedDeclared: string[] = [];
  const declaredSet = new Set<string>();
  if (Array.isArray(declaredKeys)) {
    for (const key of declaredKeys) {
      const trimmed = typeof key === 'string' ? key.trim() : '';
      if (trimmed && !declaredSet.has(trimmed)) {
        declaredSet.add(trimmed);
        normalizedDeclared.push(trimmed);
      }
    }
  }

  const referenced = parseTemplateVariables(template, {
    syntax,
    allowNestedPath,
    throwOnNestedPath: false,
  });
  const referencedSet = new Set(referenced);

  const undeclared = referenced.filter(key => !declaredSet.has(key));
  const unused = normalizedDeclared.filter(key => !referencedSet.has(key));
  const nestedPaths = allowNestedPath ? [] : findNestedTemplatePaths(template, syntax);

  return {
    valid: undeclared.length === 0 && nestedPaths.length === 0,
    referenced,
    undeclared,
    unused,
    nestedPaths,
  };
}

/**
 * 在纯字符串与选区索引处插入模板变量占位符，返回替换后文本与最新光标位置（无 DOM 依赖）。
 *
 * @param content 原始模板文本
 * @param selectionStart 当前选区起点下标（传入 null/undefined 时自动定位至末尾）
 * @param selectionEnd 当前选区终点下标（传入 null/undefined 时自动对齐起点）
 * @param variableName 待插入的变量名
 * @param syntax 占位符语法，默认为 `'dollar-brace'`（`${var}`）
 * @returns 插入后的新文本与更新后的光标/选区索引
 */
export function insertVariableAtCursor(
  content: string | null | undefined,
  selectionStart: number | null | undefined,
  selectionEnd: number | null | undefined,
  variableName: string,
  syntax?: TemplateSyntax,
): InsertVariableResult {
  const safeContent = content ?? '';
  const token = formatTemplatePlaceholder(variableName, syntax);

  const rawStart =
    typeof selectionStart === 'number' && Number.isFinite(selectionStart)
      ? Math.floor(selectionStart)
      : safeContent.length;
  const start = Math.max(0, Math.min(rawStart, safeContent.length));

  const rawEnd =
    typeof selectionEnd === 'number' && Number.isFinite(selectionEnd)
      ? Math.floor(selectionEnd)
      : start;
  const end = Math.max(start, Math.min(rawEnd, safeContent.length));

  const nextContent = `${safeContent.slice(0, start)}${token}${safeContent.slice(end)}`;
  const nextCursor = start + token.length;

  return {
    content: nextContent,
    cursor: nextCursor,
    selectionStart: nextCursor,
    selectionEnd: nextCursor,
    token,
  };
}
