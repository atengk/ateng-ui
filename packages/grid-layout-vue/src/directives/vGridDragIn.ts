/**
 * @atengk/grid-layout-vue 外部物料拖入声明式指令 (vGridDragIn)。
 *
 * 遵循 ADR-0045，允许任意原生 DOM 元素声明为可拖入 GridStack 的物料元，
 * 并在指令更新时完整同步与清理过期属性。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { Directive, DirectiveBinding } from 'vue';
import type { GridLayoutItem } from '../types';

export type GridDragInBindingValue = Partial<GridLayoutItem<Record<string, unknown>>> & {
  disabled?: boolean;
};

function setOrRemoveAttr(el: HTMLElement, name: string, value: number | string | undefined): void {
  if (value !== undefined && value !== null && value !== '') {
    el.setAttribute(name, String(value));
  } else {
    el.removeAttribute(name);
  }
}

function syncDragInAttrs(el: HTMLElement, value?: GridDragInBindingValue): void {
  const item = value || {};
  const disabled = Boolean(item.disabled);
  const w = item.w ?? 1;
  const h = item.h ?? 1;

  el.classList.add('grid-stack-item');
  el.classList.add('at-grid-drag-in-source');
  el.classList.toggle('at-grid-drag-in-source--disabled', disabled);

  if (disabled) {
    el.removeAttribute('data-drag-in');
    el.setAttribute('aria-disabled', 'true');
  } else {
    el.setAttribute('data-drag-in', 'true');
    el.removeAttribute('aria-disabled');
  }

  setOrRemoveAttr(el, 'gs-w', w);
  setOrRemoveAttr(el, 'gs-h', h);
  setOrRemoveAttr(el, 'data-gs-w', w);
  setOrRemoveAttr(el, 'data-gs-h', h);

  setOrRemoveAttr(el, 'gs-min-w', item.minW);
  setOrRemoveAttr(el, 'data-gs-min-w', item.minW);
  setOrRemoveAttr(el, 'gs-min-h', item.minH);
  setOrRemoveAttr(el, 'data-gs-min-h', item.minH);
  setOrRemoveAttr(el, 'gs-max-w', item.maxW);
  setOrRemoveAttr(el, 'data-gs-max-w', item.maxW);
  setOrRemoveAttr(el, 'gs-max-h', item.maxH);
  setOrRemoveAttr(el, 'data-gs-max-h', item.maxH);

  if (item.data !== undefined) {
    try {
      el.setAttribute('data-payload', JSON.stringify(item.data));
    } catch {
      el.removeAttribute('data-payload');
    }
  } else {
    el.removeAttribute('data-payload');
  }
}

export const vGridDragIn: Directive<HTMLElement, GridDragInBindingValue | undefined> = {
  mounted(el: HTMLElement, binding: DirectiveBinding<GridDragInBindingValue | undefined>) {
    syncDragInAttrs(el, binding.value);
  },

  updated(el: HTMLElement, binding: DirectiveBinding<GridDragInBindingValue | undefined>) {
    syncDragInAttrs(el, binding.value);
  },

  unmounted(el: HTMLElement) {
    el.classList.remove(
      'grid-stack-item',
      'at-grid-drag-in-source',
      'at-grid-drag-in-source--disabled',
    );
    el.removeAttribute('data-drag-in');
    el.removeAttribute('aria-disabled');
    el.removeAttribute('data-payload');
  },
};
