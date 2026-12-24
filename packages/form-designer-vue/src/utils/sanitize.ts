/**
 * 零依赖轻量级富文本 HTML 安全净化器。
 *
 * 用于 RichEditor 兜底渲染与内容预览场景，彻底剥离高危脚本标签、事件处理器与危险协议链接，
 * 避免依赖外部 DOMPurify 体积同时守住前端 XSS 防线。
 *
 * @author Ateng
 * @since 2026-12-24
 */

const FORBIDDEN_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'meta',
  'link',
  'base',
  'svg',
  'math',
]);

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'formaction', 'poster']);

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i;

/**
 * 移除字符串中的空白与 ASCII 控制字符，防御 `java\tscript:` 类协议绕过。
 */
function stripControlAndWhitespace(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code > 32 && code !== 127) {
      out += raw[i];
    }
  }
  return out.toLowerCase();
}

/**
 * 判断 URL 是否属于安全协议（允许相对路径、http/https/mailto/tel 与安全位图 data URI）。
 */
function isSafeUrl(rawUrl: string): boolean {
  const normalized = stripControlAndWhitespace(rawUrl);
  if (!normalized) return true;
  if (
    normalized.startsWith('/') ||
    normalized.startsWith('./') ||
    normalized.startsWith('../') ||
    normalized.startsWith('#') ||
    normalized.startsWith('?')
  ) {
    return true;
  }
  if (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('mailto:') ||
    normalized.startsWith('tel:')
  ) {
    return true;
  }
  if (normalized.startsWith('data:')) {
    return SAFE_DATA_IMAGE_RE.test(normalized);
  }
  return !normalized.includes(':');
}

/**
 * 对任意 HTML 字符串执行基础安全净化（在 SSR/无 DOMParser 环境下退化为纯文本转义）。
 *
 * @param rawHtml 原始 HTML 字符串
 * @returns 可安全渲染的 HTML 字符串
 */
export function sanitizeHtml(rawHtml: string | null | undefined): string {
  if (!rawHtml) return '';
  const input = String(rawHtml);

  if (typeof document !== 'undefined') {
    try {
      const tpl = document.createElement('template');
      tpl.innerHTML = input;
      const root = tpl.content;
      const elements = Array.from(root.querySelectorAll('*'));
      for (const el of elements) {
        const tagName = el.tagName.toLowerCase();
        if (FORBIDDEN_TAGS.has(tagName)) {
          el.remove();
          continue;
        }
        const attrs = Array.from(el.attributes);
        for (const attr of attrs) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc') {
            el.removeAttribute(attr.name);
            continue;
          }
          if (URL_ATTRS.has(name) && !isSafeUrl(attr.value)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (
            name === 'style' &&
            /expression\s*\(|javascript:|url\s*\(\s*['"]?\s*javascript:/i.test(attr.value)
          ) {
            el.removeAttribute(attr.name);
          }
        }
        if (tagName === 'a' && el.getAttribute('target') === '_blank') {
          el.setAttribute('rel', 'noopener noreferrer');
        }
      }
      return tpl.innerHTML;
    } catch {
      return escapeHtml(input);
    }
  }

  return escapeHtml(input);
}

/**
 * 转义纯文本中的 HTML 特殊字符，防止模板注入或属性闭合撕裂。
 *
 * @param text 原始文本
 */
export function escapeHtml(text: string | null | undefined): string {
  if (text == null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
