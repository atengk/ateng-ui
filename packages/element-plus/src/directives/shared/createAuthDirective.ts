/**
 * 企业级鉴权类指令（v-permission / v-role）通用工厂函数。
 *
 * 提供注释定位锚点物理移除与原位还原、.disabled 置灰态及 .all 修饰符支持。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { watch, type DirectiveBinding, type VNode } from 'vue';
import { resolveAtengConfig, useAuth, type UseAuthResult } from '@atengk/vue';
import type {
  AuthDirective,
  AuthDirectiveInternalState,
  CreateAuthDirectiveOptions,
} from './types';

interface ExtendedAuthState extends AuthDirectiveInternalState {
  el: HTMLElement;
  vnode: VNode | null;
  auth: UseAuthResult;
  latestBinding: DirectiveBinding<string | string[] | undefined | null>;
  keydownInterceptor: ((event: KeyboardEvent) => void) | null;
  hadIsDisabledClass: boolean;
  originalDisabledAttr: string | null;
  originalDisabledProp: boolean;
  originalPointerEvents: string;
  originalOpacity: string;
  originalAriaDisabled: string | null;
  originalTabIndex: string | null;
}

interface DirectiveInstanceWithInternal {
  $?: {
    provides?: Record<PropertyKey, unknown>;
    appContext?: {
      provides?: Record<PropertyKey, unknown>;
    };
  };
}

/**
 * 基于组件实例 provides 与 VNode AppContext 解析鉴权指令关联的独立 AuthManager 状态。
 */
function resolveDirectiveAuth(
  binding: DirectiveBinding<string | string[] | undefined | null>,
  vnode?: VNode | null,
): UseAuthResult {
  const instance = binding.instance as DirectiveInstanceWithInternal | null | undefined;
  // Vue 3 指令钩子脱离 setup() 注入上下文，需读取内部组件实例的原型链式 provides（兼顾子树 provideAtengConfig），缺失时回退至 VNode AppContext
  const provides =
    instance?.$?.provides ??
    instance?.$?.appContext?.provides ??
    (vnode?.appContext?.provides as Record<PropertyKey, unknown> | undefined);
  const config = resolveAtengConfig(provides);
  return useAuth({
    authManager: config.authManager,
    superAdminRoles: config.superAdminRoles,
  });
}

/**
 * 针对 DOM 节点（包含真实元素与占位注释锚点）的 WeakMap 映射，杜绝内存泄漏与宿主属性污染。
 */
const directiveStateMap = new WeakMap<Node, ExtendedAuthState>();

/**
 * 为注释占位锚点挂载实例级属性转发代理，防止宿主元素处于隐藏态时
 * Vue 响应式更新 :class / :style / 动态属性触发 Comment 节点 patchProp 异常，
 * 并在权限恢复插回后自动保留最新响应式属性。
 */
function createProxiedCommentAnchor(commentText: string, realEl: HTMLElement): Comment {
  const comment = document.createComment(commentText);
  Object.defineProperties(comment, {
    style: {
      configurable: true,
      get: () => realEl.style,
    },
    className: {
      configurable: true,
      get: () => realEl.className,
      set: (val: string) => {
        realEl.className = val;
      },
    },
    setAttribute: {
      configurable: true,
      value: (name: string, value: string) => {
        realEl.setAttribute(name, value);
      },
    },
    removeAttribute: {
      configurable: true,
      value: (name: string) => {
        realEl.removeAttribute(name);
      },
    },
    getAttribute: {
      configurable: true,
      value: (name: string) => realEl.getAttribute(name),
    },
  });
  return comment;
}

/**
 * 格式化指令绑定入参为规范的字符串列表。
 */
function normalizeBindingValue(value: string | string[] | undefined | null): string[] {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value.filter(item => typeof item === 'string' && item.trim().length > 0);
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return [value.trim()];
  }
  return [];
}

/**
 * 应用禁用态样式与拦截（保留原始 DOM 属性快照以实现确定性复原）。
 */
