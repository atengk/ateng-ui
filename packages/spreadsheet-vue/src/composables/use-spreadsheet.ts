/**
 * 纯无状态电子表格无头状态机 (useSpreadsheet)。
 *
 * 遵循 ADR-0002、ADR-0013、ADR-0035 与 ADR-0049 规范，以非响应式/浅引用持有 Univer 底层实例，
 * 100% 杜绝 Vue 深度 Proxy 代理导致性能崩溃，暴露完备对称命令式 API 与只读状态度量。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import {
  ref,
  readonly,
  onMounted,
  onBeforeUnmount,
  getCurrentScope,
  onScopeDispose,
  getCurrentInstance,
  type Ref,
} from 'vue';
import {
  createUniver,
  LocaleType,
  mergeLocales,
  defaultTheme,
  type Univer,
  type FUniver,
  type IWorkbookData,
} from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import UniverPresetSheetsCoreZhCN from '@univerjs/preset-sheets-core/locales/zh-CN';
import UniverPresetSheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US';
import type {
  UseSpreadsheetOptions,
  UseSpreadsheetReturn,
  SpreadsheetSnapshot,
  SpreadsheetRecord,
  SpreadsheetColumn,
  SpreadsheetRange,
  SpreadsheetLocale,
} from '../types';
import { SpreadsheetResizeGuard } from '../guards/spreadsheet-resize-guard';
import { SheetDataMapper } from '../mappers/sheet-data-mapper';
import { SpreadsheetExporter } from '../exporters/spreadsheet-exporter';
import { ExcelExchangeManager } from '../spi/excel-exchange-spi';

type FWorkbook = ReturnType<FUniver['createWorkbook']>;

export function useSpreadsheet(options: UseSpreadsheetOptions = {}): UseSpreadsheetReturn {
  const containerRef = ref<HTMLElement | null>(options.container ?? null);
  const ready = ref(false);
  const loading = ref(false);
  const activeSheetId = ref<string | null>(null);
  const sheetList = ref<Array<{ id: string; name: string }>>([]);
  const selection = ref<SpreadsheetRange | null>(null);
  const isDirty = ref(false);

  // 原始闭包实例持有，严禁包装入 Vue ref / reactive
  let univerInstance: Univer | null = null;
  let univerAPIInstance: FUniver | null = null;
  let activeWorkbook: FWorkbook | null = null;
  let resizeGuard: SpreadsheetResizeGuard | null = null;
  let eventDisposables: Array<{ dispose: () => void }> = [];
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let isApplyingReadOnly = false;

  let currentRecords: SpreadsheetRecord[] = options.data ? [...options.data] : [];
  let currentColumns: SpreadsheetColumn[] = options.columns ? [...options.columns] : [];
  let currentReadOnly = options.readOnly ?? options.mode === 'readonly';
  const currentMode = options.mode ?? 'full';
  const resolvedShowToolbar = options.showToolbar ?? currentMode === 'full';
  const resolvedShowFormulaBar = options.showFormulaBar ?? currentMode !== 'readonly';
  const resolvedShowSheetBar = options.showSheetBar ?? currentMode !== 'compact';
  const debounceWait = options.debounceWait ?? 200;

  /**
   * 向当前活动工作簿真实施加/解除只读锁。
   */
  const applyReadOnly = (readOnly: boolean): void => {
    currentReadOnly = readOnly;
    if (!activeWorkbook) return;
    isApplyingReadOnly = true;
    try {
      const editableTarget = activeWorkbook as unknown as {
        setEditable?: (value: boolean) => unknown;
      };
      if (typeof editableTarget.setEditable === 'function') {
        editableTarget.setEditable(!readOnly);
      }
    } catch {
      // 容错兜底（只读拦截仍由 BeforeSheetEditStart 双保险守护）
    } finally {
      isApplyingReadOnly = false;
    }
  };

  /**
   * 映射为 Univer 原生 LocaleType 枚举。
   */
  const resolveLocaleType = (locale?: SpreadsheetLocale): LocaleType => {
    if (locale === 'en-US') return LocaleType.EN_US;
    return LocaleType.ZH_CN;
  };

  /**
   * 调度防抖触发数据变更与快照变更回调。
   */
  const scheduleEmitChange = (): void => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      if (!univerAPIInstance) return;

      const latestSnapshot = getSnapshot();
      if (latestSnapshot) {
        options.onSnapshotChange?.(latestSnapshot);
      }

      const latestRecords = getData();
      options.onDataChange?.(latestRecords);
    }, debounceWait);
  };

  /**
   * 初始化 Univer 实例与工作簿。
   */
  const init = (targetEl?: HTMLElement | null): void => {
    const el = targetEl ?? containerRef.value;
    if (!el || univerInstance) return;

    try {
      loading.value = true;
      const localeType = resolveLocaleType(options.locale);

      const { univer, univerAPI } = createUniver({
        locale: localeType,
        locales: {
          [LocaleType.ZH_CN]: mergeLocales(UniverPresetSheetsCoreZhCN),
          [LocaleType.EN_US]: mergeLocales(UniverPresetSheetsCoreEnUS),
        },
        presets: [
          UniverSheetsCorePreset({
            container: el,
            header: resolvedShowToolbar,
            toolbar: resolvedShowToolbar,
            formulaBar: resolvedShowFormulaBar,
            footer: resolvedShowSheetBar ? undefined : false,
            workerURL: typeof options.worker === 'string' ? options.worker : undefined,
          }),
        ],
      });

      univerInstance = univer;
      univerAPIInstance = univerAPI;

      // 初始化工作簿实例（优先使用 snapshot，其次由 records 生成）
      let initialSnapshot = options.snapshot;
      if (!initialSnapshot && currentRecords.length > 0) {
        initialSnapshot = SheetDataMapper.recordsToSnapshot(
          currentRecords,
          currentColumns.length > 0 ? currentColumns : undefined,
        );
      }

      activeWorkbook = univerAPI.createWorkbook(
        (initialSnapshot as unknown as Partial<IWorkbookData>) ?? {},
      );

      // 立即施加初始只读状态（避免 readonly 模式仍可编辑）
      applyReadOnly(currentReadOnly);

      // 提取工作表列表与当前激活表
      syncSheetInfo();

      // 注册精准 Facade 事件：值变更、选区变更、工作表切换与只读编辑拦截
      if (typeof univerAPI.addEvent === 'function' && univerAPI.Event) {
        const events = univerAPI.Event;

        if (events.BeforeSheetEditStart) {
          eventDisposables.push(
            univerAPI.addEvent(events.BeforeSheetEditStart, params => {
              if (currentReadOnly) {
                params.cancel = true;
              }
            }),
          );
        }

        if (events.SheetValueChanged) {
          eventDisposables.push(
            univerAPI.addEvent(events.SheetValueChanged, params => {
              if (loading.value || isApplyingReadOnly || currentReadOnly) return;
              isDirty.value = true;
              const firstRange = params?.effectedRanges?.[0];
              if (firstRange && options.onCellChange) {
                try {
                  const row = firstRange.getRow?.() ?? 0;
                  const col = firstRange.getColumn?.() ?? 0;
                  const value = firstRange.getValue?.();
                  options.onCellChange({ row, col, value, oldValue: undefined });
                } catch {
                  // 忽略 Facade 范围读取瞬态异常
                }
              }
              scheduleEmitChange();
            }),
          );
        }

        if (events.SelectionChanged) {
          eventDisposables.push(
            univerAPI.addEvent(events.SelectionChanged, params => {
              const first = params?.selections?.[0];
              if (!first) {
                selection.value = null;
                return;
              }
              selection.value = {
                startRow: first.startRow,
                endRow: first.endRow,
                startColumn: first.startColumn,
                endColumn: first.endColumn,
                sheetId: activeSheetId.value ?? undefined,
              };
            }),
          );
        }

        if (events.ActiveSheetChanged) {
          eventDisposables.push(
            univerAPI.addEvent(events.ActiveSheetChanged, () => {
              syncSheetInfo();
            }),
          );
        }
      }

      // 挂载尺寸自愈守卫
      resizeGuard = new SpreadsheetResizeGuard(el, () => {
        resize();
      });

      ready.value = true;
    } catch (err) {
      console.error('Failed to initialize Univer spreadsheet instance:', err);
    } finally {
      loading.value = false;
    }
  };

  /**
   * 同步工作簿的工作表列表与当前激活表。
   */
  const syncSheetInfo = (): void => {
    if (!activeWorkbook) return;

    try {
      const activeSheet = activeWorkbook.getActiveSheet();
      if (activeSheet) {
        activeSheetId.value = activeSheet.getSheetId() ?? null;
      }

      const rawSheets = activeWorkbook.getSheets() ?? [];
      sheetList.value = rawSheets.map(sheet => ({
        id: sheet.getSheetId() ?? '',
        name: sheet.getSheetName() ?? '',
      }));
    } catch {
      // 容错兜底
    }
  };

  /**
   * 获取当前工作簿完整 JSON 快照。
   */
  const getSnapshot = (): SpreadsheetSnapshot | null => {
    if (!activeWorkbook) return null;
    try {
      return activeWorkbook.save() as unknown as SpreadsheetSnapshot;
    } catch {
      return null;
    }
  };

  /**
   * 设置/重载工作簿快照。
   *
   * @param snapshot 目标电子表格快照
   * @param emitChange 是否调度防抖变更通知（默认 false，防止与外部响应式绑定形成死循环）
   */
  const setSnapshot = (snapshot: SpreadsheetSnapshot, emitChange = false): void => {
    if (!univerAPIInstance) return;
    try {
      loading.value = true;
      // 销毁旧工作簿单元，防止 unitId 冲突与内存泄漏
      if (activeWorkbook) {
        try {
          const oldUnitId = (activeWorkbook as unknown as { getId?: () => string })?.getId?.();
          if (oldUnitId) {
            univerAPIInstance.disposeUnit(oldUnitId);
          }
        } catch {
          // 容错
        }
      }

      // 分配唯一的 unitId 避免与旧记录碰撞
      const safeSnapshot = {
        ...snapshot,
        id: `wb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };

      activeWorkbook = univerAPIInstance.createWorkbook(
        safeSnapshot as unknown as Partial<IWorkbookData>,
      );
      applyReadOnly(currentReadOnly);
      syncSheetInfo();
      isDirty.value = false;
      if (emitChange) {
        scheduleEmitChange();
      }
    } catch (err) {
      console.error('Failed to load snapshot:', err);
    } finally {
      loading.value = false;
    }
  };

  /**
   * 获取当前工作表的扁平行记录数组。
   */
  const getData = (): SpreadsheetRecord[] => {
    const snapshot = getSnapshot();
    if (!snapshot) return [];

    return SheetDataMapper.snapshotToRecords(
      snapshot,
      currentColumns.length > 0 ? currentColumns : undefined,
      currentRecords,
      activeSheetId.value ?? undefined,
    );
  };

  /**
   * 设置当前工作表的扁平行记录数组。
   */
  const setData = (records: SpreadsheetRecord[], columns?: SpreadsheetColumn[]): void => {
    currentRecords = Array.isArray(records) ? [...records] : [];
    if (columns && columns.length > 0) {
      currentColumns = [...columns];
    }

    const snapshot = SheetDataMapper.recordsToSnapshot(
      currentRecords,
      currentColumns.length > 0 ? currentColumns : undefined,
      {
        sheetId: activeSheetId.value ?? undefined,
      },
    );

    setSnapshot(snapshot);
    isDirty.value = true;
  };

  /**
   * 导出当前表格为 CSV 文本并触发下载。
   */
  const exportCsv = (filename = 'spreadsheet.csv'): void => {
    const snapshot = getSnapshot();
    if (!snapshot) return;

    SpreadsheetExporter.exportCsvFromSnapshot(snapshot, filename, {
      sheetId: activeSheetId.value ?? undefined,
    });
  };

  /**
   * 导出当前工作簿快照为 JSON 文件并下载。
   */
  const exportJson = (filename = 'spreadsheet.json'): void => {
    const snapshot = getSnapshot();
    if (!snapshot) return;

    SpreadsheetExporter.exportJsonFromSnapshot(snapshot, filename);
  };

  /**
   * 导出当前电子表格为二进制 Excel 文件 (.xlsx)。
   *
   * 依托 ExcelExchangeManager SPI 驱动实现，若未注册外部驱动将提示快速失败。
   */
  const exportExcel = async (filename = 'spreadsheet.xlsx'): Promise<Blob | null> => {
    if (!ExcelExchangeManager.hasDriver()) {
      throw new Error(
        'ExcelExchangeSPI driver not registered. Please register a driver via ExcelExchangeManager.registerDriver() first.',
      );
    }

    const snapshot = getSnapshot();
    if (!snapshot) return null;

    const finalName = SpreadsheetExporter.sanitizeFilename(filename, 'spreadsheet', '.xlsx');
    const blob = await ExcelExchangeManager.export(snapshot, finalName);
    SpreadsheetExporter.downloadBlob(blob, finalName);
    return blob;
  };

  /**
   * 新增工作表。
   */
  const addSheet = (name?: string): string | null => {
    if (!activeWorkbook) return null;
    try {
      const sheetName = name ?? `Sheet${sheetList.value.length + 1}`;
      const newSheet = activeWorkbook.create?.(sheetName, 100, 26);
      syncSheetInfo();
      return newSheet?.getSheetId?.() ?? null;
    } catch {
      return null;
    }
  };

  /**
   * 删除指定工作表。
   */
  const removeSheet = (sheetId: string): void => {
    if (!activeWorkbook) return;
    try {
      const sheet = activeWorkbook.getSheetBySheetId?.(sheetId);
      if (sheet) {
        activeWorkbook.deleteSheet?.(sheet);
        syncSheetInfo();
      }
    } catch {
      // 容错
    }
  };

  /**
   * 激活指定工作表。
   */
  const activateSheet = (sheetId: string): void => {
    if (!activeWorkbook) return;
    try {
      const sheet = activeWorkbook.getSheetBySheetId?.(sheetId);
      if (sheet) {
        activeWorkbook.setActiveSheet?.(sheet);
        activeSheetId.value = sheetId;
      }
    } catch {
      // 容错
    }
  };

  /**
   * 切换只读状态（同步作用于 Univer 工作簿可编辑锁与编辑前拦截）。
   */
  const setReadOnly = (readOnly: boolean): void => {
    applyReadOnly(readOnly);
  };

  /**
   * 切换主题模式（仅基于 defaultTheme 配合官方 toggleDarkMode，避免 darkBlueTheme 双重反色导致白底白字）。
   */
  const setTheme = (theme: 'light' | 'dark'): void => {
    if (!univerAPIInstance) return;
    try {
      const darkTarget = univerAPIInstance as unknown as {
        toggleDarkMode?: (enabled: boolean) => void;
      };
      univerAPIInstance.setTheme(defaultTheme);
      if (typeof darkTarget.toggleDarkMode === 'function') {
        darkTarget.toggleDarkMode(theme === 'dark');
      }
    } catch {
      // 容错
    }
  };

  /**
   * 撤销。
   */
  const undo = (): void => {
    if (currentReadOnly) return;
    try {
      univerAPIInstance?.undo?.();
    } catch {
      // 容错
    }
  };

  /**
   * 重做。
   */
  const redo = (): void => {
    if (currentReadOnly) return;
    try {
      univerAPIInstance?.redo?.();
    } catch {
      // 容错
    }
  };

  /**
   * 清空表格内容。
   */
  const clear = (): void => {
    if (currentReadOnly) return;
    try {
      const activeSheet = activeWorkbook?.getActiveSheet?.();
      (activeSheet as unknown as { clear?: () => void })?.clear?.();
      isDirty.value = false;
    } catch {
      // 容错
    }
  };

  /**
   * 视口几何自愈。
   */
  const resize = (): void => {
    try {
      window.dispatchEvent(new Event('resize'));
    } catch {
      // 容错
    }
  };

  /**
   * 确定性生命周期销毁。
   */
  const destroy = (): void => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }

    if (eventDisposables.length > 0) {
      for (const disposable of eventDisposables) {
        try {
          disposable.dispose();
        } catch {
          // 容错
        }
      }
      eventDisposables = [];
    }

    if (resizeGuard) {
      resizeGuard.disconnect();
      resizeGuard = null;
    }

    if (univerInstance) {
      try {
        univerInstance.dispose();
      } catch (err) {
        console.warn('Error during univer.dispose():', err);
      }
      univerInstance = null;
      univerAPIInstance = null;
      activeWorkbook = null;
    }

    currentRecords = [];
    currentColumns = [];
    ready.value = false;
    loading.value = false;
    activeSheetId.value = null;
    sheetList.value = [];
    selection.value = null;
    isDirty.value = false;
  };

  // 如果已传入容器，立即触发初始化
  if (options.container) {
    init(options.container);
  }

  // 挂载逻辑
  if (getCurrentInstance()) {
    onMounted(() => {
      if (containerRef.value) {
        init(containerRef.value);
      }
    });

    // 卸载与清理守卫
    onBeforeUnmount(() => {
      destroy();
    });
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      destroy();
    });
  }

  return {
    containerRef,
    ready: readonly(ready) as Readonly<Ref<boolean>>,
    loading: readonly(loading) as Readonly<Ref<boolean>>,
    activeSheetId: readonly(activeSheetId) as Readonly<Ref<string | null>>,
    sheetList: readonly(sheetList) as Readonly<Ref<Array<{ id: string; name: string }>>>,
    selection: readonly(selection) as Readonly<Ref<SpreadsheetRange | null>>,
    isDirty: readonly(isDirty) as Readonly<Ref<boolean>>,
    init,
    getSnapshot,
    setSnapshot,
    getData,
    setData,
    exportCsv,
    exportJson,
    exportExcel,
    addSheet,
    removeSheet,
    activateSheet,
    setReadOnly,
    setTheme,
    undo,
    redo,
    clear,
    resize,
    destroy,
    getUniverAPI: () => univerAPIInstance,
    getUniver: () => univerInstance,
  };
}
