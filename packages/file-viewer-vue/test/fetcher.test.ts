/**
 * 网络文件流获取与双态异常拦截单元测试。
 *
 * @author Ateng
 * @since 2026-10-26
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { authManager, BusinessException } from '@atengk/core';
import { fetchRemoteFileStream, FileSizeExceededError } from '../src';

describe('fetchRemoteFileStream 网络文件流与契约防御测试', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    authManager.setToken('test-bearer-token-12345');
  });

  afterEach(() => {
    authManager.clearToken();
    globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('成功获取文件流并基于 Content-Disposition 包装为具名 File', async () => {
    const fakeContent = new TextEncoder().encode('%PDF-1.7 dummy pdf content');
    const headers = new Headers({
      'content-disposition': "attachment; filename*=UTF-8''%e5%90%88%e5%90%8c.pdf",
      'content-type': 'application/pdf',
      'content-length': String(fakeContent.byteLength),
    });

    const mockResponse = new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(fakeContent);
          controller.close();
        },
      }),
      {
        status: 200,
        headers,
      },
    );

    globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

    const progressLogs: number[] = [];
    const result = await fetchRemoteFileStream('https://example.com/api/files/download?id=101', {
      onProgress: p => {
        progressLogs.push(p.percent);
      },
    });

    expect(result.file).toBeInstanceOf(File);
    expect(result.fileName).toBe('合同.pdf');
    expect(result.fileType).toBe('pdf');
    expect(result.objectUrl).toBeTruthy();
    expect(progressLogs.length).toBeGreaterThan(0);
  });

  it('遵守 ADR-0004 规则：遇到后端返回的 application/json 错误体时拦截解析并抛出 BusinessException', async () => {
    const errorJson = JSON.stringify({
      code: 403,
      msg: '您无权查看该涉密附件',
      traceId: 'tr-test-403-uuid',
    });

    const headers = new Headers({
      'content-type': 'application/json;charset=utf-8',
    });

    const mockResponse = new Response(errorJson, {
      status: 200,
      headers,
    });

    globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

    let capturedError: unknown;
    try {
      await fetchRemoteFileStream('https://example.com/api/files/secret?id=999');
    } catch (err) {
      capturedError = err;
    }

    expect(capturedError).toBeInstanceOf(BusinessException);
    const be = capturedError as BusinessException;
    expect(be.code).toBe(403);
    expect(be.msg).toBe('您无权查看该涉密附件');
    expect(be.traceId).toBe('tr-test-403-uuid');
  });

  it('HTTP 状态码 500 或 404 时抛出 BusinessException 并包含状态码', async () => {
    const mockResponse = new Response('Server Error', {
      status: 500,
      statusText: 'Internal Server Error',
    });

    globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

    await expect(fetchRemoteFileStream('https://example.com/api/files/error')).rejects.toThrow(
      BusinessException,
    );
  });

  it('支持传递 AbortSignal 实现请求即时中断', async () => {
    const abortCtrl = new AbortController();

    globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
      const signal: AbortSignal | undefined = init?.signal;
      if (signal?.aborted) {
        const error = new Error('The user aborted a request.');
        error.name = 'AbortError';
        return Promise.reject(error);
      }
      return new Promise((_, reject) => {
        signal?.addEventListener('abort', () => {
          const error = new Error('The user aborted a request.');
          error.name = 'AbortError';
          reject(error);
        });
      });
    });

    const promise = fetchRemoteFileStream('https://example.com/api/files/slow-file', {
      signal: abortCtrl.signal,
    });

    abortCtrl.abort();

    await expect(promise).rejects.toThrow('The user aborted a request.');
  });

  describe('流式 maxSizeBytes 前哨中断与防 OOM 测试', () => {
    it('响应头 Content-Length 超出 maxSizeBytes 时立即中止请求并抛出 FileSizeExceededError', async () => {
      const abortSpy = vi.spyOn(AbortController.prototype, 'abort');
      let streamStarted = false;
      let capturedSignal: AbortSignal | undefined;

      const stream = new ReadableStream(
        {
          pull(controller) {
            streamStarted = true;
            controller.enqueue(new Uint8Array(1024));
            controller.close();
          },
        },
        // highWaterMark: 0 避免构造流时预先触发首次 pull，从而精准验证前哨拦截未触发流消费
        { highWaterMark: 0 },
      );

      const mockResponse = new Response(stream, {
        status: 200,
        headers: new Headers({
          'content-type': 'application/pdf',
          'content-length': '2048',
        }),
      });

      globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
        capturedSignal = init?.signal;
        return Promise.resolve(mockResponse);
      });

      let capturedError: unknown;
      try {
        await fetchRemoteFileStream('https://example.com/api/files/huge.pdf', {
          maxSizeBytes: 1024,
        });
      } catch (err) {
        capturedError = err;
      }

      expect(capturedError).toBeInstanceOf(FileSizeExceededError);
      const sizeErr = capturedError as FileSizeExceededError;
      expect(sizeErr.code).toBe('FILE_SIZE_EXCEEDED');
      expect(sizeErr.size).toBe(2048);
      expect(sizeErr.maxSize).toBe(1024);
      expect(sizeErr.source).toBe('content-length');
      expect(abortSpy).toHaveBeenCalledTimes(1);
      expect(capturedSignal?.aborted).toBe(true);
      expect(streamStarted).toBe(false);
    });

    it('Chunked 流无 Content-Length 且累计字节超出 maxSizeBytes 时中途调用 abort() 中止', async () => {
      const abortSpy = vi.spyOn(AbortController.prototype, 'abort');
      let pulledChunks = 0;
      let cancelled = false;
      let capturedSignal: AbortSignal | undefined;

      const chunkedStream = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulledChunks++;
          if (pulledChunks <= 5) {
            controller.enqueue(new Uint8Array(400));
          } else {
            controller.close();
          }
        },
        cancel() {
          cancelled = true;
        },
      });

      const mockResponse = new Response(chunkedStream, {
        status: 200,
        headers: new Headers({
          'content-type': 'application/octet-stream',
        }),
      });

      globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
        capturedSignal = init?.signal;
        return Promise.resolve(mockResponse);
      });

      let capturedError: unknown;
      try {
        await fetchRemoteFileStream('https://example.com/api/files/chunked.bin', {
          maxSizeBytes: 500,
        });
      } catch (err) {
        capturedError = err;
      }

      expect(capturedError).toBeInstanceOf(FileSizeExceededError);
      const sizeErr = capturedError as FileSizeExceededError;
      expect(sizeErr.size).toBe(800);
      expect(sizeErr.maxSize).toBe(500);
      expect(sizeErr.source).toBe('stream');
      expect(abortSpy).toHaveBeenCalledTimes(1);
      expect(capturedSignal?.aborted).toBe(true);
      expect(cancelled).toBe(true);
      expect(pulledChunks).toBeLessThan(5);
    });

    it('流式字节数未超出 maxSizeBytes 时正常完成下载', async () => {
      const payload = new TextEncoder().encode('%PDF-1.7 ok');
      const mockResponse = new Response(payload, {
        status: 200,
        headers: new Headers({
          'content-type': 'application/pdf',
          'content-length': String(payload.byteLength),
        }),
      });
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const result = await fetchRemoteFileStream('https://example.com/api/files/ok.pdf', {
        maxSizeBytes: 1024,
      });

      expect(result.file.size).toBe(payload.byteLength);
      expect(result.fileType).toBe('pdf');
    });
  });

  describe("同源自适应 auth: 'auto' 与布尔兼容模式测试", () => {
    it("auth: 'auto' 时对同源绝对路径与相对路径自动注入 AuthManager 鉴权头", async () => {
      vi.stubGlobal('location', {
        origin: 'https://portal.corp.com',
        href: 'https://portal.corp.com/viewer/preview',
      });

      const fetchMock = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(new Uint8Array([1, 2, 3]), {
            status: 200,
            headers: { 'content-type': 'application/pdf' },
          }),
        ),
      );
      globalThis.fetch = fetchMock;

      await fetchRemoteFileStream('https://portal.corp.com/api/files/1.pdf', { auth: 'auto' });
      const sameOriginHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
      expect(sameOriginHeaders.Authorization).toBe('Bearer test-bearer-token-12345');

      await fetchRemoteFileStream('/api/files/2.pdf', { auth: 'auto' });
      const relativeHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
      expect(relativeHeaders.Authorization).toBe('Bearer test-bearer-token-12345');
    });

    it("auth: 'auto' 时对跨源 URL（如对象存储预签名链接）自动剥离 AuthManager 鉴权头", async () => {
      vi.stubGlobal('location', {
        origin: 'https://portal.corp.com',
        href: 'https://portal.corp.com/viewer/preview',
      });

      const fetchMock = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(new Uint8Array([1, 2, 3]), {
            status: 200,
            headers: { 'content-type': 'application/pdf' },
          }),
        ),
      );
      globalThis.fetch = fetchMock;

      await fetchRemoteFileStream(
        'https://oss.example.com/bucket/contract.pdf?X-Amz-Signature=deadbeef',
        {
          auth: 'auto',
          headers: { 'X-Custom-Trace': 'trace-001' },
        },
      );

      const crossOriginHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
      expect(crossOriginHeaders.Authorization).toBeUndefined();
      expect(crossOriginHeaders['X-Custom-Trace']).toBe('trace-001');
    });

    it('保持 auth: true 与 auth: false 的 100% 向后兼容', async () => {
      vi.stubGlobal('location', {
        origin: 'https://portal.corp.com',
        href: 'https://portal.corp.com/viewer/preview',
      });

      const fetchMock = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(new Uint8Array([1, 2, 3]), {
            status: 200,
            headers: { 'content-type': 'application/pdf' },
          }),
        ),
      );
      globalThis.fetch = fetchMock;

      await fetchRemoteFileStream('https://oss.example.com/doc.pdf', { auth: true });
      const trueHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
      expect(trueHeaders.Authorization).toBe('Bearer test-bearer-token-12345');

      await fetchRemoteFileStream('/api/doc.pdf', { auth: false });
      const falseHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
      expect(falseHeaders.Authorization).toBeUndefined();
    });
  });
});
