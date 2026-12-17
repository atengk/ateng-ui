/**
 * usePrint 按需动态导入、懒实例化、加载失败降级与子路径导出契约测试。
 *
 * @author Ateng
 * @since 2026-12-16
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { PrintException } from '../src/errors/PrintException';

describe('usePrint 驱动按需动态导入与子路径拆包测试', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.resetModules();
  });

  afterEach(() => {
    vi.doUnmock('../src/drivers/PdfExportDriver');
    vi.doUnmock('../src/drivers/LodopDriver');
    vi.doUnmock('jspdf');
    vi.doUnmock('html2canvas');
    vi.restoreAllMocks();
  });

  it('仅调用 browser 打印时不触发 PdfExportDriver 与 LodopDriver 动态导入', async () => {
    const pdfFactorySpy = vi.fn();
    const lodopFactorySpy = vi.fn();

    vi.doMock('../src/drivers/PdfExportDriver', () => {
      pdfFactorySpy();
      return { PdfExportDriver: vi.fn() };
    });
    vi.doMock('../src/drivers/LodopDriver', () => {
      lodopFactorySpy();
      return { LodopDriver: vi.fn() };
    });

    const { usePrint } = await import('../src/composables/usePrint');
    const { print, getDriver } = usePrint();

    expect(getDriver('browser')).toBeDefined();
    expect(getDriver('pdf')).toBeUndefined();
    expect(getDriver('lodop')).toBeUndefined();

    window.print = vi.fn();
    await print('<div>轻量浏览器打印</div>', { driver: 'browser' });

    expect(pdfFactorySpy).not.toHaveBeenCalled();
    expect(lodopFactorySpy).not.toHaveBeenCalled();
    expect(getDriver('pdf')).toBeUndefined();
    expect(getDriver('lodop')).toBeUndefined();
  });

  it('按需调用 exportPdf 与 print({ driver: "lodop" }) 时才动态导入并缓存驱动实例', async () => {
    const mockExportPdf = vi.fn().mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }));
    const mockLodopPrint = vi.fn().mockResolvedValue(undefined);
    const pdfCtorSpy = vi.fn().mockImplementation(() => ({
      name: 'pdf',
      isAvailable: async () => true,
      print: vi.fn().mockResolvedValue(undefined),
      exportPdf: mockExportPdf,
    }));
    const lodopCtorSpy = vi.fn().mockImplementation(() => ({
      name: 'lodop',
      isAvailable: async () => true,
      print: mockLodopPrint,
    }));

    vi.doMock('../src/drivers/PdfExportDriver', () => ({
      PdfExportDriver: pdfCtorSpy,
    }));
    vi.doMock('../src/drivers/LodopDriver', () => ({
      LodopDriver: lodopCtorSpy,
    }));

    const { usePrint } = await import('../src/composables/usePrint');
    const { exportPdf, print, getDriver } = usePrint();

    const blob = await exportPdf('<div>PDF 内容</div>', { download: false });
    expect(blob).toBeInstanceOf(Blob);
    expect(pdfCtorSpy).toHaveBeenCalledTimes(1);
    expect(mockExportPdf).toHaveBeenCalledTimes(1);
    expect(getDriver('pdf')).toBeDefined();

    // 复用缓存实例，不重复实例化
    await exportPdf('<div>PDF 二次导出</div>', { download: false });
    expect(pdfCtorSpy).toHaveBeenCalledTimes(1);
    expect(mockExportPdf).toHaveBeenCalledTimes(2);

    await print('<div>Lodop 静默打印</div>', { driver: 'lodop' });
    expect(lodopCtorSpy).toHaveBeenCalledWith({ fallbackToBrowser: true });
    expect(mockLodopPrint).toHaveBeenCalledTimes(1);
    expect(getDriver('lodop')).toBeDefined();
  });

  it('动态加载驱动失败且开启 fallbackToBrowser 时平滑降级至 browser 驱动', async () => {
    vi.doMock('../src/drivers/PdfExportDriver', () => {
      throw new Error('Failed to fetch dynamic pdf chunk');
    });

    const { usePrint } = await import('../src/composables/usePrint');
    const { print } = usePrint();
    const onFallback = vi.fn();
    const onSuccess = vi.fn();
    window.print = vi.fn();

    await print('<div>PDF 失败降级浏览器打印</div>', {
      driver: 'pdf',
      fallbackToBrowser: true,
      onFallback,
      onSuccess,
    });

    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('动态加载驱动失败且未开启 fallbackToBrowser 时抛出 DRIVER_UNAVAILABLE', async () => {
    vi.doMock('../src/drivers/LodopDriver', () => {
      throw new Error('Failed to fetch dynamic lodop chunk');
    });

    const { usePrint } = await import('../src/composables/usePrint');
    const { PrintErrorCode, PrintException: ReloadedPrintException } =
      await import('../src/errors/PrintException');
    const { print, error } = usePrint();

    let capturedError: unknown;
    try {
      await print('<div>Lodop 加载失败</div>', {
        driver: 'lodop',
        fallbackToBrowser: false,
      });
    } catch (err) {
      capturedError = err;
    }

    expect(capturedError).toBeInstanceOf(ReloadedPrintException);
    expect((capturedError as PrintException).code).toBe(PrintErrorCode.DRIVER_UNAVAILABLE);
    expect(error.value?.code).toBe(PrintErrorCode.DRIVER_UNAVAILABLE);
  });

  it('子路径入口 ./pdf 与 ./lodop 正确导出对应驱动与工具且根入口向后兼容', async () => {
    const pdfEntry = await import('../src/pdf');
    const lodopEntry = await import('../src/lodop');
    const rootEntry = await import('../src/index');

    expect(pdfEntry.PdfExportDriver).toBeDefined();
    expect(lodopEntry.LodopDriver).toBeDefined();
    expect(lodopEntry.useLodop).toBeDefined();
    expect(lodopEntry.PrinterManager).toBeDefined();

    // 根入口向后兼容
    expect(rootEntry.PdfExportDriver).toBe(pdfEntry.PdfExportDriver);
    expect(rootEntry.LodopDriver).toBe(lodopEntry.LodopDriver);
    expect(rootEntry.usePrint).toBeDefined();
    expect(rootEntry.AtengPrintSheet).toBeDefined();
  });
});
