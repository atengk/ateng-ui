/**
 * @atengk/grid-layout-vue 外部布局同步、AtengScaleBox 与 scaleRatio 坐标系矫正单元测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { AtengGridItem, AtengGridLayout, AtengScaleBox, useScaleBox } from '../src';
import type { GridLayoutItem, ScaleBoxContext } from '../src';

describe('Layout Sync, AtengScaleBox & ScaleRatio Calibration (#398)', () => {
  let wrapper: ReturnType<typeof mount> | null = null;
  let resizeCallbacks: Array<{
    target: Element | null;
    cb: (entries: Array<{ contentRect: { width: number; height: number } }>) => void;
  }> = [];

  beforeEach(() => {
    resizeCallbacks = [];
    globalThis.ResizeObserver = class MockResizeObserver {
      private cb: (entries: Array<{ contentRect: { width: number; height: number } }>) => void;
      private observed: Element | null = null;

      constructor(
        callback: (entries: Array<{ contentRect: { width: number; height: number } }>) => void,
      ) {
        this.cb = callback;
      }

      observe = (el: Element): void => {
        this.observed = el;
        resizeCallbacks.push({ target: el, cb: this.cb });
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

  describe('props.layout 外部异步替换与增量重对齐', () => {
    it('异步替换 props.layout 时应增量同步 GridStack 节点位置与增删卡片，且不回传 update:layout', async () => {
      const layout = ref<GridLayoutItem[]>([
        { id: 'kpi-1', x: 0, y: 0, w: 4, h: 2 },
        { id: 'kpi-2', x: 4, y: 0, w: 8, h: 2 },
      ]);
      const emitUpdateSpy = vi.fn();
      const emitChangeSpy = vi.fn();

      const Host = defineComponent({
        setup() {
          return () =>
            h(
              AtengGridLayout,
              {
                layout: layout.value,
                'onUpdate:layout': emitUpdateSpy,
                onChange: emitChangeSpy,
              },
              {
                default: () =>
                  layout.value.map(item =>
                    h(
                      AtengGridItem,
                      { key: item.id, item },
                      { default: () => h('div', `Card:${item.id}`) },
                    ),
                  ),
              },
            );
        },
      });

      wrapper = mount(Host);
      await nextTick();

      const layoutVm = wrapper.findComponent(AtengGridLayout).vm as unknown as {
        grid: {
          engine: {
            nodes: Array<{ id?: string | number; x?: number; y?: number; w?: number; h?: number }>;
          };
        };
        controller: { layout: { value: GridLayoutItem[] } };
      };

      expect(layoutVm.grid.engine.nodes.length).toBe(2);

      // 模拟异步拉取新大屏模板：更新 kpi-1 尺寸、移除 kpi-2、新增 chart-3
      layout.value = [
        { id: 'kpi-1', x: 2, y: 1, w: 6, h: 3, locked: true },
        { id: 'chart-3', x: 0, y: 0, w: 2, h: 3 },
      ];
      await nextTick();
      await nextTick();
      await nextTick();

      const nodes = layoutVm.grid.engine.nodes;
      const node1 = nodes.find(n => String(n.id) === 'kpi-1');
      const node2 = nodes.find(n => String(n.id) === 'kpi-2');
      const node3 = nodes.find(n => String(n.id) === 'chart-3');

      expect(node1).toBeDefined();
      expect(node1?.x).toBe(2);
      expect(node1?.y).toBe(1);
      expect(node1?.w).toBe(6);
      expect(node1?.h).toBe(3);
      expect(node2).toBeUndefined();
      expect(node3).toBeDefined();
      expect(layoutVm.controller.layout.value.map(i => i.id)).toEqual(['kpi-1', 'chart-3']);

      // 外部受控回灌绝不反向触发 update:layout 或 change
      expect(emitUpdateSpy).not.toHaveBeenCalled();
      expect(emitChangeSpy).not.toHaveBeenCalled();
    });

    it('新布局移除已最大化卡片时应自动清理失效 maximizedId 状态', async () => {
      const layout = ref<GridLayoutItem[]>([
        { id: 'a', x: 0, y: 0, w: 4, h: 2 },
        { id: 'b', x: 4, y: 0, w: 4, h: 2 },
      ]);

      wrapper = mount({
        components: { AtengGridLayout, AtengGridItem },
        template: `
          <AtengGridLayout :layout="layout">
            <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
              <div>{{ item.id }}</div>
            </AtengGridItem>
          </AtengGridLayout>
        `,
        setup() {
          return { layout };
        },
      });

      await nextTick();
      const layoutVm = wrapper.findComponent(AtengGridLayout).vm as unknown as {
        maximize: (id: string) => void;
        maximizedId: string | number | null;
      };

      layoutVm.maximize('a');
      expect(layoutVm.maximizedId).toBe('a');

      layout.value = [{ id: 'b', x: 0, y: 0, w: 12, h: 4 }];
      await nextTick();
      await nextTick();

      expect(layoutVm.maximizedId).toBeNull();
    });
  });

  describe('AtengScaleBox 等比缩放容器与 useScaleBox', () => {
    it('在容器外调用 useScaleBox() 应安全返回 null', () => {
      let ctx: ScaleBoxContext | null | undefined = undefined;
      wrapper = mount(
        defineComponent({
          setup() {
            ctx = useScaleBox();
            return () => h('div');
          },
        }),
      );
      expect(ctx).toBeNull();
    });

    it('支持 fit / width / fill 三种缩放模式并按 minScale/maxScale 钳制输出上下文', async () => {
      const mode = ref<'fit' | 'width' | 'fill'>('fit');
      const disabled = ref(false);
      let capturedCtx = null as ScaleBoxContext | null;
      const scaleChangeSpy = vi.fn();

      const Child = defineComponent({
        setup() {
          capturedCtx = useScaleBox();
          return () => h('div', 'stage');
        },
      });

      wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(
                AtengScaleBox,
                {
                  width: 1920,
                  height: 1080,
                  mode: mode.value,
                  disabled: disabled.value,
                  minScale: 0.2,
                  maxScale: 2,
                  'onScale-change': scaleChangeSpy,
                },
                { default: () => h(Child) },
              );
          },
        }),
      );

      // 初始 0x0 隐藏态保底 scale = 1
      expect(capturedCtx?.scale.value).toBe(1);

      const viewport = wrapper.find('.at-scale-box').element;
      const viewportObs = resizeCallbacks.find(item => item.target === viewport);
      expect(viewportObs).toBeDefined();

      // 1. fit 模式：960x720 -> min(0.5, 0.6667) = 0.5，垂直居中偏移 (720 - 540)/2 = 90
      viewportObs?.cb([{ contentRect: { width: 960, height: 720 } }]);
      await nextTick();
      expect(capturedCtx?.scale.value).toBe(0.5);
      expect(capturedCtx?.scaleX.value).toBe(0.5);
      expect(capturedCtx?.scaleY.value).toBe(0.5);
      expect(wrapper.find('.at-scale-box__stage').attributes('style')).toContain(
        'translate(0px, 90px) scale(0.5, 0.5)',
      );
      expect(scaleChangeSpy).toHaveBeenCalled();

      // 2. fill 模式：960x540 -> 改为 960x1080 测试 X/Y 独立缩放 0.5 与 1
      mode.value = 'fill';
      viewportObs?.cb([{ contentRect: { width: 960, height: 1080 } }]);
      await nextTick();
      expect(capturedCtx?.scaleX.value).toBe(0.5);
      expect(capturedCtx?.scaleY.value).toBe(1);
      expect(wrapper.find('.at-scale-box__stage').attributes('style')).toContain('scale(0.5, 1)');

      // 3. width 模式：撑开外层垂直滚动占位高度
      mode.value = 'width';
      await nextTick();
      expect(capturedCtx?.scale.value).toBe(0.5);
      expect(wrapper.find('.at-scale-box__spacer').attributes('style')).toContain('height: 540px');

      // 4. disabled 模式恢复 1:1
      disabled.value = true;
      await nextTick();
      expect(capturedCtx?.scale.value).toBe(1);
    });
  });

  describe('AtengGridLayout scaleRatio 坐标系修正', () => {
    it('应自动消费父级 AtengScaleBox 缩放比并支持显式 scaleRatio 覆盖矫正 dragTransform', async () => {
      const explicitRatio = ref<number | undefined>(undefined);
      const layout = ref<GridLayoutItem[]>([{ id: 'w1', x: 0, y: 0, w: 4, h: 2 }]);

      wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(
                AtengScaleBox,
                { width: 1920, height: 1080, mode: 'fit' },
                {
                  default: () =>
                    h(
                      AtengGridLayout,
                      {
                        layout: layout.value,
                        editable: true,
                        scaleRatio: explicitRatio.value,
                      },
                      {
                        default: () =>
                          layout.value.map(item =>
                            h(AtengGridItem, { key: item.id, item }, { default: () => h('div') }),
                          ),
                      },
                    ),
                },
              );
          },
        }),
      );

      await nextTick();
      const viewport = wrapper.find('.at-scale-box').element;
      const viewportObs = resizeCallbacks.find(item => item.target === viewport);
      viewportObs?.cb([{ contentRect: { width: 960, height: 540 } }]);
      await nextTick();

      const gridComp = wrapper.findComponent(AtengGridLayout);
      const gridVm = gridComp.vm as unknown as {
        grid: { dragTransform?: { xScale: number; yScale: number } };
        effectiveScale: { x: number; y: number };
      };

      expect(gridVm.effectiveScale).toEqual({ x: 0.5, y: 0.5 });
      expect(gridVm.grid.dragTransform?.xScale).toBe(2);
      expect(gridVm.grid.dragTransform?.yScale).toBe(2);

      const itemEl = gridComp.find('.at-grid-item').element as HTMLElement & {
        ddElement?: {
          ddDraggable?: { dragTransform?: { xScale: number; yScale: number } };
          ddResizable?: { rectScale?: { x: number; y: number } };
        };
      };
      expect(itemEl.ddElement?.ddDraggable?.dragTransform?.xScale).toBe(2);
      expect(itemEl.ddElement?.ddResizable?.rectScale?.x).toBe(2);

      // 显式传入 scaleRatio 应覆盖父级 ScaleBox 上下文
      explicitRatio.value = 0.25;
      await nextTick();
      expect(gridVm.effectiveScale).toEqual({ x: 0.25, y: 0.25 });
      expect(gridVm.grid.dragTransform?.xScale).toBe(4);
      expect(itemEl.ddElement?.ddDraggable?.dragTransform?.xScale).toBe(4);
      expect(itemEl.ddElement?.ddResizable?.rectScale?.x).toBe(4);
    });
  });
});
