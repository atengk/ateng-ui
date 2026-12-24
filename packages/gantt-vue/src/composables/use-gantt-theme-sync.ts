/**
 * 响应式暗黑主题热跟随状态机 (useGanttThemeSync)。
 *
 * 遵循 ADR-0002、ADR-0021 与 ADR-0050 规范，
 * 响应式嗅探宿主环境或 html.dark 类名变化，动态热更新 VTable-Gantt 画布背景与网格线调色板，
 * 实现 0 刷新平滑换肤。
 *
 * @author Ateng
 * @since 2026-11-11
 */

import {
  ref,
  readonly,
  watch,
  toValue,
  onScopeDispose,
  onBeforeUnmount,
  getCurrentScope,
  getCurrentInstance,
} from 'vue';
import { VTable, type GanttConstructorOptions } from '@visactor/vtable-gantt';
import type { UseGanttThemeSyncOptions, UseGanttThemeSyncReturn, GanttTheme } from '../types';

/**
 * 甘特图主题色板契约。
 */
export interface GanttThemePalette {
  /** 是否为暗黑模式 */
  isDark: boolean;
  /** 时间轴表头背景色 */
  headerBg: string;
  /** 时间轴表头分割线颜色 */
  headerBorder: string;
  /** 网格刻度线颜色 */
  gridLine: string;
  /** 周末非工作日高亮背景色 */
  weekendBg: string;
  /** 画布底层背景色 */
  underlayBg: string;
  /** 左表偶数行背景色 */
  tableRowAltBg: string;
  /** 左表悬停背景色 */
  tableHoverBg: string;
  /** 任务条基础主色 */
  barColor: string;
  /** 任务进度填充主色 */
  barProgressColor: string;
  /** 默认文字颜色 */
  textColor: string;
  /** 辅助/表体文字颜色 */
  bodyTextColor: string;
  /** 分割线与外边框颜色 */
  splitBorder: string;
}

/**
 * 根据暗黑状态生成甘特图调色板。
 */
export function getGanttThemePalette(isDark: boolean): GanttThemePalette {
  if (isDark) {
    return {
      isDark: true,
      headerBg: '#1f2937',
      headerBorder: '#374151',
      gridLine: '#2d3748',
      weekendBg: 'rgba(31, 41, 55, 0.55)',
      underlayBg: '#111827',
      tableRowAltBg: '#161f30',
      tableHoverBg: '#1e3a5f',
      barColor: '#2563eb',
      barProgressColor: '#1d4ed8',
      textColor: '#f3f4f6',
      bodyTextColor: '#e5e7eb',
      splitBorder: '#374151',
    };
  }
  return {
    isDark: false,
    headerBg: '#f9fafb',
    headerBorder: '#e5e7eb',
    gridLine: '#f3f4f6',
    weekendBg: 'rgba(243, 244, 246, 0.6)',
    underlayBg: '#ffffff',
    tableRowAltBg: '#f9fafb',
    tableHoverBg: '#f1f5f9',
    barColor: '#3b82f6',
    barProgressColor: '#1d4ed8',
    textColor: '#1f2937',
    bodyTextColor: '#374151',
    splitBorder: '#e5e7eb',
  };
}

/**
 * 构建与当前明暗调色板一致的左侧 VTable 任务树表主题对象。
 */
export function buildTaskListTableTheme(isDark: boolean): Record<string, unknown> {
  const palette = getGanttThemePalette(isDark);
  const bodyBg = (args: { row?: number; table?: { frozenRowCount?: number } }): string => {
    const row = args?.row ?? 0;
    const frozen = args?.table?.frozenRowCount ?? 1;
    const index = row - frozen;
    return index % 2 === 1 ? palette.tableRowAltBg : palette.underlayBg;
  };
  const iconColor = isDark ? '#e5e7eb' : '#4b5563';
  const themeConfig: Record<string, unknown> = {
    underlayBackgroundColor: palette.underlayBg,
    defaultStyle: {
      color: palette.bodyTextColor,
      bgColor: palette.underlayBg,
      borderColor: palette.splitBorder,
      fontSize: 12,
    },
    headerStyle: {
      color: palette.textColor,
      bgColor: palette.headerBg,
      borderColor: palette.headerBorder,
      fontSize: 12,
      fontWeight: 600,
      hover: {
        cellBgColor: palette.tableHoverBg,
      },
    },
    bodyStyle: {
      color: palette.bodyTextColor,
      bgColor: bodyBg,
      borderColor: palette.splitBorder,
      fontSize: 12,
      hover: {
        cellBgColor: palette.tableHoverBg,
      },
    },
    frameStyle: {
      borderColor: palette.splitBorder,
      borderLineWidth: 1,
      shadowBlur: 0,
    },
    selectionStyle: {
      cellBgColor: isDark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.1)',
      cellBorderColor: palette.barColor,
      cellBorderLineWidth: 1,
    },
    tooltipStyle: {
      bgColor: isDark ? '#111827' : '#1f2937',
      color: '#f9fafb',
      fontSize: 12,
    },
    functionalIconsStyle: {
      sort_color: iconColor,
      sort_color_opacity: '0.85',
      sort_color_2: palette.barColor,
      sort_color_opacity_2: '1',
      frozen_color: iconColor,
      frozen_color_opacity: '0.85',
      collapse_color: iconColor,
      collapse_color_opacity: '0.85',
      expand_color: iconColor,
      expand_color_opacity: '0.85',
      dragReorder_color: iconColor,
      dragReorder_color_opacity: '0.85',
    },
  };

  const defaultTheme = (
    VTable as unknown as {
      themes?: { DEFAULT?: { extends?: (t: Record<string, unknown>) => Record<string, unknown> } };
    }
  )?.themes?.DEFAULT;
  if (defaultTheme && typeof defaultTheme.extends === 'function') {
    return defaultTheme.extends(themeConfig);
  }
  return themeConfig;
}

