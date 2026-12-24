/**
 * @atengk/spreadsheet-vue 安全防线、主题同步、导出清洗与无障碍弹窗回归测试。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { SPREADSHEET_VUE_VERSION } from '../src/index';
import { SpreadsheetExporter } from '../src/exporters/spreadsheet-exporter';
import { SheetDataMapper } from '../src/mappers/sheet-data-mapper';
import { useSpreadsheetThemeSync } from '../src/composables/use-spreadsheet-theme-sync';
import AtengSpreadsheet from '../src/components/AtengSpreadsheet.vue';
import AtengSpreadsheetModal from '../src/components/AtengSpreadsheetModal.vue';

describe('spreadsheet-vue 安全与回归防线', () => {
  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('版本常量与 package.json 对齐为 1.2.0', () => {
    expect(SPREADSHEET_VUE_VERSION).toBe('1.2.0');
  });

  it('SpreadsheetExporter 清洗危险文件名字符并跳过负整数或非法行键', () => {
    expect(SpreadsheetExporter.sanitizeFilename('../report:2026*\u0007', 'fallback', '.csv')).toBe(
      'report-2026.csv',
    );
    expect(SpreadsheetExporter.sanitizeFilename('   ', 'fallback', '.json')).toBe('fallback.json');

    const csv = SpreadsheetExporter.matrixToCsv({
      [-1]: { 0: { v: 'bad' } },
      0: { 0: { v: 'ok' }, 1: { v: 'value' } },
      1: { [-2]: { v: 'skip' }, 0: { v: 'row1' }, 1: { v: 42 } },
    });
    expect(csv).toBe('\uFEFFok,value\r\nrow1,42');
  });

  it('SheetDataMapper 默认表头不硬编码浅色背景以兼容暗黑模式反白文字', () => {
    const { cellData } = SheetDataMapper.recordsToMatrix([{ name: 'Alice' }]);
    const style = cellData[0][0].s as Record<string, unknown>;
    expect(style.bold).toBe(true);
    expect(style.backgroundColor).toBeUndefined();
  });

  it('useSpreadsheetThemeSync 在系统暗黑偏好下尊重宿主显式 light 声明', () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('dark'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    try {
      document.documentElement.style.colorScheme = 'light';
      const { currentResolvedTheme, destroy } = useSpreadsheetThemeSync('auto');
      expect(currentResolvedTheme.value).toBe('light');
      destroy();

      document.documentElement.style.colorScheme = '';
      document.documentElement.classList.add('light');
      const sync2 = useSpreadsheetThemeSync('auto');
      expect(sync2.currentResolvedTheme.value).toBe('light');
      sync2.destroy();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });

  it('AtengSpreadsheet 按 mode 自动推导工具栏/公式栏/底栏默认类名', () => {
    const compact = mount(AtengSpreadsheet, { props: { mode: 'compact' } });
    expect(compact.classes()).toContain('at-spreadsheet--compact');
    expect(compact.classes()).toContain('at-spreadsheet--hide-sheetbar');
    expect(compact.classes()).not.toContain('at-spreadsheet--hide-formulabar');
    compact.unmount();

    const ro = mount(AtengSpreadsheet, { props: { mode: 'readonly' } });
    expect(ro.classes()).toContain('at-spreadsheet--readonly');
    expect(ro.classes()).toContain('at-spreadsheet--compact');
    expect(ro.classes()).toContain('at-spreadsheet--hide-formulabar');
    expect(ro.classes()).not.toContain('at-spreadsheet--hide-sheetbar');
    ro.unmount();
  });

  it('AtengSpreadsheetModal 在多独立实例下生成唯一 aria-labelledby 并支持 closeOnClickModal/closeOnPressEscape 控制', async () => {
    const w1 = mount(AtengSpreadsheetModal, {
      props: { visible: true, title: '弹窗一' },
    });
    const w2 = mount(AtengSpreadsheetModal, {
      props: {
        visible: true,
        title: '弹窗二',
        closeOnClickModal: false,
        closeOnPressEscape: false,
      },
    });
    await nextTick();

    const dialogs = document.body.querySelectorAll('.at-spreadsheet-modal-mask[role="dialog"]');
    expect(dialogs.length).toBe(2);
    const id1 = dialogs[0].getAttribute('aria-labelledby');
    const id2 = dialogs[1].getAttribute('aria-labelledby');
    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);

    (dialogs[1] as HTMLElement).click();
    expect(w2.emitted('update:visible')).toBeUndefined();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(w1.emitted('update:visible')?.[0]).toEqual([false]);
    expect(w2.emitted('update:visible')).toBeUndefined();

    w1.unmount();
    w2.unmount();
  });
});
