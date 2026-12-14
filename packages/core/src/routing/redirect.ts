/**
 * 站内安全重定向白名单校验与开放重定向防护工具。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { hasControlChar } from '../internal/control-char';

const INTERNAL_BASE_ORIGIN = 'https://redirect.ateng.invalid';

/**
 * sanitizeRedirectTarget 配置选项。
 */
export interface SanitizeRedirectOptions {
  /**
   * 允许跨站重定向的白名单源集合（例如 ['https://app.example.com']）。
   * 未配置或为空时，拒绝一切绝对 URL 重定向。
   */
  allowedOrigins?: readonly string[];

  /**
   * 允许跳转的路径前缀白名单集合（例如 ['/dashboard', '/admin']）。
   * 按完整路径段边界校验，自动防御 '/admin/../secret' 与 '/admin-evil' 绕过。
   */
  allowedPathPrefixes?: readonly string[];

  /**
   * 是否允许站内相对路径（以单个 '/' 开头），默认 true。
   */
  allowRelative?: boolean;
}

/**
 * 规范化白名单源集合为标准 origin 列表（小写）。
 */
function normalizeAllowedOrigins(origins?: readonly string[]): Set<string> {
  const normalized = new Set<string>();
  if (!origins) {
    return normalized;
  }
  for (const rawOrigin of origins) {
    if (typeof rawOrigin !== 'string' || !rawOrigin.trim()) {
      continue;
    }
    try {
      const parsed = new URL(rawOrigin.trim());
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        normalized.add(parsed.origin.toLowerCase());
      }
    } catch {
      // 忽略无效的 origin 白名单配置项
    }
  }
  return normalized;
}

/**
 * 按段边界校验规范化后的 pathname 是否命中路径前缀白名单。
 */
function matchesAllowedPathPrefixes(
  pathname: string,
  allowedPathPrefixes?: readonly string[],
): boolean {
  if (allowedPathPrefixes === undefined) {
    return true;
  }
  if (allowedPathPrefixes.length === 0) {
    return false;
  }

  for (const rawPrefix of allowedPathPrefixes) {
    if (typeof rawPrefix !== 'string') {
      continue;
    }
    const trimmed = rawPrefix.trim();
    if (!trimmed) {
      continue;
    }
    const normalizedPrefix = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    const cleanPrefix = normalizedPrefix.replace(/\/+$/, '') || '/';
    if (cleanPrefix === '/') {
      if (pathname.startsWith('/')) {
        return true;
      }
    } else if (pathname === cleanPrefix || pathname.startsWith(`${cleanPrefix}/`)) {
      return true;
    }
  }

  return false;
}

/**
 * 校验并解析安全的兜底重定向地址，防止调用方传入不安全 fallback 导致开放重定向。
 */
function resolveSafeFallback(fallback: string, allowedOrigins: ReadonlySet<string>): string {
  if (typeof fallback !== 'string' || hasControlChar(fallback)) {
    return '/';
  }

  const trimmed = fallback.trim();
  if (!trimmed || trimmed.includes('\\') || trimmed.startsWith('//')) {
    return '/';
  }

  if (trimmed.startsWith('/')) {
    try {
      const parsed = new URL(trimmed, INTERNAL_BASE_ORIGIN);
      if (
        parsed.origin !== INTERNAL_BASE_ORIGIN ||
        parsed.username !== '' ||
        parsed.password !== '' ||
        parsed.pathname.startsWith('//')
      ) {
        return '/';
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return '/';
    }
  }

  if (allowedOrigins.size === 0) {
    return '/';
  }

  try {
    const parsedAbsolute = new URL(trimmed);
    if (
      (parsedAbsolute.protocol !== 'http:' && parsedAbsolute.protocol !== 'https:') ||
      parsedAbsolute.username !== '' ||
      parsedAbsolute.password !== '' ||
      !allowedOrigins.has(parsedAbsolute.origin.toLowerCase())
    ) {
      return '/';
    }
    return parsedAbsolute.href;
  } catch {
    return '/';
  }
}

/**
 * 校验并清洗登录/授权回调后的重定向目标地址，防范开放重定向（Open Redirect）。
 *
 * 严格拦截 `//evil.com`、`/\evil.com`、`/.//evil.com`、外部域 URL、控制字符及高危伪协议，
 * 仅放行合法站内相对路径（保留 `?query` 与 `#hash`）或命中 `allowedOrigins` 白名单的目标。
 *
 * @param target 外部传入的重定向目标地址
 * @param fallback 校验不通过时的安全兜底路径，默认 '/'
 * @param options 白名单与路径边界限制选项
 * @returns 经过安全校验的重定向地址
 */
export function sanitizeRedirectTarget(
  target?: string | null,
  fallback: string = '/',
  options?: SanitizeRedirectOptions,
): string {
  const allowedOrigins = normalizeAllowedOrigins(options?.allowedOrigins);
  const safeFallback = resolveSafeFallback(fallback, allowedOrigins);

  if (typeof target !== 'string' || hasControlChar(target)) {
    return safeFallback;
  }

  const trimmed = target.trim();
  if (!trimmed || trimmed.includes('\\') || trimmed.startsWith('//')) {
    return safeFallback;
  }

  // 1. 站内相对路径校验（必须以单个 '/' 开头）
  if (trimmed.startsWith('/')) {
    if (options?.allowRelative === false) {
      return safeFallback;
    }
    try {
      const parsed = new URL(trimmed, INTERNAL_BASE_ORIGIN);
      if (
        parsed.origin !== INTERNAL_BASE_ORIGIN ||
        parsed.username !== '' ||
        parsed.password !== '' ||
        parsed.pathname.startsWith('//')
      ) {
        return safeFallback;
      }
      if (!matchesAllowedPathPrefixes(parsed.pathname, options?.allowedPathPrefixes)) {
        return safeFallback;
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return safeFallback;
    }
  }

  // 2. 绝对 URL 仅在显式配置 allowedOrigins 白名单时受控放行
  if (allowedOrigins.size === 0) {
    return safeFallback;
  }

  try {
    const parsedAbsolute = new URL(trimmed);
    if (parsedAbsolute.protocol !== 'http:' && parsedAbsolute.protocol !== 'https:') {
      return safeFallback;
    }
    if (parsedAbsolute.username !== '' || parsedAbsolute.password !== '') {
      return safeFallback;
    }
    if (!allowedOrigins.has(parsedAbsolute.origin.toLowerCase())) {
      return safeFallback;
    }
    if (!matchesAllowedPathPrefixes(parsedAbsolute.pathname, options?.allowedPathPrefixes)) {
      return safeFallback;
    }
    return parsedAbsolute.href;
  } catch {
    return safeFallback;
  }
}
