/**
 * 平台守卫型安全文件下载与确定性内存回收器。
 *
 * 具备严格的环境宿主检测防御（在 Node.js/SSR 环境下安全降级返回 false，绝不崩溃），
 * 在浏览器环境下通过受控 a 标签触发文件下载，并在下载后确定性调用 URL.revokeObjectURL 回收临时内存。
 *
 * @author Ateng
 * @since 2026-10-19
 */

import type { SaveBlobOptions, TriggerUrlDownloadOptions } from './types';
import { hasControlChar } from '../internal/control-char';

/**
 * 校验目标下载链接是否属于安全协议或站内相对路径。
 *
 * 仅允许 `http:`、`https:`、`blob:` 与无协议头的站内相对路径，
 * 拦截 `javascript:`、`data:`、`vbscript:`、`file:`、协议相对 `//` 及反斜杠绕过。
 *
 * @param url 待校验的下载链接
 * @returns 若为安全可触发的下载链接返回 true，否则返回 false
 */
export function isSafeDownloadUrl(url: unknown): boolean {
  if (typeof url !== 'string' || hasControlChar(url)) {
    return false;
  }

  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('\\') || trimmed.startsWith('//')) {
    return false;
  }

  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
  if (schemeMatch) {
    const scheme = (schemeMatch[1] ?? '').toLowerCase();
    if (scheme === 'http' || scheme === 'https') {
      try {
        const parsed = new URL(trimmed);
        return (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
          parsed.hostname.length > 0
        );
      } catch {
        return false;
      }
    }
    if (scheme === 'blob') {
      const rest = trimmed.slice(5);
      if (!rest || /^\s/.test(rest) || rest.startsWith('//')) {
        return false;
      }
      if (/^null\/[^\s]+$/i.test(rest)) {
        return true;
      }
      try {
        const inner = new URL(rest);
        return (
          (inner.protocol === 'http:' || inner.protocol === 'https:') &&
          inner.hostname.length > 0 &&
          inner.pathname.length > 1
        );
      } catch {
        return false;
      }
    }
    return false;
  }

  // 非白名单协议前缀防护：首段（首个 '/'、'?'、'#' 之前）不允许出现冒号
  return !/^[^/?#]*:/.test(trimmed);
}

/**
 * 通过隐藏 `<a>` 标签触发预签名直链或站内文件流式下载（避免 Blob 占用 JS 堆内存）。
 *
 * @param url 文件直链地址或站内相对路径（支持 http/https/blob/相对路径）
 * @param filename 可选指定下载文件名（缺省由服务端 Content-Disposition 决定）
 * @param options 直链下载附加配置
 * @returns 若成功触发下载返回 true，若处于非浏览器环境或 URL 不安全返回 false
 */
export function triggerUrlDownload(
  url: string,
  filename?: string,
  options?: TriggerUrlDownloadOptions,
): boolean {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !document.body ||
    typeof document.createElement !== 'function'
  ) {
    return false;
  }

  if (!isSafeDownloadUrl(url)) {
    return false;
  }

  const cleanUrl = url.trim();
  const cleanFilename = typeof filename === 'string' ? filename.trim() : '';

  const link = document.createElement('a');
  link.href = cleanUrl;
  link.download = cleanFilename;
  if (!cleanFilename && typeof link.setAttribute === 'function') {
    link.setAttribute('download', '');
  }
  link.rel = options?.rel?.trim() || 'noopener noreferrer';
  if (options?.target) {
    link.target = options.target;
  }
  link.style.display = 'none';

  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
  }

  return true;
}

/**
 * 将 Blob 数据流落地保存为本地文件。
 *
 * @param blob 待下载的二进制 Blob 数据
 * @param filename 下载保存的文件名
 * @param options 下载配置选项
 * @returns 若成功触发下载返回 true，若处于非浏览器环境或入参非法返回 false
 */
export function saveBlobAsFile(
  blob: unknown,
  filename: string,
  options?: SaveBlobOptions,
): boolean {
  // 1. 环境宿主检测防御：非浏览器环境安全降级
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }

  // 2. 数据有效性卫语句校验
  if (typeof Blob === 'undefined' || !(blob instanceof Blob)) {
    return false;
  }

  const cleanFilename = (filename || '').trim() || 'download';
  const objectUrl = URL.createObjectURL(blob);

  // 3. 触发模拟下载并在 finally 中确保确定性释放临时句柄
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = cleanFilename;
    link.style.display = 'none';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    const delay = options?.revokeDelay ?? 1000;
    if (delay <= 0) {
      URL.revokeObjectURL(objectUrl);
    } else {
      setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, delay);
    }
  }

  return true;
}
