/**
 * AtengFieldDiffTable 轻量结构化字段变更对比组件单元测试。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import { ElButton, ElSwitch } from 'element-plus';
import { AtengDialog } from '../src/components/dialog';
import { AtengEmpty } from '../src/components/empty';
import {
  AtengFieldDiffTable,
  type AtengFieldDiffTableExpose,
  type FieldDiffItem,
} from '../src/components/field-diff-table';

const doubleWait = async (): Promise<void> => {
  await nextTick();
  await nextTick();
};

describe('AtengFieldDiffTable 结构化字段变更对比组件测试', () => {
  let wrapper: VueWrapper | null = null;
  const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  const mockClipboard = (writeText: (text: string) => Promise<void>): void => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });
  };

  const baseItems: FieldDiffItem[] = [
    {
      fieldName: 'username',
      fieldLabel: '用户姓名',
      changeType: 'UPDATED',
      oldDisplayValue: '张三',
      newDisplayValue: '李四',
    },
    {
      fieldName: 'department',
      fieldLabel: '所属部门',
      changeType: 'ADDED',
      newDisplayValue: '平台架构部',
    },
    {
      fieldName: 'tempRemark',
      fieldLabel: '临时备注',
      changeType: 'REMOVED',
      oldDisplayValue: '待实名核验',
    },
    {
      fieldName: 'accountStatus',
      fieldLabel: '账号状态',
      changeType: 'UNCHANGED',
      oldDisplayValue: '启用',
      newDisplayValue: '启用',
    },
    {
      fieldName: 'loginPassword',
      fieldLabel: '登录密码',
      changeType: 'REDACTED',
      oldDisplayValue: '***[ENCRYPTED]',
      newDisplayValue: '***[ENCRYPTED_CHANGED]',
      oldRawValue: 'old-plain-secret',
      newRawValue: 'new-plain-secret',
    },
  ];

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('应正确渲染五态变更动作 Tag、字段主副标题、自定义 actionMap 与空数据兜底', async () => {
    wrapper = mount(AtengFieldDiffTable, {
      props: {
        items: baseItems,
        actionMap: {
          REDACTED: { label: '密文保护', tagType: 'redacted' },
        },
      },
      attachTo: document.body,
    });
    await doubleWait();

    const tags = wrapper.findAll('.at-field-diff__tag').map(node => node.text().trim());
    expect(tags).toEqual(['修改', '新增', '移除', '未变更', '密文保护']);

    const redactedTag = wrapper.find('.at-field-diff__tag--redacted');
    expect(redactedTag.exists()).toBe(true);
    expect(redactedTag.text().trim()).toBe('密文保护');

    const fieldLabels = wrapper.findAll('.at-field-diff__field-label').map(n => n.text().trim());
    expect(fieldLabels).toContain('用户姓名');
    const fieldNames = wrapper.findAll('.at-field-diff__field-name').map(n => n.text().trim());
    expect(fieldNames).toContain('username');

    // 空数据兜底渲染 AtengEmpty
    await wrapper.setProps({ items: undefined });
    await doubleWait();
    const emptyComp = wrapper.findComponent(AtengEmpty);
    expect(emptyComp.exists()).toBe(true);
    expect(emptyComp.props('status')).toBe('empty');
    expect(emptyComp.props('description')).toBe('暂无字段变更记录');
  });

  it('支持 onlyChanged 过滤开关切换（保留 REDACTED）、v-model:onlyChanged 与筛选空态一键恢复', async () => {
    wrapper = mount(AtengFieldDiffTable, {
      props: {
        items: baseItems,
      },
      attachTo: document.body,
    });
    await doubleWait();

    const exposed = wrapper.vm as unknown as AtengFieldDiffTableExpose;
    expect(exposed.getVisibleItems()).toHaveLength(5);

    const switchComp = wrapper.findComponent(ElSwitch);
    await switchComp.setValue(true);
    await doubleWait();

    expect(wrapper.emitted('update:onlyChanged')?.[0]).toEqual([true]);
    const visibleAfterFilter = exposed.getVisibleItems().map(i => i.fieldName);
    expect(visibleAfterFilter).toEqual(['username', 'department', 'tempRemark', 'loginPassword']);
    expect(visibleAfterFilter).not.toContain('accountStatus');

    // 全未变更数据在开启 onlyChanged 后展示 search 空态，点击按钮恢复全部显示
    await wrapper.setProps({
      items: [
        {
          fieldName: 'tenantCode',
          fieldLabel: '租户编码',
          changeType: 'UNCHANGED',
          oldDisplayValue: 'default',
          newDisplayValue: 'default',
        },
      ],
    });
    await doubleWait();

    const emptyComp = wrapper.findComponent(AtengEmpty);
    expect(emptyComp.exists()).toBe(true);
    expect(emptyComp.props('status')).toBe('search');
    expect(emptyComp.props('description')).toBe('当前无发生变更的字段');

    const resetBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.text().includes('显示全部字段'));
    expect(resetBtn).toBeDefined();
    await resetBtn?.trigger('click');
    await doubleWait();
    expect(exposed.getVisibleItems()).toHaveLength(1);

    // 验证 v-model:onlyChanged 受控绑定
    wrapper.unmount();
    const ControlledHost = defineComponent({
      components: { AtengFieldDiffTable },
      setup() {
        const onlyChanged = ref(true);
        return { onlyChanged, items: baseItems };
      },
      template: `<AtengFieldDiffTable v-model:only-changed="onlyChanged" :items="items" />`,
    });
    wrapper = mount(ControlledHost, { attachTo: document.body });
    await doubleWait();
    const innerTable = wrapper.findComponent(AtengFieldDiffTable);
    expect((innerTable.vm as unknown as AtengFieldDiffTableExpose).getVisibleItems()).toHaveLength(
      4,
    );
  });

  it('支持 split / inline 双模切换与集合增删标签芯片渲染及 maxVisibleChips 溢出折叠', async () => {
    const collectionItems: FieldDiffItem[] = [
      {
        fieldName: 'roles',
        fieldLabel: '分配角色',
        changeType: 'UPDATED',
        removedItems: ['访客'],
        addedItems: ['审核员', '合规专员'],
      },
      {
        fieldName: 'permissions',
        fieldLabel: '权限节点',
        changeType: 'ADDED',
        addedItems: ['P1', 'P2', 'P3', 'P4', 'P5'],
      },
      {
        fieldName: 'email',
        fieldLabel: '联系邮箱',
        changeType: 'UPDATED',
        oldDisplayValue: 'old@example.com',
        newDisplayValue: 'new@example.com',
      },
    ];

    wrapper = mount(AtengFieldDiffTable, {
      props: {
        items: collectionItems,
        maxVisibleChips: 3,
        showLayoutToggle: true,
      },
      attachTo: document.body,
    });
    await doubleWait();

    expect(wrapper.text()).toContain('- 访客');
    expect(wrapper.text()).toContain('+ 审核员');
    // 5 项超出 maxVisibleChips=3，呈现 +2 项折叠按钮
    const chipToggle = wrapper.find('.at-field-diff__chip-toggle');
    expect(chipToggle.exists()).toBe(true);
    expect(chipToggle.text().trim()).toBe('+2 项');

    await chipToggle.trigger('click');
    await doubleWait();
    expect(wrapper.text()).toContain('+ P5');
    expect(wrapper.find('.at-field-diff__chip-toggle').text().trim()).toBe('收起');

    // 切换为紧凑同格视图
    await wrapper.setProps({ layout: 'inline' });
    await doubleWait();
    expect(wrapper.classes()).toContain('at-field-diff-table--inline');
    expect(wrapper.find('.at-field-diff__inline-arrow').exists()).toBe(true);
    expect(wrapper.text()).toContain('- 访客');
    expect(wrapper.text()).toContain('+ 审核员');
  });

  it('支持超长文本就地展开收起、弹窗对照美化 JSON 与服务端 truncated 徽标', async () => {
    const longText = 'A'.repeat(60);
    const jsonItems: FieldDiffItem[] = [
      {
        fieldName: 'policyText',
        fieldLabel: '策略描述',
        changeType: 'UPDATED',
        oldDisplayValue: '旧策略',
        newDisplayValue: longText,
        truncated: true,
      },
      {
        fieldName: 'policyJson',
        fieldLabel: '访问规则 JSON',
        changeType: 'UPDATED',
        oldDisplayValue: '{"allow":["read"]}',
        newDisplayValue: '{"allow":["read","write"],"deny":["delete"]}',
        newRawValue: { allow: ['read', 'write'], deny: ['delete'] },
      },
    ];

    wrapper = mount(AtengFieldDiffTable, {
      props: {
        items: jsonItems,
        collapseLength: 20,
        expandMode: 'inline',
        appendDialogToBody: false,
      },
      attachTo: document.body,
    });
    await doubleWait();

    expect(wrapper.find('.at-field-diff__truncated-badge').text().trim()).toBe('已截断');
    expect(wrapper.text()).not.toContain(longText);

    const expandBtn = wrapper
      .findAll('.at-field-diff__action-btn')
      .find(btn => btn.text().trim() === '展开');
    expect(expandBtn).toBeDefined();
    await expandBtn?.trigger('click');
    await doubleWait();

    expect(wrapper.text()).toContain(longText);
    expect(wrapper.emitted('expand-change')?.[0]?.[0]).toMatchObject({
      fieldName: 'policyText',
      expanded: true,
      mode: 'inline',
    });

    // 切换为 dialog 模式并点击查看全文
    await wrapper.setProps({ expandMode: 'dialog' });
    await doubleWait();

    const viewFullBtns = wrapper
      .findAll('.at-field-diff__action-btn')
      .filter(btn => btn.text().trim() === '查看全文');
    expect(viewFullBtns.length).toBeGreaterThanOrEqual(2);
    await viewFullBtns[1]?.trigger('click');
    await doubleWait();

    const dialog = wrapper.findComponent(AtengDialog);
    expect(dialog.props('modelValue')).toBe(true);
    const pres = wrapper.findAll('.at-field-diff__dialog-pre');
    expect(pres).toHaveLength(2);
    expect(pres[1]?.text()).toContain('"deny"');
    expect(pres[1]?.text()).toContain('\n');
  });

  it('普通字段优先复制 rawValue 并回退集合文本；脱敏与 REDACTED 字段严禁展示或写入剪贴板', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeTextMock);

    const mixedSecurityItems: FieldDiffItem[] = [
      {
        fieldName: 'phone',
        fieldLabel: '绑定手机',
        changeType: 'UPDATED',
        masked: true,
        oldDisplayValue: '138****1234',
        newDisplayValue: '139****5678',
        oldRawValue: '13800138123',
        newRawValue: '13900139567',
      },
      {
        fieldName: 'apiKey',
        fieldLabel: '接口密钥',
        changeType: 'REDACTED',
      },
      {
        fieldName: 'quota',
        fieldLabel: '配额配置',
        changeType: 'UPDATED',
        oldDisplayValue: '100',
        newDisplayValue: '200 (扩展)',
        newRawValue: { limit: 200 },
      },
      {
        fieldName: 'roles',
        fieldLabel: '角色列表',
        changeType: 'ADDED',
        addedItems: ['AUDIT_ADMIN', 'SEC_OFFICER'],
      },
    ];

    wrapper = mount(AtengFieldDiffTable, {
      props: {
        items: mixedSecurityItems,
        appendDialogToBody: false,
      },
      attachTo: document.body,
    });
    await doubleWait();

    // 脱敏和 REDACTED 行渲染锁盾图标，且空值 REDACTED 展示默认脱敏保护文本
    expect(wrapper.findAll('.at-field-diff__lock-icon').length).toBeGreaterThanOrEqual(2);
    expect(wrapper.text()).toContain('已脱敏保护');

    // 复制按钮仅出现在非脱敏非空行（quota old + quota new + roles new = 3）
    const copyBtns = wrapper.findAll('.at-field-diff__copy-btn');
    expect(copyBtns).toHaveLength(3);

    const exposed = wrapper.vm as unknown as AtengFieldDiffTableExpose;
    // 对脱敏与 REDACTED 行调用编程式复制必须返回 false 且不写剪贴板
    expect(await exposed.copyValue('phone', 'new')).toBe(false);
    expect(await exposed.copyValue('phone', 'old')).toBe(false);
    expect(await exposed.copyValue('apiKey', 'new')).toBe(false);
    expect(writeTextMock).not.toHaveBeenCalled();

    // 打开脱敏行详情弹窗绝不可暴露 rawValue
    expect(exposed.openDetailDialog('phone')).toBe(true);
    await doubleWait();
    const dialogPres = wrapper.findAll('.at-field-diff__dialog-pre').map(n => n.text());
    expect(dialogPres).toEqual(['138****1234', '139****5678']);
    expect(wrapper.text()).not.toContain('13800138123');
    expect(wrapper.text()).not.toContain('13900139567');
    exposed.closeDetailDialog();
    await doubleWait();

    // 普通对象 rawValue 复制自动美化 JSON，集合芯片自动逗号拼接
    expect(await exposed.copyValue('quota', 'new')).toBe(true);
    expect(writeTextMock).toHaveBeenLastCalledWith(JSON.stringify({ limit: 200 }, null, 2));
    expect(wrapper.emitted('copy')?.[0]?.[0]).toMatchObject({
      fieldName: 'quota',
      fieldLabel: '配额配置',
      side: 'new',
    });

    expect(await exposed.copyValue('roles', 'new')).toBe(true);
    expect(writeTextMock).toHaveBeenLastCalledWith('AUDIT_ADMIN, SEC_OFFICER');

    // 复制失败派发 copy-error
    mockClipboard(vi.fn().mockRejectedValue(new Error('Clipboard blocked')));
    expect(await exposed.copyValue('quota', 'old')).toBe(false);
    expect(wrapper.emitted('copy-error')?.[0]?.[0]).toBeInstanceOf(Error);
  });

  it('暴露对称控制实例方法并在卸载与异步复制竞态下确定性清理定时器', async () => {
    let resolveWrite!: () => void;
    const writeTextMock = vi.fn(
      () =>
        new Promise<void>(resolve => {
          resolveWrite = resolve;
        }),
    );
    mockClipboard(writeTextMock);
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');

    const longItems: FieldDiffItem[] = [
      {
        fieldName: 'note',
        fieldLabel: '变更说明',
        changeType: 'UPDATED',
        oldDisplayValue: '初始版本',
        newDisplayValue: 'X'.repeat(50),
      },
    ];

    wrapper = mount(AtengFieldDiffTable, {
      props: {
        items: longItems,
        collapseLength: 20,
      },
      attachTo: document.body,
    });
    await doubleWait();

    const exposed = wrapper.vm as unknown as AtengFieldDiffTableExpose;
    expect(exposed.tableRef).toBeTruthy();

    expect(exposed.expandRow('note')).toBe(true);
    await doubleWait();
    expect(wrapper.text()).toContain('X'.repeat(50));

    expect(exposed.collapseRow('note')).toBe(true);
    await doubleWait();
    expect(wrapper.text()).not.toContain('X'.repeat(50));

    exposed.expandAll();
    await doubleWait();
    expect(wrapper.text()).toContain('X'.repeat(50));
    exposed.collapseAll();
    await doubleWait();
    expect(wrapper.text()).not.toContain('X'.repeat(50));

    expect(exposed.expandRow('missing_field')).toBe(false);

    // 异步复制在途时卸载组件，不应产生滞后定时器或 copy 事件
    const pending = exposed.copyValue('note', 'new');
    wrapper.unmount();
    wrapper = null;

    setTimeoutSpy.mockClear();
    resolveWrite();
    expect(await pending).toBe(false);
    expect(setTimeoutSpy.mock.calls.filter(call => call[1] === 2000)).toHaveLength(0);
    expect(clearTimeoutSpy).toBeDefined();
  });

  it('绝对零 monaco-editor 依赖校验', () => {
    const pkgRoot = path.resolve(__dirname, '..');
    const pkgJson = fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf-8');
    expect(pkgJson).not.toContain('monaco-editor');

    const compDir = path.join(pkgRoot, 'src/components/field-diff-table');
    for (const fileName of fs.readdirSync(compDir)) {
      const content = fs.readFileSync(path.join(compDir, fileName), 'utf-8');
      expect(content).not.toContain('monaco-editor');
    }
  });
});
