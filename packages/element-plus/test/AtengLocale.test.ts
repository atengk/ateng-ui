/**
 * 轻量零依赖国际化体系（AtengLocale / provideAtengLocale / useAtengLocale）与核心组件集成单元测试。
 *
 * @author Ateng
 * @since 2026-12-16
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { computed, defineComponent, h, nextTick, ref } from 'vue';
import {
  ElButton,
  ElFormItem,
  ElInput,
  ElMessage,
  ElTableColumn,
  type UploadRawFile,
} from 'element-plus';
import AtengElementPlus, {
  AtengDialog,
  AtengEmpty,
  AtengExcelExport,
  AtengExcelFeedback,
  AtengQueryForm,
  AtengTable,
  AtengUpload,
  deepMergeLocale,
  enUS,
  formatLocaleMessage,
  provideAtengLocale,
  splitLocaleMessage,
  useAtengLocale,
  zhCN,
  type AtengLocaleInput,
  type ExcelFeedbackItem,
} from '../src/index';

describe('AtengLocale 轻量国际化上下文与全组件集成测试', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('无提供者时默认回退到内置 zhCN 字典，并支持模板与函数双重词条格式化', () => {
    const DefaultConsumer = defineComponent({
      setup() {
        const locale = useAtengLocale();
        return { locale };
      },
      template: '<div id="empty-text">{{ locale.empty.empty }}</div>',
    });

    wrapper = mount(DefaultConsumer, { attachTo: document.body });
    expect(wrapper.find('#empty-text').text()).toBe(zhCN.empty.empty);

    // 占位符替换与函数复数词条验证
    expect(formatLocaleMessage(zhCN.table.selectedCount, { count: 3 })).toBe('已选择 3 项');
    expect(formatLocaleMessage(enUS.table.selectedCount, { count: 3 })).toBe('3 selected');

    const pluralFn = ({ count }: { count: number }) =>
      count === 1 ? '1 row selected' : `${count} rows selected`;
    expect(formatLocaleMessage(pluralFn, { count: 1 })).toBe('1 row selected');
    expect(formatLocaleMessage(pluralFn, { count: 4 })).toBe('4 rows selected');

    expect(splitLocaleMessage(zhCN.table.selectedCount, { count: 2 }, 'count')).toEqual({
      before: '已选择 ',
      after: ' 项',
      split: true,
    });
    expect(splitLocaleMessage(pluralFn, { count: 2 }, 'count')).toEqual({
      text: '2 rows selected',
      split: false,
    });
  });

  it('deepMergeLocale 安全深度合并：忽略 undefined 字段且保留父级未覆写词条', () => {
    const merged = deepMergeLocale(zhCN, {
      dialog: {
        confirmText: '提交保存',
        cancelText: undefined,
      },
      table: {
        refresh: 'Reload Data',
      },
    });

    expect(merged.dialog.confirmText).toBe('提交保存');
    expect(merged.dialog.cancelText).toBe(zhCN.dialog.cancelText);
    expect(merged.table.refresh).toBe('Reload Data');
    expect(merged.table.density).toBe(zhCN.table.density);
  });

  it('provideAtengLocale 支持响应式 Ref/Getter 切换与父子级联深度合并', async () => {
    const currentLang = ref<'zh' | 'en'>('zh');

    const GrandChild = defineComponent({
      setup() {
        const locale = useAtengLocale();
        return { locale };
      },
      template: `
        <div>
          <span id="confirm">{{ locale.dialog.confirmText }}</span>
          <span id="cancel">{{ locale.dialog.cancelText }}</span>
          <span id="search">{{ locale.queryForm.search }}</span>
        </div>
      `,
    });

    const MidProvider = defineComponent({
      components: { GrandChild },
      setup() {
        provideAtengLocale({
          dialog: {
            confirmText: 'Submit Form',
          },
        });
      },
      template: '<GrandChild />',
    });

    const RootProvider = defineComponent({
      components: { MidProvider },
      setup() {
        provideAtengLocale(
          computed<AtengLocaleInput>(() => (currentLang.value === 'en' ? enUS : zhCN)),
        );
      },
      template: '<MidProvider />',
    });

    wrapper = mount(RootProvider, { attachTo: document.body });
    await nextTick();

    // 局部子级覆写始终优先生效，同时其余词条继承父级 zhCN
    expect(wrapper.find('#confirm').text()).toBe('Submit Form');
    expect(wrapper.find('#cancel').text()).toBe('取消');
    expect(wrapper.find('#search').text()).toBe('查询');

    // 切换父级语言后，未覆写词条响应式切至 enUS，局部覆写保持有效
    currentLang.value = 'en';
    await nextTick();
    expect(wrapper.find('#confirm').text()).toBe('Submit Form');
    expect(wrapper.find('#cancel').text()).toBe('Cancel');
    expect(wrapper.find('#search').text()).toBe('Search');
  });

  it('支持通过 app.use(AtengElementPlus, { locale }) 安装全局语言包', async () => {
    const TestRoot = defineComponent({
      template: '<AtEmpty />',
    });

    wrapper = mount(TestRoot, {
      global: {
        plugins: [[AtengElementPlus, { locale: enUS }]],
      },
      attachTo: document.body,
    });
    await nextTick();

    expect(wrapper.find('.at-empty').text()).toContain(enUS.empty.empty);
  });

  it('AtengEmpty / AtengDialog / AtengQueryForm / AtengExcelExport 验证“显式 Prop > 组件 locale > provideAtengLocale > zhCN”四级优先级', async () => {
    const langRef = ref<AtengLocaleInput>(enUS);
    const queryModel = ref({ keyword: '', status: '', dept: '', owner: '' });
    const dialogVisible = ref(true);

    const Harness = defineComponent({
      components: {
        AtengEmpty,
        AtengDialog,
        AtengQueryForm,
        AtengExcelExport,
        ElFormItem,
        ElInput,
      },
      setup() {
        provideAtengLocale(langRef);
        return { queryModel, dialogVisible };
      },
      template: `
        <div>
          <AtengEmpty id="emp-global" />
          <AtengEmpty id="emp-locale" :locale="{ empty: 'Nothing here' }" />
          <AtengEmpty id="emp-prop" :locale="{ empty: 'Nothing here' }" description="Custom Empty" />

          <AtengDialog
            id="dlg-global"
            v-model="dialogVisible"
            title="Dialog"
            :append-to-body="false"
            :locale="{ confirmText: 'Save Changes' }"
            cancel-text="Abort"
          >
            Body
          </AtengDialog>

          <AtengQueryForm id="qf-global" v-model="queryModel" :cols="2" :collapsed-rows="1">
            <ElFormItem label="K"><ElInput v-model="queryModel.keyword" /></ElFormItem>
            <ElFormItem label="S"><ElInput v-model="queryModel.status" /></ElFormItem>
            <ElFormItem label="D"><ElInput v-model="queryModel.dept" /></ElFormItem>
            <ElFormItem label="O"><ElInput v-model="queryModel.owner" /></ElFormItem>
          </AtengQueryForm>
          <AtengQueryForm
            id="qf-override"
            v-model="queryModel"
            :cols="2"
            :collapsed-rows="1"
            :locale="{ reset: 'Clear All', expand: 'More' }"
            search-text="Find Now"
          >
            <ElFormItem label="K"><ElInput v-model="queryModel.keyword" /></ElFormItem>
            <ElFormItem label="S"><ElInput v-model="queryModel.status" /></ElFormItem>
            <ElFormItem label="D"><ElInput v-model="queryModel.dept" /></ElFormItem>
          </AtengQueryForm>

          <AtengExcelExport id="exp-global" />
          <AtengExcelExport id="exp-override" :locale="{ text: 'Download Sheet' }" />
          <AtengExcelExport id="exp-prop" :locale="{ text: 'Download Sheet' }" text="Export CSV" />
        </div>
      `,
    });

    wrapper = mount(Harness, { attachTo: document.body });
    await nextTick();
    await nextTick();

    // AtengEmpty 三级验证
    expect(wrapper.find('#emp-global').text()).toContain(enUS.empty.empty);
    expect(wrapper.find('#emp-locale').text()).toContain('Nothing here');
    expect(wrapper.find('#emp-prop').text()).toContain('Custom Empty');

    // AtengDialog：component locale 生效于 confirmText，显式 cancelText 胜出
    const dialogEl = wrapper.find('#dlg-global');
    expect(dialogEl.find('.at-dialog__confirm-btn').text()).toContain('Save Changes');
    expect(dialogEl.find('.at-dialog__cancel-btn').text()).toContain('Abort');

    // AtengQueryForm：全局 enUS 与组件/Prop 覆盖
    const qfGlobal = wrapper.find('#qf-global');
    expect(qfGlobal.text()).toContain('Search');
    expect(qfGlobal.text()).toContain('Reset');
    expect(qfGlobal.text()).toContain('Expand');

    const qfOverride = wrapper.find('#qf-override');
    expect(qfOverride.text()).toContain('Find Now');
    expect(qfOverride.text()).toContain('Clear All');
    expect(qfOverride.text()).toContain('More');

    // AtengExcelExport 三级验证
    expect(wrapper.find('#exp-global').text()).toContain('Export');
    expect(wrapper.find('#exp-override').text()).toContain('Download Sheet');
    expect(wrapper.find('#exp-prop').text()).toContain('Export CSV');

    // 切回中文时，全局未覆盖组件同步响应切换
    langRef.value = zhCN;
    await nextTick();
    expect(wrapper.find('#emp-global').text()).toContain('暂无数据');
    expect(wrapper.find('#qf-global').text()).toContain('查询');
    expect(wrapper.find('#exp-global').text()).toContain('导出数据');
  });

  it('AtengExcelFeedback 支持全局 enUS 翻译弹窗标题、表头、提示条与按钮', async () => {
    const errors: ExcelFeedbackItem[] = [
      {
        rowNum: 2,
        columnName: 'Email',
        errorMessage: 'Invalid email format',
        rawValue: 'bad-email',
      },
    ];

    const Harness = defineComponent({
      components: { AtengExcelFeedback },
      setup() {
        provideAtengLocale(enUS);
        return { errors };
      },
      template: `
        <AtengExcelFeedback
          :model-value="true"
          :append-to-body="false"
          :errors="errors"
          file-url="https://example.com/annotated.xlsx"
        />
      `,
    });

    wrapper = mount(Harness, { attachTo: document.body });
    await nextTick();
    await nextTick();

    const text = wrapper.text();
    expect(text).toContain('Import Validation Failed');
    expect(text).toContain(
      'Found 1 validation errors. Please fix the rows below and import again.',
    );
    expect(text).toContain('Copy Errors');
    expect(text).toContain('Download Annotated Excel');
    expect(text).toContain('Close');

    const colLabels = wrapper
      .findAllComponents(ElTableColumn)
      .map(col => col.props('label') as string);
    expect(colLabels).toEqual(['Row', 'Column', 'Error Reason']);
  });

  it('AtengUpload 在 enUS 与局部 locale 下准确输出超限错误与自定义占位替换文案', async () => {
    const errorSpy = vi
      .spyOn(ElMessage, 'error')
      .mockImplementation(() => ({ close: () => undefined }) as never);

    const Harness = defineComponent({
      components: { AtengUpload },
      setup() {
        provideAtengLocale(enUS);
      },
      template: `
        <div>
          <AtengUpload id="upl-en" :max-size="1024">
            <ElButton>Upload</ElButton>
          </AtengUpload>
          <AtengUpload
            id="upl-custom"
            :max-size="1024"
            :locale="{ sizeExceed: 'Too big (max {maxSize})' }"
          >
            <ElButton>Upload</ElButton>
          </AtengUpload>
        </div>
      `,
    });

    wrapper = mount(Harness, {
      global: { components: { ElButton } },
      attachTo: document.body,
    });
    await nextTick();

    const uploads = wrapper.findAllComponents({ name: 'ElUpload' });
    expect(uploads).toHaveLength(2);

    const oversizedFile = new File(['a'.repeat(2048)], 'big-video.mp4', {
      type: 'video/mp4',
    }) as UploadRawFile;

    const beforeEn = uploads[0]!.props('beforeUpload') as (file: UploadRawFile) => Promise<boolean>;
    expect(await beforeEn(oversizedFile)).toBe(false);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('File size exceeds the limit'));

    const beforeCustom = uploads[1]!.props('beforeUpload') as (
      file: UploadRawFile,
    ) => Promise<boolean>;
    expect(await beforeCustom(oversizedFile)).toBe(false);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Too big (max'));
  });

  it('AtengTable 支持 enUS 缺省态、工具栏与批量选中栏（含自定义复数格式化函数）', async () => {
    const langRef = ref<AtengLocaleInput>(enUS);
    const rows = [
      { id: '1', name: 'Alice' },
      { id: '2', name: 'Bob' },
    ];

    const Harness = defineComponent({
      setup() {
        provideAtengLocale(langRef);
        return () =>
          h(
            AtengTable,
            {
              data: rows,
              rowKey: 'id',
            },
            {
              default: () => [
                h(ElTableColumn, { type: 'selection', width: 55 }),
                h(ElTableColumn, { prop: 'name', label: 'Name' }),
              ],
            },
          );
      },
    });

    wrapper = mount(Harness, { attachTo: document.body });
    await nextTick();
    await nextTick();

    // 触发批量选择 1 项 -> enUS 默认
    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    tableEl.vm.$emit('selection-change', [rows[0]]);
    await nextTick();
    await nextTick();

    const batchBar = wrapper.find('.at-table__batch-bar');
    expect(batchBar.exists()).toBe(true);
    expect(batchBar.find('.at-table__batch-bar-text').text()).toBe('1 selected');
    expect(batchBar.find('.at-table__batch-bar-clear').text()).toContain('Clear');

    // 使用自定义函数式复数词条覆写
    langRef.value = {
      ...enUS,
      table: {
        ...enUS.table,
        selectedCount: ({ count }) => (count === 1 ? '1 item selected' : `${count} items selected`),
      },
    };
    await nextTick();
    expect(batchBar.find('.at-table__batch-bar-text').text()).toBe('1 item selected');

    tableEl.vm.$emit('selection-change', rows);
    await nextTick();
    expect(batchBar.find('.at-table__batch-bar-text').text()).toBe('2 items selected');
  });
});
