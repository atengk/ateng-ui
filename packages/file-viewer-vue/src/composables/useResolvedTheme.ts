/**
 * 解析组件主题模式（light / dark / auto），实时跟随系统配色与宿主暗黑类名。
 *
 * 兼容 SSR 与 jsdom 环境（无 matchMedia 时安全回退为 light），
 * 并在作用域销毁时确定性移除事件监听与 MutationObserver。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import {
  computed,
  onScopeDispose,
  ref,
  toValue,
  type ComputedRef,
  type MaybeRefOrGetter,
} from 'vue';
import type { FileViewerTheme } from '../types';

export type ResolvedFileViewerTheme = 'light' | 'dark';

function readHostDarkMode(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  if (root.classList.contains('dark')) return true;
  if (root.getAttribute('data-theme') === 'dark') return true;
  if (document.body?.classList.contains('dark')) return true;
  return false;
}

function readHostLightOverride(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  return root.getAttribute('data-theme') === 'light' || root.classList.contains('light');
}

/**
 * 根据组件 theme 属性、系统 prefers-color-scheme 及宿主 dark 类名解析生效主题。
 *
 * @param themeInput 响应式或静态 theme 入参（'light' | 'dark' | 'auto'）
 * @returns 当前实际生效的主题（'light' | 'dark'）
 */
export function useResolvedTheme(
  themeInput: MaybeRefOrGetter<FileViewerTheme | undefined>,
): ComputedRef<ResolvedFileViewerTheme> {
  const systemDark = ref<boolean>(false);
  const hostDark = ref<boolean>(false);
  const hostLight = ref<boolean>(false);

  if (typeof window !== 'undefined') {
    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    systemDark.value = mediaQuery ? mediaQuery.matches : false;
    hostDark.value = readHostDarkMode();
    hostLight.value = readHostLightOverride();

    const handleMediaChange = (event: MediaQueryListEvent): void => {
      systemDark.value = event.matches;
    };

    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleMediaChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleMediaChange);
      }
    }

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      const syncHostTheme = (): void => {
        hostDark.value = readHostDarkMode();
        hostLight.value = readHostLightOverride();
      };
      observer = new MutationObserver(syncHostTheme);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme'],
      });
      if (document.body) {
        observer.observe(document.body, {
          attributes: true,
          attributeFilter: ['class'],
        });
      }
    }

    onScopeDispose(() => {
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleMediaChange);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(handleMediaChange);
        }
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    });
  }

  return computed<ResolvedFileViewerTheme>(() => {
    const mode = toValue(themeInput) ?? 'auto';
    if (mode === 'dark') return 'dark';
    if (mode === 'light') return 'light';
    if (hostDark.value) return 'dark';
    if (hostLight.value) return 'light';
    return systemDark.value ? 'dark' : 'light';
  });
}
