/**
 * @atengk/print-vue 单元测试全局环境配置。
 *
 * 为 happy-dom 缺失的 iframe.contentWindow.print 提供轻量兼容桩，避免掩盖真实驱动异常处理分支。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { afterEach } from 'vitest';

const iframeWinDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
if (iframeWinDesc?.get) {
  const originalGetter = iframeWinDesc.get;
  Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
    configurable: true,
    enumerable: iframeWinDesc.enumerable ?? true,
    get() {
      const win = originalGetter.call(this) as Window | null;
      if (win && typeof win.print !== 'function') {
        Object.defineProperty(win, 'print', {
          configurable: true,
          writable: true,
          value: () => {},
        });
      }
      return win;
    },
  });
}

afterEach(() => {
  // 清理测试期间可能残留在 document.body 与 document.head 中的元素
  document.body.innerHTML = '';
  const injectedStyles = document.head.querySelectorAll(
    'style[data-ateng-print], link[data-ateng-print]',
  );
  injectedStyles.forEach(el => el.remove());
});
