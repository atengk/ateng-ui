/**
 * @atengk/print-vue 打印沙箱 HTML/CSS/URL 安全净化与转义工具。
 *
 * 集中防御 `<style>` 闭合逃逸、`<link>` 属性注入、非法 URL 协议与 HTML 字符串脚本执行。
 *
 * @author Ateng
 * @since 2026-12-24
 */

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const DANGEROUS_TAGS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'applet',
  'meta',
  'base',
  'link',
]);
const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction']);

/**
 * 判断对象键名是否属于原型链危险属性。
 */
export function hasDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * 转义 HTML 文本与属性特殊字符，防止属性闭合与标签注入。
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 去除字符串中的 ASCII 控制字符与空白，用于安全比对 URL 协议头（避开正则 no-control-regex）。
 */
function stripControlAndWhitespace(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code > 32 && code !== 127) {
      out += input[i];
    }
  }
  return out;
}

/**
 * 判断图片/样式 URL 是否使用安全协议（放行相对路径、http/https、blob 与 data:image/）。
 */
export function isSafeUrl(url: string, allowDataImage = false): boolean {
  const normalized = stripControlAndWhitespace(url).toLowerCase();
  if (!normalized) {
    return false;
  }
  if (normalized.startsWith('javascript:') || normalized.startsWith('vbscript:')) {
    return false;
  }
  if (normalized.startsWith('data:')) {
    return allowDataImage && normalized.startsWith('data:image/');
  }
  if (normalized.includes(':')) {
    return (
      normalized.startsWith('http://') ||
      normalized.startsWith('https://') ||
      normalized.startsWith('blob:')
    );
  }
  return true;
}

/**
 * 净化 `<style>` 内联样式文本，阻止 `</style>` 标签闭合逃逸注入。
 */
export function sanitizeStyleText(cssText: string): string {
  return cssText.replace(/<\/\s*style/gi, '<\\/style');
}

/**
 * 使用浏览器/happy-dom 原生 `<template>` 对打印用 HTML 字符串执行标签与事件属性净化。
 */
export function sanitizePrintHtml(rawHtml: string): string {
  if (typeof document === 'undefined' || !rawHtml) {
    return '';
  }
  const template = document.createElement('template');
  template.innerHTML = rawHtml;

  const walk = (node: ParentNode): void => {
    const elements = Array.from(node.querySelectorAll('*'));
    for (const el of elements) {
      if (DANGEROUS_TAGS.has(el.tagName.toLowerCase())) {
        el.remove();
        continue;
      }
      for (const attr of Array.from(el.attributes)) {
        const lowerName = attr.name.toLowerCase();
        if (lowerName.startsWith('on')) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (URL_ATTRS.has(lowerName) && !isSafeUrl(attr.value, lowerName === 'src')) {
          el.removeAttribute(attr.name);
        }
      }
    }
  };

  walk(template.content);
  return template.innerHTML;
}
