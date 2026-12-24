/**
 * @atengk/print-vue 安全净化、排版精度与生命周期加固回归测试。
 *
 * 覆盖 XSS/CSS 逃逸净化、人民币大写进位修复、纸张非法尺寸防御、原型链危险键过滤、
 * tfoot 跨页保留、select 克隆同步、定时器清理、ResizeObserver 重算与指令热更新。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, nextTick } from 'vue';
import {
  escapeHtml,
  isSafeUrl,
  sanitizeStyleText,
  sanitizePrintHtml,
  StyleHarvester,
  digitUppercase,
  resolvePaperDimensions,
  PrinterManager,
  PaginationEngine,
  BrowserIframeDriver,
  LodopDriver,
  AtengPrintSheet,
  AtengPrintSeal,
  AtengPrintCalibrator,
  vPrint,
} from '../src';

describe('print-vue 安全净化与防御回归', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('escapeHtml 与 sanitizeStyleText 拦截标签与闭合逃逸', () => {
    expect(escapeHtml(`<img src="x" onerror='alert(1)'>&`)).toBe(
      '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;',
    );
    expect(sanitizeStyleText('body { color: red; } </style><script>alert(1)</script>')).toContain(
      '<\\/style',
    );
    expect(sanitizeStyleText('body { color: red; } </style>')).not.toMatch(/<\/style/i);
  });

  it('isSafeUrl 拦截危险协议并放行合法协议与 data:image', () => {
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl(' \nJava\tScript:alert(1)')).toBe(false);
    expect(isSafeUrl('vbscript:msgbox(1)')).toBe(false);
    expect(isSafeUrl('data:text/html,<script>alert(1)</script>', true)).toBe(false);
    expect(isSafeUrl('data:image/png;base64,AAAA', false)).toBe(false);
    expect(isSafeUrl('data:image/png;base64,AAAA', true)).toBe(true);
    expect(isSafeUrl('https://example.com/a.css')).toBe(true);
    expect(isSafeUrl('blob:https://example.com/123')).toBe(true);
    expect(isSafeUrl('/static/seal.png')).toBe(true);
  });

  it('sanitizePrintHtml 剔除危险标签、事件属性与非法 URL', () => {
    const clean = sanitizePrintHtml(
      `<div><script>window.pwn=1</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)" onclick="alert(2)">链接</a><img src="data:image/png;base64,AA" onerror="x()" alt="图"></div>`,
    );
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('data:image/png;base64,AA');
  });

  it('StyleHarvester 对 extraCss 的外链属性与内联闭合标签执行转义', () => {
    const output = StyleHarvester.harvest({
      purgeBrowserHeaders: false,
      extraCss: [
        'https://example.com/a.css" onload="alert(1)',
        '.sheet { color: #000; } </style><script>alert(1)</script>',
        'javascript:alert(1)',
      ],
    });
    expect(output).toContain('&quot;');
    expect(output).not.toContain('" onload="');
    expect(output).toContain('<\\/style');
    expect(output).not.toContain('javascript:');
  });

  it('digitUppercase 按分统一四舍五入修复进位并防御非法值', () => {
    expect(digitUppercase(12.999)).toBe('壹拾叁元整');
    expect(digitUppercase(0)).toBe('零元整');
    expect(digitUppercase(-10.05)).toBe('负壹拾元零伍分');
    expect(digitUppercase(Number.POSITIVE_INFINITY)).toBe('零元整');
    expect(digitUppercase('not-a-number')).toBe('零元整');
  });

  it('resolvePaperDimensions 忽略非法或非正数自定义宽高', () => {
    const dim = resolvePaperDimensions('a4', Number.NaN, -12, 'portrait');
    expect(dim.widthMm).toBe(210);
    expect(dim.heightMm).toBe(297);

    const dimInf = resolvePaperDimensions('a5', Number.POSITIVE_INFINITY, '0mm', 'portrait');
    expect(dimInf.widthMm).toBe(148);
    expect(dimInf.heightMm).toBe(210);
  });

  it('PrinterManager 拦截原型链危险键与非对象数组输入', () => {
    const storageKey = 'test_print_channels_safe';
    const mgr = new PrinterManager(undefined, storageKey);
    mgr.bindChannel('__proto__', 'EvilPrinter');
    mgr.bindChannel('constructor', 'EvilPrinter');
    mgr.bindChannel('invoice', 'HP LaserJet');
    expect(mgr.getChannelPrinter('__proto__')).toBeUndefined();
    expect(mgr.getChannelPrinter('constructor')).toBeUndefined();
    expect(mgr.getChannelPrinter('invoice')).toBe('HP LaserJet');

    mgr.setAllChannelBindings(['not-a-record'] as unknown as Record<string, string>);
    expect(mgr.getAllChannelBindings()).toEqual({});

    localStorage.setItem(
      storageKey,
      '{"__proto__":"bad","prototype":"bad","receipt":"EPSON TM-T88"}',
    );
    const loaded = mgr.loadPreferences();
    expect(Object.keys(loaded)).toEqual(['receipt']);
    expect(loaded.receipt).toBe('EPSON TM-T88');
  });

  it('PaginationEngine 将表格 tfoot 仅克隆保留在表格最后所在页', () => {
    const container = document.createElement('div');
    const table = document.createElement('table');
    table.innerHTML = `
      <thead data-height="30"><tr><th>项目</th></tr></thead>
      <tbody>
        <tr data-height="60"><td>行 1</td></tr>
        <tr data-height="60"><td>行 2</td></tr>
        <tr data-height="60"><td>行 3</td></tr>
      </tbody>
      <tfoot data-height="30"><tr><td>表尾合计</td></tr></tfoot>
    `;
    container.appendChild(table);

    const result = PaginationEngine.paginate(container, {
      pageHeight: 150,
    });

    expect(result.totalPages).toBe(2);
    expect(result.pages[0]?.elements[0]?.querySelector('tfoot')).toBeNull();
    expect(result.pages[1]?.elements[0]?.querySelector('tfoot')?.textContent).toContain('表尾合计');
  });

  it('BrowserIframeDriver 转义 taskName、净化 HTML 字符串并同步 select 选中态', async () => {
    const driver = new BrowserIframeDriver();
    const writtenHtml: string[] = [];
    const originalCreateElement = document.createElement.bind(document);

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === 'iframe') {
        const fakeDoc = {
          open: vi.fn(),
          write: vi.fn((html: string) => {
            writtenHtml.push(html);
          }),
          close: vi.fn(),
          querySelectorAll: () => [],
          fonts: { ready: Promise.resolve() },
        };
        const fakeWin = {
          document: fakeDoc,
          focus: vi.fn(),
          print: vi.fn(() => {
            if (fakeWin.onafterprint) {
              fakeWin.onafterprint();
            }
          }),
          onafterprint: null as (() => void) | null,
        };
        Object.defineProperty(el, 'contentDocument', { value: fakeDoc });
        Object.defineProperty(el, 'contentWindow', { value: fakeWin });
      }
      return el;
    });

    const host = document.createElement('div');
    host.innerHTML = `<select><option value="a">A</option><option value="b">B</option></select>`;
    const select = host.querySelector('select') as HTMLSelectElement;
    select.value = 'b';
    document.body.appendChild(host);

    await driver.print(host, { taskName: '<script>title</script>' });
    const firstHtml = writtenHtml[0] ?? '';
    expect(firstHtml).toContain('&lt;script&gt;title&lt;/script&gt;');
    expect(firstHtml).toMatch(/value="b"[^>]*selected="selected"/);

    await driver.print('<div><script>bad()</script><span>安全正文</span></div>');
    const secondHtml = writtenHtml[1] ?? '';
    expect(secondHtml).not.toContain('<script>bad()</script>');
    expect(secondHtml).toContain('安全正文');
  });

  it('BrowserIframeDriver 在 win.print 抛错时不吞咽异常并清理 iframe', async () => {
    const driver = new BrowserIframeDriver();
    const onSuccess = vi.fn();
    const onError = vi.fn();
    const originalCreateElement = document.createElement.bind(document);

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === 'iframe') {
        const fakeDoc = {
          open: vi.fn(),
          write: vi.fn(),
          close: vi.fn(),
          querySelectorAll: () => [],
          fonts: { ready: Promise.resolve() },
        };
        const fakeWin = {
          document: fakeDoc,
          focus: vi.fn(),
          print: vi.fn(() => {
            throw new Error('printer crashed');
          }),
          onafterprint: null as (() => void) | null,
        };
        Object.defineProperty(el, 'contentDocument', { value: fakeDoc });
        Object.defineProperty(el, 'contentWindow', { value: fakeWin });
      }
      return el;
    });

    await expect(driver.print('<div>故障单据</div>', { onSuccess, onError })).rejects.toThrow(
      '执行原生 window.print 遇到异常',
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('iframe[data-ateng-print-iframe]').length).toBe(0);
  });

  it('LodopDriver 探测失败分支在 finally 中确定性清理超时定时器', async () => {
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const driver = new LodopDriver({ ports: [8000, 18000], timeoutMs: 200 });
    const available = await driver.isAvailable();

    expect(available).toBe(false);
    expect(clearSpy).toHaveBeenCalledTimes(2);
  });

  it('AtengPrintSheet 在 ResizeObserver 由 0 宽度恢复正宽度时重算分页并在卸载后清理', async () => {
    vi.useFakeTimers();
    let roCallback: ResizeObserverCallback | null = null;
    const disconnectSpy = vi.fn();

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {
        disconnectSpy();
      }
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    const wrapper = mount(AtengPrintSheet, {
      props: { autoPaginate: true, preset: 'a4' },
      slots: {
        default: '<div data-height="900">段落1</div><div data-height="900">段落2</div>',
      },
    });

    await nextTick();
    expect(roCallback).not.toBeNull();

    const trigger = roCallback as unknown as ResizeObserverCallback;
    trigger(
      [{ contentRect: { width: 800 } } as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
    vi.advanceTimersByTime(32);
    await nextTick();

    const vm = wrapper.vm as unknown as { totalPages: number };
    expect(vm.totalPages).toBe(2);

    await wrapper.setProps({ autoPaginate: false });
    await nextTick();
    expect(disconnectSpy).toHaveBeenCalled();

    wrapper.unmount();
  });

  it('AtengPrintSeal 过滤危险图片协议并为多实例生成唯一 path id', () => {
    const dangerousWrapper = mount(AtengPrintSeal, {
      props: {
        type: 'image',
        src: 'javascript:alert(1)',
      },
    });
    expect(dangerousWrapper.find('img').exists()).toBe(false);
    expect(dangerousWrapper.find('svg').exists()).toBe(true);
    dangerousWrapper.unmount();

    const Pair = defineComponent({
      components: { AtengPrintSeal },
      template: '<div><AtengPrintSeal class="a" /><AtengPrintSeal class="b" /></div>',
    });
    const pairWrapper = mount(Pair);
    const idA = pairWrapper.find('.a path').attributes('id');
    const idB = pairWrapper.find('.b path').attributes('id');
    expect(idA).toBeTruthy();
    expect(idB).toBeTruthy();
    expect(idA).not.toBe(idB);
    pairWrapper.unmount();
  });

  it('vPrint 支持 updated 动态更新参数并在 unmounted 清理挂载属性', async () => {
    const Comp = defineComponent({
      directives: { print: vPrint },
      props: { target: { type: String, required: true } },
      template: `<button v-print="target">打印</button>`,
    });

    const wrapper = mount(Comp, { props: { target: '#first' } });
    const btn = wrapper.find('button').element as HTMLElement & {
      __atengPrintValue__?: unknown;
      __atengPrintHandler__?: unknown;
    };
    expect(btn.__atengPrintValue__).toBe('#first');

    await wrapper.setProps({ target: '#second' });
    expect(btn.__atengPrintValue__).toBe('#second');

    wrapper.unmount();
    expect(btn.__atengPrintValue__).toBeUndefined();
    expect(btn.__atengPrintHandler__).toBeUndefined();
  });

  it('AtengPrintCalibrator 从 localStorage 恢复偏移时钳制超界值并忽略 NaN', () => {
    localStorage.setItem(
      'ateng_print_calibration_test-printer',
      JSON.stringify({ offsetX: 99, offsetY: -45 }),
    );
    const wrapper = mount(AtengPrintCalibrator, {
      props: {
        printerName: 'test-printer',
        min: -20,
        max: 20,
        autoSave: false,
      },
    });

    const vm = wrapper.vm as unknown as { getOffsets: () => { offsetX: number; offsetY: number } };
    expect(vm.getOffsets()).toEqual({ offsetX: 20, offsetY: -20 });
    wrapper.unmount();

    localStorage.setItem(
      'ateng_print_calibration_nan-printer',
      JSON.stringify({ offsetX: 'bad', offsetY: null }),
    );
    const nanWrapper = mount(AtengPrintCalibrator, {
      props: {
        printerName: 'nan-printer',
        offsetX: 1,
        offsetY: 2,
        autoSave: false,
      },
    });
    const nanVm = nanWrapper.vm as unknown as {
      getOffsets: () => { offsetX: number; offsetY: number };
    };
    expect(nanVm.getOffsets()).toEqual({ offsetX: 1, offsetY: 2 });
    nanWrapper.unmount();
  });
});