function applyDisabledState(el: HTMLElement, state: ExtendedAuthState): void {
  if (state.isDisabled) {
    return;
  }

  // 0. 捕获原始属性与样式快照
  state.hadIsDisabledClass = el.classList.contains('is-disabled');
  state.originalDisabledAttr = el.getAttribute('disabled');
  state.originalDisabledProp =
    'disabled' in el ? Boolean((el as HTMLButtonElement).disabled) : false;
  state.originalPointerEvents = el.style.pointerEvents;
  state.originalOpacity = el.style.opacity;
  state.originalAriaDisabled = el.getAttribute('aria-disabled');
  state.originalTabIndex = el.getAttribute('tabindex');

  // 1. 添加 Element Plus 规范与标准禁用类名及无障碍状态
  el.classList.add('is-disabled');
  el.setAttribute('aria-disabled', 'true');
  el.setAttribute('tabindex', '-1');

  // 2. 针对 Button 或 Input 等可交互原生元素设置 disabled 属性
  el.setAttribute('disabled', 'disabled');
  if ('disabled' in el) {
    (el as HTMLButtonElement).disabled = true;
  }

  // 3. 施加样式阻断与半透明视觉反馈
  el.style.pointerEvents = 'none';
  el.style.opacity = '0.5';

  // 4. 捕获阶段点击与键盘激活拦截器（防止通过原生 dispatchEvent 或键盘绕过）
  const clickInterceptor = (event: MouseEvent): void => {
    event.stopImmediatePropagation();
    event.preventDefault();
  };
  const keydownInterceptor = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  };
  state.clickInterceptor = clickInterceptor;
  state.keydownInterceptor = keydownInterceptor;
  el.addEventListener('click', clickInterceptor, true);
  el.addEventListener('keydown', keydownInterceptor, true);

  state.isDisabled = true;
}

/**
 * 移除禁用态样式并按快照精确恢复原始交互状态。
 */
function removeDisabledState(el: HTMLElement, state: ExtendedAuthState): void {
  if (!state.isDisabled) {
    return;
  }

  if (!state.hadIsDisabledClass) {
    el.classList.remove('is-disabled');
  }

  if (state.originalDisabledAttr === null) {
    el.removeAttribute('disabled');
  } else {
    el.setAttribute('disabled', state.originalDisabledAttr);
  }
  if ('disabled' in el) {
    (el as HTMLButtonElement).disabled = state.originalDisabledProp;
  }

  if (state.originalAriaDisabled === null) {
    el.removeAttribute('aria-disabled');
  } else {
    el.setAttribute('aria-disabled', state.originalAriaDisabled);
  }

  if (state.originalTabIndex === null) {
    el.removeAttribute('tabindex');
  } else {
    el.setAttribute('tabindex', state.originalTabIndex);
  }

  el.style.pointerEvents = state.originalPointerEvents;
  el.style.opacity = state.originalOpacity;

  if (state.clickInterceptor) {
    el.removeEventListener('click', state.clickInterceptor, true);
    state.clickInterceptor = null;
  }
  if (state.keydownInterceptor) {
    el.removeEventListener('keydown', state.keydownInterceptor, true);
    state.keydownInterceptor = null;
  }

  state.isDisabled = false;
}

/**
 * 创建通用鉴权指令。
 *
 * @param options 工厂配置选项
 * @returns Vue 自定义指令定义
 */
