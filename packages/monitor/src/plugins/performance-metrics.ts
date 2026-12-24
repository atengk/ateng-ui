/**
 * Web Vitals 官方评级与 Navigation Timing 阶段耗时解析纯函数（内部模块）。
 *
 * @author Ateng
 * @since 2026-10-31
 */

/**
 * 导航链路关键阶段耗时指标实体 (Navigation Timing)。
 */
export interface NavigationMetrics {
  /** DNS 解析耗时 (毫秒) */
  dns: number;
  /** TCP 握手耗时 (毫秒) */
  tcp: number;
  /** SSL/TLS 加密握手耗时 (毫秒) */
  ssl: number;
  /** 首字节网络到达耗时 (毫秒) */
  ttfb: number;
  /** 响应报文内容传输下载耗时 (毫秒) */
  download: number;
  /** DOM 树构建解析耗时 (毫秒) */
  domParse: number;
  /** DOM 就绪时间 (毫秒) */
  domReady: number;
  /** 页面整体完全加载耗时 (毫秒) */
  load: number;
}

/**
 * 主线程长任务归因信息。
 */
export interface LongTaskAttribution {
  name: string;
  entryType: string;
  startTime: number;
  duration: number;
  containerType?: string;
  containerSrc?: string;
  containerId?: string;
  containerName?: string;
}

/**
 * 根据 Google 官方标准计算各项性能指标的体验评级。
 */
export function calculateRating(
  name: string,
  value: number,
): 'good' | 'needs-improvement' | 'poor' {
  switch (name.toUpperCase()) {
    case 'FCP':
      return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
    case 'LCP':
      return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    case 'CLS':
      return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
    case 'FID':
      return value <= 100 ? 'good' : value <= 300 ? 'needs-improvement' : 'poor';
    case 'INP':
      return value <= 200 ? 'good' : value <= 500 ? 'needs-improvement' : 'poor';
    case 'TTFB':
      return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
    case 'NAVIGATION':
      return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    case 'LONGTASK':
      return value < 200 ? 'needs-improvement' : 'poor';
    case 'JANK':
    case 'JANK_WARNING':
      return 'poor';
    default:
      return 'good';
  }
}

/**
 * 从 PerformanceNavigationTiming 实体中解析各阶段通信与渲染耗时。
 */
export function extractNavigationMetrics(entry: PerformanceNavigationTiming): NavigationMetrics {
  const domainLookupStart = entry.domainLookupStart || 0;
  const domainLookupEnd = entry.domainLookupEnd || 0;
  const connectStart = entry.connectStart || 0;
  const secureConnectionStart =
    typeof entry.secureConnectionStart === 'number' ? entry.secureConnectionStart : 0;
  const connectEnd = entry.connectEnd || 0;
  const requestStart = entry.requestStart || 0;
  const responseStart = entry.responseStart || 0;
  const responseEnd = entry.responseEnd || 0;
  const domInteractive = entry.domInteractive || 0;
  const domContentLoadedEventEnd = entry.domContentLoadedEventEnd || 0;
  const loadEventEnd = entry.loadEventEnd || 0;
  const startTime = entry.startTime || 0;

  return {
    dns: Math.max(0, Math.round(domainLookupEnd - domainLookupStart)),
    tcp: Math.max(0, Math.round(connectEnd - connectStart)),
    ssl:
      secureConnectionStart > 0 ? Math.max(0, Math.round(connectEnd - secureConnectionStart)) : 0,
    ttfb: Math.max(0, Math.round(responseStart - requestStart)),
    download: Math.max(0, Math.round(responseEnd - responseStart)),
    domParse: Math.max(0, Math.round(domContentLoadedEventEnd - domInteractive)),
    domReady: Math.max(0, Math.round(domContentLoadedEventEnd - startTime)),
    load: Math.max(0, Math.round(loadEventEnd - startTime)),
  };
}
