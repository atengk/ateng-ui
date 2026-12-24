/**
 * 企业级网络文件流获取与双态异常防御。
 *
 * 采用原生标准 Fetch API + ReadableStream 流式管道，
 * 彻底杜绝三方脚本 (如 inspector.js) 侵入 XMLHttpRequest 读取 responseText 抛出的 InvalidStateError。
 * 原生对接 @atengk/core 的 AuthManager（自动注入双轨 Token Header）、
 * AbortController 优雅取消，并严格遵循 ADR-0004 防御 application/json 错误体。
 *
 * @author Ateng
 * @since 2026-10-26
 */

import { authManager, BusinessException, parseContentDispositionFilename } from '@atengk/core';
import { detectFileType } from './sniff';
import {
  calculateProgress,
  FileSizeExceededError,
  type FileViewerDownloadProgress,
} from './sizeGuard';

export { FileSizeExceededError };

/**
 * 远程文件请求鉴权注入模式。
 *
 * - `true`: 始终注入 AuthManager 双轨鉴权请求头（默认，兼容历史行为）
 * - `false`: 不注入 AuthManager 鉴权请求头
 * - `'auto'`: 仅当目标 URL 与当前页面同源（含相对路径）时注入鉴权头，跨源（如预签名短链）自动剥离
 */
export type RemoteFileAuthMode = boolean | 'auto';

export interface RemoteFileFetchOptions {
  /**
   * 取消信号。
   */
  signal?: AbortSignal;

  /**
   * 显式指定文件名。
   */
  fileName?: string;

  /**
   * 显式指定文件类型。
   */
  fileType?: string;

  /**
   * 自定义请求头。
   */
  headers?: Record<string, string>;

  /**
   * 是否自动注入当前登录态凭据 (默认 true，支持 'auto' 同源自适应模式)。
   */
  auth?: RemoteFileAuthMode;

  /**
   * 流式下载最大允许字节数；超出时在响应头阶段或流读取途中立即中止请求并抛出 FileSizeExceededError。
   */
  maxSizeBytes?: number;

  /**
   * 流式下载进度监听回调。
   */
  onProgress?: (progress: FileViewerDownloadProgress) => void;
}

export interface RemoteFileFetchResult {
  /**
   * 下载并包装后的本地 File 对象。
   */
  file: File;

  /**
   * 解析出的最终有效文件名。
   */
  fileName: string;

  /**
   * 解析出的最终有效扩展名。
   */
  fileType: string;

  /**
   * 原始二进制 Blob 对象。
   */
  blob: Blob;

  /**
   * 为该二进制创建的 ObjectURL (如已创建)。
   */
  objectUrl: string;
}

/**
 * 判断目标 URL 与当前运行宿主是否同源（支持相对路径解析）。
 *
 * @param targetUrl 目标请求地址
 * @returns 同源返回 true，跨源或无法确认安全同源时返回 false
 */
function isSameOriginUrl(targetUrl: string): boolean {
  const trimmed = targetUrl.trim();
  if (!trimmed) return false;

  const loc =
    typeof location !== 'undefined'
      ? location
      : typeof window !== 'undefined'
        ? window.location
        : undefined;

  if (loc && loc.origin && loc.origin !== 'null') {
    try {
      const resolved = new URL(trimmed, loc.href || loc.origin);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
        return false;
      }
      return resolved.origin === loc.origin;
    } catch {
      return false;
    }
  }

  // 无有效宿主 origin 时仅允许显式相对路径（排除协议相对地址 //host）
  return !trimmed.startsWith('//') && !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
}

/**
 * 判定当前请求是否应注入 AuthManager 登录态凭据头。
 */
function shouldAttachAuthHeaders(url: string, auth: RemoteFileAuthMode): boolean {
  if (auth === false) return false;
  if (auth === 'auto') return isSameOriginUrl(url);
  return true;
}

/**
 * 获取远程文件流，并进行三阶智能嗅探与双态异常拦截。
 *
 * @param url 远程文件地址
 * @param options 获取配置项
 * @returns 解析并包装后的文件结果实体
 */
