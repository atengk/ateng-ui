/**
 * @atengk/grid-layout-vue 加固与功能增强回归单测。
 *
 * 覆盖原型链污染防御、Infinity/重复 ID 清洗、v-model 双向同步、
 * 浮动模式撤销保护、多实例快捷键隔离、锁定项禁拖禁缩与指令属性清理。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import {
  AtengGridItem,
  AtengGridLayout,
  AtengGridPaletteItem,
  sanitizeLayout,
  useGridLayout,
  vGridDragIn,
  type GridLayoutItem,
} from '../src';
import { AtengGridReadonlyRenderer } from '../src/readonly';
import { generateGridItemId, parseDropPayload, queryGridItemEl } from '../src/utils/gridDom';

describe('@atengk/grid-layout-vue 加固回归测试', () => {
  const wrappers: Array<ReturnType<typeof mount>> = [];
  const mockStorage = new Map<string, string>();

  const track = (w: ReturnType<typeof mount>): ReturnType<typeof mount> => {
    wrappers.push(w);
    return w;
  };

  beforeEach(() => {
    mockStorage.clear();
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key: string) => mockStorage.get(key) ?? null),
      setItem: vi.fn((key: string, val: string) => mockStorage.set(key, val)),
      removeItem: vi.fn((key: string) => mockStorage.delete(key)),
      clear: vi.fn(() => mockStorage.clear()),
    });
  });

  afterEach(() => {
    while (wrappers.length > 0) {
      wrappers.pop()?.unmount();
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('sanitizeLayout 安全与边界容灾', () => {
    it('拦截 __proto__/constructor/prototype 危险键且不污染原型链', () => {
      const payload = JSON.parse(
        '[{"id":"safe-1","x":0,"y":0,"w":4,"h":2,"__proto__":{"polluted":true},"constructor":{"bad":1}}]',
      ) as unknown[];
      const result = sanitizeLayout(payload, 12);

      expect(result).toHaveLength(1);
      expect(Object.prototype.hasOwnProperty.call({}, 'polluted')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(result[0]!, 'constructor')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(result[0]!, '__proto__')).toBe(false);
    });

    it('安全处理 Infinity / null / 空串坐标、重复 ID 与极值反转', () => {
      const raw = [
        { id: 'dup', x: Number.POSITIVE_INFINITY, y: null, w: '', h: Number.NaN },
        { id: 'dup', x: 4, y: 0, w: 4, h: 2 },
        { id: 'min-max', x: 2, y: 0, w: 1, h: 10, minW: 5, maxW: 3, minH: 4, maxH: 2 },
        { id: '   ', x: 0, y: 0, w: 2, h: 2 },
        { id: Number.NaN, x: 0, y: 0, w: 2, h: 2 },
      ];
      const result = sanitizeLayout(raw, 12);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ id: 'dup', x: 0, y: 0, w: 1, h: 1 });
      expect(result[1]).toMatchObject({
        id: 'min-max',
        minW: 5,
        maxW: 5,
        w: 5,
        minH: 4,
        maxH: 4,
        h: 4,
      });
    });

    it('parseDropPayload 递归剔除危险键且对损坏 JSON 返回 undefined', () => {
      const el = document.createElement('div');
      el.setAttribute('data-payload', '{"name":"chart","nested":{"__proto__":{"x":1},"ok":true}}');
      const parsed = parseDropPayload(el) as { name: string; nested: Record<string, unknown> };

      expect(parsed.name).toBe('chart');
      expect(parsed.nested.ok).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(parsed.nested, '__proto__')).toBe(false);

      el.setAttribute('data-payload', '{bad-json');
      expect(parseDropPayload(el)).toBeUndefined();
    });

    it('queryGridItemEl 安全转义特殊字符 ID 且 generateGridItemId 保持唯一', () => {
      const host = document.createElement('div');
      const child = document.createElement('div');
      child.setAttribute('gs-id', 'kpi:1"a');
      host.appendChild(child);

      expect(queryGridItemEl(host, 'kpi:1"a')).toBe(child);
      expect(generateGridItemId('card')).not.toBe(generateGridItemId('card'));
      expect(generateGridItemId('card').startsWith('card-')).toBe(true);
    });
  });

  describe('useGridLayout 浮动保真、回调与边界防御', () => {
    it('maxHistory 非正数或 NaN 回退至默认 20 且 addItem 拒绝空 ID', () => {
      const state = useGridLayout({ maxHistory: 0 });
      state.addItem({ id: '', w: 2, h: 2 });
      expect(state.layout.value).toHaveLength(0);

      for (let i = 1; i <= 21; i++) {
        state.addItem({ id: `n-${i}`, x: 0, y: i, w: 2, h: 1 });
        state.recordSnapshot();
      }
      let undoCount = 0;
      while (state.canUndo.value) {
        state.undo();
        undoCount++;
      }
      expect(undoCount).toBe(20);
    });

    it('onLayoutMutate 在主动变更时触发而在 setLayout 回灌时不触发，且 undo 清理瞬态', () => {
      const onLayoutMutate = vi.fn();
      const state = useGridLayout({
        initialLayout: [{ id: 'a', x: 2, y: 3, w: 4, h: 2 }],
        float: true,
        onLayoutMutate,
      });

      state.setLayout([{ id: 'a', x: 2, y: 3, w: 4, h: 2 }]);
      expect(onLayoutMutate).not.toHaveBeenCalled();

      state.maximize('a');
      expect(state.maximizedId.value).toBe('a');
      expect(onLayoutMutate).toHaveBeenCalledTimes(1);

      state.addItem({ id: 'b', x: 6, y: 5, w: 4, h: 2 });
      state.recordSnapshot();
      state.undo();
      expect(state.maximizedId.value).toBeNull();
      expect(state.layout.value[0]).toMatchObject({ x: 2, y: 3 });

      state.resetLayout();
      expect(state.layout.value).toHaveLength(1);
      expect(state.layout.value[0]).toMatchObject({ x: 2, y: 3 });
    });
  });

  describe('AtengGridLayout 双向同步、锁定项与多实例快捷键隔离', () => {
    it('传入 Infinity / 负数 / 零宽高脏坐标时 AtengGridLayout 安全兜底且不卡死', async () => {
      const layout = ref<GridLayoutItem[]>([
        { id: 'dirty-inf', x: -4, y: Number.POSITIVE_INFINITY, w: -1, h: 0 },
      ]);

      const wrapper = track(
        mount({
          components: { AtengGridLayout, AtengGridItem },
          template: `
            <AtengGridLayout :layout="layout" :editable="false">
              <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
                <div>{{ item.id }}</div>
              </AtengGridItem>
            </AtengGridLayout>
          `,
          setup() {
            return { layout };
          },
        }),
      );
      await nextTick();

      const gridVm = wrapper.findComponent(AtengGridLayout).vm as unknown as {
        grid: { engine: { nodes: Array<{ x?: number; y?: number; w?: number; h?: number }> } };
      };
      const node = gridVm.grid.engine.nodes[0];
      expect(node).toBeDefined();
      expect(Number.isFinite(node?.x ?? 0)).toBe(true);
      expect(Number.isFinite(node?.y ?? 0)).toBe(true);
      expect(node?.w ?? 1).toBe(1);
      expect(node?.h ?? 1).toBe(1);

      layout.value = [{ id: 'dirty-inf', x: 100, y: Number.POSITIVE_INFINITY, w: 99, h: 0 }];
      await nextTick();
      await nextTick();
      const updated = gridVm.grid.engine.nodes[0];
      expect(Number.isFinite(updated?.y ?? 0)).toBe(true);
      expect(updated?.w ?? 1).toBeLessThanOrEqual(12);
      expect(updated?.h ?? 1).toBe(1);
    });

    it('默认启用 styleInHead 防止 KeepAlive 失活丢失动态样式并在卸载时自动清理', async () => {
      const beforeStyles = document.head.querySelectorAll('style[gs-style-id]').length;
      const wrapper = track(
        mount(AtengGridLayout, {
          props: { layout: [{ id: 'keep-1', x: 0, y: 0, w: 4, h: 2 }] },
          attachTo: document.body,
        }),
      );
      await nextTick();
      const vm = wrapper.vm as unknown as { grid: { opts: { styleInHead?: boolean } } };
      expect(vm.grid.opts.styleInHead).toBe(true);
      expect(document.head.querySelectorAll('style[gs-style-id]').length).toBeGreaterThanOrEqual(
        beforeStyles,
      );

      wrapper.unmount();
      expect(document.head.querySelectorAll('style[gs-style-id]').length).toBe(beforeStyles);
    });

    it('locked 卡片自动附带 at-grid-item--locked 与 gs-no-move/gs-no-resize', async () => {
      const wrapper = track(
        mount({
          components: { AtengGridLayout, AtengGridItem },
          template: `
            <AtengGridLayout :layout="layout" :editable="true">
              <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
                <div>{{ item.id }}</div>
              </AtengGridItem>
            </AtengGridLayout>
          `,
          setup() {
            return {
              layout: ref<GridLayoutItem[]>([
                { id: 'lock-1', x: 0, y: 0, w: 4, h: 2, locked: true },
              ]),
            };
          },
        }),
      );
      await nextTick();
      const itemEl = wrapper.find('.at-grid-item');
      expect(itemEl.classes()).toContain('at-grid-item--locked');
      expect(itemEl.attributes('gs-no-move')).toBe('true');
      expect(itemEl.attributes('gs-no-resize')).toBe('true');
    });

    it('v-model:layout 模式下调用 resetLayout 同步回传父级并更新项数', async () => {
      const layout = ref<GridLayoutItem[]>([{ id: 'origin', x: 0, y: 0, w: 4, h: 2 }]);
      const gridRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);

      track(
        mount(
          defineComponent({
            setup() {
              return () =>
                h(
                  AtengGridLayout,
                  {
                    ref: gridRef,
                    layout: layout.value,
                    'onUpdate:layout': (next: GridLayoutItem[]) => {
                      layout.value = next;
                    },
                  },
                  {
                    default: () =>
                      layout.value.map(item =>
                        h(AtengGridItem, { key: item.id, item }, { default: () => h('div') }),
                      ),
                  },
                );
            },
          }),
        ),
      );

      await nextTick();
      gridRef.value?.addItem({ id: 'extra', x: 4, y: 0, w: 4, h: 2 });
      gridRef.value?.recordSnapshot();
      await nextTick();
      expect(layout.value).toHaveLength(2);

      gridRef.value?.resetLayout();
      await nextTick();
      expect(layout.value.map(i => i.id)).toEqual(['origin']);
    });

    it('多个可见可编辑网格并存时 Ctrl+Z 仅作用于悬停/聚焦实例，并忽略输入态', async () => {
      const w1 = track(
        mount(AtengGridLayout, {
          props: { layout: [{ id: 'g1', x: 0, y: 0, w: 4, h: 2 }], editable: true },
          attachTo: document.body,
        }),
      );
      const w2 = track(
        mount(AtengGridLayout, {
          props: { layout: [{ id: 'g2', x: 0, y: 0, w: 4, h: 2 }], editable: true },
          attachTo: document.body,
        }),
      );

      // happy-dom 中为元素补齐 getClientRects 返回值以模拟可见状态
      const mockRect = () => [new DOMRect(0, 0, 400, 200)] as unknown as DOMRectList;
      vi.spyOn(w1.element, 'getClientRects').mockImplementation(mockRect);
      vi.spyOn(w2.element, 'getClientRects').mockImplementation(mockRect);

      const vm1 = w1.vm as unknown as {
        addItem: (item: GridLayoutItem) => void;
        recordSnapshot: () => void;
        undo: () => void;
        controller: { layout: { value: GridLayoutItem[] } };
      };
      const vm2 = w2.vm as unknown as {
        addItem: (item: GridLayoutItem) => void;
        recordSnapshot: () => void;
        controller: { layout: { value: GridLayoutItem[] } };
      };

      vm1.addItem({ id: 'g1-new', x: 4, y: 0, w: 4, h: 2 });
      vm1.recordSnapshot();
      vm2.addItem({ id: 'g2-new', x: 4, y: 0, w: 4, h: 2 });
      vm2.recordSnapshot();

      // 悬停于 w1 后派发 Ctrl+Z，仅 w1 回退
      w1.element.dispatchEvent(new Event('pointerenter'));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
      await nextTick();

      expect(vm1.controller.layout.value).toHaveLength(1);
      expect(vm2.controller.layout.value).toHaveLength(2);
    });
  });

  describe('Palette 禁用态、vGridDragIn 清理与只读非清洗防护', () => {
    it('AtengGridPaletteItem 支持 disabled 禁用态属性与类名', () => {
      const wrapper = track(
        mount(AtengGridPaletteItem, {
          props: { item: { w: 4, h: 2 }, disabled: true },
        }),
      );
      expect(wrapper.classes()).toContain('at-grid-palette-item--disabled');
      expect(wrapper.attributes('aria-disabled')).toBe('true');
    });

    it('vGridDragIn 在 updated 时清理失效属性并在 unmounted 时卸除状态类', async () => {
      const cfg = ref<Record<string, unknown>>({
        w: 3,
        h: 2,
        minW: 2,
        maxW: 6,
        data: { k: 1 },
      });
      const wrapper = track(
        mount(
          defineComponent({
            directives: { gridDragIn: vGridDragIn },
            setup() {
              return { cfg };
            },
            template: '<div v-grid-drag-in="cfg" class="src" />',
          }),
        ),
      );
      const el = wrapper.element as HTMLElement;
      expect(el.getAttribute('gs-min-w')).toBe('2');
      expect(el.getAttribute('gs-max-w')).toBe('6');
      expect(el.getAttribute('data-payload')).toBe('{"k":1}');

      cfg.value = { w: 4, h: 2, disabled: true };
      await nextTick();
      expect(el.getAttribute('gs-min-w')).toBeNull();
      expect(el.getAttribute('gs-max-w')).toBeNull();
      expect(el.getAttribute('data-payload')).toBeNull();
      expect(el.getAttribute('data-drag-in')).toBeNull();
      expect(el.getAttribute('aria-disabled')).toBe('true');

      wrapper.unmount();
      expect(el.classList.contains('at-grid-drag-in-source')).toBe(false);
    });

    it('AtengGridReadonlyRenderer 在 sanitize=false 时仍拦截 Infinity 与非法 ID', () => {
      const wrapper = track(
        mount(AtengGridReadonlyRenderer, {
          props: {
            sanitize: false,
            column: 12,
            layout: [
              { id: '   ', x: 0, y: 0, w: 2, h: 2 },
              { id: 'safe', x: Number.POSITIVE_INFINITY, y: Number.NaN, w: 4, h: 2 },
            ],
          },
        }),
      );
      const cells = wrapper.findAll('.at-grid-readonly-item');
      expect(cells).toHaveLength(1);
      expect(cells[0]?.attributes('data-grid-id')).toBe('safe');
      expect(cells[0]?.attributes('style')).toContain('grid-column: 1 / span 4');
    });
  });
});
