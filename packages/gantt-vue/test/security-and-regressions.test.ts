/**
 * @atengk/gantt-vue 安全防线与关键缺陷回归测试套件。
 *
 * 覆盖版本契约、导出文件名清洗、宿主显式亮色优先级、左表与时间轴暗黑调色板、
 * Rollup 字符串百分比解析以及多实例模态弹窗 A11y 隔离。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import type { Gantt } from '@visactor/vtable-gantt';
import {
  GANTT_VUE_VERSION,
  AtengGanttModal,
  GanttExporter,
  GanttRollup,
  buildTaskListTableTheme,
  detectHostIsDark,
  useGanttThemeSync,
  type GanttTaskRecord,
} from '../src';

describe('@atengk/gantt-vue Security & Regressions', () => {
  const originalMatchMedia = window.matchMedia;

  const mockPrefersDark = (matches: boolean): void => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('dark') ? matches : false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  };

  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.body.className = '';
    document.body.removeAttribute('data-theme');
    document.body.style.colorScheme = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.body.className = '';
    document.body.removeAttribute('data-theme');
    document.body.style.colorScheme = '';
    document.body.innerHTML = '';
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  it('GANTT_VUE_VERSION 应当与 package.json 主版本号 1.2.0 保持一致', () => {
    expect(GANTT_VUE_VERSION).toBe('1.2.0');
  });

  it('GanttExporter.sanitizeFileName 应当清洗路径穿越、控制字符与非法字符', () => {
    expect(GanttExporter.sanitizeFileName('../report:2026*\u0007/a\\b?')).toBe('report-2026-a-b');
    expect(GanttExporter.sanitizeFileName('///...***   ')).toBe('gantt-schedule');
    expect(GanttExporter.sanitizeFileName(undefined)).toBe('gantt-schedule');

    const normalized = GanttExporter.normalizeOptions({
      fileName: '../年度排程:最终版?.png',
    });
    expect(normalized.fileName.includes('/')).toBe(false);
    expect(normalized.fileName.includes(':')).toBe(false);
    expect(normalized.fileName.includes('?')).toBe(false);
  });

  it('detectHostIsDark 在系统偏暗时仍应当尊重宿主显式 light 声明', () => {
    mockPrefersDark(true);
    expect(detectHostIsDark()).toBe(true);

    document.documentElement.classList.add('light');
    expect(detectHostIsDark()).toBe(false);

    document.documentElement.className = '';
    document.documentElement.setAttribute('data-theme', 'light');
    expect(detectHostIsDark()).toBe(false);

    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = 'light';
    expect(detectHostIsDark()).toBe(false);

    document.documentElement.style.colorScheme = 'dark';
    expect(detectHostIsDark()).toBe(true);
  });

  it('buildTaskListTableTheme 与 useGanttThemeSync 应当同时同步左表与时间轴标尺文字色', () => {
    const darkTableTheme = buildTaskListTableTheme(true) as {
      underlayBackgroundColor?: string;
      headerStyle?: { bgColor?: string; color?: string };
      bodyStyle?: { color?: string };
    };
    const lightTableTheme = buildTaskListTableTheme(false) as {
      underlayBackgroundColor?: string;
      headerStyle?: { bgColor?: string; color?: string };
      bodyStyle?: { color?: string };
    };

    expect(darkTableTheme.underlayBackgroundColor).toBe('#111827');
    expect(darkTableTheme.headerStyle?.bgColor).toBe('#1f2937');
    expect(darkTableTheme.headerStyle?.color).toBe('#f3f4f6');
    expect(lightTableTheme.underlayBackgroundColor).toBe('#ffffff');
    expect(lightTableTheme.headerStyle?.color).toBe('#1f2937');

    const mockUpdateOption = vi.fn();
    const mockGantt = {
      options: {
        timelineHeader: {
          scales: [
            { unit: 'month', step: 1 },
            { unit: 'day', step: 1 },
          ],
        },
        taskListTable: {
          tableWidth: 360,
        },
        grid: {
          weekendBackgroundColor: 'rgba(243, 244, 246, 0.6)',
        },
      },
      updateOption: mockUpdateOption,
    } as unknown as Gantt;

    const { dispose } = useGanttThemeSync({
      gantt: mockGantt,
      theme: 'dark',
    });

    expect(mockUpdateOption).toHaveBeenCalled();
    const lastPayload = mockUpdateOption.mock.calls[
      mockUpdateOption.mock.calls.length - 1
    ]?.[0] as {
      underlayBackgroundColor?: string;
      taskListTable?: { theme?: { underlayBackgroundColor?: string } };
      timelineHeader?: { scales?: Array<{ style?: { color?: string } }> };
    };
    expect(lastPayload.underlayBackgroundColor).toBe('#111827');
    expect(lastPayload.taskListTable?.theme?.underlayBackgroundColor).toBe('#111827');
    expect(lastPayload.timelineHeader?.scales?.[0]?.style?.color).toBe('#f3f4f6');
    expect(lastPayload.timelineHeader?.scales?.[1]?.style?.color).toBe('#f3f4f6');

    dispose();
  });

  it('GanttRollup 应当兼容解析字符串百分比并夹紧在 0~100 区间', () => {
    const rollup = new GanttRollup();
    const tree: GanttTaskRecord[] = [
      {
        id: 'p1',
        name: '汇总项',
        startDate: '2026-11-01',
        endDate: '2026-11-02',
        children: [
          {
            id: 'c1',
            name: '子任务一',
            startDate: '2026-11-01',
            endDate: '2026-11-01',
            progress: '80%' as unknown as number,
          },
          {
            id: 'c2',
            name: '子任务二',
            startDate: '2026-11-02',
            endDate: '2026-11-02',
            progress: 140,
          },
        ],
      },
    ];

    const result = rollup.rollupTree(tree);
    expect(result[0]?.progress).toBe(90);
  });

  it('AtengGanttModal 双实例应当拥有全局唯一 aria-labelledby 且遵守关闭拦截契约', async () => {
    const w1 = mount(AtengGanttModal, {
      props: {
        modelValue: true,
        title: '弹窗一',
        closeOnClickModal: false,
        closeOnPressEscape: false,
      },
      attachTo: document.body,
    });
    const w2 = mount(AtengGanttModal, {
      props: {
        modelValue: true,
        title: '弹窗二',
      },
      attachTo: document.body,
    });

    await nextTick();

    const dialogs = Array.from(document.body.querySelectorAll('.at-gantt-modal'));
    expect(dialogs).toHaveLength(2);
    const id1 = dialogs[0]?.getAttribute('aria-labelledby');
    const id2 = dialogs[1]?.getAttribute('aria-labelledby');
    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
    expect(document.getElementById(id1 ?? '')?.textContent).toBe('弹窗一');
    expect(document.getElementById(id2 ?? '')?.textContent).toBe('弹窗二');

    // 第一个弹窗禁用遮罩点击与 ESC 关闭
    const firstMask = dialogs[0]?.querySelector('.at-gantt-modal__mask') as HTMLElement;
    firstMask.click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(w1.emitted('update:modelValue')).toBeFalsy();
    // 第二个弹窗默认允许 ESC 关闭
    expect(w2.emitted('update:modelValue')?.[0]).toEqual([false]);

    w1.unmount();
    w2.unmount();
  });
});