/**
 * 解析宿主 DOM 是否已显式声明明暗主题（优先于系统 prefers-color-scheme）。
 */
function readExplicitHostTheme(): 'dark' | 'light' | null {
  if (typeof document === 'undefined') return null;
  const html = document.documentElement;
  const body = document.body;

  if (html.classList.contains('dark') || body?.classList.contains('dark')) return 'dark';
  if (html.classList.contains('light') || body?.classList.contains('light')) return 'light';

  const attrTheme = (
    html.getAttribute('data-theme') ||
    body?.getAttribute('data-theme') ||
    ''
  ).toLowerCase();
  if (attrTheme === 'dark') return 'dark';
  if (attrTheme === 'light') return 'light';

  const colorScheme = (html.style?.colorScheme || body?.style?.colorScheme || '').toLowerCase();
  if (colorScheme === 'dark') return 'dark';
  if (colorScheme === 'light') return 'light';

  return null;
}

/**
 * 嗅探当前宿主环境是否处于暗黑模式。
 * 显式 class / data-theme / style.colorScheme 优先于系统 prefers-color-scheme。
 */
export function detectHostIsDark(): boolean {
  if (typeof document === 'undefined') return false;
  const explicit = readExplicitHostTheme();
  if (explicit === 'dark') return true;
  if (explicit === 'light') return false;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

/**
 * 根据设定解析实际暗黑状态。
 */
export function resolveThemeIsDark(theme: GanttTheme = 'auto'): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return detectHostIsDark();
}

/**
 * 甘特图主题热同步 Composable 状态机。
 */