export async function fetchRemoteFileStream(
  url: string,
  options: RemoteFileFetchOptions = {},
): Promise<RemoteFileFetchResult> {
  const { signal, fileName, fileType, headers = {}, auth = true, maxSizeBytes } = options;

  const maxSizeLimit =
    typeof maxSizeBytes === 'number' && Number.isFinite(maxSizeBytes) && maxSizeBytes > 0
      ? Math.floor(maxSizeBytes)
      : undefined;

  // 1. 构建标准化请求头（按模式决定是否注入鉴权凭据）
  const requestHeaders: Record<string, string> = { ...headers };
  if (shouldAttachAuthHeaders(url, auth)) {
    const authHeaders = authManager.getHeaders();
    for (const [key, val] of Object.entries(authHeaders)) {
      if (val !== undefined && val !== null && !requestHeaders[key]) {
        requestHeaders[key] = String(val);
      }
    }
  }

  // 2. 构建内部可中止控制器并桥接外部取消信号
  const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => {
    abortController?.abort();
  };
  if (signal) {
    if (signal.aborted) {
      abortController?.abort();
    } else if (typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const fetchSignal = abortController ? abortController.signal : signal;

  try {
    // 3. 发起标准 Fetch 请求
    const response = await fetch(url, {
      method: 'GET',
      headers: requestHeaders,
      signal: fetchSignal,
    });

    const contentType = response.headers.get('content-type') || '';
    const disposition = response.headers.get('content-disposition') || '';

    // 4. ADR-0004 双态异常识别：若状态码非 2xx 或响应头指示为 JSON，拦截解析并抛出业务异常
    if (!response.ok || contentType.toLowerCase().includes('application/json')) {
      const text = await response.text();
      let errorPayload: { code?: number; msg?: string; traceId?: string } | undefined;
      try {
        errorPayload = JSON.parse(text);
      } catch {
        // 非法 JSON 字符串，保留原样
      }

      if (
        errorPayload &&
        typeof errorPayload === 'object' &&
        ('code' in errorPayload || 'msg' in errorPayload)
      ) {
        throw new BusinessException(
          Number(errorPayload.code) || response.status,
          errorPayload.msg || `文件流获取失败: HTTP ${response.status}`,
          errorPayload.traceId,
        );
      }

      throw new BusinessException(
        response.status,
        `文件流获取失败 (HTTP ${response.status})${text ? `: ${text.slice(0, 120)}` : ''}`,
      );
    }

    // 5. 响应头 Content-Length 前置体积超限拦截
    const contentLengthHeader = response.headers.get('content-length');
    const trimmedLength = contentLengthHeader !== null ? contentLengthHeader.trim() : '';
    const parsedLength = trimmedLength ? Number(trimmedLength) : NaN;
    const total =
      Number.isFinite(parsedLength) && parsedLength >= 0 ? Math.floor(parsedLength) : undefined;

    if (maxSizeLimit !== undefined && total !== undefined && total > maxSizeLimit) {
      abortController?.abort();
      if (response.body && typeof response.body.cancel === 'function') {
        void response.body.cancel().catch(() => {});
      }
      throw new FileSizeExceededError(total, maxSizeLimit, 'content-length');
    }

    // 6. 流式读取二进制数据，实时执行 maxSizeBytes 前哨中断并计算传输进度
    let loaded = 0;
    const chunks: BlobPart[] = [];

    if (response.body) {
      const reader = response.body.getReader();
      let lastTime = Date.now();
      let lastLoaded = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            loaded += value.byteLength;
            if (maxSizeLimit !== undefined && loaded > maxSizeLimit) {
              abortController?.abort();
              await reader.cancel().catch(() => {});
              throw new FileSizeExceededError(loaded, maxSizeLimit, 'stream');
            }
            chunks.push(value);

            if (options.onProgress) {
              const now = Date.now();
              const elapsedSec = (now - lastTime) / 1000;
              let bytesPerSec = 0;
              if (elapsedSec >= 0.1) {
                bytesPerSec = Math.round((loaded - lastLoaded) / elapsedSec);
                lastTime = now;
                lastLoaded = loaded;
              }
              options.onProgress(
                calculateProgress({
                  loaded,
                  total,
                  bytesPerSec,
                }),
              );
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } else {
      const arrayBuffer = await response.arrayBuffer();
      loaded = arrayBuffer.byteLength;
      if (maxSizeLimit !== undefined && loaded > maxSizeLimit) {
        abortController?.abort();
        throw new FileSizeExceededError(loaded, maxSizeLimit, 'stream');
      }
      chunks.push(new Uint8Array(arrayBuffer));
      if (options.onProgress) {
        options.onProgress(
          calculateProgress({
            loaded,
            total: loaded,
            bytesPerSec: 0,
          }),
        );
      }
    }

    const blob = new Blob(chunks, { type: contentType || 'application/octet-stream' });

    // 7. 读取前 2048 字节用于三阶魔数匹配
    let buffer: ArrayBuffer | undefined;
    try {
      const slice = blob.slice(0, 2048);
      buffer = await slice.arrayBuffer();
    } catch {
      // 忽略切片读取失败
    }

    // 8. 解析文件名与扩展名
    const headerFileName = disposition ? parseContentDispositionFilename(disposition, '') : '';
    const resolvedFileName =
      fileName ||
      headerFileName ||
      (() => {
        const part0 = url.split('?')[0];
        const clean = part0 ? part0.split('#')[0] : '';
        if (clean) {
          const slashIdx = clean.lastIndexOf('/');
          if (slashIdx >= 0) {
            const seg = clean.slice(slashIdx + 1);
            if (seg) {
              try {
                return decodeURIComponent(seg);
              } catch {
                return seg;
              }
            }
          }
        }
        return 'document';
      })();

    const detectedExt = detectFileType({
      explicitType: fileType,
      fileName: resolvedFileName,
      url,
      contentDisposition: disposition,
      contentType: blob.type,
      buffer,
    });

    const finalFileName = resolvedFileName.includes('.')
      ? resolvedFileName
      : `${resolvedFileName}.${detectedExt || 'bin'}`;

    // 9. 包装为具名 File 对象与 ObjectURL
    const file = new File([blob], finalFileName, { type: blob.type });
    const objectUrl = typeof URL !== 'undefined' ? URL.createObjectURL(blob) : '';

    return {
      file,
      fileName: finalFileName,
      fileType: detectedExt,
      blob,
      objectUrl,
    };
  } finally {
    if (signal && typeof signal.removeEventListener === 'function') {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
