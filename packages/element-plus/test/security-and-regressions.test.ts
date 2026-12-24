/**
 * @atengk/element-plus 安全加固、生命周期清理、竞态防御与暗黑主题回归测试套件。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { createAuthManager, MemoryAuthStorage } from '@atengk/core';
import { createAtengVue, useAuth } from '@atengk/vue';
import {
  VERSION,
  AtengAnchor,
  AtengCaptcha,
  AtengCard,
  AtengExcelFeedback,
  AtengFilePreview,
  AtengLoading,
  AtengLoadingBar,
  AtengProLayout,
  AtengStatistic,
  AtengStreamText,
  AtengWatermark,
  deepMergeLocale,
  formatLocaleMessage,
  initTheme,
  installLoadingBar,
  provideAtengLocale,
  resetThemeColor,
  setThemeColor,
  vCopy,
  vIdempotent,
  vPermission,
  vSkeleton,
  vWatermark,
  writeClipboard,
  zhCN,
} from '../src';

describe('@atengk/element-plus 安全加固与核心回归防线', () => {
  let wrapper: VueWrapper | null = null;

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('', { status: 200, headers: { 'content-type': 'text/plain' } }),
        ),
    );
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    AtengLoadingBar.destroy();
    resetThemeColor();
    document.documentElement.classList.remove('dark', 'is-theme-switching');
    document.documentElement.style.colorScheme = '';
    delete document.documentElement.dataset.themeMode;
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. VERSION 与 package.json 版本号 1.2.0 严格对齐', () => {
    expect(VERSION).toBe('1.2.0');
  });

  it('2. AtengFilePreview 拦截 javascript:/vbscript:/data:text/html 危险协议并放行安全地址', async () => {
    wrapper = mount(AtengFilePreview, {
      props: {
        url: 'javascript:alert(1)',
        name: 'evil.pdf',
        fileType: 'pdf',
      },
    });
    await nextTick();

    expect(wrapper.find('iframe.at-file-preview__pdf-frame').exists()).toBe(false);
    (wrapper.vm as unknown as { download: () => void }).download();
    expect(wrapper.emitted('download')).toBeUndefined();

    await wrapper.setProps({ url: 'data:text/html,<script>alert(1)</script>' });
    await nextTick();
    expect(wrapper.find('iframe.at-file-preview__pdf-frame').exists()).toBe(false);

    await wrapper.setProps({ url: '/files/safe-report.pdf' });
    await nextTick();
    expect(wrapper.find('iframe.at-file-preview__pdf-frame').exists()).toBe(true);
    expect(wrapper.find('iframe.at-file-preview__pdf-frame').attributes('src')).toBe(
      '/files/safe-report.pdf',
    );
  });

  it('3. AtengWatermark 与 v-watermark 对 SVG 降级内容做 XML 转义并设置 backgroundSize 与卸载防竞态', async () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const malicious = '<script>alert("xss")</script>&\'';

    wrapper = mount(AtengWatermark, {
      props: {
        content: malicious,
        width: 200,
        height: 100,
        gap: [40, 20],
      },
      slots: { default: '<p>body</p>' },
    });
    await nextTick();

    const mask = wrapper.find('.at-watermark__mask').element as HTMLElement;
    expect(mask.getAttribute('aria-hidden')).toBe('true');
    expect(mask.style.backgroundSize).toBe('240px 120px');
    const match = mask.style.backgroundImage.match(/base64,([^")]+)/);
    expect(match?.[1]).toBeTruthy();
    const decodedSvg = Buffer.from(match?.[1] ?? '', 'base64').toString('utf-8');
    expect(decodedSvg).not.toContain('<script>');
    expect(decodedSvg).toContain('&lt;script&gt;');

    wrapper.unmount();
    wrapper = null;

    // 同步验证 v-watermark 指令的 SVG XML 转义与 backgroundSize
    const DirComp = defineComponent({
      directives: { watermark: vWatermark },
      template: `<div id="wm-host" v-watermark="{ text: '<img onerror=alert(1)>', width: 180, height: 80 }">content</div>`,
    });
    wrapper = mount(DirComp);
    await nextTick();
    const overlay = wrapper.find('.at-watermark-mask').element as HTMLElement;
    expect(overlay.getAttribute('aria-hidden')).toBe('true');
    expect(overlay.style.backgroundSize).toBe('180px 80px');
    const dirMatch = overlay.style.backgroundImage.match(/base64,([^")]+)/);
    const dirSvg = Buffer.from(dirMatch?.[1] ?? '', 'base64').toString('utf-8');
    expect(dirSvg).not.toContain('<img');
    expect(dirSvg).toContain('&lt;img');

    getContextSpy.mockRestore();
  });

  it('4. AtengExcelFeedback 导出 CSV 自动中和公式注入且保留独立 "-" 与普通负数', async () => {
    const capturedBlobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob && obj.type.includes('text/csv')) {
        capturedBlobs.push(obj);
      }
      return 'blob:mock-csv';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    wrapper = mount(AtengExcelFeedback, {
      props: {
        modelValue: true,
        appendToBody: false,
        errors: [
          { rowNum: 2, columnName: '=SUM(A1:A2)', errorMessage: '+1+1', rawValue: '@HYPERLINK' },
          { rowNum: 3, columnName: '', errorMessage: "-cmd|'/C calc'!A0", rawValue: '-12.5' },
        ],
      },
    });
    await nextTick();

    const vm = wrapper.vm as unknown as { exportErrorsAsCsv: () => Promise<boolean> };
    const ok = await vm.exportErrorsAsCsv();
    expect(ok).toBe(true);
    expect(capturedBlobs).toHaveLength(1);
    const csvText = await capturedBlobs[0].text();
    expect(csvText).toContain('"\'=SUM(A1:A2)"');
    expect(csvText).toContain('"\'+1+1"');
    expect(csvText).toContain('"\'@HYPERLINK"');
    expect(csvText).toContain("\"'-cmd|'/C calc'!A0\"");
    // 保留空列占位 "-" 与普通负数 "-12.5"
    expect(csvText).toContain('"3","-","');
    expect(csvText).toContain('"-12.5"');
  });

  it('5. Locale 深度合并与模板插值防御原型污染且 setup 外调用 provideAtengLocale 安全无异常', () => {
    const evilInput = JSON.parse('{"__proto__":{"polluted":"yes"},"empty":{"empty":"自定义"}}');
    const merged = deepMergeLocale(zhCN, evilInput);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(merged.empty.empty).toBe('自定义');

    const formatted = formatLocaleMessage('Hello {toString} {name}', { name: 'Ateng' });
    expect(formatted).toBe('Hello {toString} Ateng');

    // 组件 setup 外部调用不抛错
    const outsideLocale = provideAtengLocale({ empty: { empty: '离线兜底' } });
    expect(outsideLocale.value.empty.empty).toBe('离线兜底');
  });

  it('6. ProMenuItemNode 拦截 _blank 外部菜单中的 javascript: 危险协议', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    wrapper = mount(AtengProLayout, {
      props: {
        layout: 'side',
        menuData: [
          { path: 'javascript:alert(1)', title: '危险外链', target: '_blank' },
          { path: 'https://example.com/docs', title: '安全外链', target: '_blank' },
        ],
      },
    });
    await nextTick();

    const items = wrapper.findAll('.el-menu-item');
    await items[0]?.trigger('click');
    expect(openSpy).not.toHaveBeenCalled();

    await items[1]?.trigger('click');
    expect(openSpy).toHaveBeenCalledWith(
      'https://example.com/docs',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('7. v-permission 修复动态权限码闭包过期、隐藏态动态属性更新防崩及 .disabled 键盘与属性快照恢复', async () => {
    const customAuth = createAuthManager({
      tokenKey: 'sec-perm-token',
      storage: new MemoryAuthStorage(),
    });
    let setupAuth!: ReturnType<typeof useAuth>;
    const targetPerm = ref('sys:a');
    const dynamicTitle = ref('初始标题');
    const dynamicClass = ref('cls-a');
    let clickCount = 0;

    const TestComp = defineComponent({
      directives: { permission: vPermission },
      setup() {
        setupAuth = useAuth();
        return {
          targetPerm,
          dynamicTitle,
          dynamicClass,
          onClick: () => {
            clickCount += 1;
          },
        };
      },
      template: `
        <div>
          <button
            id="dyn-btn"
            v-permission="targetPerm"
            :title="dynamicTitle"
            :class="dynamicClass"
          >动态权限按钮</button>
          <button
            id="dis-btn"
            tabindex="2"
            v-permission.disabled="'sys:del'"
            @click="onClick"
          >删除</button>
        </div>
      `,
    });

    wrapper = mount(TestComp, {
      global: {
        plugins: [createAtengVue({ authManager: customAuth })],
      },
    });
    await nextTick();

    // 初始无权限 -> dyn-btn 隐藏，期间变更动态属性与动态权限码不崩溃
    expect(wrapper.find('#dyn-btn').exists()).toBe(false);
    dynamicTitle.value = '隐藏期更新标题';
    dynamicClass.value = 'cls-b';
    targetPerm.value = 'sys:b';
    await nextTick();

    // 授予旧权限 sys:a 不应恢复显示；授予新权限 sys:b 立即恢复且保留最新 title/class
    setupAuth.login({ token: 't1', permissions: ['sys:a'] });
    await nextTick();
    await nextTick();
    expect(wrapper.find('#dyn-btn').exists()).toBe(false);

    setupAuth.setPermissions(['sys:b']);
    await nextTick();
    await nextTick();
    const restoredBtn = wrapper.find('#dyn-btn');
    expect(restoredBtn.exists()).toBe(true);
    expect(restoredBtn.attributes('title')).toBe('隐藏期更新标题');
    expect(restoredBtn.classes()).toContain('cls-b');

    // .disabled 模式拦截键盘 Enter/Space，授权后精确恢复原有 tabindex="2"
    const disBtn = wrapper.find('#dis-btn');
    expect(disBtn.attributes('aria-disabled')).toBe('true');
    expect(disBtn.attributes('tabindex')).toBe('-1');
    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    disBtn.element.dispatchEvent(enterEvent);
    expect(enterEvent.defaultPrevented).toBe(true);

    setupAuth.setPermissions(['sys:b', 'sys:del']);
    await nextTick();
    await nextTick();
    expect(disBtn.attributes('aria-disabled')).toBeUndefined();
    expect(disBtn.attributes('tabindex')).toBe('2');
    await disBtn.trigger('click');
    expect(clickCount).toBe(1);
  });

  it('8. v-idempotent 防御过期 Promise 提前解锁新请求并支持 false 关闭拦截', async () => {
    vi.useFakeTimers();
    let resolveFirst!: () => void;
    let resolveSecond!: () => void;
    let callIdx = 0;

    const handler = vi.fn(() => {
      callIdx += 1;
      if (callIdx === 1) {
        return new Promise<void>(r => {
          resolveFirst = r;
        });
      }
      return new Promise<void>(r => {
        resolveSecond = r;
      });
    });

    const Comp = defineComponent({
      directives: { idempotent: vIdempotent },
      setup() {
        return { handler, noopClicks: ref(0) };
      },
      template: `
        <div>
          <button id="idem-btn" v-idempotent="{ handler, timeout: 100 }">提交</button>
          <button id="off-btn" v-idempotent="false" @click="noopClicks += 1">关闭拦截</button>
        </div>
      `,
    });

    wrapper = mount(Comp);
    const btn = wrapper.find('#idem-btn');

    // 发起第 1 次请求并触发 100ms 超时解锁
    await btn.trigger('click');
    expect(handler).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(110);

    // 发起第 2 次请求（仍在飞行中）
    await btn.trigger('click');
    expect(handler).toHaveBeenCalledTimes(2);
    expect(btn.attributes('aria-disabled')).toBe('true');

    // 第 1 次迟到 Promise resolve，绝不能解开第 2 次请求的锁
    resolveFirst();
    await Promise.resolve();
    await nextTick();
    expect(btn.attributes('aria-disabled')).toBe('true');
    await btn.trigger('click');
    expect(handler).toHaveBeenCalledTimes(2);

    // 第 2 次 resolve 后正常解锁
    resolveSecond();
    await Promise.resolve();
    await nextTick();
    expect(btn.attributes('aria-disabled')).toBeUndefined();

    // v-idempotent="false" 允许连击
    const offBtn = wrapper.find('#off-btn');
    await offBtn.trigger('click');
    await offBtn.trigger('click');
    expect((wrapper.vm as unknown as { noopClicks: number }).noopClicks).toBe(2);
  });

  it('9. v-copy 静默失败不弹 Toast、Getter 抛错触发 onError、writeClipboard 保留 cause 链', async () => {
    const errorToastSpy = vi
      .spyOn(ElMessage, 'error')
      .mockImplementation(() => ({ close: () => {} }) as never);
    const onError = vi.fn();

    const Comp = defineComponent({
      directives: { copy: vCopy },
      setup() {
        return {
          opts: {
            value: () => {
              throw new Error('getter-boom');
            },
            message: false as const,
            onError,
          },
        };
      },
      template: `<button id="copy-btn" v-copy="opts">复制</button>`,
    });

    wrapper = mount(Comp);
    await wrapper.find('#copy-btn').trigger('click');
    await nextTick();

    expect(errorToastSpy).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect((onError.mock.calls[0]?.[0] as Error).message).toBe('getter-boom');

    // writeClipboard 同时失败时保留原 fallback message 与 clipboardError cause
    const primaryErr = new Error('PrimaryClipboardDenied');
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: vi.fn().mockRejectedValue(primaryErr),
      },
    });
    const origExec = document.execCommand;
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: undefined,
    });
    try {
      await expect(writeClipboard('hello')).rejects.toMatchObject({
        message: 'execCommand copy unavailable',
        cause: primaryErr,
      });
    } finally {
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        value: origExec,
      });
    }
  });

  it('10. v-skeleton 同步维护 aria-busy 并在 radius 动态移除时还原原始 borderRadius', async () => {
    const loading = ref(true);
    const radius = ref<string | undefined>('16px');
    const Comp = defineComponent({
      directives: { skeleton: vSkeleton },
      setup() {
        return { loading, radius };
      },
      template: `<div id="sk-box" style="border-radius: 4px" v-skeleton="{ loading, radius }">内容</div>`,
    });

    wrapper = mount(Comp);
    const el = wrapper.find('#sk-box').element as HTMLElement;
    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(el.style.borderRadius).toBe('16px');

    radius.value = undefined;
    await nextTick();
    expect(el.style.borderRadius).toBe('4px');

    loading.value = false;
    await nextTick();
    expect(el.getAttribute('aria-busy')).toBeNull();
  });

  it('11. AtengLoadingBar 具备 ARIA 进度条属性、防御非法步长与未启动 finish，AtengLoading 同步 aria-busy', async () => {
    AtengLoadingBar.config({ minStep: 20, maxStep: 5 }); // minStep > maxStep 应被归一化不报错
    AtengLoadingBar.finish(); // 未激活态 finish 不应污染后续 start
    AtengLoadingBar.start();

    const bar = document.querySelector<HTMLElement>('.at-loading-bar');
    expect(bar?.getAttribute('role')).toBe('progressbar');
    expect(bar?.getAttribute('aria-valuemin')).toBe('0');
    expect(bar?.getAttribute('aria-valuemax')).toBe('100');
    expect(Number(bar?.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    const beforeEachFns: Array<() => void> = [];
    const afterEachFns: Array<() => void> = [];
    // 校验 router.onError 可选时安装与卸载均安全（不抛异常）
    const uninstall = installLoadingBar({
      beforeEach(cb) {
        beforeEachFns.push(cb as () => void);
        return () => {};
      },
      afterEach(cb) {
        afterEachFns.push(cb as () => void);
        return () => {};
      },
      onError() {
        return () => {};
      },
    });
    uninstall();
    expect(bar?.getAttribute('aria-hidden')).toBe('true');

    wrapper = mount(AtengLoading, {
      props: { loading: true, mode: 'dots', delay: 0, text: '加载中' },
      slots: { default: '<p>content</p>' },
    });
    await nextTick();
    expect(wrapper.find('.at-loading-container').attributes('aria-busy')).toBe('true');
    expect(wrapper.find('.at-loading-overlay').attributes('role')).toBe('status');
  });

  it('12. initTheme 与 setThemeColor / resetThemeColor 完整同步暗黑提亮辅色、colorScheme 与 Fail-Fast', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.appendChild(container);

    const manager = initTheme({
      target: container,
      defaultMode: 'dark',
      themeColor: '#4f46e5',
      listenSystemPreference: false,
    });

    expect(container.style.colorScheme).toBe('dark');
    expect(container.dataset.themeMode).toBe('dark');
    expect(container.style.getPropertyValue('--at-color-primary-accent')).toMatch(
      /^#[0-9a-f]{6}$/i,
    );
    expect(container.style.getPropertyValue('--at-btn-primary-dark-bg')).toMatch(/^#[0-9a-f]{6}$/i);

    // 非法色值不污染已有主色
    expect(manager.setColor('invalid-hex')).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    expect(container.style.getPropertyValue('--el-color-primary')).toBe('#4f46e5');

    // 非法模式触发 Fail-Fast RangeError
    expect(() => manager.setMode('sepia' as 'light')).toThrow(RangeError);

    // cleanup 清理残留过渡锁类名
    manager.setMode('light');
    expect(container.classList.contains('is-theme-switching')).toBe(true);
    manager.cleanup();
    expect(container.classList.contains('is-theme-switching')).toBe(false);

    // resetThemeColor 对称清理全部内联主色变量
    setThemeColor('#0d9488', { target: container, isDark: true });
    expect(container.style.getPropertyValue('--el-color-primary')).toBe('#0d9488');
    resetThemeColor(container);
    expect(container.style.getPropertyValue('--el-color-primary')).toBe('');
    expect(container.style.getPropertyValue('--at-color-primary-accent')).toBe('');
  });

  it('13. AtengCaptcha 阻塞异步 beforeSend 期间重入点击并在卸载后中止启动倒计时', async () => {
    let resolveBefore!: (ok: boolean) => void;
    const beforeSend = vi.fn(
      () =>
        new Promise<boolean>(resolve => {
          resolveBefore = resolve;
        }),
    );
    const send = vi.fn().mockResolvedValue(undefined);

    wrapper = mount(AtengCaptcha, {
      props: { beforeSend, send, seconds: 60 },
    });
    const vm = wrapper.vm as unknown as { start: () => Promise<boolean> };

    const p1 = vm.start();
    const p2 = vm.start(); // 重入应被立即拦截
    expect(await p2).toBe(false);
    expect(beforeSend).toHaveBeenCalledTimes(1);

    // 卸载后再 resolve，不应调用 send 或开启定时器
    wrapper.unmount();
    wrapper = null;
    resolveBefore(true);
    expect(await p1).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('14. AtengCard 与 AtengAnchor 卸载时清理未决定时器', async () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');

    wrapper = mount(AtengCard, { props: { title: '测试卡片', showRefresh: true } });
    await wrapper.find('.at-card__refresh-btn').trigger('click');
    wrapper.unmount();
    wrapper = null;
    expect(clearTimeoutSpy).toHaveBeenCalled();

    const target = document.createElement('div');
    target.id = 'sec-1';
    document.body.appendChild(target);
    clearTimeoutSpy.mockClear();

    wrapper = mount(AtengAnchor, {
      props: { items: [{ key: 's1', href: '#sec-1', title: '章节一' }] },
    });
    (wrapper.vm as unknown as { scrollTo: (href: string) => void }).scrollTo('#sec-1');
    wrapper.unmount();
    wrapper = null;
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('15. AtengStatistic 安全防御 Infinity 并尊重 prefers-reduced-motion: reduce', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: true,
        media: '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );

    wrapper = mount(AtengStatistic, {
      props: { value: Number.POSITIVE_INFINITY, duration: 1500 },
    });
    await nextTick();
    expect(wrapper.find('.at-statistic__number').text()).toBe('0');

    await wrapper.setProps({ value: 12345 });
    await nextTick();
    expect(wrapper.find('.at-statistic__number').text()).toBe('12,345');
  });

  it('16. AtengStreamText 支持运行时动态挂载 stream 对象并感知完成事件', async () => {
    const streamText = ref('Hello');
    const isFinished = ref(false);

    wrapper = mount(AtengStreamText, {
      props: { speed: 0, text: '' },
    });
    await nextTick();

    await wrapper.setProps({
      stream: { text: streamText, isFinished },
    });
    await nextTick();
    expect(wrapper.find('.at-stream-text__body').text()).toBe('Hello');

    isFinished.value = true;
    await nextTick();
    expect(wrapper.emitted('finished')).toBeTruthy();
  });

  it('17. 样式构建产物门禁：theme-pro 守卫 :not(.is-plain) 与暗黑遮罩，index.css 无 !important 骨架规则', () => {
    const themeCss = readFileSync(resolve(__dirname, '../dist/theme-pro.css'), 'utf-8');
    const baseCss = readFileSync(resolve(__dirname, '../dist/index.css'), 'utf-8');

    expect(themeCss).toContain(':not(.is-plain)');
    expect(themeCss).toContain('--el-mask-color:');
    expect(themeCss).toContain('--at-color-primary-accent:');
    expect(baseCss).toContain('.at-skeleton-active.at-skeleton-active');
    expect(baseCss).not.toContain('position:relative!important');
  });
});