export function useGanttThemeSync(options: UseGanttThemeSyncOptions = {}): UseGanttThemeSyncReturn {
  const currentTheme = (): GanttTheme => toValue(options.theme) ?? 'auto';
  const isDarkRef = ref(resolveThemeIsDark(currentTheme()));

  let observer: MutationObserver | null = null;
  let mediaQueryList: MediaQueryList | null = null;
  let mediaHandler: ((e: MediaQueryListEvent) => void) | null = null;
  let isDisposed = false;

  /**
   * 应用主题调色板至甘特图实例（同步右侧时间轴文字色与左侧任务树表主题）。
   */
  const applyPaletteToGantt = (targetDark: boolean): void => {
    const rawGantt = toValue(options.gantt);
    if (!rawGantt || typeof rawGantt.updateOption !== 'function') return;

    const palette = getGanttThemePalette(targetDark);
    const existingOptions = (rawGantt.options ?? {}) as unknown as Record<string, unknown>;
    const existingTimelineHeader = (existingOptions.timelineHeader ?? {}) as Record<
      string,
      unknown
    >;
    const existingFrame = (existingOptions.frame ?? {}) as Record<string, unknown>;
    const existingScales = Array.isArray(existingTimelineHeader.scales)
      ? existingTimelineHeader.scales
      : undefined;
    const themedScales = existingScales
      ? existingScales.map(scale => {
          const item = (scale ?? {}) as Record<string, unknown>;
          const prevStyle = (item.style ?? {}) as Record<string, unknown>;
          return {
            ...item,
            style: {
              ...prevStyle,
              color: palette.textColor,
              fontSize: typeof prevStyle.fontSize === 'number' ? prevStyle.fontSize : 12,
              fontWeight: typeof prevStyle.fontWeight === 'string' ? prevStyle.fontWeight : '500',
            },
          };
        })
      : undefined;
    const existingTable = (existingOptions.taskListTable ?? {}) as Record<string, unknown>;
    const existingGrid = (existingOptions.grid ?? {}) as Record<string, unknown>;
    const existingMarkLines = Array.isArray(existingOptions.markLine)
      ? existingOptions.markLine
      : existingOptions.markLine;

    const themeOptions = {
      ...existingOptions,
      underlayBackgroundColor: palette.underlayBg,
      frame: {
        ...existingFrame,
        outerFrameStyle: {
          borderColor: palette.splitBorder,
          borderLineWidth: 1,
        },
        verticalSplitLine: {
          lineColor: palette.splitBorder,
          lineWidth: 1,
        },
        horizontalSplitLine: {
          lineColor: palette.splitBorder,
          lineWidth: 1,
        },
      },
      taskListTable: {
        ...existingTable,
        theme: buildTaskListTableTheme(targetDark),
      },
      timelineHeader: {
        ...existingTimelineHeader,
        backgroundColor: palette.headerBg,
        verticalLine: { lineColor: palette.headerBorder, lineWidth: 1 },
        horizontalLine: { lineColor: palette.headerBorder, lineWidth: 1 },
        ...(themedScales ? { scales: themedScales } : {}),
      },
      grid: {
        ...existingGrid,
        backgroundColor: palette.underlayBg,
        weekendBackgroundColor:
          existingGrid.weekendBackgroundColor !== undefined ? palette.weekendBg : undefined,
        horizontalLine: { lineColor: palette.gridLine, lineWidth: 1 },
        verticalLine: { lineColor: palette.gridLine, lineWidth: 1 },
      },
      markLine: existingMarkLines,
    };

    try {
      rawGantt.updateOption(themeOptions as unknown as GanttConstructorOptions);
      // VTable-Gantt 1.26.8 不会在 updateOption 中刷新已创建的 grid.group fill 缓存，需显式同步并立即渲染
      const scenegraph = (
        rawGantt as unknown as {
          scenegraph?: {
            stage?: { background?: string };
            grid?: { group?: { setAttribute?: (k: string, v: unknown) => void } };
            renderSceneGraph?: () => void;
          };
        }
      ).scenegraph;
      if (scenegraph?.grid?.group?.setAttribute) {
        scenegraph.grid.group.setAttribute('fill', palette.underlayBg);
      }
      if (scenegraph?.stage) {
        scenegraph.stage.background = palette.underlayBg;
      }
      scenegraph?.renderSceneGraph?.();
    } catch {
      // 容错降级
    }
  };

  /**
   * 手动触发同步主题。
   */
  const syncTheme = (customDark?: boolean): void => {
    if (isDisposed) return;
    const resolvedDark =
      typeof customDark === 'boolean' ? customDark : resolveThemeIsDark(currentTheme());
    const changed = isDarkRef.value !== resolvedDark;
    isDarkRef.value = resolvedDark;

    applyPaletteToGantt(resolvedDark);

    if (changed) {
      options.onThemeChange?.(resolvedDark);
    }
  };

  /**
   * 启动环境暗黑模式监听。
   */
  const startObserving = (): void => {
    if (typeof document === 'undefined' || observer) return;

    // 1. 监听 documentElement 的 class / data-theme / style 属性变化
    observer = new MutationObserver(() => {
      if (currentTheme() === 'auto') {
        const nextDark = resolveThemeIsDark('auto');
        if (isDarkRef.value !== nextDark) {
          isDarkRef.value = nextDark;
          applyPaletteToGantt(nextDark);
          options.onThemeChange?.(nextDark);
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'style'],
    });

    // 2. 监听系统偏好 prefers-color-scheme（仅在宿主未显式声明主题时生效）
    if (typeof window !== 'undefined' && window.matchMedia) {
      mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');
      mediaHandler = (e: MediaQueryListEvent) => {
        if (currentTheme() === 'auto' && readExplicitHostTheme() === null) {
          const nextDark = e.matches;
          if (isDarkRef.value !== nextDark) {
            isDarkRef.value = nextDark;
            applyPaletteToGantt(nextDark);
            options.onThemeChange?.(nextDark);
          }
        }
      };
      if (mediaQueryList.addEventListener) {
        mediaQueryList.addEventListener('change', mediaHandler);
      }
    }
  };

  /**
   * 停止环境监听。
   */
  const stopObserving = (): void => {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (mediaQueryList && mediaHandler && mediaQueryList.removeEventListener) {
      mediaQueryList.removeEventListener('change', mediaHandler);
      mediaQueryList = null;
      mediaHandler = null;
    }
  };

  // 初始化监听
  startObserving();

  // 监听 theme prop / getter 变动
  watch(
    () => toValue(options.theme),
    newTheme => {
      syncTheme();
      if (newTheme === 'auto') {
        startObserving();
      } else {
        stopObserving();
      }
    },
  );

  // 监听 gantt 实例挂载，实例就绪后立即同步当前主题
  watch(
    () => toValue(options.gantt),
    instance => {
      if (instance) {
        applyPaletteToGantt(isDarkRef.value);
      }
    },
    { immediate: true },
  );

  /**
   * 显式销毁并释放所有监听。
   */
  const dispose = (): void => {
    isDisposed = true;
    stopObserving();
  };

  if (getCurrentScope()) {
    onScopeDispose(dispose);
  } else if (getCurrentInstance()) {
    onBeforeUnmount(dispose);
  }

  return {
    isDark: readonly(isDarkRef),
    syncTheme,
    dispose,
  };
}