export function createAuthDirective(options: CreateAuthDirectiveOptions): AuthDirective {
  const { commentText, evaluator } = options;

  /**
   * 核心鉴权判定与 DOM 调度函数。
   */
  const updateElementAccess = (
    node: Node,
    binding: DirectiveBinding<string | string[] | undefined | null>,
    vnode?: VNode,
  ): void => {
    const state = directiveStateMap.get(node);
    if (!state) {
      return;
    }

    const el = state.el;
    if (vnode) {
      state.vnode = vnode;
    }

    const auth = state.auth;
    const targets = normalizeBindingValue(binding.value);
    const mode = binding.modifiers.all ? 'every' : 'some';
    const isDisabledMode = Boolean(binding.modifiers.disabled);

    // 未传递任何有效权限/角色标识时，默认无权限放行
    const hasAccess = targets.length > 0 && evaluator(auth, targets, mode);

    if (isDisabledMode) {
      // 模式切换兼容：若之前处于注释占位状态，先还原节点并恢复 vnode.el
      if (state.comment) {
        if (state.comment.parentNode) {
          state.comment.parentNode.replaceChild(el, state.comment);
        }
        directiveStateMap.delete(state.comment);
        state.comment = null;
        if (state.vnode) {
          state.vnode.el = el;
        }
      }
      // 若处于置灰模式：根据权限状态切换禁用态
      if (hasAccess) {
        removeDisabledState(el, state);
      } else {
        applyDisabledState(el, state);
      }
    } else {
      // 模式切换兼容：若之前处于禁用置灰态，先恢复交互态
      if (state.isDisabled) {
        removeDisabledState(el, state);
      }
      // 默认模式：物理移除 DOM 并留存代理注释锚点，同步维护 vnode.el 保障 v-if / 组件根节点卸载一致
      if (hasAccess) {
        // 若之前被替换为注释锚点，原位插回 DOM
        if (state.comment) {
          if (state.comment.parentNode) {
            state.comment.parentNode.replaceChild(el, state.comment);
          }
          directiveStateMap.delete(state.comment);
          state.comment = null;
          if (state.vnode) {
            state.vnode.el = el;
          }
        }
      } else {
        // 若当前在 DOM 树中且未被移除，替换为注释节点
        if (!state.comment && el.parentNode) {
          const comment = createProxiedCommentAnchor(commentText, el);
          state.comment = comment;
          directiveStateMap.set(comment, state);
          el.parentNode.replaceChild(comment, el);
          if (state.vnode) {
            state.vnode.el = comment;
          }
        } else if (state.comment && state.vnode) {
          state.vnode.el = state.comment;
        }
      }
    }
  };

  return {
    mounted(el, binding, vnode) {
      const auth = resolveDirectiveAuth(binding, vnode);
      const state: ExtendedAuthState = {
        el,
        comment: null,
        stopWatch: null,
        clickInterceptor: null,
        keydownInterceptor: null,
        isDisabled: false,
        vnode,
        auth,
        latestBinding: binding,
        hadIsDisabledClass: false,
        originalDisabledAttr: null,
        originalDisabledProp: false,
        originalPointerEvents: '',
        originalOpacity: '',
        originalAriaDisabled: null,
        originalTabIndex: null,
      };
      directiveStateMap.set(el, state);

      // 注册响应式权限与角色监听，始终读取最新 binding 引用避免动态权限码切换后错判
      state.stopWatch = watch(
        [auth.permissions, auth.roles],
        () => {
          updateElementAccess(state.el, state.latestBinding);
        },
        { flush: 'post' },
      );

      // 初次挂载时执行判定
      updateElementAccess(el, binding, vnode);
    },

    updated(el, binding, vnode) {
      const state = directiveStateMap.get(el);
      if (state) {
        state.latestBinding = binding;
      }
      updateElementAccess(el, binding, vnode);
    },

    beforeUnmount(el, _binding, vnode) {
      const state = directiveStateMap.get(el);
      if (!state) {
        return;
      }

      // 1. 确定性注销响应式监听
      if (state.stopWatch) {
        state.stopWatch();
        state.stopWatch = null;
      }

      // 2. 清理事件拦截器并还原禁用状态
      removeDisabledState(state.el, state);

      // 3. 维护 vnode.el 一致性：若由 Vue 接管注释节点卸载则交由 Vue 移除，仅清理游离残留注释节点
      if (state.comment) {
        if (vnode?.el !== state.comment && state.comment.parentNode) {
          state.comment.parentNode.removeChild(state.comment);
        }
        directiveStateMap.delete(state.comment);
        state.comment = null;
      }

      directiveStateMap.delete(state.el);
    },
  };
}
