/**
 * @atengk/element-plus 顶级入口导出全景测试。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { describe, it, expect } from 'vitest';
import pkg from '../package.json';
import * as EntryModule from '../src/index';
import AtengElementPlus, {
  VERSION,
  install,
  installer,
  // 轻量国际化上下文与内置语言包
  ATENG_LOCALE_KEY,
  zhCN,
  enUS,
  deepMergeLocale,
  provideAtengLocale,
  useAtengLocale,
  formatLocaleMessage,
  splitLocaleMessage,
  // 指令集
  vPermission,
  vRole,
  vIdempotent,
  vCopy,
  vWatermark,
  // Stage 1 & Stage 2 组件
  AtengEmpty,
  AtengDialog,
  AtengSecretOnceDialog,
  AtengDrawer,
  AtengQueryForm,
  AtengTable,
  // Stage 3 业务组件与门面
  AtengDictSelect,
  AtengDictRadio,
  AtengDictCheckbox,
  AtengDictTag,
  DictManager,
  AtengDescriptions,
  AtengDescriptionsItem,
  AtengDateRange,
  AtengExcelFeedback,
  AtengExcelExport,
  AtengUpload,
  AtengLogViewer,
  AtengStatistic,
  AtengCodeView,
  AtengFieldDiffTable,
  AtengIconSelect,
  AtengCaptcha,
  AtengOtpInput,
  AtengTemplateEditor,
  AtengFilePreview,
  // 便捷 At* 别名
  AtDialog,
  AtSecretOnceDialog,
  AtDrawer,
  AtEmpty,
  AtQueryForm,
  AtTable,
  AtDictSelect,
  AtDictRadio,
  AtDictCheckbox,
  AtDictTag,
  AtDescriptions,
  AtDescriptionsItem,
  AtDateRange,
  AtExcelFeedback,
  AtExcelExport,
  AtUpload,
  AtLogViewer,
  AtStatistic,
  AtCodeView,
  AtFieldDiffTable,
  AtIconSelect,
  AtCaptcha,
  AtOtpInput,
  AtTemplateEditor,
  AtFilePreview,
  // 核心类型导出验证
  type DictItem,
  type DictTagLoadingMode,
  type AtengDictTagProps,
  type AtengDictTagSlots,
  type AtengDictTagInstance,
  type AtengDictCheckboxProps,
  type AtengDictCheckboxInstance,
  type AtengExcelExportProps,
  type AtengExcelExportInstance,
  type AsyncExportReceipt,
  type SecretOnceItem,
  type AtengSecretOnceDialogProps,
  type AtengSecretOnceDialogInstance,
  type AtengLogViewerProps,
  type AtengLogViewerInstance,
  type AtengStatisticProps,
  type AtengStatisticInstance,
  type AtengCodeViewProps,
  type AtengCodeViewInstance,
  type FieldDiffChangeType,
  type FieldDiffItem,
  type AtengFieldDiffTableProps,
  type AtengFieldDiffTableInstance,
  type AtengIconSelectProps,
  type AtengIconSelectSlots,
  type AtengIconSelectInstance,
  type AtengDrawerFooterScope,
  type AtengCaptchaProps,
  type AtengCaptchaInstance,
  type AtengOtpInputProps,
  type AtengOtpInputInstance,
  type AtengTemplateEditorProps,
  type AtengTemplateEditorInstance,
  type AtengFilePreviewProps,
  type AtengFilePreviewInstance,
  type DescriptionsItemConfig,
  type DateRangeShortcut,
  type ExcelFeedbackItem,
  type UploadMergeParams,
  type AtengUploadProps,
  type AtengUploadInstance,
  type AtengTableColumn,
  type AtengTableProps,
  type TableColumnKey,
  type AtengQueryFormField,
  type AtengLocale,
  type AtengLocaleInput,
  type LocaleTemplate,
  type LocaleDeepPartial,
} from '../src/index';

describe('@atengk/element-plus 顶级具名导出全景规范测试', () => {
  it('完整导出轻量国际化原语、内置语言包与字典类型', () => {
    expect(ATENG_LOCALE_KEY).toBeTypeOf('symbol');
    expect(zhCN.empty.empty).toBe('暂无数据');
    expect(enUS.empty.empty).toBe('No Data');
    expect(typeof deepMergeLocale).toBe('function');
    expect(typeof provideAtengLocale).toBe('function');
    expect(typeof useAtengLocale).toBe('function');
    expect(typeof formatLocaleMessage).toBe('function');
    expect(typeof splitLocaleMessage).toBe('function');

    const localeCheck: AtengLocale = zhCN;
    const partialLocaleCheck: AtengLocaleInput = {
      dialog: { confirmText: 'OK' },
      table: {
        selectedCount: (({ count }: { count: number }) => `${count} selected`) as LocaleTemplate<{
          count: number;
        }>,
      },
    };
    const deepPartialDialog: LocaleDeepPartial<AtengLocale['dialog']> = {
      cancelText: 'Back',
    };
    expect(localeCheck.dialog.confirmText).toBe('确定');
    expect(partialLocaleCheck.dialog?.confirmText).toBe('OK');
    expect(deepPartialDialog.cancelText).toBe('Back');
  });

  it('正确导出版本、全局安装器与默认导出', () => {
    expect(VERSION).toBe(pkg.version);
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+(?:-[\w.]+)?$/);
    expect(typeof install).toBe('function');
    expect(installer).toBeDefined();
    expect(AtengElementPlus).toBe(installer);
  });

  it('完整导出全套 5 组企业级指令', () => {
    expect(vPermission).toBeDefined();
    expect(vRole).toBeDefined();
    expect(vIdempotent).toBeDefined();
    expect(vCopy).toBeDefined();
    expect(vWatermark).toBeDefined();
  });

  it('完整导出 Stage 1、Stage 2 与 Stage 3 全部 22 项核心组件与门面', () => {
    // Stage 1 & Stage 2
    expect(AtengEmpty).toBeDefined();
    expect(AtengDialog).toBeDefined();
    expect(AtengSecretOnceDialog).toBeDefined();
    expect(AtengDrawer).toBeDefined();
    expect(AtengQueryForm).toBeDefined();
    expect(AtengTable).toBeDefined();

    // Stage 3
    expect(AtengDictSelect).toBeDefined();
    expect(AtengDictRadio).toBeDefined();
    expect(AtengDictCheckbox).toBeDefined();
    expect(AtengDictTag).toBeDefined();
    expect(DictManager).toBeDefined();
    expect(AtengDescriptions).toBeDefined();
    expect(AtengDescriptionsItem).toBeDefined();
    expect(AtengDateRange).toBeDefined();
    expect(AtengExcelFeedback).toBeDefined();
    expect(AtengExcelExport).toBeDefined();
    expect(AtengUpload).toBeDefined();
    expect(AtengLogViewer).toBeDefined();
    expect(AtengStatistic).toBeDefined();
    expect(AtengCodeView).toBeDefined();
    expect(AtengFieldDiffTable).toBeDefined();
    expect(AtengIconSelect).toBeDefined();
    expect(AtengCaptcha).toBeDefined();
    expect(AtengOtpInput).toBeDefined();
    expect(AtengTemplateEditor).toBeDefined();
    expect(AtengFilePreview).toBeDefined();
  });

  it('完整导出全部 22 项基础组件的 At 规范别名', () => {
    expect(AtDialog).toBe(AtengDialog);
    expect(AtSecretOnceDialog).toBe(AtengSecretOnceDialog);
    expect(AtDrawer).toBe(AtengDrawer);
    expect(AtEmpty).toBe(AtengEmpty);
    expect(AtQueryForm).toBe(AtengQueryForm);
    expect(AtTable).toBe(AtengTable);
    expect(AtDictSelect).toBe(AtengDictSelect);
    expect(AtDictRadio).toBe(AtengDictRadio);
    expect(AtDictCheckbox).toBe(AtengDictCheckbox);
    expect(AtDictTag).toBe(AtengDictTag);
    expect(AtDescriptions).toBe(AtengDescriptions);
    expect(AtDescriptionsItem).toBe(AtengDescriptionsItem);
    expect(AtDateRange).toBe(AtengDateRange);
    expect(AtExcelFeedback).toBe(AtengExcelFeedback);
    expect(AtExcelExport).toBe(AtengExcelExport);
    expect(AtUpload).toBe(AtengUpload);
    expect(AtLogViewer).toBe(AtengLogViewer);
    expect(AtStatistic).toBe(AtengStatistic);
    expect(AtCodeView).toBe(AtengCodeView);
    expect(AtFieldDiffTable).toBe(AtengFieldDiffTable);
    expect(AtIconSelect).toBe(AtengIconSelect);
    expect(AtCaptcha).toBe(AtengCaptcha);
    expect(AtOtpInput).toBe(AtengOtpInput);
    expect(AtTemplateEditor).toBe(AtengTemplateEditor);
    expect(AtFilePreview).toBe(AtengFilePreview);
  });

  it('全量导出 43 组双轨别名且命名空间模块表覆盖完整（AtengLoadingBar 除外）', () => {
    const expectedPairs: Array<[keyof typeof EntryModule, keyof typeof EntryModule]> = [
      ['AtengDialog', 'AtDialog'],
      ['AtengSecretOnceDialog', 'AtSecretOnceDialog'],
      ['AtengDrawer', 'AtDrawer'],
      ['AtengEmpty', 'AtEmpty'],
      ['AtengPageContainer', 'AtPageContainer'],
      ['AtengSplitLayout', 'AtSplitLayout'],
      ['AtengFooterBar', 'AtFooterBar'],
      ['AtengCard', 'AtCard'],
      ['AtengCardGroup', 'AtCardGroup'],
      ['AtengPageSkeleton', 'AtPageSkeleton'],
      ['AtengQueryForm', 'AtQueryForm'],
      ['AtengTable', 'AtTable'],
      ['AtengDictSelect', 'AtDictSelect'],
      ['AtengDictRadio', 'AtDictRadio'],
      ['AtengDictCheckbox', 'AtDictCheckbox'],
      ['AtengDictTag', 'AtDictTag'],
      ['AtengDescriptions', 'AtDescriptions'],
      ['AtengDescriptionsItem', 'AtDescriptionsItem'],
      ['AtengDateRange', 'AtDateRange'],
      ['AtengExcelFeedback', 'AtExcelFeedback'],
      ['AtengExcelExport', 'AtExcelExport'],
      ['AtengUpload', 'AtUpload'],
      ['AtengStreamText', 'AtStreamText'],
      ['AtengLogViewer', 'AtLogViewer'],
      ['AtengStatistic', 'AtStatistic'],
      ['AtengCodeView', 'AtCodeView'],
      ['AtengFieldDiffTable', 'AtFieldDiffTable'],
      ['AtengIconSelect', 'AtIconSelect'],
      ['AtengCaptcha', 'AtCaptcha'],
      ['AtengOtpInput', 'AtOtpInput'],
      ['AtengTemplateEditor', 'AtTemplateEditor'],
      ['AtengFilePreview', 'AtFilePreview'],
      ['AtengWatermark', 'AtWatermark'],
      ['AtengGrid', 'AtGrid'],
      ['AtengAnchor', 'AtAnchor'],
      ['AtengLayout', 'AtLayout'],
      ['AtengHeader', 'AtHeader'],
      ['AtengAside', 'AtAside'],
      ['AtengContent', 'AtContent'],
      ['AtengFooter', 'AtFooter'],
      ['AtengTabsNav', 'AtTabsNav'],
      ['AtengProLayout', 'AtProLayout'],
      ['AtengLoading', 'AtLoading'],
    ];

    expect(expectedPairs).toHaveLength(43);
    for (const [fullName, aliasName] of expectedPairs) {
      expect(EntryModule[fullName]).toBeDefined();
      expect(EntryModule[aliasName]).toBe(EntryModule[fullName]);
    }
    expect('AtLoadingBar' in EntryModule).toBe(false);
  });

  it('核心 TypeScript 类型契约编译闭环', () => {
    // 静态类型断言验证，保障下游开发者 import type 时 100% 存在且有效
    const mockDictItem: DictItem = { label: '启用', value: 1 };
    expect(mockDictItem.label).toBe('启用');

    const mockLoadingMode: DictTagLoadingMode = 'skeleton';
    const mockTagProps: AtengDictTagProps = {
      dictCode: 'sys_status',
      value: 1,
      loading: false,
      loadingMode: mockLoadingMode,
      loadingText: '--',
    };
    const mockTagSlots: AtengDictTagSlots = {
      loading: () => null,
    };
    const mockTagInstance: Partial<AtengDictTagInstance> = {
      refresh: vi.fn(),
    };
    expect(mockTagProps.loadingMode).toBe('skeleton');
    expect(mockTagSlots.loading).toBeDefined();
    expect(mockTagInstance.refresh).toBeDefined();

    const mockCheckboxProps: AtengDictCheckboxProps = { dictCode: 'test', button: true };
    expect(mockCheckboxProps.dictCode).toBe('test');

    const mockCheckboxInstance: Partial<AtengDictCheckboxInstance> = {
      refresh: vi.fn(),
    };
    expect(mockCheckboxInstance.refresh).toBeDefined();

    const mockExportProps: AtengExcelExportProps = { mode: 'dropdown', text: '导出' };
    expect(mockExportProps.mode).toBe('dropdown');

    const mockExportInstance: Partial<AtengExcelExportInstance> = {
      triggerExport: vi.fn(),
    };
    expect(mockExportInstance.triggerExport).toBeDefined();

    const mockAsyncReceipt: AsyncExportReceipt = {
      taskId: '1892345678901234567',
      status: 'PENDING',
    };
    expect(mockAsyncReceipt.taskId).toBe('1892345678901234567');

    const mockSecretItem: SecretOnceItem = {
      key: 'secret',
      label: 'AppSecret',
      value: 'sk_123456',
    };
    const mockSecretDialogProps: AtengSecretOnceDialogProps = {
      modelValue: true,
      items: [mockSecretItem],
      requireAcknowledge: true,
    };
    const mockSecretDialogInstance: Partial<AtengSecretOnceDialogInstance> = {
      copyAll: vi.fn(),
      clearSecrets: vi.fn(),
    };
    expect(mockSecretDialogProps.requireAcknowledge).toBe(true);
    expect(mockSecretDialogInstance.clearSecrets).toBeDefined();

    const mockLogProps: AtengLogViewerProps = { theme: 'dark', maxLines: 500 };
    expect(mockLogProps.maxLines).toBe(500);

    const mockLogInstance: Partial<AtengLogViewerInstance> = {
      clear: vi.fn(),
      scrollToBottom: vi.fn(),
    };
    expect(mockLogInstance.clear).toBeDefined();

    const mockStatisticProps: AtengStatisticProps = { value: 999, thousands: true };
    expect(mockStatisticProps.thousands).toBe(true);

    const mockStatisticInstance: Partial<AtengStatisticInstance> = {
      restart: vi.fn(),
    };
    expect(mockStatisticInstance.restart).toBeDefined();

    const mockCodeViewProps: AtengCodeViewProps = { code: 'const a = 1;', language: 'javascript' };
    expect(mockCodeViewProps.language).toBe('javascript');

    const mockCodeViewInstance: Partial<AtengCodeViewInstance> = {
      foldAll: vi.fn(),
      unfoldAll: vi.fn(),
    };
    expect(mockCodeViewInstance.foldAll).toBeDefined();

    const mockDiffAction: FieldDiffChangeType = 'REDACTED';
    const mockDiffItem: FieldDiffItem = {
      fieldName: 'secretKey',
      fieldLabel: '密钥',
      changeType: mockDiffAction,
      masked: true,
    };
    const mockFieldDiffProps: AtengFieldDiffTableProps = {
      items: [mockDiffItem],
      layout: 'split',
      onlyChanged: true,
    };
    const mockFieldDiffInstance: Partial<AtengFieldDiffTableInstance> = {
      copyValue: vi.fn(),
      expandAll: vi.fn(),
      collapseAll: vi.fn(),
    };
    expect(mockFieldDiffProps.layout).toBe('split');
    expect(mockFieldDiffInstance.expandAll).toBeDefined();

    const mockIconSelectProps: AtengIconSelectProps = { placeholder: '请选择', mode: 'dialog' };
    expect(mockIconSelectProps.mode).toBe('dialog');

    const mockIconSelectInstance: Partial<AtengIconSelectInstance> = {
      clear: vi.fn(),
      copyIconCode: vi.fn(),
    };
    expect(mockIconSelectInstance.clear).toBeDefined();

    const mockIconSelectSlots: AtengIconSelectSlots = {
      icon: () => null,
      footer: () => null,
    };
    expect(mockIconSelectSlots.icon).toBeDefined();

    const mockDrawerFooterScope: AtengDrawerFooterScope = {
      confirm: async () => {},
      cancel: () => {},
      loading: false,
    };
    expect(mockDrawerFooterScope.loading).toBe(false);

    const mockCaptchaProps: AtengCaptchaProps = { seconds: 60, storageKey: 'test_code' };
    expect(mockCaptchaProps.seconds).toBe(60);

    const mockCaptchaInstance: Partial<AtengCaptchaInstance> = {
      start: vi.fn(),
      reset: vi.fn(),
      refreshImage: vi.fn(),
    };
    expect(mockCaptchaInstance.start).toBeDefined();

    const mockOtpInputProps: AtengOtpInputProps = {
      length: 6,
      type: 'numeric',
      mask: false,
    };
    expect(mockOtpInputProps.length).toBe(6);

    const mockOtpInputInstance: Partial<AtengOtpInputInstance> = {
      focus: vi.fn(),
      blur: vi.fn(),
      clear: vi.fn(),
      select: vi.fn(),
    };
    expect(mockOtpInputInstance.clear).toBeDefined();

    const mockTemplateEditorProps: AtengTemplateEditorProps = {
      variables: ['code', { key: 'userName', label: '用户名' }],
      rows: 4,
    };
    expect(mockTemplateEditorProps.rows).toBe(4);

    const mockTemplateEditorInstance: Partial<AtengTemplateEditorInstance> = {
      insertVariable: vi.fn(),
      focus: vi.fn(),
      blur: vi.fn(),
      clear: vi.fn(),
      getValidationResult: vi.fn(),
    };
    expect(mockTemplateEditorInstance.insertVariable).toBeDefined();

    const mockFilePreviewProps: AtengFilePreviewProps = {
      url: 'https://example.com/test.pdf',
      fileType: 'pdf',
      mode: 'dialog',
      downloadable: true,
    };
    expect(mockFilePreviewProps.fileType).toBe('pdf');

    const mockFilePreviewInstance: Partial<AtengFilePreviewInstance> = {
      download: vi.fn(),
    };
    expect(mockFilePreviewInstance.download).toBeDefined();

    const mockDescConfig: DescriptionsItemConfig = { prop: 'username', label: '用户名' };
    expect(mockDescConfig.prop).toBe('username');

    const mockShortcut: DateRangeShortcut = { text: '今天', value: [new Date(), new Date()] };
    expect(mockShortcut.text).toBe('今天');

    const mockFeedback: ExcelFeedbackItem = { rowNum: 2, errorMessage: '错误' };
    expect(mockFeedback.rowNum).toBe(2);

    const mockMergeParams: UploadMergeParams = {
      file: new File([], 'test.bin'),
      chunks: [],
      totalChunks: 0,
    };
    expect(mockMergeParams.totalChunks).toBe(0);

    const mockUploadProps: AtengUploadProps = {
      chunk: false,
      httpRequest: async options => ({ name: options.file.name }),
    };
    expect(typeof mockUploadProps.httpRequest).toBe('function');

    const mockUploadInstance: Partial<AtengUploadInstance> = {
      submit: vi.fn(),
      clearFiles: vi.fn(),
    };
    expect(mockUploadInstance.submit).toBeDefined();

    const mockColumn: AtengTableColumn = { prop: 'id', label: 'ID' };
    expect(mockColumn.prop).toBe('id');

    interface DemoUserRow {
      id: string;
      username: string;
      status: string;
    }
    const hiddenKeys: readonly TableColumnKey<DemoUserRow>[] = [
      'status',
      '操作',
      'selection',
    ] as const;
    const mockTableProps: AtengTableProps<DemoUserRow> = {
      data: [],
      defaultHiddenColumns: hiddenKeys,
    };
    expect(mockTableProps.defaultHiddenColumns).toEqual(['status', '操作', 'selection']);

    const mockField: AtengQueryFormField = { prop: 'keyword', label: '关键词' };
    expect(mockField.prop).toBe('keyword');
  });
});
