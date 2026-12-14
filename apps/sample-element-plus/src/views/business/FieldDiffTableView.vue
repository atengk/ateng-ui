<script setup lang="ts">
/**
 * AtengFieldDiffTable 结构化字段变更对比展厅。
 *
 * 演练企业级账号与 RBAC 策略变更审计明细：分列/紧凑双模视图、集合增删芯片及溢出折叠、
 * 脱敏与加密保护禁复制防线、超长 JSON 就地展开/弹窗美化对照与仅看变更筛选自愈。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { computed, ref } from 'vue';
import {
  ElButton,
  ElCard,
  ElDivider,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElSpace,
  ElSwitch,
  ElTag,
} from 'element-plus';
import {
  AtengDrawer,
  AtengFieldDiffTable,
  type AtengFieldDiffTableInstance,
  type FieldDiffCopyPayload,
  type FieldDiffExpandChangePayload,
  type FieldDiffExpandMode,
  type FieldDiffItem,
  type FieldDiffLayout,
} from '@atengk/element-plus';

type DatasetScenario = 'full' | 'unchanged' | 'empty';

const diffTableRef = ref<AtengFieldDiffTableInstance>();

const scenario = ref<DatasetScenario>('full');
const layout = ref<FieldDiffLayout>('split');
const expandMode = ref<FieldDiffExpandMode>('inline');
const onlyChanged = ref<boolean>(false);
const drawerVisible = ref<boolean>(false);
const lastEventText = ref<string>('尚未触发交互事件');

const fullAuditItems: FieldDiffItem[] = [
  {
    fieldName: 'displayName',
    fieldLabel: '用户姓名',
    changeType: 'UPDATED',
    oldDisplayValue: '张明远',
    newDisplayValue: '张明远（架构组）',
  },
  {
    fieldName: 'departmentName',
    fieldLabel: '归属部门',
    changeType: 'ADDED',
    newDisplayValue: '基础架构平台部',
  },
  {
    fieldName: 'temporaryTag',
    fieldLabel: '临时观察标签',
    changeType: 'REMOVED',
    oldDisplayValue: '试运行观察期',
  },
  {
    fieldName: 'assignedRoles',
    fieldLabel: '分配角色',
    changeType: 'UPDATED',
    removedItems: ['访客只读', '临时审批人'],
    addedItems: ['安全审计员', '发布审核员'],
    description: '基于季度权限复核自动调整',
  },
  {
    fieldName: 'grantedPermissions',
    fieldLabel: '细粒度授权码',
    changeType: 'ADDED',
    addedItems: [
      'audit:log:read',
      'audit:diff:export',
      'iam:user:read',
      'iam:role:assign',
      'iam:policy:validate',
      'gateway:route:read',
      'gateway:route:publish',
      'kms:key:metadata',
      'deploy:release:approve',
      'monitor:trace:query',
    ],
  },
  {
    fieldName: 'mobilePhone',
    fieldLabel: '绑定手机号',
    changeType: 'UPDATED',
    masked: true,
    oldDisplayValue: '138****1024',
    newDisplayValue: '139****8899',
    oldRawValue: '13800131024',
    newRawValue: '13900138899',
    description: '已脱敏展示并禁止剪贴板复制',
  },
  {
    fieldName: 'loginPassword',
    fieldLabel: '登录密码',
    changeType: 'REDACTED',
    oldDisplayValue: '***[ENCRYPTED]',
    newDisplayValue: '***[ENCRYPTED_CHANGED]',
    description: '受保护凭据仅记录变更事实',
  },
  {
    fieldName: 'accessPolicyRule',
    fieldLabel: '访问控制策略 JSON',
    changeType: 'UPDATED',
    oldDisplayValue: '{"effect":"allow","actions":["audit:read"],"ipCidr":["10.10.0.0/16"]}',
    newDisplayValue:
      '{"effect":"allow","actions":["audit:read","audit:export","iam:role:assign"],"ipCidr":["10.10.0.0/16","172.16.20.0/24"],"requireMfa":true,"maxSessionMinutes":120}',
    newRawValue: {
      effect: 'allow',
      actions: ['audit:read', 'audit:export', 'iam:role:assign'],
      ipCidr: ['10.10.0.0/16', '172.16.20.0/24'],
      requireMfa: true,
      maxSessionMinutes: 120,
    },
  },
  {
    fieldName: 'auditRemark',
    fieldLabel: '工单审批摘要',
    changeType: 'UPDATED',
    oldDisplayValue: '常规季度权限巡检申请。',
    newDisplayValue:
      '经信息安全委员会复核通过，允许临时开通核心生产集群只读审计与发布复核权限，有效期至本季度末自动回收……',
    truncated: true,
  },
  {
    fieldName: 'tenantCode',
    fieldLabel: '所属租户编码',
    changeType: 'UNCHANGED',
    oldDisplayValue: 'TENANT_PROD_CN_EAST',
    newDisplayValue: 'TENANT_PROD_CN_EAST',
  },
];

const unchangedOnlyItems: FieldDiffItem[] = [
  {
    fieldName: 'tenantCode',
    fieldLabel: '所属租户编码',
    changeType: 'UNCHANGED',
    oldDisplayValue: 'TENANT_PROD_CN_EAST',
    newDisplayValue: 'TENANT_PROD_CN_EAST',
  },
  {
    fieldName: 'accountStatus',
    fieldLabel: '账号状态',
    changeType: 'UNCHANGED',
    oldDisplayValue: '正常启用',
    newDisplayValue: '正常启用',
  },
];

const currentItems = computed<FieldDiffItem[]>(() => {
  if (scenario.value === 'unchanged') {
    return unchangedOnlyItems;
  }
  if (scenario.value === 'empty') {
    return [];
  }
  return fullAuditItems;
});

function handleCopy(payload: FieldDiffCopyPayload): void {
  lastEventText.value = `已复制 [${payload.fieldLabel}(${payload.side})]，长度 ${payload.text.length} 字符`;
}

function handleCopyError(): void {
  lastEventText.value = '剪贴板复制失败，已触发 copy-error 降级反馈';
  ElMessage.warning('当前环境拒绝剪贴板访问');
}

function handleExpandChange(payload: FieldDiffExpandChangePayload): void {
  lastEventText.value = `字段 [${payload.fieldName}] ${payload.expanded ? '展开' : '收起'}（mode=${payload.mode}）`;
}
</script>

<template>
  <div class="field-diff-view">
    <ElCard shadow="never" class="demo-card">
      <template #header>
        <div class="card-header">
          <span class="title">AtengFieldDiffTable 轻量结构化字段变更对比</span>
          <span class="subtitle">
            零 monaco-editor
            重型依赖，覆盖五态动作标签、集合差集芯片、脱敏禁复制防线与长文本展开/弹窗对照
          </span>
        </div>
      </template>

      <div class="toolbar">
        <ElSpace wrap :size="16">
          <div class="ctrl-group">
            <span class="label">数据场景：</span>
            <ElRadioGroup v-model="scenario" size="small">
              <ElRadioButton value="full">完整审计变更</ElRadioButton>
              <ElRadioButton value="unchanged">全部未变更</ElRadioButton>
              <ElRadioButton value="empty">空记录</ElRadioButton>
            </ElRadioGroup>
          </div>

          <div class="ctrl-group">
            <span class="label">视图模式：</span>
            <ElRadioGroup v-model="layout" size="small">
              <ElRadioButton value="split">分列对照 (split)</ElRadioButton>
              <ElRadioButton value="inline">紧凑同格 (inline)</ElRadioButton>
            </ElRadioGroup>
          </div>

          <div class="ctrl-group">
            <span class="label">长文本展开：</span>
            <ElRadioGroup v-model="expandMode" size="small">
              <ElRadioButton value="inline">就地折叠 (inline)</ElRadioButton>
              <ElRadioButton value="dialog">弹窗对照 (dialog)</ElRadioButton>
            </ElRadioGroup>
          </div>

          <div class="ctrl-group">
            <span class="label">仅看变更：</span>
            <ElSwitch v-model="onlyChanged" />
          </div>

          <div class="ctrl-group">
            <ElButton size="small" @click="diffTableRef?.expandAll()">全部展开</ElButton>
            <ElButton size="small" @click="diffTableRef?.collapseAll()">全部收起</ElButton>
            <ElButton size="small" type="primary" plain @click="drawerVisible = true">
              窄抽屉内嵌演示
            </ElButton>
          </div>
        </ElSpace>
      </div>

      <div class="event-banner">
        <ElTag size="small" type="info">交互回执</ElTag>
        <span class="event-text">{{ lastEventText }}</span>
      </div>

      <ElDivider />

      <AtengFieldDiffTable
        ref="diffTableRef"
        v-model:layout="layout"
        v-model:only-changed="onlyChanged"
        :items="currentItems"
        :expand-mode="expandMode"
        :collapse-length="72"
        :max-visible-chips="6"
        show-layout-toggle
        @copy="handleCopy"
        @copy-error="handleCopyError"
        @expand-change="handleExpandChange"
      />
    </ElCard>

    <AtengDrawer v-model="drawerVisible" title="审计日志详情（窄抽屉紧凑视图）" size="small">
      <AtengFieldDiffTable
        :items="fullAuditItems"
        layout="inline"
        expand-mode="dialog"
        :collapse-length="60"
        :max-visible-chips="4"
        only-changed
      />
    </AtengDrawer>
  </div>
</template>

<style scoped lang="scss">
.field-diff-view {
  padding: 20px;

  .demo-card {
    border-radius: 8px;
  }

  .card-header {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .title {
      font-size: 18px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    .subtitle {
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }
  }

  .toolbar {
    margin-bottom: 12px;

    .ctrl-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--el-text-color-regular);
    }
  }

  .event-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--el-text-color-secondary);
  }
}
</style>
