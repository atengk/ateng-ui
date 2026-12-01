/**
 * AtengTable 核心表格容器单元测试。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { KeepAlive, computed, defineComponent, h, nextTick, provide, reactive, ref } from 'vue';
import { ElTableColumn, ElFormItem, ElInput } from 'element-plus';
import type { UsePaginationResult } from '@atengk/vue';
import { AtengTable, type AtengTableInstance, type AtengTableProps } from '../src/components/table';
import { AtengQueryForm } from '../src/components/query-form';
import {
  ATENG_PRO_LAYOUT_KEY,
  type AtengProLayoutContext,
} from '../src/components/pro-layout/context';
import {
  PAGE_CONTAINER_INJECTION_KEY,
  type AtengPageContainerContext,
} from '../src/components/page-container/types';

const doubleWait = async () => {
  await nextTick();
  await nextTick();
};

const createMockPagination = (overrides?: Record<string, unknown>) => {
  const current = ref(1);
  const size = ref(10);
  const sorts = ref([]);
  const total = ref(100);
  const records = ref([
    { id: '1001', username: '张三', age: 25 },
    { id: '1002', username: '李四', age: 30 },
  ]);
  const loading = ref(false);
  const error = ref<unknown>(null);
  const changePage = vi.fn(async (page: number) => {
    current.value = page;
    return undefined;
  });
  const changePageSize = vi.fn(async (pageSize: number) => {
    size.value = pageSize;
    current.value = 1;
    return undefined;
  });
  const changeSort = vi.fn(async () => {
    current.value = 1;
    return undefined;
  });
  const refresh = vi.fn(async () => undefined);

  return {
    current,
    size,
    sorts,
    total,
    records,
    loading,
    error,
    changePage,
    changePageSize,
    changeSort,
    refresh,
    search: vi.fn(),
    reset: vi.fn(),
    ...overrides,
  } as unknown as UsePaginationResult<Record<string, unknown>>;
};

describe('AtengTable 组件规范与基础骨架测试', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
    localStorage.clear();
  });

  const mockData = [
    { id: '1001', username: '张三', age: 25, role: '工程师' },
    { id: '1002', username: '李四', age: 30, role: '架构师' },
  ];

  it('基础渲染与原生透传：正确渲染表格主体并透传数据与属性', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        border: true,
        stripe: true,
        rowKey: 'id',
      },
      slots: {
        default: () => [
          h(ElTableColumn, { prop: 'id', label: 'ID', width: 80 }),
          h(ElTableColumn, { prop: 'username', label: '用户名' }),
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    expect(wrapper.classes()).toContain('at-table');
    expect(wrapper.find('.el-table').exists()).toBe(true);

    const text = wrapper.text();
    expect(text).toContain('张三');
    expect(text).toContain('李四');
  });

  it('VNode 渐进混合列解析：正确从默认插槽中提取列元数据', () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
      },
      slots: {
        default: () => [
          h(ElTableColumn, { prop: 'id', label: '编号', width: 100, fixed: 'left' }),
          h(ElTableColumn, { prop: 'username', label: '姓名', minWidth: 120, sortable: true }),
        ],
      },
      attachTo: document.body,
    });

    const vm = wrapper.vm as unknown as AtengTableInstance;
    expect(vm.columns).toBeDefined();

    const cols = vm.columns;
    expect(cols.length).toBe(2);
    expect(cols[0].prop).toBe('id');
    expect(cols[0].label).toBe('编号');
    expect(cols[0].width).toBe(100);
    expect(cols[0].fixed).toBe('left');

    expect(cols[1].prop).toBe('username');
    expect(cols[1].label).toBe('姓名');
    expect(cols[1].minWidth).toBe(120);
    expect(cols[1].sortable).toBe(true);
  });

  it('属性列合并：支持通过 :columns 属性传入列定义并合并渲染', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        columns: [
          { prop: 'age', label: '年龄', width: 80 },
          { prop: 'role', label: '角色' },
        ],
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const vm = wrapper.vm as unknown as AtengTableInstance;
    const cols = vm.columns;
    // 包含 2 个属性列 + 1 个插槽列
    expect(cols.length).toBe(3);

    const text = wrapper.text();
    expect(text).toContain('年龄');
    expect(text).toContain('角色');
    expect(text).toContain('姓名');
    expect(text).toContain('工程师');
  });

  it('Query 插槽支持：支持渲染顶部检索表单插槽', () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
      },
      slots: {
        query: () => h('div', { class: 'custom-query-form' }, '搜索区'),
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    const queryArea = wrapper.find('.at-table__query');
    expect(queryArea.exists()).toBe(true);
    expect(queryArea.text()).toContain('搜索区');
  });

  it('实例暴露：defineExpose 正确对外提供 tableRef 与核心门面', () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        rowKey: 'id',
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    const vm = wrapper.vm as unknown as AtengTableInstance;
    expect(vm.tableRef).toBeDefined();
    expect(typeof vm.clearSelection).toBe('function');
    expect(typeof vm.toggleRowSelection).toBe('function');
    expect(typeof vm.getSelectionRows).toBe('function');
    expect(typeof vm.refresh).toBe('function');
  });

  it('双轨分页绑定：正确绑定 usePagination 并在翻页与修改条数时调度状态机方法', async () => {
    const mockPagination = createMockPagination();

    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 验证底部分页器被渲染
    const paginationComp = wrapper.findComponent({ name: 'ElPagination' });
    expect(paginationComp.exists()).toBe(true);

    // 验证表格行数据绑定自 pagination.records
    const text = wrapper.text();
    expect(text).toContain('张三');
    expect(text).toContain('李四');

    // 模拟触发翻页
    paginationComp.vm.$emit('current-change', 3);
    await doubleWait();

    expect(mockPagination.changePage).toHaveBeenCalledWith(3);
    expect(wrapper.emitted('page-change')?.[0]).toEqual([3]);
    expect(wrapper.emitted('update:current')?.[0]).toEqual([3]);
    expect(wrapper.emitted('pagination-change')?.[0]).toEqual([{ current: 3, size: 10 }]);

    // 模拟触发修改每页条数
    paginationComp.vm.$emit('size-change', 20);
    await doubleWait();

    expect(mockPagination.changePageSize).toHaveBeenCalledWith(20);
    expect(wrapper.emitted('size-change')?.[0]).toEqual([20]);
    expect(wrapper.emitted('update:size')?.[0]).toEqual([20]);
  });

  it('服务端排序联动：监听 ElTable 的 sort-change 并自动转换为 SortItem[] 调用 changeSort', async () => {
    const mockPagination = createMockPagination();

    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'age', label: '年龄', sortable: 'custom' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    expect(tableEl.exists()).toBe(true);

    // 1. 模拟升序
    tableEl.vm.$emit('sort-change', { column: {}, prop: 'age', order: 'ascending' });
    await doubleWait();
    expect(mockPagination.changeSort).toHaveBeenCalledWith([{ property: 'age', direction: 'ASC' }]);
    expect(wrapper.emitted('sort-change')).toBeTruthy();

    // 2. 模拟降序
    tableEl.vm.$emit('sort-change', { column: {}, prop: 'age', order: 'descending' });
    await doubleWait();
    expect(mockPagination.changeSort).toHaveBeenCalledWith([
      { property: 'age', direction: 'DESC' },
    ]);

    // 3. 模拟取消排序
    tableEl.vm.$emit('sort-change', { column: {}, prop: 'age', order: null });
    await doubleWait();
    expect(mockPagination.changeSort).toHaveBeenCalledWith([]);
  });

  it('离散分页逃生门：无 pagination 时支持离散属性 current / size 与 showPagination 控制', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        total: 50,
        current: 2,
        size: 10,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 当有 total 时默认展示分页条
    expect(wrapper.find('.el-pagination').exists()).toBe(true);

    // 显式关闭分页
    await wrapper.setProps({ showPagination: false });
    await doubleWait();
    expect(wrapper.find('.el-pagination').exists()).toBe(false);
  });

  it('空状态与异常态：数据为空且未加载时渲染 AtengEmpty，异常态带有重试按钮', async () => {
    const errorState = ref<unknown>(new Error('Network Failed'));
    const recordsState = ref<Record<string, unknown>[]>([]);
    const mockPagination = createMockPagination({
      records: recordsState,
      total: ref(0),
      error: errorState,
    });

    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 1. 存在 error 时，渲染 network-error 状态
    expect(wrapper.find('.at-empty--network-error').exists()).toBe(true);
    const retryBtn = wrapper.find('.at-empty button');
    expect(retryBtn.exists()).toBe(true);
    expect(retryBtn.text()).toContain('重试');

    // 点击重试按钮
    await retryBtn.trigger('click');
    expect(mockPagination.refresh).toHaveBeenCalled();
    expect(wrapper.emitted('refresh')).toBeTruthy();

    // 2. 无 error 且无数据时，渲染 empty 状态
    errorState.value = null;
    await doubleWait();

    expect(wrapper.find('.at-empty--empty').exists()).toBe(true);
  });

  it('多态缺省态：无筛选参数时渲染 status="empty"，存在活跃筛选参数时渲染 status="search" 并提供清空重置自愈按钮', async () => {
    const recordsState = ref<Record<string, unknown>[]>([]);
    const queryState = ref<Record<string, unknown>>({ keyword: '张三' });
    const mockPagination = createMockPagination({
      records: recordsState,
      total: ref(0),
      query: queryState,
    });

    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 1. 存在活跃筛选参数且数据为空时，渲染 search 状态与“未找到符合条件的检索结果”
    expect(wrapper.find('.at-empty--search').exists()).toBe(true);
    expect(wrapper.text()).toContain('未找到符合条件的检索结果');

    // 2. 渲染内置“清空筛选条件”按钮
    const clearBtn = wrapper.find('.at-empty button');
    expect(clearBtn.exists()).toBe(true);
    expect(clearBtn.text()).toContain('清空筛选条件');

    // 3. 点击“清空筛选条件”按钮，自动调度 tableContext.reset()
    await clearBtn.trigger('click');
    expect(mockPagination.reset).toHaveBeenCalled();

    // 4. 重置后若查询参数已清空，回退为普通暂无数据状态
    queryState.value = {};
    await doubleWait();
    expect(wrapper.find('.at-empty--empty').exists()).toBe(true);
    expect(wrapper.find('.at-empty--search').exists()).toBe(false);
  });

  it('多态缺省态优先级：用户自定义 #empty 插槽 > 异常状态 (network-error) > 搜索空状态 (search) > 默认空状态 (empty)', async () => {
    const errorState = ref<unknown>(new Error('Query timeout'));
    const queryState = ref<Record<string, unknown>>({ status: 'active' });
    const mockPagination = createMockPagination({
      records: ref([]),
      total: ref(0),
      error: errorState,
      query: queryState,
    });

    // 1. 同时存在 error 与 query 时，优先渲染 network-error 状态
    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();
    expect(wrapper.find('.at-empty--network-error').exists()).toBe(true);
    expect(wrapper.find('.at-empty--search').exists()).toBe(false);

    // 2. 异常清除后，退回展示 search 状态
    errorState.value = null;
    await doubleWait();
    expect(wrapper.find('.at-empty--network-error').exists()).toBe(false);
    expect(wrapper.find('.at-empty--search').exists()).toBe(true);

    wrapper.unmount();

    // 3. 显式提供 #empty 插槽时，即便存在 error 与 query，插槽保持最高优先级
    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
        empty: () => h('div', { class: 'highest-priority-slot' }, '用户最高优先级空插槽'),
      },
      attachTo: document.body,
    });

    await doubleWait();
    expect(wrapper.find('.highest-priority-slot').exists()).toBe(true);
    expect(wrapper.find('.at-empty').exists()).toBe(false);
  });

  it('检索与表格深度协同自愈：在嵌套 AtengQueryForm 场景下，点击表格搜索缺省态的清空按钮自动重置表单字段并触发重刷', async () => {
    const formModel = ref({ keyword: '李四' });
    const onResetSpy = vi.fn();
    const mockPagination = createMockPagination({
      records: ref([]),
      total: ref(0),
    });

    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        query: () =>
          h(
            AtengQueryForm,
            {
              model: formModel.value,
              onReset: onResetSpy,
            },
            {
              default: () => [
                h(ElFormItem, { prop: 'keyword', label: '关键词' }, () => [
                  h(ElInput, {
                    modelValue: formModel.value.keyword,
                    'onUpdate:modelValue': (val: string) => {
                      formModel.value.keyword = val;
                    },
                  }),
                ]),
              ],
            },
          ),
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 1. 自动从注入的 AtengQueryForm 感知到筛选条件，并渲染 search 缺省态
    expect(wrapper.find('.at-empty--search').exists()).toBe(true);
    expect(wrapper.text()).toContain('未找到符合条件的检索结果');

    // 2. 点击清空筛选条件按钮
    const clearBtn = wrapper.find('.at-empty button');
    expect(clearBtn.exists()).toBe(true);
    expect(clearBtn.text()).toContain('清空筛选条件');
    await clearBtn.trigger('click');

    // 3. 验证触发了 pagination.reset() 与 AtengQueryForm 的 reset 回调
    expect(mockPagination.reset).toHaveBeenCalled();
    expect(onResetSpy).toHaveBeenCalled();
  });

  it('嵌套防双发：AtengTable 与 AtengQueryForm 同时传入 pagination 时仅触发一次检索/重置与一次 reset 事件', async () => {
    const onSearchSpy = vi.fn();
    const onResetSpy = vi.fn();
    const mockPagination = createMockPagination({
      records: ref([]),
      total: ref(0),
      query: reactive({ keyword: '双发检测' }),
    });

    wrapper = mount(AtengTable, {
      props: {
        pagination: mockPagination,
      },
      slots: {
        query: () =>
          h(
            AtengQueryForm,
            {
              pagination: mockPagination,
              onSearch: onSearchSpy,
              onReset: onResetSpy,
            },
            {
              default: () => [
                h(ElFormItem, { prop: 'keyword', label: '关键词' }, () =>
                  h(ElInput, { modelValue: '双发检测' }),
                ),
              ],
            },
          ),
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 1. 点击查询按钮：pagination.search 只应被调用 1 次
    await wrapper.find('.at-query-form__search-btn').trigger('click');
    expect(mockPagination.search).toHaveBeenCalledTimes(1);
    expect(onSearchSpy).toHaveBeenCalledTimes(1);

    // 2. 点击重置按钮：pagination.reset 只应被调用 1 次，且 emit('reset') 只应派发 1 次
    await wrapper.find('.at-query-form__reset-btn').trigger('click');
    expect(mockPagination.reset).toHaveBeenCalledTimes(1);
    expect(onResetSpy).toHaveBeenCalledTimes(1);

    // 3. 未传 searchLoading 时应自动同步 tableContext.loading
    (mockPagination.loading as { value: boolean }).value = true;
    await doubleWait();
    expect(wrapper.find('.at-query-form__search-btn').classes()).toContain('is-loading');
  });

  it('混合模式协同：AtengTable 仅传 :data 未接管分页而 AtengQueryForm 自带 :pagination 时仍正常执行请求并同步表格筛选态', async () => {
    const onResetSpy = vi.fn();
    const formPagination = createMockPagination({
      records: ref([]),
      total: ref(0),
      query: reactive({ keyword: '独立分页' }),
    });

    wrapper = mount(AtengTable, {
      props: {
        data: [],
      },
      slots: {
        query: () =>
          h(
            AtengQueryForm,
            {
              pagination: formPagination,
              onReset: onResetSpy,
            },
            {
              default: () => [
                h(ElFormItem, { prop: 'keyword', label: '关键词' }, () =>
                  h(ElInput, { modelValue: '独立分页' }),
                ),
              ],
            },
          ),
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    await wrapper.find('.at-query-form__search-btn').trigger('click');
    await doubleWait();
    expect(formPagination.search).toHaveBeenCalledTimes(1);
    expect(wrapper.find('.at-empty--search').exists()).toBe(true);

    await wrapper.find('.at-query-form__reset-btn').trigger('click');
    await doubleWait();
    expect(formPagination.reset).toHaveBeenCalledTimes(1);
    expect(onResetSpy).toHaveBeenCalledTimes(1);
  });

  it('自定义 empty 插槽：优先渲染用户传入的 empty 插槽内容', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: [],
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
        empty: () => h('div', { class: 'custom-empty-slot' }, '自定义暂无数据内容'),
      },
      attachTo: document.body,
    });

    await doubleWait();

    expect(wrapper.find('.custom-empty-slot').exists()).toBe(true);
    expect(wrapper.text()).toContain('自定义暂无数据内容');
    expect(wrapper.find('.at-empty').exists()).toBe(false);
  });

  it('企业级工具栏：默认渲染工具栏并在 tools 禁用或指定子集时自适应', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 默认工具栏存在
    expect(wrapper.find('.at-table__toolbar').exists()).toBe(true);
    expect(wrapper.find('.at-table__tools').exists()).toBe(true);
    expect(wrapper.findAll('.at-table__tool-btn').length).toBe(5);

    // 仅启用 refresh 和 stripe
    await wrapper.setProps({ tools: ['refresh', 'stripe'] });
    await doubleWait();
    expect(wrapper.findAll('.at-table__tool-btn').length).toBe(2);

    // 完全禁用工具栏
    await wrapper.setProps({ tools: false });
    await doubleWait();
    expect(wrapper.find('.at-table__toolbar').exists()).toBe(false);
  });

  it('工具栏交互：刷新、密度切换与斑马纹联动', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        density: 'default',
        stripe: false,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 1. 刷新按钮
    const refreshBtn = wrapper.find('button[aria-label="刷新"]');
    expect(refreshBtn.exists()).toBe(true);
    await refreshBtn.trigger('click');
    expect(wrapper.emitted('refresh')).toBeTruthy();

    // 2. 斑马纹按钮切换
    const stripeBtn = wrapper.find('button[aria-label="斑马纹"]');
    expect(stripeBtn.exists()).toBe(true);
    expect(stripeBtn.classes()).not.toContain('is-active');

    await stripeBtn.trigger('click');
    await doubleWait();
    expect(stripeBtn.classes()).toContain('is-active');
    expect(wrapper.emitted('update:stripe')?.[0]).toEqual([true]);

    // 再次点击取消斑马纹
    await stripeBtn.trigger('click');
    await doubleWait();
    expect(stripeBtn.classes()).not.toContain('is-active');
    expect(wrapper.emitted('update:stripe')?.[1]).toEqual([false]);
  });

  it('工具栏全屏与 ESC 退出键盘事件监听', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const fullscreenBtn = wrapper.find('button[aria-label="全屏"]');
    expect(fullscreenBtn.exists()).toBe(true);

    // 点击切换为全屏
    await fullscreenBtn.trigger('click');
    await doubleWait();
    expect(wrapper.classes()).toContain('at-table--fullscreen');
    expect(wrapper.emitted('fullscreen-change')?.[0]).toEqual([true]);

    // 按下 ESC 键退出全屏
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await doubleWait();
    expect(wrapper.classes()).not.toContain('at-table--fullscreen');
    expect(wrapper.emitted('fullscreen-change')?.[1]).toEqual([false]);
  });

  it('列配置 Popover 与本地 localStorage 持久化', async () => {
    const storageKey = 'test-table-storage-columns';
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
      },
      slots: {
        default: () => [
          h(ElTableColumn, { prop: 'id', label: '编号' }),
          h(ElTableColumn, { prop: 'username', label: '姓名' }),
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const colBtn = wrapper.find('button[aria-label="列设置"]');
    expect(colBtn.exists()).toBe(true);

    // 验证初始列均显示
    const vm = wrapper.vm as unknown as AtengTableInstance;
    expect(vm.columns.length).toBe(2);
    expect(vm.columns[0].visible).toBe(true);

    // 模拟取消勾选第一列 (编号)
    const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' });
    // 寻找 label 匹配 '编号' 的 checkbox
    const idCheckbox = checkboxes.find(c => {
      const text = c.text();
      return text.includes('编号');
    });
    expect(idCheckbox).toBeDefined();

    idCheckbox!.vm.$emit('update:modelValue', false);
    idCheckbox!.vm.$emit('change', false);
    await doubleWait();

    // 验证 localStorage 记录了更新
    const stored = localStorage.getItem(storageKey);
    expect(stored).toBeTruthy();
    const parsedStored = JSON.parse(stored!);
    expect(parsedStored.visible || parsedStored).toHaveProperty('id', false);

    // 验证当前生效列元数据中的 id 列 visible 已更新为 false
    expect(vm.columns[0].visible).toBe(false);

    // 点击重置按钮
    const resetBtn = wrapper.find('.at-table-column-setting__header button');
    if (resetBtn.exists()) {
      await resetBtn.trigger('click');
      await doubleWait();
      // 验证 localStorage 被清空，列恢复可见
      expect(localStorage.getItem(storageKey)).toBeNull();
      expect(vm.columns[0].visible).toBe(true);
    }
  });

  it('跨页多选与底部粘滞悬浮条：多选变更时动态滑出批量操作栏并派发事件', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        rowKey: 'id',
      },
      slots: {
        default: () => [
          h(ElTableColumn, { type: 'selection', width: 55 }),
          h(ElTableColumn, { prop: 'username', label: '姓名' }),
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 初始状态下无选中项，批量悬浮条不渲染
    expect(wrapper.find('.at-table__batch-bar').exists()).toBe(false);

    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    expect(tableEl.exists()).toBe(true);

    // 模拟选中两行
    const selectedItems = [mockData[0], mockData[1]];
    tableEl.vm.$emit('selection-change', selectedItems);
    await doubleWait();

    // 验证批量悬浮条已滑出
    const batchBar = wrapper.find('.at-table__batch-bar');
    expect(batchBar.exists()).toBe(true);
    expect(batchBar.text()).toContain('已选择 2 项');

    // 验证实例暴露的状态
    const vm = wrapper.vm as unknown as AtengTableInstance;
    expect(vm.selectedCount).toBe(2);
    expect(vm.selectedRows.length).toBe(2);

    // 验证事件派发
    expect(wrapper.emitted('selection-change')?.[0]).toEqual([selectedItems]);
    expect(wrapper.emitted('update:selectedRows')?.[0]).toEqual([selectedItems]);
  });

  it('清空勾选与批量操作插槽：支持点击清空按钮与自定义 batch-actions 作用域插槽', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        rowKey: 'id',
      },
      slots: {
        default: () => [
          h(ElTableColumn, { type: 'selection', width: 55 }),
          h(ElTableColumn, { prop: 'username', label: '姓名' }),
        ],
        'batch-actions': ({ selectedRows, clearSelection }) =>
          h(
            'button',
            {
              class: 'custom-batch-delete-btn',
              onClick: () => clearSelection(),
            },
            `批量删除 (${(selectedRows as unknown[]).length})`,
          ),
      },
      attachTo: document.body,
    });

    await doubleWait();

    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    tableEl.vm.$emit('selection-change', [mockData[0]]);
    await doubleWait();

    // 验证批量操作插槽正确渲染
    const customBtn = wrapper.find('.custom-batch-delete-btn');
    expect(customBtn.exists()).toBe(true);
    expect(customBtn.text()).toContain('批量删除 (1)');

    // 触发清空
    const clearBtn = wrapper.find('.at-table__batch-bar-clear');
    expect(clearBtn.exists()).toBe(true);
    await clearBtn.trigger('click');
    await doubleWait();

    // 验证清空后批量条隐藏
    expect(wrapper.find('.at-table__batch-bar').exists()).toBe(false);
    const vm = wrapper.vm as unknown as AtengTableInstance;
    expect(vm.selectedCount).toBe(0);
    expect(vm.selectedRows.length).toBe(0);
  });

  it('Vue 3.5 SFC 原生泛型全链路打通：Props、Emits、Slots 与 Expose 强类型推导完整闭环', async () => {
    interface MemberItem {
      id: string;
      username: string;
      age: number;
      role: string;
    }

    const members: MemberItem[] = [
      { id: 'm1', username: '张三', age: 28, role: 'Tech Lead' },
      { id: 'm2', username: '李四', age: 32, role: 'Architect' },
    ];

    let capturedSlotRows: MemberItem[] = [];
    let capturedEmittedRows: MemberItem[] = [];

    wrapper = mount(AtengTable as unknown as new () => { $props: AtengTableProps<MemberItem> }, {
      props: {
        data: members,
        rowKey: 'id',
      },
      slots: {
        default: () => [
          h(ElTableColumn, { type: 'selection', width: 55 }),
          h(ElTableColumn, { prop: 'username', label: '成员名称' }),
        ],
        'batch-actions': (scope: { selectedRows: MemberItem[]; clearSelection: () => void }) => {
          capturedSlotRows = scope.selectedRows;
          return h(
            'button',
            { class: 'custom-batch-btn', onClick: scope.clearSelection },
            '批量操作',
          );
        },
      },
      attrs: {
        onSelectionChange: (selection: MemberItem[]) => {
          capturedEmittedRows = selection;
        },
      },
      attachTo: document.body,
    });

    await doubleWait();

    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    tableEl.vm.$emit('selection-change', [members[0]]);
    await doubleWait();

    // 1. 验证插槽作用域类型与运行态数据
    expect(capturedSlotRows).toHaveLength(1);
    expect(capturedSlotRows[0].username).toBe('张三');
    expect(capturedSlotRows[0].role).toBe('Tech Lead');

    // 2. 验证事件派发类型与运行态数据
    expect(capturedEmittedRows).toHaveLength(1);
    expect(capturedEmittedRows[0].id).toBe('m1');

    // 3. 验证实例能力强类型推导与交互
    const tableInstance = wrapper.vm as unknown as {
      selectedRows: MemberItem[];
      selectedCount: number;
      getSelectionRows: () => MemberItem[];
      clearSelection: () => void;
    };
    expect(tableInstance.selectedRows[0].age).toBe(28);
    expect(tableInstance.getSelectionRows()[0].role).toBe('Tech Lead');

    // 4. 清空选中
    tableInstance.clearSelection();
    await doubleWait();
    expect(tableInstance.selectedCount).toBe(0);
  });

  it('批量悬浮条开关：支持通过 showBatchBar: false 显式关闭', async () => {
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        rowKey: 'id',
        showBatchBar: false,
      },
      slots: {
        default: () => [
          h(ElTableColumn, { type: 'selection', width: 55 }),
          h(ElTableColumn, { prop: 'username', label: '姓名' }),
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    tableEl.vm.$emit('selection-change', [mockData[0]]);
    await doubleWait();

    // 即使有选中项，也不展示批量条
    expect(wrapper.find('.at-table__batch-bar').exists()).toBe(false);
  });

  it('列配置纯原生 HTML5 拖拽排序与顺序持久化', async () => {
    const storageKey = 'test-table-drag-order';
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
      },
      slots: {
        default: () => [
          h(ElTableColumn, { prop: 'id', label: '编号' }),
          h(ElTableColumn, { prop: 'username', label: '姓名' }),
          h(ElTableColumn, { prop: 'age', label: '年龄' }),
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 点击打开列设置 Popover
    const colBtn = wrapper.find('button[aria-label="列设置"]');
    await colBtn.trigger('click');
    await doubleWait();

    const items = document.querySelectorAll('.at-table-column-setting__item');
    expect(items.length).toBe(3);

    // 抓手存在
    expect(items[0].querySelector('.at-table-column-setting__handle')).toBeTruthy();

    // 模拟拖拽：将第 2 列 (姓名, index=1) 拖到第 0 列 (index=0)
    const dragEvent = new Event('dragstart', { bubbles: true });
    items[1].dispatchEvent(dragEvent);

    const dragOverEvent = new Event('dragover', { bubbles: true });
    items[0].dispatchEvent(dragOverEvent);

    const dropEvent = new Event('drop', { bubbles: true });
    items[0].dispatchEvent(dropEvent);
    await doubleWait();

    const vm = wrapper.vm as unknown as AtengTableInstance;
    expect(vm.columns[0].prop).toBe('username');
    expect(vm.columns[1].prop).toBe('id');

    // 验证 localStorage 持久化了 order
    const stored = localStorage.getItem(storageKey);
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored!);
    expect(parsed.order).toEqual(['username', 'id', 'age']);
    expect(wrapper.emitted('columns-change')).toBeTruthy();
  });

  it('autoHeight 视口自适应高度：开启后动态计算剩余空间并通过 el-table:height 驱动', async () => {
    // 模拟窗口高度与 DOM getBoundingClientRect
    Object.defineProperty(window, 'innerHeight', { value: 900, writable: true });

    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        autoHeight: 40,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 验证 ElTable 接收到了计算后的 height 属性
    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    expect(tableEl.props('height')).toBeDefined();
    expect(typeof tableEl.props('height')).toBe('number');
  });

  it('autoHeight 动态响应式切换与确定性清理', async () => {
    Object.defineProperty(window, 'innerHeight', { value: 800, writable: true });

    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        autoHeight: false,
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const tableEl = wrapper.findComponent({ name: 'ElTable' });
    // autoHeight=false 时，height 为 undefined
    expect(tableEl.props('height')).toBeUndefined();

    // 动态开启 autoHeight
    await wrapper.setProps({ autoHeight: 40 });
    await doubleWait();

    // 动态计算出高度注入 ElTable
    expect(tableEl.props('height')).toBeDefined();
    expect(typeof tableEl.props('height')).toBe('number');

    // 动态关闭 autoHeight
    await wrapper.setProps({ autoHeight: false });
    await doubleWait();

    expect(tableEl.props('height')).toBeUndefined();

    wrapper.unmount();
    wrapper = null;
  });

  it('列宽拖拽调整与本地持久化记忆：拖拽列宽后写入 localStorage，重新挂载后正确回填列宽', async () => {
    const storageKey = 'test_table_col_resize';
    localStorage.removeItem(storageKey);

    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
        columns: [
          { prop: 'username', label: '用户名', width: 100 },
          { prop: 'age', label: '年龄', width: 80 },
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 1. 模拟 ElTable 触发 header-dragend
    const elTable = wrapper.findComponent({ name: 'ElTable' });
    expect(elTable.exists()).toBe(true);

    elTable.vm.$emit(
      'header-dragend',
      160,
      100,
      { property: 'username', label: '用户名' },
      new MouseEvent('mouseup'),
    );

    await doubleWait();

    // 2. 验证 localStorage 持久化了 widths
    const persistedRaw = localStorage.getItem(storageKey);
    expect(persistedRaw).not.toBeNull();
    const persisted = JSON.parse(persistedRaw!);
    expect(persisted.widths).toBeDefined();
    expect(persisted.widths['username']).toBe(160);

    // 3. 验证 header-dragend 派发了最新列宽与原始列宽
    const dragendEvents = wrapper.emitted('header-dragend');
    expect(dragendEvents).toBeTruthy();
    expect(dragendEvents![0][0]).toBe(160);
    expect(dragendEvents![0][1]).toBe(100);

    wrapper.unmount();
    wrapper = null;

    // 4. 重新挂载，验证列宽自动从 localStorage 回填
    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
        columns: [
          { prop: 'username', label: '用户名', width: 100 },
          { prop: 'age', label: '年龄', width: 80 },
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const vm = wrapper.vm as unknown as { columns: Array<{ prop?: string; width?: number }> };
    const userCol = vm.columns.find(c => c.prop === 'username');
    expect(userCol?.width).toBe(160);

    localStorage.removeItem(storageKey);
    wrapper.unmount();
    wrapper = null;
  });

  it('列宽防塌陷安全阈值：拖拽宽度低于 minResizeWidth 时自动保底为最小阈值', async () => {
    const storageKey = 'test_table_min_resize';
    localStorage.removeItem(storageKey);

    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
        minResizeWidth: 50,
        columns: [{ prop: 'username', label: '用户名', width: 100 }],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const elTable = wrapper.findComponent({ name: 'ElTable' });
    // 模拟用户误拖拽至 10px
    elTable.vm.$emit(
      'header-dragend',
      10,
      100,
      { property: 'username', label: '用户名' },
      new MouseEvent('mouseup'),
    );

    await doubleWait();

    const persisted = JSON.parse(localStorage.getItem(storageKey)!);
    // 自动被保底为 minResizeWidth (50px)
    expect(persisted.widths['username']).toBe(50);

    localStorage.removeItem(storageKey);
    wrapper.unmount();
    wrapper = null;
  });

  it('列配置重置联动：点击 Popover 重置按钮时清空持久化的 widths 并恢复初始列宽', async () => {
    const storageKey = 'test_table_reset_widths';
    localStorage.removeItem(storageKey);

    // 预置已有自定义列宽
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        order: ['username', 'age'],
        visible: { username: true, age: true },
        widths: { username: 220, age: 140 },
      }),
    );

    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
        columns: [
          { prop: 'username', label: '用户名', width: 100 },
          { prop: 'age', label: '年龄', width: 80 },
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    const vm = wrapper.vm as unknown as { columns: Array<{ prop?: string; width?: number }> };
    expect(vm.columns.find(c => c.prop === 'username')?.width).toBe(220);

    // 打开列设置 Popover 并点击重置按钮
    const colBtn = wrapper.find('button[aria-label="列设置"]');
    if (colBtn.exists()) {
      await colBtn.trigger('click');
      await doubleWait();
    }

    const resetBtn = (document.body.querySelector('.at-table-column-setting__header button') ||
      wrapper.find('.at-table-column-setting__header button').element) as HTMLButtonElement | null;
    expect(resetBtn).not.toBeNull();
    resetBtn?.click();
    await doubleWait();

    // localStorage 中该 key 已被清除
    expect(localStorage.getItem(storageKey)).toBeNull();

    // 列宽恢复为初始定义的 100 与 80
    expect(vm.columns.find(c => c.prop === 'username')?.width).toBe(100);
    expect(vm.columns.find(c => c.prop === 'age')?.width).toBe(80);

    wrapper.unmount();
    wrapper = null;
  });

  it('禁用列宽拖拽：enableColumnResize 为 false 时向列注入 resizable=false 且拖拽事件被拦截', async () => {
    const storageKey = 'test_table_disable_resize';
    localStorage.removeItem(storageKey);

    wrapper = mount(AtengTable, {
      props: {
        data: mockData,
        storageKey,
        enableColumnResize: false,
        columns: [
          { prop: 'username', label: '用户名', width: 100 },
          { prop: 'age', label: '年龄', width: 80 },
        ],
      },
      attachTo: document.body,
    });

    await doubleWait();

    // 验证 ElTableColumn 接收到的 resizable 属性为 false
    const columns = wrapper.findAllComponents({ name: 'ElTableColumn' });
    const userColComponent = columns.find(c => c.props('prop') === 'username');
    expect(userColComponent?.props('resizable')).toBe(false);

    const elTable = wrapper.findComponent({ name: 'ElTable' });
    elTable.vm.$emit(
      'header-dragend',
      180,
      100,
      { property: 'username', label: '用户名' },
      new MouseEvent('mouseup'),
    );

    await doubleWait();

    // 禁用时不应持久化存储
    expect(localStorage.getItem(storageKey)).toBeNull();

    localStorage.removeItem(storageKey);
    wrapper.unmount();
    wrapper = null;
  });

  describe('AtengTable 跨页多选记忆与 useSelection 深度集成测试', () => {
    it('跨页多选保持与雪花 ID 字符串安全：翻页后保留选中项并正确触发 update:selectedKeys', async () => {
      const page1Data = [
        { id: '1890123456789012345', username: '雪花用户1' },
        { id: '1890123456789012346', username: '雪花用户2' },
      ];
      const page2Data = [
        { id: '1890123456789012347', username: '雪花用户3' },
        { id: '1890123456789012348', username: '雪花用户4' },
      ];

      const pagination = createMockPagination({
        records: ref(page1Data),
      });

      wrapper = mount(AtengTable, {
        props: {
          pagination,
          reserveSelection: true,
          columns: [{ type: 'selection' }, { prop: 'username', label: '用户名' }],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const elTable = wrapper.findComponent({ name: 'ElTable' });
      // 模拟第一页勾选第一行
      elTable.vm.$emit('selection-change', [page1Data[0]]);
      await doubleWait();

      // 验证已触发 update:selectedKeys 与 update:selectedRows
      expect(wrapper.emitted('update:selectedKeys')?.[0]?.[0]).toEqual(['1890123456789012345']);
      expect(wrapper.emitted('update:selectedRows')?.[0]?.[0]).toEqual([page1Data[0]]);

      const vm = wrapper.vm as unknown as AtengTableInstance;
      expect(vm.selectedCount).toBe(1);
      expect(vm.selectedRows).toEqual([page1Data[0]]);

      // 模拟换页：pagination.records 变为第二页数据
      pagination.records.value = page2Data;
      await doubleWait();

      // 验证跨页记忆：即使当前页换为 page2，已选总数仍为 1，且包含第一页的雪花 ID
      expect(vm.selectedCount).toBe(1);
      expect(vm.selectedRows[0]?.id).toBe('1890123456789012345');

      // 清空选择
      vm.clearSelection();
      await doubleWait();

      expect(vm.selectedCount).toBe(0);
      expect(vm.selectedRows).toEqual([]);
    });

    it('重置列暴露方法：实例支持 resetColumns 门面直接调用', async () => {
      const storageKey = 'test_table_reset_columns_expose';
      localStorage.setItem(storageKey, JSON.stringify({ widths: { username: 200 } }));

      wrapper = mount(AtengTable, {
        props: {
          data: mockData,
          storageKey,
          columns: [{ prop: 'username', label: '用户名', width: 100 }],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const vm = wrapper.vm as unknown as AtengTableInstance;
      expect(typeof vm.resetColumns).toBe('function');
      vm.resetColumns();
      await doubleWait();

      expect(localStorage.getItem(storageKey)).toBeNull();
    });
  });

  describe('AtengTable 双卡分体表面与自适应分页收敛测试', () => {
    it('双卡分体表面结构：默认启用 surface="card"，.at-table__surface 包裹工具栏/表格/分页且与 #query 分离', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: mockData,
          total: 50,
        },
        slots: {
          query: () => h('div', { class: 'mock-query-slot' }, '检索条件'),
          'toolbar-left': () => h('button', { class: 'mock-toolbar-btn' }, '新建'),
          default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
        },
        attachTo: document.body,
      });

      await doubleWait();

      expect(wrapper.classes()).toContain('at-table--surface-card');
      expect(wrapper.classes()).not.toContain('at-table--surface-plain');

      const queryEl = wrapper.find('.at-table__query');
      const surfaceEl = wrapper.find('.at-table__surface');
      expect(queryEl.exists()).toBe(true);
      expect(surfaceEl.exists()).toBe(true);

      // #query 位于 .at-table__surface 之外，工具栏/主体/分页收拢于 .at-table__surface 之内
      expect(surfaceEl.find('.at-table__query').exists()).toBe(false);
      expect(surfaceEl.find('.at-table__toolbar').exists()).toBe(true);
      expect(surfaceEl.find('.at-table__main').exists()).toBe(true);
      expect(surfaceEl.find('.at-table__pagination').exists()).toBe(true);

      // 切换为 surface="plain" 铺平外观
      await wrapper.setProps({ surface: 'plain' });
      await doubleWait();
      expect(wrapper.classes()).toContain('at-table--surface-plain');
      expect(wrapper.classes()).not.toContain('at-table--surface-card');
    });

    it('autoHeight 测量基准：从 .at-table__main 起算并扣减分页栏与表面底部内边距', async () => {
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        wrapper = mount(AtengTable, {
          props: {
            data: mockData,
            total: 50,
            autoHeight: false,
          },
          slots: {
            default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          },
          attachTo: document.body,
        });

        await doubleWait();

        const mainEl = wrapper.find('.at-table__main').element as HTMLElement;
        const paginationEl = wrapper.find('.at-table__pagination').element as HTMLElement;

        vi.spyOn(mainEl, 'getBoundingClientRect').mockReturnValue({
          top: 240,
          left: 0,
          right: 1000,
          bottom: 600,
          width: 1000,
          height: 360,
          x: 0,
          y: 240,
          toJSON: () => ({}),
        } as DOMRect);

        vi.spyOn(paginationEl, 'getBoundingClientRect').mockReturnValue({
          top: 620,
          left: 0,
          right: 1000,
          bottom: 664,
          width: 1000,
          height: 44,
          x: 0,
          y: 620,
          toJSON: () => ({}),
        } as DOMRect);

        // card 模式下扣减分页高度 44 + 表面默认底内边距 16 + bottomOffset 32 => 900 - 240 - 44 - 16 - 32 = 568
        await wrapper.setProps({ autoHeight: 32 });
        await doubleWait();

        const elTable = wrapper.findComponent({ name: 'ElTable' });
        expect(elTable.props('height')).toBe(568);

        // plain 模式下无需扣减表面底内边距 => 900 - 240 - 44 - 0 - 32 = 584
        await wrapper.setProps({ surface: 'plain' });
        await doubleWait();
        expect(elTable.props('height')).toBe(584);

        // 全屏模式下剥离表面底部内边距，恢复 card 并开启全屏 => 900 - 240 - 44 - 0 - 32 = 584
        await wrapper.setProps({ surface: 'card' });
        await doubleWait();
        await wrapper.find('button[aria-label="全屏"]').trigger('click');
        await doubleWait();
        expect(wrapper.classes()).toContain('at-table--fullscreen');
        expect(wrapper.find('.at-table__surface').exists()).toBe(true);
        expect(elTable.props('height')).toBe(584);

        // 退出全屏，total 为 0 且自动隐藏分页时，分页扣减为 0 => 900 - 240 - 0 - 16 - 32 = 612
        await wrapper.find('button[aria-label="还原"]').trigger('click');
        await wrapper.setProps({ total: 0 });
        await doubleWait();
        expect(elTable.props('height')).toBe(612);
      } finally {
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });

    it('paginationAlign 分页对齐：默认 between 自动注入 -> 分组，支持切换 end 及非 total 布局与 #pagination 插槽', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: mockData,
          total: 50,
        },
        slots: {
          default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const paginationContainer = wrapper.find('.at-table__pagination');
      const elPagination = wrapper.findComponent({ name: 'ElPagination' });

      // 默认 between，且自动在 total 后插入 ->
      expect(paginationContainer.classes()).toContain('at-table__pagination--between');
      expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next, jumper');

      // 切换为 end
      await wrapper.setProps({ paginationAlign: 'end' });
      await doubleWait();
      expect(paginationContainer.classes()).toContain('at-table__pagination--end');
      expect(elPagination.props('layout')).toBe('total, sizes, prev, pager, next, jumper');

      // end 模式下即使 layout 显式包含 ->，也应剥离并靠右
      await wrapper.setProps({
        paginationAlign: 'end',
        paginationLayout: 'total, ->, prev, pager, next',
      });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('total, prev, pager, next');

      // 自定义无 total 布局时，即使 between 也不强行注入 ->
      await wrapper.setProps({
        paginationAlign: 'between',
        paginationLayout: 'prev, pager, next',
      });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('prev, pager, next');
      expect(paginationContainer.classes()).toContain('at-table__pagination--no-split');

      // total 在末尾时，不注入尾随 ->
      await wrapper.setProps({
        paginationLayout: 'prev, pager, next, total',
      });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('prev, pager, next, total');

      // 已包含 -> 时不重复注入
      await wrapper.setProps({
        paginationLayout: 'total, ->, prev, pager, next',
      });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('total, ->, prev, pager, next');
      wrapper.unmount();

      // 自定义 #pagination 插槽支持 between / end 类名与 total=0 强制展示
      wrapper = mount(AtengTable, {
        props: {
          data: [],
          total: 0,
          showPagination: true,
        },
        slots: {
          default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          pagination: () => h('div', { class: 'custom-slot-pager' }, '自定义分页'),
        },
        attachTo: document.body,
      });
      await doubleWait();

      const slotContainer = wrapper.find('.at-table__pagination');
      expect(slotContainer.exists()).toBe(true);
      expect(slotContainer.find('.custom-slot-pager').exists()).toBe(true);
      expect(slotContainer.classes()).toContain('at-table__pagination--between');

      await wrapper.setProps({ paginationAlign: 'end' });
      await doubleWait();
      expect(slotContainer.classes()).toContain('at-table__pagination--end');
    });

    it('空数据与单页收敛：total=0 默认隐藏分页（显式 showPagination=true 可覆盖），单页默认收敛 jumper', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: [],
          total: 0,
        },
        slots: {
          default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
        },
        attachTo: document.body,
      });

      await doubleWait();

      // 1. total=0 默认隐藏分页条
      expect(wrapper.find('.at-table__pagination').exists()).toBe(false);

      // 2. 显式 showPagination=true 优先级最高，强制展示
      await wrapper.setProps({ showPagination: true });
      await doubleWait();
      expect(wrapper.find('.at-table__pagination').exists()).toBe(true);

      // 3. hidePaginationOnEmpty=false 且 showPagination 未传时，total=0 也展示
      await wrapper.setProps({ showPagination: undefined, hidePaginationOnEmpty: false });
      await doubleWait();
      expect(wrapper.find('.at-table__pagination').exists()).toBe(true);

      // 4. 恢复 hidePaginationOnEmpty=true，切换到单页（total=8, size=10）时隐藏 jumper
      await wrapper.setProps({
        hidePaginationOnEmpty: true,
        data: mockData,
        total: 8,
        size: 10,
      });
      await doubleWait();
      const elPagination = wrapper.findComponent({ name: 'ElPagination' });
      expect(elPagination.exists()).toBe(true);
      expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next');

      // 5. 关闭 hideJumperOnSinglePage 时保留 jumper
      await wrapper.setProps({ hideJumperOnSinglePage: false });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next, jumper');

      // 6. 恢复 hideJumperOnSinglePage=true，翻到多页（total=25, size=10）时自动恢复 jumper
      await wrapper.setProps({ hideJumperOnSinglePage: true, total: 25, size: 10 });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next, jumper');

      // 7. 极简仅传 'jumper' 时单页不置空保底
      await wrapper.setProps({ total: 8, size: 10, paginationLayout: 'jumper' });
      await doubleWait();
      expect(elPagination.props('layout')).toBe('jumper');
    });

    it('窄容器响应式分页降级：基于 ResizeObserver 在 <640px / <480px 渐进精简，并在卸载时断开监听', async () => {
      interface ObserverRecord {
        callback: ResizeObserverCallback;
        target: Element | null;
        disconnected: boolean;
      }
      const observers: ObserverRecord[] = [];

      class MockResizeObserver {
        private record: ObserverRecord;
        constructor(callback: ResizeObserverCallback) {
          this.record = { callback, target: null, disconnected: false };
          observers.push(this.record);
        }
        observe(target: Element) {
          this.record.target = target;
        }
        disconnect() {
          this.record.disconnected = true;
        }
        unobserve() {}
      }

      const originalRO = globalThis.ResizeObserver;
      globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

      const triggerWidth = async (width: number) => {
        const rootEl = wrapper?.element as Element | undefined;
        const rootObservers = observers.filter(
          item => item.target === rootEl && !item.disconnected,
        );
        expect(rootObservers.length).toBeGreaterThan(0);
        for (const item of rootObservers) {
          item.callback(
            [
              {
                contentRect: { width } as DOMRectReadOnly,
                target: item.target!,
              } as ResizeObserverEntry,
            ],
            {} as ResizeObserver,
          );
        }
        await doubleWait();
      };

      try {
        wrapper = mount(AtengTable, {
          props: {
            data: mockData,
            total: 100,
            paginationPagerCount: 9,
          },
          slots: {
            default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          },
          attachTo: document.body,
        });

        await doubleWait();
        const rootObserver = observers.find(item => item.target === wrapper?.element);
        expect(rootObserver).toBeDefined();

        const elPagination = wrapper.findComponent({ name: 'ElPagination' });

        // 1. 宽容器 (>= 640px)
        await triggerWidth(900);
        expect(elPagination.props('pagerCount')).toBe(9);
        expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next, jumper');
        expect(elPagination.props('size')).toBeUndefined();

        // 2. 窄容器 (< 640px, >= 480px): 降级 pagerCount=5 且隐藏 jumper
        await triggerWidth(560);
        expect(elPagination.props('pagerCount')).toBe(5);
        expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next');
        expect(elPagination.props('size')).toBeUndefined();

        // 3. 超窄容器 (< 480px): 进一步隐藏 sizes 并切换 small
        await triggerWidth(400);
        expect(elPagination.props('pagerCount')).toBe(5);
        expect(elPagination.props('layout')).toBe('total, ->, prev, pager, next');
        expect(elPagination.props('size')).toBe('small');

        // 4. 关闭 responsivePagination 后立即恢复桌面态
        await wrapper.setProps({ responsivePagination: false });
        await doubleWait();
        expect(elPagination.props('pagerCount')).toBe(9);
        expect(elPagination.props('layout')).toBe('total, ->, sizes, prev, pager, next, jumper');
        expect(elPagination.props('size')).toBeUndefined();

        // 5. 开启后再动态关闭 autoHeight，响应式分页监听仍保持存活
        await wrapper.setProps({ responsivePagination: true, autoHeight: true });
        await doubleWait();
        await wrapper.setProps({ autoHeight: false });
        await doubleWait();
        await triggerWidth(420);
        expect(elPagination.props('size')).toBe('small');

        // 6. 非法偶数或越界 paginationPagerCount 安全规范化（6 -> 7, 3 -> 5）
        await triggerWidth(900);
        await wrapper.setProps({ paginationPagerCount: 6 });
        await doubleWait();
        expect(elPagination.props('pagerCount')).toBe(7);

        await wrapper.setProps({ paginationPagerCount: 3 });
        await doubleWait();
        expect(elPagination.props('pagerCount')).toBe(5);

        // 7. 卸载时确定性清理 AtengTable 自身的 ResizeObserver
        const rootEl = wrapper.element;
        const rootObservers = observers.filter(item => item.target === rootEl);
        expect(rootObservers.length).toBeGreaterThan(0);
        wrapper.unmount();
        wrapper = null;
        expect(rootObservers.every(item => item.disconnected)).toBe(true);
      } finally {
        globalThis.ResizeObserver = originalRO;
      }
    });
  });

  describe('AtengTable autoHeightMode 双模视口自适应与动态重算测试', () => {
    it('autoHeightMode 切换与 ElTable 内联样式清理：fixed 绑定 height，max 绑定 maxHeight，关闭时清空残留', async () => {
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        wrapper = mount(AtengTable, {
          props: {
            data: mockData,
            autoHeight: 32,
          },
          slots: {
            default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          },
          attachTo: document.body,
        });

        await doubleWait();

        const elTable = wrapper.findComponent({ name: 'ElTable' });
        const elTableDom = elTable.element as HTMLElement;

        // 1. 默认 fixed 模式：传 height，maxHeight 为 undefined
        expect(typeof elTable.props('height')).toBe('number');
        expect(elTable.props('maxHeight')).toBeUndefined();
        expect(elTableDom.style.height).toBeTruthy();
        expect(elTableDom.style.maxHeight).toBe('');

        // 2. 动态切换为 max 模式：传 maxHeight，height 为 undefined，且清理残留 style.height
        await wrapper.setProps({ autoHeightMode: 'max' });
        await doubleWait();
        expect(elTable.props('height')).toBeUndefined();
        expect(typeof elTable.props('maxHeight')).toBe('number');
        expect(elTableDom.style.height).toBe('');

        // 3. 模拟残留 inline max-height 后切回 fixed 模式：验证主动清理残留 style.maxHeight
        elTableDom.style.maxHeight = '500px';
        await wrapper.setProps({ autoHeightMode: 'fixed' });
        await doubleWait();
        expect(typeof elTable.props('height')).toBe('number');
        expect(elTable.props('maxHeight')).toBeUndefined();
        expect(elTableDom.style.maxHeight).toBe('');

        // 4. 动态关闭 autoHeight：同时清空 height 与 maxHeight 属性与内联样式
        await wrapper.setProps({ autoHeightMode: 'max' });
        await doubleWait();
        elTableDom.style.maxHeight = '500px';
        await wrapper.setProps({ autoHeight: false });
        await doubleWait();
        expect(elTable.props('height')).toBeUndefined();
        expect(elTable.props('maxHeight')).toBeUndefined();
        expect(elTableDom.style.height).toBe('');
        expect(elTableDom.style.maxHeight).toBe('');
      } finally {
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });

    it('autoHeight: 0 边界激活与关闭态 $attrs 原生 height/max-height 透传保留', async () => {
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        // 1. autoHeight=false 且传入 autoHeightMode="max" 保持惰性，不覆盖透传的 max-height
        wrapper = mount(AtengTable, {
          props: {
            data: mockData,
            total: 50,
            autoHeight: false,
            autoHeightMode: 'max',
          },
          attrs: {
            'max-height': 360,
          },
          slots: {
            default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          },
          attachTo: document.body,
        });

        await doubleWait();
        const elTable = wrapper.findComponent({ name: 'ElTable' });
        expect(elTable.props('maxHeight')).toBe(360);
        expect(elTable.props('height')).toBeUndefined();

        const mainEl = wrapper.find('.at-table__main').element as HTMLElement;
        const paginationEl = wrapper.find('.at-table__pagination').element as HTMLElement;
        vi.spyOn(mainEl, 'getBoundingClientRect').mockReturnValue({
          top: 240,
          left: 0,
          right: 1000,
          bottom: 600,
          width: 1000,
          height: 360,
          x: 0,
          y: 240,
          toJSON: () => ({}),
        } as DOMRect);
        vi.spyOn(paginationEl, 'getBoundingClientRect').mockReturnValue({
          top: 620,
          left: 0,
          right: 1000,
          bottom: 664,
          width: 1000,
          height: 44,
          x: 0,
          y: 620,
          toJSON: () => ({}),
        } as DOMRect);

        // 2. 传入 autoHeight: 0 时启用自适应且预留 0px => 900 - 240 - 44 - 16 - 0 = 600
        await wrapper.setProps({ autoHeight: 0 });
        await doubleWait();
        expect(elTable.props('maxHeight')).toBe(600);
        expect(elTable.props('height')).toBeUndefined();
      } finally {
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });

    it('表面底边框 borderBottomWidth 精确扣减与全屏 max 模式平滑适配恢复', async () => {
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });
      const realGetComputedStyle = window.getComputedStyle.bind(window);
      const getComputedStyleSpy = vi.spyOn(window, 'getComputedStyle');

      try {
        wrapper = mount(AtengTable, {
          props: {
            data: mockData,
            total: 50,
            autoHeight: false,
            autoHeightMode: 'max',
            surface: 'card',
          },
          slots: {
            default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          },
          attachTo: document.body,
        });

        await doubleWait();

        const surfaceEl = wrapper.find('.at-table__surface').element as HTMLElement;
        const mainEl = wrapper.find('.at-table__main').element as HTMLElement;
        const paginationEl = wrapper.find('.at-table__pagination').element as HTMLElement;

        vi.spyOn(mainEl, 'getBoundingClientRect').mockReturnValue({
          top: 240,
          left: 0,
          right: 1000,
          bottom: 600,
          width: 1000,
          height: 360,
          x: 0,
          y: 240,
          toJSON: () => ({}),
        } as DOMRect);
        vi.spyOn(paginationEl, 'getBoundingClientRect').mockReturnValue({
          top: 620,
          left: 0,
          right: 1000,
          bottom: 664,
          width: 1000,
          height: 44,
          x: 0,
          y: 620,
          toJSON: () => ({}),
        } as DOMRect);

        getComputedStyleSpy.mockImplementation((el: Element, pseudo?: string | null) => {
          if (el === surfaceEl) {
            return {
              paddingBottom: '16px',
              borderBottomStyle: 'solid',
              borderBottomWidth: '1px',
            } as unknown as CSSStyleDeclaration;
          }
          return realGetComputedStyle(el, pseudo);
        });

        // 1. card 模式下同时扣减 paddingBottom(16) 与 borderBottomWidth(1) => 900 - 240 - 44 - 16 - 1 - 16 = 583
        await wrapper.setProps({ autoHeight: 16 });
        await doubleWait();
        const elTable = wrapper.findComponent({ name: 'ElTable' });
        expect(elTable.props('maxHeight')).toBe(583);
        expect(elTable.props('height')).toBeUndefined();

        // 2. plain 模式下不扣减表面 padding 与 border => 900 - 240 - 44 - 0 - 0 - 16 = 600
        await wrapper.setProps({ surface: 'plain' });
        await doubleWait();
        expect(elTable.props('maxHeight')).toBe(600);

        // 3. 恢复 card 并进入全屏：仍按 max 模式输出且不扣减表面内边距与边框 => 600
        await wrapper.setProps({ surface: 'card' });
        await doubleWait();
        expect(elTable.props('maxHeight')).toBe(583);

        await wrapper.find('button[aria-label="全屏"]').trigger('click');
        await doubleWait();
        expect(wrapper.classes()).toContain('at-table--fullscreen');
        expect(elTable.props('maxHeight')).toBe(600);
        expect(elTable.props('height')).toBeUndefined();

        // 4. 退出全屏即时恢复扣减 => 583
        await wrapper.find('button[aria-label="还原"]').trigger('click');
        await doubleWait();
        expect(elTable.props('maxHeight')).toBe(583);
      } finally {
        getComputedStyleSpy.mockRestore();
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });

    it('辅助 ResizeObserver 与 expand-change / 分页 / 数据切换联动平滑重算并确定性销毁', async () => {
      interface ObserverRecord {
        callback: ResizeObserverCallback;
        targets: Element[];
        disconnected: boolean;
      }
      const observers: ObserverRecord[] = [];

      class MockResizeObserver {
        private record: ObserverRecord;
        constructor(callback: ResizeObserverCallback) {
          this.record = { callback, targets: [], disconnected: false };
          observers.push(this.record);
        }
        observe(target: Element) {
          this.record.targets.push(target);
        }
        disconnect() {
          this.record.disconnected = true;
        }
        unobserve() {}
      }

      const originalRO = globalThis.ResizeObserver;
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        wrapper = mount(AtengTable, {
          props: {
            data: mockData,
            total: 50,
            autoHeight: 16,
            autoHeightMode: 'max',
          },
          slots: {
            query: () => h('div', { class: 'mock-query-panel' }, '检索区域'),
            default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
          },
          attachTo: document.body,
        });

        await doubleWait();

        const queryEl = wrapper.find('.at-table__query').element as HTMLElement;
        const mainEl = wrapper.find('.at-table__main').element as HTMLElement;
        const paginationEl = wrapper.find('.at-table__pagination').element as HTMLElement;

        let mainTop = 200;
        vi.spyOn(mainEl, 'getBoundingClientRect').mockImplementation(
          () =>
            ({
              top: mainTop,
              left: 0,
              right: 1000,
              bottom: mainTop + 300,
              width: 1000,
              height: 300,
              x: 0,
              y: mainTop,
              toJSON: () => ({}),
            }) as DOMRect,
        );
        vi.spyOn(paginationEl, 'getBoundingClientRect').mockReturnValue({
          top: 620,
          left: 0,
          right: 1000,
          bottom: 664,
          width: 1000,
          height: 44,
          x: 0,
          y: 620,
          toJSON: () => ({}),
        } as DOMRect);

        // 1. 辅助 ResizeObserver 已独立绑定 .at-table__query
        const auxObserver = observers.find(
          item => item.targets.includes(queryEl) && !item.disconnected,
        );
        expect(auxObserver).toBeDefined();

        // 模拟 #query 展开导致 mainTop 下移至 280px，触发辅助 ResizeObserver 重算
        mainTop = 280;
        auxObserver!.callback([], {} as ResizeObserver);
        await doubleWait();

        const elTable = wrapper.findComponent({ name: 'ElTable' });
        // 900 - 280 - 44 - 16 - 16 = 544
        expect(elTable.props('maxHeight')).toBe(544);

        // 2. 模拟树形/展开行折叠触发 expand-change，并转发事件与触发 nextTick 重算
        mainTop = 260;
        elTable.vm.$emit('expand-change', mockData[0], true);
        await doubleWait();
        expect(wrapper.emitted('expand-change')?.[0]).toEqual([mockData[0], true]);
        // 900 - 260 - 44 - 16 - 16 = 564
        expect(elTable.props('maxHeight')).toBe(564);

        // 3. 模拟 total 切为 0 隐藏分页，重算恢复分页所占 44px => 608
        await wrapper.setProps({ total: 0 });
        await doubleWait();
        expect(elTable.props('maxHeight')).toBe(608);

        // 4. 卸载时断开 AtengTable 创建的全部 ResizeObserver（根观察器与辅助观察器）
        const rootEl = wrapper.element as Element;
        const toolbarEl = wrapper.find('.at-table__toolbar').element as Element;
        const atengObservedTargets = new Set([rootEl, queryEl, toolbarEl, paginationEl]);
        const atengObservers = observers.filter(item =>
          item.targets.some(target => atengObservedTargets.has(target)),
        );
        expect(atengObservers.length).toBeGreaterThanOrEqual(2);
        wrapper.unmount();
        wrapper = null;
        expect(atengObservers.every(item => item.disconnected)).toBe(true);
      } finally {
        globalThis.ResizeObserver = originalRO;
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });
  });

  describe('AtengTable defaultHiddenColumns 默认隐藏列契约测试', () => {
    it('插槽模式默认隐藏：支持按 prop / label / type 隐藏列、全选半选联动及列设置恢复显示', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: [
            { id: '1001', username: '张三', gender: '男', role: '架构师' },
            { id: '1002', username: '李四', gender: '女', role: '工程师' },
          ],
          defaultHiddenColumns: ['gender', '操作', 'index', '', 'gender', 'nonexistent_col'],
        },
        slots: {
          default: () => [
            h(ElTableColumn, { type: 'index', label: '', width: 55 }),
            h(ElTableColumn, { prop: 'username', label: '姓名' }),
            h(ElTableColumn, { prop: 'gender', label: '性别' }),
            h(ElTableColumn, { label: '操作', width: 120 }, () => '详情'),
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();

      // 1. vm.columns 保留全部 4 列元数据，其中命中 defaultHiddenColumns 的列 visible 为 false
      const vm = wrapper.vm as unknown as AtengTableInstance;
      expect(vm.columns.map(col => [col.prop || col.label || col.type, col.visible])).toEqual([
        ['index', false],
        ['username', true],
        ['gender', false],
        ['操作', false],
      ]);

      // 2. 表格主体仅渲染可见列，隐藏列不渲染
      const renderedColumns = wrapper
        .findAllComponents({ name: 'ElTableColumn' })
        .map(c => c.props('prop') || c.props('label') || c.props('type'));
      expect(renderedColumns).toEqual(['username']);
      const elTableText = wrapper.find('.el-table').text();
      expect(elTableText).toContain('姓名');
      expect(elTableText).not.toContain('性别');

      // 3. 打开列设置并验证顶部“全选”复选框呈现半选态，且计数为 (1/4)
      const colSettingBtn = wrapper.find('button[aria-label="列设置"]');
      await colSettingBtn.trigger('click');
      await doubleWait();

      const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' });
      const toggleAllCheckbox = checkboxes[0];
      expect(toggleAllCheckbox).toBeDefined();
      expect(toggleAllCheckbox.props('modelValue')).toBe(false);
      expect(toggleAllCheckbox.props('indeterminate')).toBe(true);
      const headerEl =
        document.body.querySelector('.at-table-column-setting__header') ||
        wrapper.find('.at-table-column-setting__header').element;
      expect(headerEl?.textContent).toContain('列展示 (1/4)');

      // 4. 在列设置中勾选恢复“性别”列后，该列恢复渲染并保留原始位置
      const genderCheckbox = checkboxes.find(c => c.text().includes('性别'));
      expect(genderCheckbox).toBeDefined();
      if (!genderCheckbox) {
        throw new Error('Expected gender checkbox to exist');
      }
      genderCheckbox.vm.$emit('update:modelValue', true);
      genderCheckbox.vm.$emit('change', true);
      await doubleWait();

      expect(
        wrapper
          .findAllComponents({ name: 'ElTableColumn' })
          .map(c => c.props('prop') || c.props('label') || c.props('type')),
      ).toEqual(['username', 'gender']);
      expect(wrapper.find('.el-table').text()).toContain('性别');

      // 5. 点击顶部全选复选框一键恢复全部列显示，半选态消除
      toggleAllCheckbox.vm.$emit('change', true);
      await doubleWait();
      expect(toggleAllCheckbox.props('modelValue')).toBe(true);
      expect(toggleAllCheckbox.props('indeterminate')).toBe(false);
      expect(
        wrapper
          .findAllComponents({ name: 'ElTableColumn' })
          .map(c => c.props('prop') || c.props('label') || c.props('type')),
      ).toEqual(['index', 'username', 'gender', '操作']);
    });

    it('边界场景：全部列均在 defaultHiddenColumns 中时半选为 false，点击全选可全部显示', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: mockData,
          defaultHiddenColumns: ['username', 'role'],
        },
        slots: {
          default: () => [
            h(ElTableColumn, { prop: 'username', label: '姓名' }),
            h(ElTableColumn, { prop: 'role', label: '角色' }),
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();

      await wrapper.find('button[aria-label="列设置"]').trigger('click');
      await doubleWait();

      const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' });
      const toggleAllCheckbox = checkboxes[0];
      expect(toggleAllCheckbox.props('modelValue')).toBe(false);
      expect(toggleAllCheckbox.props('indeterminate')).toBe(false);
      const headerEl =
        document.body.querySelector('.at-table-column-setting__header') ||
        wrapper.find('.at-table-column-setting__header').element;
      expect(headerEl?.textContent).toContain('列展示 (0/2)');
      expect(wrapper.findAllComponents({ name: 'ElTableColumn' })).toHaveLength(0);

      toggleAllCheckbox.vm.$emit('change', true);
      await doubleWait();

      expect(toggleAllCheckbox.props('modelValue')).toBe(true);
      expect(wrapper.findAllComponents({ name: 'ElTableColumn' })).toHaveLength(2);
    });

    it('配置列并集与持久化优先：storageKey 已持久化项覆盖默认值，点击重置或调用 resetColumns 还原 defaultHiddenColumns', async () => {
      const storageKey = 'test-default-hidden-priority';
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          order: ['username', 'gender', 'age', 'createTime', 'remark'],
          visible: { gender: true, age: false },
        }),
      );

      wrapper = mount(AtengTable, {
        props: {
          data: [
            {
              id: '1001',
              username: '张三',
              gender: '男',
              age: 25,
              createTime: '2026-10-01',
              remark: '备忘',
            },
          ],
          storageKey,
          defaultHiddenColumns: ['gender', 'createTime'],
          columns: [
            { prop: 'username', label: '姓名', visible: true },
            { prop: 'gender', label: '性别', visible: true },
            { prop: 'age', label: '年龄' },
            { prop: 'createTime', label: '创建时间', visible: true },
            { prop: 'remark', label: '备注', visible: false },
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const vm = wrapper.vm as unknown as AtengTableInstance;
      // 1. saved.visible[key] > 默认隐藏（col.visible === false || defaultHiddenColumns）> true
      // gender 因持久化 true 显示；age 因持久化 false 隐藏；createTime 未持久化命中 defaultHiddenColumns 隐藏；remark 因 col.visible === false 隐藏
      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', true],
        ['age', false],
        ['createTime', false],
        ['remark', false],
      ]);
      expect(
        wrapper.findAllComponents({ name: 'ElTableColumn' }).map(c => c.props('prop')),
      ).toEqual(['username', 'gender']);

      // 2. 点击列设置中的“重置”按钮：清空 storageKey，并按 col.visible === false || defaultHiddenColumns 还原默认显隐态
      await wrapper.find('button[aria-label="列设置"]').trigger('click');
      await doubleWait();
      const resetBtn = (document.body.querySelector('.at-table-column-setting__header button') ||
        wrapper.find('.at-table-column-setting__header button')
          .element) as HTMLButtonElement | null;
      expect(resetBtn).not.toBeNull();
      resetBtn?.click();
      await doubleWait();

      expect(localStorage.getItem(storageKey)).toBeNull();
      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', false],
        ['age', true],
        ['createTime', false],
        ['remark', false],
      ]);
      expect(wrapper.emitted('columns-change')).toBeTruthy();
      expect(
        wrapper.findAllComponents({ name: 'ElTableColumn' }).map(c => c.props('prop')),
      ).toEqual(['username', 'age']);

      // 3. 在插槽模式下直接勾选恢复后调用 vm.resetColumns()，同样还原 defaultHiddenColumns 初始态
      wrapper.unmount();
      const slotStorageKey = 'test-default-hidden-slot-reset';
      wrapper = mount(AtengTable, {
        props: {
          data: [{ id: '1001', username: '张三', gender: '男', createTime: '2026-10-01' }],
          storageKey: slotStorageKey,
          defaultHiddenColumns: ['gender', 'createTime'],
        },
        slots: {
          default: () => [
            h(ElTableColumn, { prop: 'username', label: '姓名' }),
            h(ElTableColumn, { prop: 'gender', label: '性别' }),
            h(ElTableColumn, { prop: 'createTime', label: '创建时间' }),
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();
      await wrapper.find('button[aria-label="列设置"]').trigger('click');
      await doubleWait();

      const slotCheckboxes = wrapper.findAllComponents({ name: 'ElCheckbox' });
      slotCheckboxes[0].vm.$emit('change', true);
      await doubleWait();

      const slotVm = wrapper.vm as unknown as AtengTableInstance;
      expect(slotVm.columns.every(c => c.visible)).toBe(true);
      expect(localStorage.getItem(slotStorageKey)).not.toBeNull();

      slotVm.resetColumns();
      await doubleWait();

      expect(localStorage.getItem(slotStorageKey)).toBeNull();
      expect(slotVm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', false],
        ['createTime', false],
      ]);
      expect(slotVm.columns).toHaveLength(3);
      const renderedSlotProps = wrapper
        .findAllComponents({ name: 'ElTableColumn' })
        .map(c => c.props('prop'));
      expect(renderedSlotProps).toEqual(['username']);
    });

    it('响应式更新与会话覆盖：无 storageKey 时保留手动覆盖/列序/列宽，等价内容不重算且静默不派发 columns-change', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: [
            {
              id: '1001',
              username: '张三',
              gender: '男',
              age: 25,
              createTime: '2026-10-01',
            },
          ],
          defaultHiddenColumns: ['gender'],
          columns: [
            { prop: 'username', label: '姓名', width: 120 },
            { prop: 'gender', label: '性别', width: 80 },
            { prop: 'age', label: '年龄', width: 90 },
            { prop: 'createTime', label: '创建时间', width: 160 },
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const vm = wrapper.vm as unknown as AtengTableInstance;
      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', false],
        ['age', true],
        ['createTime', true],
      ]);

      // 1. 用户未手动操作时，响应式替换 defaultHiddenColumns：gender 恢复显示，createTime 隐藏，且静默不触发 columns-change
      const emittedBeforeUpdate = wrapper.emitted('columns-change')?.length ?? 0;
      await wrapper.setProps({ defaultHiddenColumns: ['createTime'] });
      await doubleWait();

      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', true],
        ['age', true],
        ['createTime', false],
      ]);
      expect(wrapper.emitted('columns-change')?.length ?? 0).toBe(emittedBeforeUpdate);

      // 2. 切回 ['gender']，模拟用户手动勾选恢复 gender、拖拽列序 (age 移到首位) 与拖拽列宽 (username -> 200)
      await wrapper.setProps({ defaultHiddenColumns: ['gender'] });
      await doubleWait();
      await wrapper.find('button[aria-label="列设置"]').trigger('click');
      await doubleWait();

      const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' });
      const genderCheckbox = checkboxes.find(c => c.text().includes('性别'));
      expect(genderCheckbox).toBeDefined();
      if (!genderCheckbox) {
        throw new Error('Expected gender checkbox to exist');
      }
      genderCheckbox.vm.$emit('update:modelValue', true);
      genderCheckbox.vm.$emit('change', true);
      await doubleWait();

      const items = document.querySelectorAll('.at-table-column-setting__item');
      items[2].dispatchEvent(new Event('dragstart', { bubbles: true }));
      items[0].dispatchEvent(new Event('dragover', { bubbles: true }));
      items[0].dispatchEvent(new Event('drop', { bubbles: true }));
      await doubleWait();

      const elTable = wrapper.findComponent({ name: 'ElTable' });
      elTable.vm.$emit(
        'header-dragend',
        200,
        120,
        { property: 'username', label: '姓名' },
        new MouseEvent('mouseup'),
      );
      await doubleWait();

      expect(vm.columns.map(col => col.prop)).toEqual(['age', 'username', 'gender', 'createTime']);
      expect(vm.columns.find(col => col.prop === 'username')?.width).toBe(200);

      // 3. 传入内容等价但引用不同的数组（模拟父组件重渲染内联字面量），不触发重置也不派发事件
      const emittedBeforeEquivalent = wrapper.emitted('columns-change')?.length ?? 0;
      await wrapper.setProps({ defaultHiddenColumns: ['gender', 'gender', ''] });
      await doubleWait();
      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['age', true],
        ['username', true],
        ['gender', true],
        ['createTime', true],
      ]);
      expect(vm.columns.find(col => col.prop === 'username')?.width).toBe(200);
      expect(wrapper.emitted('columns-change')?.length ?? 0).toBe(emittedBeforeEquivalent);

      // 4. defaultHiddenColumns 真正变更为 ['gender', 'age']：已手动恢复的 gender 保持 true，未触碰的 age 变为 false，列序与列宽保留
      await wrapper.setProps({ defaultHiddenColumns: ['gender', 'age'] });
      await doubleWait();
      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['age', false],
        ['username', true],
        ['gender', true],
        ['createTime', true],
      ]);
      expect(vm.columns.find(col => col.prop === 'username')?.width).toBe(200);
      expect(wrapper.emitted('columns-change')?.length ?? 0).toBe(emittedBeforeEquivalent);

      // 5. 调用 resetColumns()：清空会话覆盖，完全还原初始顺序、初始宽度与最新 defaultHiddenColumns
      vm.resetColumns();
      await doubleWait();
      expect(vm.columns.map(col => [col.prop, col.visible, col.width])).toEqual([
        ['username', true, 120],
        ['gender', false, 80],
        ['age', false, 90],
        ['createTime', true, 160],
      ]);
    });

    it('部分持久化响应边界：有 storageKey 且仅持久化部分列时，defaultHiddenColumns 变化仅重算未持久化列', async () => {
      const storageKey = 'test-default-hidden-partial-persist';
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          visible: { gender: true },
        }),
      );

      wrapper = mount(AtengTable, {
        props: {
          data: [{ id: '1001', username: '张三', gender: '男', age: 25, createTime: '2026-10-01' }],
          storageKey,
          defaultHiddenColumns: ['gender', 'age'],
        },
        slots: {
          default: () => [
            h(ElTableColumn, { prop: 'username', label: '姓名' }),
            h(ElTableColumn, { prop: 'gender', label: '性别' }),
            h(ElTableColumn, { prop: 'age', label: '年龄' }),
            h(ElTableColumn, { prop: 'createTime', label: '创建时间' }),
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const vm = wrapper.vm as unknown as AtengTableInstance;
      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', true],
        ['age', false],
        ['createTime', true],
      ]);

      await wrapper.setProps({ defaultHiddenColumns: ['gender', 'createTime'] });
      await doubleWait();

      expect(vm.columns.map(col => [col.prop, col.visible])).toEqual([
        ['username', true],
        ['gender', true],
        ['age', true],
        ['createTime', false],
      ]);
    });
  });

  describe('树形表格插槽对齐回归 (#391)', () => {
    it('插槽模式渲染树形表格时，无子节点顶级叶子行与有子节点父行同级占位对齐', async () => {
      wrapper = mount(AtengTable, {
        props: {
          data: [
            {
              id: '1',
              deptName: '测试部门1',
              sort: 0,
              children: [{ id: '2', deptName: '测试部门2', sort: 0 }],
            },
            { id: '3', deptName: '平台总部', sort: 1 },
          ],
          rowKey: 'id',
          defaultExpandAll: true,
          treeProps: { children: 'children', hasChildren: 'hasChildren' },
          showPagination: false,
        },
        slots: {
          default: () => [
            h(
              ElTableColumn,
              { prop: 'deptName', label: '部门名称', minWidth: '220' },
              {
                default: ({ row }: { row: { deptName: string } }) => h('span', row.deptName),
              },
            ),
            h(ElTableColumn, { prop: 'sort', label: '排序', width: '88', align: 'center' }),
          ],
        },
        attachTo: document.body,
      });

      await doubleWait();

      const rows = wrapper.findAll('tbody tr');
      expect(rows).toHaveLength(3);
      const [parentRow, childRow, leafRow] = rows;

      // 顶级父行：渲染折叠图标
      expect(parentRow?.find('td .el-table__expand-icon').exists()).toBe(true);
      // 子行：渲染缩进 + 占位符
      expect(childRow?.find('td .el-table__indent').exists()).toBe(true);
      expect(childRow?.find('td .el-table__placeholder').exists()).toBe(true);
      // 顶级叶子行（平台总部）：同样应渲染 .el-table__placeholder，避免左偏错位
      const leafFirstCell = leafRow?.find('td .cell');
      expect(leafFirstCell?.text()).toContain('平台总部');
      expect(leafFirstCell?.find('.el-table__placeholder').exists()).toBe(true);
    });
  });

  describe('AtengTable autoHeight 顶偏动态重算、KeepAlive 校准与容器满高模式 (#392)', () => {
    it('顶偏三层监听与同 tick 合并调度：响应布局上下文、前置兄弟动态增删与 updateLayout 手动校准，并在卸载时全部释放', async () => {
      interface ResizeRecord {
        callback: ResizeObserverCallback;
        targets: Element[];
        disconnected: boolean;
      }
      interface MutationRecordItem {
        callback: MutationCallback;
        target: Node | null;
        disconnected: boolean;
      }
      const resizeRecords: ResizeRecord[] = [];
      const mutationRecords: MutationRecordItem[] = [];

      class MockResizeObserver {
        private record: ResizeRecord;
        constructor(callback: ResizeObserverCallback) {
          this.record = { callback, targets: [], disconnected: false };
          resizeRecords.push(this.record);
        }
        observe(target: Element) {
          this.record.targets.push(target);
        }
        disconnect() {
          this.record.disconnected = true;
        }
        unobserve() {}
      }

      class MockMutationObserver {
        private record: MutationRecordItem;
        constructor(callback: MutationCallback) {
          this.record = { callback, target: null, disconnected: false };
          mutationRecords.push(this.record);
        }
        observe(target: Node) {
          this.record.target = target;
        }
        disconnect() {
          this.record.disconnected = true;
        }
        takeRecords() {
          return [];
        }
      }

      const originalRO = globalThis.ResizeObserver;
      const originalMO = globalThis.MutationObserver;
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
      globalThis.MutationObserver = MockMutationObserver as unknown as typeof MutationObserver;
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        const headerHeight = ref('56px');
        const tabsHeight = ref('38px');
        const isMaximized = ref(false);
        const fitViewport = ref(false);
        const showBanner = ref(false);

        const HostComp = defineComponent({
          setup() {
            const proLayoutContext: AtengProLayoutContext = {
              collapsed: computed(() => false),
              asideWidth: computed(() => '220px'),
              headerHeight: computed(() => headerHeight.value),
              tabsHeight: computed(() => tabsHeight.value),
              layout: computed(() => 'side'),
              isMobile: computed(() => false),
              isMaximized: computed(() => isMaximized.value),
              toggleCollapse: () => {},
            };
            const pageContainerContext: AtengPageContainerContext = {
              fitViewport: computed(() => fitViewport.value),
              contentRef: ref(null),
              registerFooter: () => () => {},
              getScrollContainer: () => null,
            };
            provide(ATENG_PRO_LAYOUT_KEY, proLayoutContext);
            provide(PAGE_CONTAINER_INJECTION_KEY, pageContainerContext);
            return { showBanner };
          },
          render() {
            return h('div', { class: 'host-container' }, [
              this.showBanner ? h('div', { class: 'top-banner' }, '动态公告横幅') : null,
              h(
                AtengTable,
                {
                  ref: 'atengTable',
                  data: mockData,
                  total: 50,
                  autoHeight: 16,
                  autoHeightMode: 'fixed',
                },
                {
                  default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
                },
              ),
            ]);
          },
        });

        wrapper = mount(HostComp, { attachTo: document.body });
        await doubleWait();

        const atengWrapper = wrapper.findComponent(AtengTable);
        const elTable = wrapper.findComponent({ name: 'ElTable' });
        const mainEl = wrapper.find('.at-table__main').element as HTMLElement;
        const paginationEl = wrapper.find('.at-table__pagination').element as HTMLElement;
        const hostEl = wrapper.find('.host-container').element as HTMLElement;

        let mainTop = 200;
        const mainRectSpy = vi.spyOn(mainEl, 'getBoundingClientRect').mockImplementation(
          () =>
            ({
              top: mainTop,
              left: 0,
              right: 1000,
              bottom: mainTop + 300,
              width: 1000,
              height: 300,
              x: 0,
              y: mainTop,
              toJSON: () => ({}),
            }) as DOMRect,
        );
        vi.spyOn(paginationEl, 'getBoundingClientRect').mockReturnValue({
          top: 620,
          left: 0,
          right: 1000,
          bottom: 664,
          width: 1000,
          height: 44,
          x: 0,
          y: 620,
          toJSON: () => ({}),
        } as DOMRect);

        // 先通过 updateLayout 同步初始校准，验证计算基准 900 - 200 - 44 - 16 - 16 = 624
        const tableExpose = atengWrapper.vm as unknown as AtengTableInstance;
        const originalDoLayout = tableExpose.tableRef?.doLayout;
        const doLayoutSpy = vi.fn(() => {
          originalDoLayout?.();
        });
        if (tableExpose.tableRef) {
          tableExpose.tableRef.doLayout = doLayoutSpy;
        }
        tableExpose.updateLayout();
        await doubleWait();
        expect(elTable.props('height')).toBe(624);
        expect(doLayoutSpy).toHaveBeenCalled();

        // 1. 同 tick 内连续变更 ProLayout 与 PageContainer 多项上下文：仅合并触发 1 次重算
        mainRectSpy.mockClear();
        mainTop = 140;
        headerHeight.value = '64px';
        tabsHeight.value = '48px';
        isMaximized.value = true;
        fitViewport.value = true;
        await doubleWait();
        expect(elTable.props('height')).toBe(684);
        expect(mainRectSpy).toHaveBeenCalledTimes(1);

        // 2. 在父容器内插入前置兄弟节点：MutationObserver 触发同步前置兄弟 ResizeObserver 并重算
        const parentMO = mutationRecords.find(r => r.target === hostEl && !r.disconnected);
        expect(parentMO).toBeDefined();

        showBanner.value = true;
        await doubleWait();
        const bannerEl = wrapper.find('.top-banner').element as HTMLElement;
        mainTop = 260;
        parentMO!.callback([], {} as MutationObserver);
        await doubleWait();
        // 900 - 260 - 44 - 16 - 16 = 564
        expect(elTable.props('height')).toBe(564);

        // 前置兄弟高度二次变化（ResizeObserver 触发重算）
        const siblingObserver = resizeRecords.find(
          r => r.targets.includes(bannerEl) && !r.disconnected,
        );
        expect(siblingObserver).toBeDefined();
        mainTop = 300;
        siblingObserver!.callback([], {} as ResizeObserver);
        await doubleWait();
        // 900 - 300 - 44 - 16 - 16 = 524
        expect(elTable.props('height')).toBe(524);

        // 3. 手动调用 updateLayout 应对跨多层祖先偏移
        doLayoutSpy.mockClear();
        mainTop = 220;
        tableExpose.updateLayout();
        await doubleWait();
        // 900 - 220 - 44 - 16 - 16 = 604
        expect(elTable.props('height')).toBe(604);
        expect(doLayoutSpy).toHaveBeenCalled();

        // 高度未发生改变时调用 updateLayout 仍会触发 ElTable.doLayout 校准布局
        doLayoutSpy.mockClear();
        tableExpose.updateLayout();
        expect(doLayoutSpy).toHaveBeenCalledTimes(1);

        // 4. 组件卸载时断开全部 AtengTable 自身的 ResizeObserver 与 MutationObserver
        const toolbarEl = wrapper.find('.at-table__toolbar').element as Element;
        const atengObservedTargets = new Set<Element>([
          atengWrapper.element as Element,
          toolbarEl,
          paginationEl,
          bannerEl,
        ]);
        const atengObservers = resizeRecords.filter(r =>
          r.targets.some(target => atengObservedTargets.has(target)),
        );
        expect(atengObservers.length).toBeGreaterThanOrEqual(3);
        wrapper.unmount();
        wrapper = null;
        expect(parentMO!.disconnected).toBe(true);
        expect(siblingObserver!.disconnected).toBe(true);
        expect(atengObservers.every(r => r.disconnected)).toBe(true);
      } finally {
        globalThis.ResizeObserver = originalRO;
        globalThis.MutationObserver = originalMO;
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });

    it('不可见态守卫与 KeepAlive 激活校准：失活或 display:none 时冻结高度不误算，onActivated 后校准并调用 doLayout', async () => {
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        const activeTab = ref<'table' | 'other'>('table');
        const mainTopRef = ref(240);
        const doLayoutSpy = vi.fn();

        const TableTab = defineComponent({
          name: 'TableTab',
          render() {
            return h(
              AtengTable,
              {
                ref: 'tbl',
                data: mockData,
                total: 50,
                autoHeight: 16,
                autoHeightMode: 'fixed',
              },
              {
                default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
              },
            );
          },
        });

        const OtherTab = defineComponent({
          name: 'OtherTab',
          render() {
            return h('div', { class: 'other-tab-panel' }, '其他缓存页签');
          },
        });

        const KeepAliveHost = defineComponent({
          render() {
            return h('div', { class: 'keepalive-host' }, [
              h(KeepAlive, null, {
                default: () => (activeTab.value === 'table' ? h(TableTab) : h(OtherTab)),
              }),
            ]);
          },
        });

        wrapper = mount(KeepAliveHost, { attachTo: document.body });
        await doubleWait();

        const atengWrapper = wrapper.findComponent(AtengTable);
        const elTable = atengWrapper.findComponent({ name: 'ElTable' });
        const mainEl = atengWrapper.find('.at-table__main').element as HTMLElement;
        const paginationEl = atengWrapper.find('.at-table__pagination').element as HTMLElement;

        vi.spyOn(mainEl, 'getBoundingClientRect').mockImplementation(
          () =>
            ({
              top: mainTopRef.value,
              left: 0,
              right: 1000,
              bottom: mainTopRef.value + 300,
              width: 1000,
              height: 300,
              x: 0,
              y: mainTopRef.value,
              toJSON: () => ({}),
            }) as DOMRect,
        );
        vi.spyOn(paginationEl, 'getBoundingClientRect').mockReturnValue({
          top: 620,
          left: 0,
          right: 1000,
          bottom: 664,
          width: 1000,
          height: 44,
          x: 0,
          y: 620,
          toJSON: () => ({}),
        } as DOMRect);

        const tableExpose = atengWrapper.vm as unknown as AtengTableInstance;
        tableExpose.updateLayout();
        await doubleWait();
        // 初始有效高度：900 - 240 - 44 - 16 - 16 = 584
        expect(elTable.props('height')).toBe(584);

        if (tableExpose.tableRef) {
          tableExpose.tableRef.doLayout = doLayoutSpy;
        }

        // 1. 切换页签进入 KeepAlive 失活态（onDeactivated + 移出文档）
        activeTab.value = 'other';
        await doubleWait();
        expect(wrapper.find('.other-tab-panel').exists()).toBe(true);

        // 失活期间模拟浏览器缩放窗口且 top 返回 0，验证冻结保留 584 不误算
        Object.defineProperty(window, 'innerHeight', {
          value: 1100,
          writable: true,
          configurable: true,
        });
        mainTopRef.value = 0;
        window.dispatchEvent(new Event('resize'));
        await doubleWait();
        expect(elTable.props('height')).toBe(584);

        // 2. 切回 KeepAlive 激活态（onActivated），按新窗口高度与偏移校准，并触发 doLayout
        doLayoutSpy.mockClear();
        mainTopRef.value = 280;
        activeTab.value = 'table';
        await doubleWait();
        // 1100 - 280 - 44 - 16 - 16 = 744
        expect(elTable.props('height')).toBe(744);
        expect(doLayoutSpy).toHaveBeenCalled();

        // 3. 祖先元素设置 display: none 隐藏态时忽略 window.resize，防止归 0 误算
        const hostEl = wrapper.find('.keepalive-host').element as HTMLElement;
        hostEl.style.display = 'none';
        mainTopRef.value = 0;
        window.dispatchEvent(new Event('resize'));
        await doubleWait();
        expect(elTable.props('height')).toBe(744);

        // 4. 恢复可见并进入全屏（position: fixed，offsetParent 为 null），仍正常重算不被误判隐藏
        hostEl.style.display = '';
        mainTopRef.value = 120;
        await atengWrapper.find('button[aria-label="全屏"]').trigger('click');
        await doubleWait();
        Object.defineProperty(window, 'innerHeight', {
          value: 960,
          writable: true,
          configurable: true,
        });
        window.dispatchEvent(new Event('resize'));
        await doubleWait();
        // 全屏态不扣减表面 padding/border：960 - 120 - 44 - 0 - 0 - 16 = 780
        expect(elTable.props('height')).toBe(780);
      } finally {
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });

    it('autoHeightMode: "fill" 容器弹性满高模式：惰性保护、height="100%" 绑定、监听裁剪与多模式切换清理', async () => {
      interface ResizeRecord {
        callback: ResizeObserverCallback;
        targets: Element[];
        disconnected: boolean;
      }
      interface MutationRecordItem {
        callback: MutationCallback;
        target: Node | null;
        disconnected: boolean;
      }
      const resizeRecords: ResizeRecord[] = [];
      const mutationRecords: MutationRecordItem[] = [];

      class MockResizeObserver {
        private record: ResizeRecord;
        constructor(callback: ResizeObserverCallback) {
          this.record = { callback, targets: [], disconnected: false };
          resizeRecords.push(this.record);
        }
        observe(target: Element) {
          this.record.targets.push(target);
        }
        disconnect() {
          this.record.disconnected = true;
        }
        unobserve() {}
      }

      class MockMutationObserver {
        private record: MutationRecordItem;
        constructor(callback: MutationCallback) {
          this.record = { callback, target: null, disconnected: false };
          mutationRecords.push(this.record);
        }
        observe(target: Node) {
          this.record.target = target;
        }
        disconnect() {
          this.record.disconnected = true;
        }
        takeRecords() {
          return [];
        }
      }

      const originalRO = globalThis.ResizeObserver;
      const originalMO = globalThis.MutationObserver;
      const originalInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      const addEventSpy = vi.spyOn(window, 'addEventListener');
      const removeEventSpy = vi.spyOn(window, 'removeEventListener');
      globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
      globalThis.MutationObserver = MockMutationObserver as unknown as typeof MutationObserver;
      Object.defineProperty(window, 'innerHeight', {
        value: 900,
        writable: true,
        configurable: true,
      });

      try {
        const activeTab = ref<'table' | 'other'>('table');
        const autoHeight = ref<boolean | number>(false);
        const autoHeightMode = ref<'fixed' | 'max' | 'fill'>('fill');

        const TableTab = defineComponent({
          name: 'FillTableTab',
          render() {
            return h(
              AtengTable,
              {
                ref: 'fillTable',
                data: mockData,
                total: 50,
                autoHeight: autoHeight.value,
                autoHeightMode: autoHeightMode.value,
                responsivePagination: false,
                height: 320,
              },
              {
                query: () => h('div', { class: 'fill-query' }, '查询区'),
                default: () => [h(ElTableColumn, { prop: 'username', label: '姓名' })],
              },
            );
          },
        });

        const OtherTab = defineComponent({
          name: 'FillOtherTab',
          render() {
            return h('div', { class: 'fill-other-panel' }, '空页签');
          },
        });

        const HostComp = defineComponent({
          render() {
            return h('div', { class: 'fill-parent', style: 'height: 520px; display: flex;' }, [
              h('div', { class: 'preceding-sibling' }, '前置区域'),
              h(KeepAlive, null, {
                default: () => (activeTab.value === 'table' ? h(TableTab) : h(OtherTab)),
              }),
            ]);
          },
        });

        wrapper = mount(HostComp, { attachTo: document.body });
        await doubleWait();

        const atengWrapper = wrapper.findComponent(AtengTable);
        const elTable = atengWrapper.findComponent({ name: 'ElTable' });
        const elTableDom = elTable.element as HTMLElement;

        // 1. autoHeight=false + autoHeightMode="fill" 保持惰性，保留透传 height
        expect(atengWrapper.classes()).not.toContain('at-table--auto-height-fill');
        expect(elTable.props('height')).toBe(320);

        // 2. 开启 autoHeight 后进入 fill 模式：绑定 height="100%"，零算术监听
        addEventSpy.mockClear();
        resizeRecords.length = 0;
        mutationRecords.length = 0;

        autoHeight.value = 16;
        await doubleWait();

        expect(atengWrapper.classes()).toContain('at-table--auto-height-fill');
        expect(elTable.props('height')).toBe('100%');
        expect(elTable.props('maxHeight')).toBeUndefined();
        expect(addEventSpy.mock.calls.filter(([evt]) => evt === 'resize')).toHaveLength(0);
        expect(resizeRecords.filter(r => !r.disconnected)).toHaveLength(0);
        expect(mutationRecords.filter(r => !r.disconnected)).toHaveLength(0);

        // 3. fill 模式下 updateLayout 与 KeepAlive 激活均触发 ElTable.doLayout
        const tableExpose = atengWrapper.vm as unknown as AtengTableInstance;
        const doLayoutSpy = vi.fn();
        if (tableExpose.tableRef) {
          tableExpose.tableRef.doLayout = doLayoutSpy;
        }
        tableExpose.updateLayout();
        expect(doLayoutSpy).toHaveBeenCalledTimes(1);

        doLayoutSpy.mockClear();
        activeTab.value = 'other';
        await doubleWait();
        activeTab.value = 'table';
        await doubleWait();
        expect(doLayoutSpy).toHaveBeenCalled();

        // 4. 从 fill 切至 fixed，再切回 fill：验证所有算术监听均在切回 fill 后彻底断开
        autoHeightMode.value = 'fixed';
        await doubleWait();
        expect(atengWrapper.classes()).not.toContain('at-table--auto-height-fill');
        expect(typeof elTable.props('height')).toBe('number');
        expect(addEventSpy.mock.calls.some(([evt]) => evt === 'resize')).toBe(true);
        expect(resizeRecords.some(r => !r.disconnected)).toBe(true);
        expect(mutationRecords.some(r => !r.disconnected)).toBe(true);

        removeEventSpy.mockClear();
        autoHeightMode.value = 'fill';
        await doubleWait();
        expect(atengWrapper.classes()).toContain('at-table--auto-height-fill');
        expect(elTable.props('height')).toBe('100%');
        expect(removeEventSpy.mock.calls.some(([evt]) => evt === 'resize')).toBe(true);
        expect(resizeRecords.every(r => r.disconnected)).toBe(true);
        expect(mutationRecords.every(r => r.disconnected)).toBe(true);

        // 5. 从 fill 切至 max：移除内联 height 并输出计算后 maxHeight；关闭后彻底清理
        autoHeightMode.value = 'max';
        await doubleWait();
        expect(elTable.props('height')).toBeUndefined();
        expect(typeof elTable.props('maxHeight')).toBe('number');
        expect(elTableDom.style.height).toBe('');

        autoHeight.value = false;
        await doubleWait();
        expect(elTable.props('height')).toBe(320);
        expect(elTable.props('maxHeight')).toBeUndefined();
        expect(elTableDom.style.maxHeight).toBe('');
      } finally {
        addEventSpy.mockRestore();
        removeEventSpy.mockRestore();
        globalThis.ResizeObserver = originalRO;
        globalThis.MutationObserver = originalMO;
        if (originalInnerHeightDesc) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDesc);
        }
      }
    });
  });
});
