/**
 * `@atengk/element-plus` 国际化上下文提供者、多级深度合并解析与模板格式化原语。
 *
 * @author Ateng
 * @since 2026-12-16
 */

import {
  computed,
  hasInjectionContext,
  inject,
  provide,
  toValue,
  type App,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
} from 'vue';
import { zhCN } from './lang/zh-CN';
import type { AtengLocale, AtengLocaleInput, LocaleDeepPartial, LocaleTemplate } from './types';

/**
 * `@atengk/element-plus` 国际化上下文注入 Symbol 键。
 */
export const ATENG_LOCALE_KEY: InjectionKey<ComputedRef<AtengLocale>> = Symbol('ATENG_LOCALE_KEY');

const FORBIDDEN_MERGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * 对强类型语言包字典执行安全递归深度合并（忽略覆写对象中的 `undefined` 字段，防御原型链污染）。
 *
 * @param base 基础语言包
 * @param override 局部覆写语言包片段
 * @returns 合并后的完整语言包字典
 */
export function deepMergeLocale<T extends object>(
  base: T,
  override?: LocaleDeepPartial<T> | null,
): T {
  if (!override || !isPlainRecord(override)) {
    return base;
  }

  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  const overrideRecord = override as Record<string, unknown>;

  for (const key of Object.keys(overrideRecord)) {
    if (FORBIDDEN_MERGE_KEYS.has(key)) {
      continue;
    }

    const overrideValue = overrideRecord[key];
    if (overrideValue === undefined) {
      continue;
    }

    const baseValue = Object.prototype.hasOwnProperty.call(result, key) ? result[key] : undefined;
    if (isPlainRecord(baseValue) && isPlainRecord(overrideValue)) {
      result[key] = deepMergeLocale(baseValue, overrideValue);
    } else {
      result[key] = overrideValue;
    }
  }

  return result as T;
}

/**
 * 在当前 Vue 组件树作用域提供响应式国际化语言包上下文（支持基于父级上下文级联深度合并）。
 *
 * @param locale 语言包或局部覆写配置（支持普通对象、Ref 或 Getter）
 * @returns 当前作用域合并后的响应式只读语言包引用
 */
export function provideAtengLocale(
  locale: MaybeRefOrGetter<AtengLocaleInput | undefined>,
): ComputedRef<AtengLocale> {
  const parentLocale = hasInjectionContext() ? inject(ATENG_LOCALE_KEY, null) : null;
  const resolvedLocale = computed<AtengLocale>(() => {
    const base = parentLocale?.value ?? zhCN;
    const current = toValue(locale);
    return current ? deepMergeLocale(base, current) : base;
  });

  if (hasInjectionContext()) {
    provide(ATENG_LOCALE_KEY, resolvedLocale);
  }
  return resolvedLocale;
}

/**
 * 在 Vue 应用安装阶段挂载全局国际化上下文（供 `installer.ts` 内部调用）。
 *
 * @param app Vue 应用实例
 * @param locale 全局语言包或覆写配置
 */
export function installAtengLocale(
  app: App,
  locale?: MaybeRefOrGetter<AtengLocaleInput | undefined>,
): void {
  if (locale === undefined) {
    return;
  }

  const resolvedLocale = computed<AtengLocale>(() => {
    const current = toValue(locale);
    return current ? deepMergeLocale(zhCN, current) : zhCN;
  });

  app.provide(ATENG_LOCALE_KEY, resolvedLocale);
}

/**
 * 解析当前生效的响应式只读 `AtengLocale` 语言包上下文。
 *
 * 回落优先级：`localeOverride` > 上游 `provideAtengLocale` / 全局 `install({ locale })` > 内置 `zhCN`。
 *
 * @param localeOverride 组件级可选局部覆写配置（支持 Ref 或 Getter）
 * @returns 响应式只读完整语言包
 */
export function useAtengLocale(
  localeOverride?: MaybeRefOrGetter<AtengLocaleInput | undefined>,
): ComputedRef<AtengLocale> {
  const injectedLocale = hasInjectionContext() ? inject(ATENG_LOCALE_KEY, null) : null;

  return computed<AtengLocale>(() => {
    const base = injectedLocale?.value ?? zhCN;
    const override = toValue(localeOverride);
    return override ? deepMergeLocale(base, override) : base;
  });
}

/**
 * 格式化带动态参数的国际化词条模板（兼容 `{key}` 占位字符串与自定义格式化函数）。
 *
 * @param template 词条字符串模板或格式化函数
 * @param params 动态插值参数映射
 * @returns 格式化后的最终展示文本
 */
export function formatLocaleMessage<P extends Record<string, string | number>>(
  template: LocaleTemplate<P>,
  params?: P,
): string {
  if (typeof template === 'function') {
    return template((params ?? {}) as P);
  }
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(params, key)) {
      return match;
    }
    const val = params[key];
    return val !== undefined ? String(val) : match;
  });
}

/**
 * 拆分包含占位符（如 `{count}`）的模板，以便在 JSX/Template 中保留特定样式高亮节点。
 *
 * @param template 词条模板或格式化函数
 * @param params 插值参数对象
 * @param highlightKey 需要保留独立高亮渲染的参数键名
 * @returns 拆分结果（当模板包含 `{highlightKey}` 时返回前后缀，否则返回完整 text）
 */
export function splitLocaleMessage<P extends Record<string, string | number>>(
  template: LocaleTemplate<P>,
  params: P,
  highlightKey: keyof P & string,
): { before: string; after: string; split: true } | { text: string; split: false } {
  if (typeof template === 'function') {
    return { text: template(params), split: false };
  }

  const token = `{${highlightKey}}`;
  const idx = template.indexOf(token);
  if (idx === -1) {
    return { text: formatLocaleMessage(template, params), split: false };
  }

  const before = formatLocaleMessage(template.slice(0, idx), params);
  const after = formatLocaleMessage(template.slice(idx + token.length), params);
  return { before, after, split: true };
}
