/**
 * @atengk/grid-layout-vue 零 gridstack 依赖只读渲染器与 ./readonly 子路径单元测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import {
  AtengGridReadonlyRenderer,
  AtengScaleBox,
  useGridItem,
  useScaleBox,
  type GridItemContext,
  type GridLayoutItem,
} from '../src/readonly';

describe('AtengGridReadonlyRenderer & ./readonly 轻量入口 (#398)', () => {
  let wrapper: ReturnType<typeof mount> | null = null;
  let resizeObservers: Array<{
    target: Element;
    cb: (entries: Array<{ contentRect: { width: number; height: number } }>) => void;
  }> = [];

  beforeEach(() => {
    resizeObservers = [];
    globalThis.ResizeObserver = class MockResizeObserver {
      private cb: (entries: Array<{ contentRect: { width: number; height: number } }>) => void;

      constructor(
        callback: (entries: Array<{ contentRect: { width: number; height: number } }>) => void,
      ) {
        this.cb = callback;
      }

      observe = (el: Element): void => {
        resizeObservers.push({ target: el, cb: this.cb });
      };

      unobserve = vi.fn();
      disconnect = vi.fn();
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    vi.restoreAllMocks();
  });

  it('在 gridstack 对齐模式下应按 padding=margin, gap=2*margin, row=cellHeight-2*margin 计算像素级网格', () => {
    const layout: GridLayoutItem<{ title: string }>[] = [
      { id: 'c1', x: 0, y: 0, w: 4, h: 2, data: { title: '流量监控' } },
      { id: 'c2', x: 4, y: 0, w: 8, h: 3, data: { title: '告警列表' } },
    ];

    wrapper = mount(AtengGridReadonlyRenderer, {
      props: {
        layout,
        column: 12,
        cellHeight: 80,
        margin: 10,
      },
      slots: {
        default: (scope: { item: GridLayoutItem<{ title: string }> }) =>
          h('div', { class: 'widget' }, scope.item.data?.title),
      },
    });

    const containerStyle = wrapper.find('.at-grid-readonly').attributes('style');
    expect(containerStyle).toContain('display: grid');
    expect(containerStyle).toContain('grid-template-columns: repeat(12, minmax(0, 1fr))');
    expect(containerStyle).toContain('padding: 10px');
    expect(containerStyle).toContain('gap: 20px');
    expect(containerStyle).toContain('grid-auto-rows: 60px');

    const cells = wrapper.findAll('.at-grid-readonly-item');
    expect(cells).toHaveLength(2);
    expect(cells[0]?.attributes('style')).toContain('grid-column: 1 / span 4');
    expect(cells[0]?.attributes('style')).toContain('grid-row: 1 / span 2');
    expect(cells[1]?.attributes('style')).toContain('grid-column: 5 / span 8');
    expect(cells[1]?.attributes('style')).toContain('grid-row: 1 / span 3');
    expect(wrapper.text()).toContain('流量监控');
    expect(wrapper.text()).toContain('告警列表');
  });

  it('支持 css-grid 原生模式、columns/rowHeight/gap 别名以及 #item 与 #empty 插槽', async () => {
    wrapper = mount(AtengGridReadonlyRenderer, {
      props: {
        layout: [],
        columns: 6,
        rowHeight: 100,
        gap: 16,
        alignMode: 'css-grid',
      },
      slots: {
        empty: () => h('div', { class: 'empty-tip' }, '暂无大屏组件'),
        item: (scope: { item: GridLayoutItem }) => h('span', `Item-${scope.item.id}`),
      },
    });

    expect(wrapper.find('.empty-tip').text()).toBe('暂无大屏组件');
    const style = wrapper.find('.at-grid-readonly').attributes('style');
    expect(style).toContain('grid-template-columns: repeat(6, minmax(0, 1fr))');
    expect(style).toContain('grid-auto-rows: 100px');
    expect(style).toContain('gap: 16px');
    expect(style).toContain('padding: 0px');

    await wrapper.setProps({
      layout: [{ id: 'n1', x: 0, y: 0, w: 3, h: 1 }],
    });
    expect(wrapper.find('.empty-tip').exists()).toBe(false);
    expect(wrapper.text()).toContain('Item-n1');
  });

  it('每个只读单元格应注入 GRID_ITEM_KEY 并通过 ResizeObserver 透出实时像素尺寸', async () => {
    let injectedCtx = null as GridItemContext | null;
    const resizeSpy = vi.fn();

    const ChartCard = defineComponent({
      setup() {
        injectedCtx = useGridItem();
        injectedCtx?.onResize(resizeSpy);
        return () => h('div', 'ChartCard');
      },
    });

    wrapper = mount(AtengGridReadonlyRenderer, {
      props: {
        layout: [{ id: 'chart-1', x: 0, y: 0, w: 6, h: 4 }],
      },
      slots: {
        default: () => h(ChartCard),
      },
    });

    expect(injectedCtx).not.toBeNull();
    expect(injectedCtx?.isLocked.value).toBe(true);

    const cellEl = wrapper.find('.at-grid-readonly-item').element;
    const cellObs = resizeObservers.find(item => item.target === cellEl);
    expect(cellObs).toBeDefined();

    cellObs?.cb([{ contentRect: { width: 640, height: 320 } }]);
    await nextTick();

    expect(injectedCtx?.pixelWidth.value).toBe(640);
    expect(injectedCtx?.pixelHeight.value).toBe(320);
    expect(resizeSpy).toHaveBeenCalledWith({ width: 640, height: 320 });
  });

  it('配合 AtengScaleBox 从 ./readonly 导入使用时无需任何 gridstack 依赖', () => {
    let scaleCtx: ReturnType<typeof useScaleBox> = null;
    const Probe = defineComponent({
      setup() {
        scaleCtx = useScaleBox();
        return () => h('div', 'ok');
      },
    });

    wrapper = mount(AtengScaleBox, {
      slots: {
        default: () =>
          h(
            AtengGridReadonlyRenderer,
            { layout: [{ id: 's1', x: 0, y: 0, w: 12, h: 2 }] },
            { default: () => h(Probe) },
          ),
      },
    });

    expect(scaleCtx).not.toBeNull();

    const importGridstackPattern =
      /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]gridstack(?:\/[^'"]*)?['"]/;

    const readonlyEntrySrc = readFileSync(resolve(__dirname, '../src/readonly.ts'), 'utf-8');
    expect(readonlyEntrySrc).not.toMatch(importGridstackPattern);
    expect(readonlyEntrySrc).not.toContain('style/index.css');

    const builtReadonlyPath = resolve(__dirname, '../dist/readonly.js');
    if (existsSync(builtReadonlyPath)) {
      const visited = new Set<string>();
      const queue: string[] = [builtReadonlyPath];

      while (queue.length > 0) {
        const currentPath = queue.shift();
        if (!currentPath || visited.has(currentPath) || !existsSync(currentPath)) {
          continue;
        }
        visited.add(currentPath);

        const chunkCode = readFileSync(currentPath, 'utf-8');
        expect(chunkCode).not.toMatch(importGridstackPattern);

        const localImportMatches = chunkCode.matchAll(
          /(?:from|import)\s+['"](\.[^'"]+\.(?:js|mjs))['"]/g,
        );
        for (const match of localImportMatches) {
          const relPath = match[1];
          if (relPath) {
            queue.push(resolve(dirname(currentPath), relPath));
          }
        }
      }
    }
  });
});
