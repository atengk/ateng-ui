/**
 * Axios 全链路 TraceId 协同拦截器（内部模块，保持 L0 纯粹无 Axios 运行时依赖）。
 *
 * @author Ateng
 * @since 2026-10-31
 */

import type { MonitorKernelInstance } from '../types/plugin';

/**
 * 契约兼容的 Axios 实例鸭子类型。
 */
export interface AxiosLikeInstance {
  interceptors: {
    request?: {
      use: (
        onFulfilled?: (config: unknown) => unknown,
        onRejected?: (error: unknown) => unknown,
      ) => number;
      eject?: (id: number) => void;
    };
    response: {
      use: (
        onFulfilled?: (response: unknown) => unknown,
        onRejected?: (error: unknown) => unknown,
      ) => number;
      eject?: (id: number) => void;
    };
  };
}

/**
 * Axios 监控协同拦截器门面。
 */
export interface CoreAxiosMonitorInterceptor {
  /** 响应成功拦截处理器 */
  responseInterceptor: <T = unknown>(response: T) => T;

  /** 响应异常拦截处理器 */
  responseErrorInterceptor: (error: unknown) => Promise<never>;

  /** 一键安装至指定的 Axios 实例中，返回确定性注销句柄 */
  install: (axiosInstance: AxiosLikeInstance) => () => void;
}

const TRACE_HEADER_NAMES = new Set(['x-trace-id', 'trace-id', 'x-request-id']);

/**
 * 从响应头或响应体中大小写无关地提取 TraceId。
 */
function extractTraceId(data: unknown, headers: unknown): string | undefined {
  if (headers && typeof headers === 'object') {
    for (const [key, val] of Object.entries(headers as Record<string, unknown>)) {
      if (TRACE_HEADER_NAMES.has(key.toLowerCase()) && typeof val === 'string' && val) {
        return val;
      }
    }
  }

  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    if (typeof d.traceId === 'string' && d.traceId) {
      return d.traceId;
    }
  }

  return undefined;
}

/**
 * 创建面向 @atengk/core Axios 实例的 TraceId 全链路串联拦截器。
 */
export function createCoreAxiosMonitorInterceptor(
  kernel: MonitorKernelInstance,
): CoreAxiosMonitorInterceptor {
  const syncTraceId = (traceId?: string): void => {
    if (traceId && kernel) {
      kernel.contextStore.setTag('traceId', traceId);
    }
  };

  const responseInterceptor = <T = unknown>(response: T): T => {
    if (response && typeof response === 'object') {
      const respRecord = response as { data?: unknown; headers?: unknown };
      syncTraceId(extractTraceId(respRecord.data, respRecord.headers));
    }
    return response;
  };

  const responseErrorInterceptor = async (error: unknown): Promise<never> => {
    if (error && typeof error === 'object') {
      const errRecord = error as {
        response?: { data?: unknown; headers?: unknown };
        traceId?: string;
      };
      const traceId =
        extractTraceId(errRecord.response?.data, errRecord.response?.headers) || errRecord.traceId;
      syncTraceId(traceId);
    }
    return Promise.reject(error);
  };

  const install = (axiosInstance: AxiosLikeInstance): (() => void) => {
    const id = axiosInstance.interceptors.response.use(
      responseInterceptor,
      responseErrorInterceptor,
    );
    return () => {
      axiosInstance.interceptors.response.eject?.(id);
    };
  };

  return {
    responseInterceptor,
    responseErrorInterceptor,
    install,
  };
}
