/**
 * 细粒度微骨架指令实现。
 *
 * 核心技术特征：
 * 1. 原地 CSS 伪元素遮罩机制，文本与子元素透明化，100% 保持原有物理宽高，消除排版跳变（Zero-CLS）；
 * 2. 绝不解构或破坏 Vue 虚拟 DOM 树，零组件卸载与重绘性能开销；
 * 3. 深度适配 ThemePro Slate 深空暗黑基底与纯 GPU 合成图层透明度脉冲动效；
 * 4. 支持布尔值与完整配置对象，支持确定性生命周期清理。
 *
 * @author Ateng
 * @since 2026-10-25
 */

import type { DirectiveBinding } from 'vue';
import type { SkeletonDirective, SkeletonDirectiveValue, SkeletonOptions } from './types';

export const SKELETON_ACTIVE_CLASS = 'at-skeleton-active';
export const SKELETON_ANIMATED_CLASS = 'is-animated';

interface SkeletonState {
  options: SkeletonOptions;
  isActive: boolean;
  originalPosition: string;
  wasPositionModified: boolean;
  originalRadius: string;
  hasCustomRadius: boolean;
  originalAriaBusy: string | null;
}

const stateMap = new WeakMap<HTMLElement, SkeletonState>();

function resolveOptions(value: SkeletonDirectiveValue): SkeletonOptions {
  if (typeof value === 'boolean') {
    return { loading: value, animated: true };
  }
  if (value && typeof value === 'object') {
    return {
      loading: value.loading ?? true,
      animated: value.animated ?? true,
      radius: value.radius,
    };
  }
  return { loading: true, animated: true };
}

function applySkeleton(el: HTMLElement, options: SkeletonOptions) {
  let state = stateMap.get(el);
  if (!state) {
    state = {
      options,
      isActive: false,
      originalPosition: el.style.position,
      wasPositionModified: false,
      originalRadius: el.style.borderRadius,
      hasCustomRadius: false,
      originalAriaBusy: el.getAttribute('aria-busy'),
    };
    stateMap.set(el, state);
  } else {
    state.options = options;
  }

  if (options.loading) {
    // 在从非激活态进入激活态的边沿捕获宿主原始内联快照
    if (!state.isActive) {
      state.originalPosition = el.style.position;
      state.wasPositionModified = false;
      state.originalRadius = el.style.borderRadius;
      state.hasCustomRadius = false;
      state.originalAriaBusy = el.getAttribute('aria-busy');
      state.isActive = true;
    }

    el.classList.add(SKELETON_ACTIVE_CLASS);
    el.setAttribute('aria-busy', 'true');
    if (options.animated !== false) {
      el.classList.add(SKELETON_ANIMATED_CLASS);
    } else {
      el.classList.remove(SKELETON_ANIMATED_CLASS);
    }

    // 确保绝对定位 ::after 的包含块有效（SSR 安全判空）
    const computedPosition =
      typeof window !== 'undefined' ? window.getComputedStyle(el).position : el.style.position;
    if (!computedPosition || computedPosition === 'static') {
      el.style.position = 'relative';
      state.wasPositionModified = true;
    }

    if (options.radius !== undefined) {
      const r = typeof options.radius === 'number' ? `${options.radius}px` : options.radius;
      el.style.borderRadius = r;
      state.hasCustomRadius = true;
    } else if (state.hasCustomRadius) {
      el.style.borderRadius = state.originalRadius;
      state.hasCustomRadius = false;
    }
  } else {
    removeSkeleton(el);
  }
}

function removeSkeleton(el: HTMLElement) {
  el.classList.remove(SKELETON_ACTIVE_CLASS);
  el.classList.remove(SKELETON_ANIMATED_CLASS);

  const state = stateMap.get(el);
  if (state && state.isActive) {
    if (state.wasPositionModified) {
      el.style.position = state.originalPosition;
      state.wasPositionModified = false;
    }
    if (state.hasCustomRadius) {
      el.style.borderRadius = state.originalRadius;
      state.hasCustomRadius = false;
    }
    if (state.originalAriaBusy === null) {
      el.removeAttribute('aria-busy');
    } else {
      el.setAttribute('aria-busy', state.originalAriaBusy);
    }
    state.isActive = false;
  }
}

export const vSkeleton: SkeletonDirective = {
  mounted(el: HTMLElement, binding: DirectiveBinding<SkeletonDirectiveValue>) {
    const options = resolveOptions(binding.value);
    applySkeleton(el, options);
  },
  updated(el: HTMLElement, binding: DirectiveBinding<SkeletonDirectiveValue>) {
    const options = resolveOptions(binding.value);
    applySkeleton(el, options);
  },
  unmounted(el: HTMLElement) {
    removeSkeleton(el);
    stateMap.delete(el);
  },
};
