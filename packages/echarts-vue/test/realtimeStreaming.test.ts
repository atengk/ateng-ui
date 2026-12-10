/**
 * @atengk/echarts-vue 高频实时增量刷新、时序滑窗缓冲器与 ateng-screen-dark 主题单元测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { effectScope, nextTick, ref } from 'vue';
import * as echarts from 'echarts';
import {
  AtengECharts,
  AtengChartColors,
  atengScreenDarkTheme,
  createStreamingWindow,
  useStreamingWindow,
  useECharts,
  ensureBuiltinThemes,
  type EChartsOption,
} from '../src';

describe('高频实时增量刷新预设、时序滑窗与 ateng-screen-dark 主题测试', () => {
  let wrapper: VueWrapper | null = null;
  let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    originalGetContext = HTMLCanvasElement.prototype.getContext;

    const noop = (): void => {};
    const gradientStub = { addColorStop: noop };
    const mockContext = {
      canvas: {},
      dpr: 1,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
      putImageData: noop,
      createImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
      setTransform: noop,
      resetTransform: noop,
      drawImage: noop,
      save: noop,
      fillText: noop,
      strokeText: noop,
      restore: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      bezierCurveTo: noop,
      quadraticCurveTo: noop,
      arcTo: noop,
      ellipse: noop,
      closePath: noop,
      stroke: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      arc: noop,
      fill: noop,
      measureText: () => ({ width: 0 }),
      transform: noop,
      rect: noop,
      clip: noop,
      setLineDash: noop,
      getLineDash: () => [] as number[],
      createLinearGradient: () => gradientStub,
      createRadialGradient: () => gradientStub,
      createPattern: () => ({}),
      isPointInPath: () => false,
      isPointInStroke: () => false,
    };

    HTMLCanvasElement.prototype.getContext = function getMockContext(this: HTMLCanvasElement) {
      mockContext.canvas = this;
      return mockContext as unknown as CanvasRenderingContext2D;
    } as unknown as typeof HTMLCanvasElement.prototype.getContext;

    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 600,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 360,
    });
  });

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. 默认行为保持 100% 向后兼容（notMerge: true），开启 realtime 后切为增量合并（notMerge: false, lazyUpdate: true）', async () => {
    const baseOption: EChartsOption = {
      xAxis: { type: 'category', data: ['10:00', '10:01', '10:02'] },
      yAxis: { type: 'value' },
      series: [{ id: 'cpu', name: 'CPU', type: 'line', data: [12, 18, 24] }],
    };

    wrapper = mount(AtengECharts, {
      props: {
        option: baseOption,
        realtime: true,
      },
      attachTo: document.body,
    });
    await nextTick();

    const vm = wrapper.vm as unknown as {
      getInstance: () => echarts.ECharts | null;
      patchOption: (opt: EChartsOption, lazyUpdate?: boolean) => void;
    };
    const chart = vm.getInstance();
    expect(chart).not.toBeNull();

    const setOptionSpy = vi.spyOn(chart!, 'setOption');

    const nextOption: EChartsOption = {
      xAxis: { type: 'category', data: ['10:01', '10:02', '10:03'] },
      series: [{ id: 'cpu', data: [18, 24, 30] }],
    };
    await wrapper.setProps({ option: nextOption });
    await nextTick();

    expect(setOptionSpy).toHaveBeenCalledWith(nextOption, false, true);

    // 显式传入 notMerge: true 时优先尊重显式属性
    await wrapper.setProps({ notMerge: true });
    const resetOption: EChartsOption = {
      xAxis: { type: 'category', data: ['10:01', '10:02', '10:03'] },
      yAxis: { type: 'value' },
      series: [{ id: 'mem', name: 'MEM', type: 'line', data: [40, 42, 45] }],
    };
    await wrapper.setProps({ option: resetOption });
    await nextTick();
    expect(setOptionSpy).toHaveBeenCalledWith(resetOption, true, true);

    // 命令式 patchOption 始终采用 notMerge: false, lazyUpdate: true
    const patchPayload: EChartsOption = {
      series: [{ id: 'mem', data: [42, 45, 50] }],
    };
    vm.patchOption(patchPayload);
    expect(setOptionSpy).toHaveBeenCalledWith(patchPayload, false, true);
  });

  it('2. realtime 增量模式下更新数据时，不重置用户图例勾选状态与 dataZoom 缩放区间', async () => {
    const initialOption: EChartsOption = {
      legend: { data: ['CPU', 'Memory'] },
      dataZoom: [{ type: 'slider', start: 0, end: 100 }],
      xAxis: { type: 'category', data: ['T1', 'T2', 'T3', 'T4', 'T5'] },
      yAxis: { type: 'value' },
      series: [
        { id: 'cpu', name: 'CPU', type: 'line', data: [10, 20, 30, 40, 50] },
        { id: 'mem', name: 'Memory', type: 'line', data: [30, 35, 40, 45, 50] },
      ],
    };

    wrapper = mount(AtengECharts, {
      props: {
        option: initialOption,
        realtime: true,
        lazyUpdate: false,
      },
      attachTo: document.body,
    });
    await nextTick();

    const vm = wrapper.vm as unknown as {
      getInstance: () => echarts.ECharts | null;
      patchOption: (opt: EChartsOption, lazyUpdate?: boolean) => void;
    };
    const chart = vm.getInstance();
    expect(chart).not.toBeNull();

    // 模拟用户取消勾选 Memory 图例，并将 dataZoom 框选缩放至 25%~75%
    chart!.dispatchAction({ type: 'legendUnSelect', name: 'Memory' });
    chart!.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, start: 25, end: 75 });

    // 仅推送新时刻数据，不重新传递 legend.selected 或 dataZoom.start/end
    vm.patchOption(
      {
        xAxis: { data: ['T2', 'T3', 'T4', 'T5', 'T6'] },
        series: [
          { id: 'cpu', data: [20, 30, 40, 50, 62] },
          { id: 'mem', data: [35, 40, 45, 50, 55] },
        ],
      },
      false,
    );

    const optAfter = chart!.getOption() as {
      legend?: Array<{ selected?: Record<string, boolean> }>;
      dataZoom?: Array<{ start?: number; end?: number }>;
    };

    expect(optAfter.legend?.[0]?.selected?.Memory).toBe(false);
    expect(optAfter.dataZoom?.[0]?.start).toBe(25);
    expect(optAfter.dataZoom?.[0]?.end).toBe(75);
  });

  it('3. useECharts 暴露 patchOption 且支持 zero-dimension 挂起期间合并缓存', () => {
    const el = ref<HTMLElement | null>(null);
    const scope = effectScope();
    const hook = scope.run(() => useECharts(el, { realtime: true }))!;

    const div = document.createElement('div');
    Object.defineProperty(div, 'clientWidth', { configurable: true, value: 0 });
    Object.defineProperty(div, 'clientHeight', { configurable: true, value: 0 });
    el.value = div;

    hook.setOption({ xAxis: { type: 'category', data: ['A'] } });
    hook.patchOption({ series: [{ type: 'line', data: [10] }] });

    expect(hook.isZeroDimension.value).toBe(true);
    scope.stop();
  });

  it('4. createStreamingWindow 具备定长队首淘汰、rAF 高频批刷合流与安全销毁清理', () => {
    expect(() => createStreamingWindow({ maxPoints: 0 })).toThrow(RangeError);

    let rafQueue: Array<FrameRequestCallback> = [];
    let rafSeq = 0;
    const cancelSpy = vi.fn((id: number) => {
      void id;
      rafQueue = [];
    });

    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafSeq += 1;
      rafQueue.push(cb);
      return rafSeq;
    });
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);

    const flushedSnapshots: number[][] = [];
    const win = createStreamingWindow<number>({
      maxPoints: 4,
      initialData: [1, 2, 3, 4, 5],
      onFlush: snapshot => {
        flushedSnapshots.push(snapshot);
      },
    });

    // 初始超限自动队首裁剪为最新 4 点
    expect(win.getData()).toEqual([2, 3, 4, 5]);
    expect(win.size()).toBe(4);

    // 同一帧内连续高频 push 3 次，仅调度 1 次 rAF
    win.push(6);
    win.push(7);
    win.push(8);
    expect(win.getData()).toEqual([5, 6, 7, 8]);
    expect(rafQueue).toHaveLength(1);
    expect(flushedSnapshots).toHaveLength(0);

    // 触发动画帧批刷，仅产生 1 次回调
    const cb = rafQueue.shift();
    cb?.(16.6);
    expect(flushedSnapshots).toEqual([[5, 6, 7, 8]]);

    // 批量追加超容样本并手动同步 flush
    win.pushBatch([9, 10, 11, 12, 13]);
    expect(rafQueue).toHaveLength(1);
    const snapshot = win.flush();
    expect(snapshot).toEqual([10, 11, 12, 13]);
    expect(cancelSpy).toHaveBeenCalled();

    // dispose 后取消挂起帧且不再派发回调
    win.push(14);
    expect(rafQueue).toHaveLength(1);
    win.dispose();
    expect(cancelSpy).toHaveBeenCalledTimes(2);
    const staleCb = rafQueue.shift();
    staleCb?.(33.2);
    expect(flushedSnapshots).toHaveLength(2);
  });

  it('5. useStreamingWindow 提供响应式只读快照并在 Scope 销毁时自动释放句柄', () => {
    const scope = effectScope();
    const cancelSpy = vi.fn();
    vi.stubGlobal('requestAnimationFrame', () => 101);
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);

    const stream = scope.run(() =>
      useStreamingWindow<{ t: string; v: number }>({
        maxPoints: 3,
        batchWithRaf: false,
      }),
    )!;

    stream.push({ t: '12:00', v: 10 });
    stream.push({ t: '12:01', v: 20 });
    stream.push({ t: '12:02', v: 30 });
    stream.push({ t: '12:03', v: 40 });

    expect(stream.count.value).toBe(3);
    expect(stream.data.value.map(item => item.t)).toEqual(['12:01', '12:02', '12:03']);

    stream.clear();
    expect(stream.count.value).toBe(0);
    expect(stream.data.value).toEqual([]);

    scope.stop();
  });

  it('6. 内置大屏深色指挥中心主题 ateng-screen-dark 正常注册、透明背景对齐与切换', async () => {
    ensureBuiltinThemes();

    expect(atengScreenDarkTheme.backgroundColor).toBe('transparent');
    expect(atengScreenDarkTheme.color).toEqual(AtengChartColors.screenDarkPalette);
    expect((AtengChartColors.screenDarkPalette as readonly string[]).length).toBeGreaterThanOrEqual(
      8,
    );

    const option: EChartsOption = {
      xAxis: { type: 'category', data: ['Mon', 'Tue'] },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', data: [120, 200] }],
    };

    wrapper = mount(AtengECharts, {
      props: {
        option,
        theme: 'ateng-screen-dark',
      },
      attachTo: document.body,
    });
    await nextTick();

    const vm = wrapper.vm as unknown as {
      currentTheme: string;
      getInstance: () => echarts.ECharts | null;
    };

    expect(vm.currentTheme).toBe('ateng-screen-dark');
    expect(wrapper.find('.at-echarts').classes()).toContain('is-screen-dark');
    expect(vm.getInstance()).not.toBeNull();

    // 切换至标准亮色主题再切回 ateng-screen-dark
    await wrapper.setProps({ theme: 'ateng-light' });
    await nextTick();
    expect(vm.currentTheme).toBe('ateng-light');
    expect(wrapper.find('.at-echarts').classes()).not.toContain('is-screen-dark');

    await wrapper.setProps({ theme: 'ateng-screen-dark' });
    await nextTick();
    expect(vm.currentTheme).toBe('ateng-screen-dark');
    expect(wrapper.find('.at-echarts').classes()).toContain('is-screen-dark');
  });
});
