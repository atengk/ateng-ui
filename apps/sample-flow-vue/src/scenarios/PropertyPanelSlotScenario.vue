<script setup lang="ts">
/**
 * 场景二：属性配置抽屉、精确节点识别与表单插槽接管 (PropertyPanelSlotScenario)。
 *
 * 验证 AtengFlowPropertyPanel 工业级能力：
 * 1. L2 专用能力层坚持纯原生零 UI 依赖，精准识别审批节点（排除 `service-task` / `cc-task`）并支持连线 `isDefault`；
 * 2. 增量插槽透传：通过 `#node-fields`、`#edge-fields`、`#panel-extra` 扩展原生抽屉字段并接收回写函数；
 * 3. 全量插槽控制反转：通过 `#panel` 具名插槽支持业务层无缝使用 Element Plus 表单组件完整接管；
 * 4. 双模对比切换：实时在“原生轻量扩展模式”与“Element Plus 全量接管模式”之间无损热切换。
 *
 * @author Ateng
 * @since 2026-11-05
 */

import { ref } from 'vue';
import {
  AtengFlowDesigner,
  FlowNodeType,
  DEFAULT_STENCIL_GROUPS,
  type FlowGraph,
  type FlowElementData,
  type AtengFlowDesignerInstance,
} from '@atengk/flow-vue';

const designerRef = ref<AtengFlowDesignerInstance | null>(null);
const useCustomPanel = ref<boolean>(false);
const currentSelected = ref<FlowElementData | null>(null);

const initialGraph: FlowGraph = {
  nodes: [
    {
      id: 'task-leader',
      type: FlowNodeType.USER_TASK,
      x: 180,
      y: 180,
      text: '部门主管审批',
      properties: {
        assigneeType: 'user',
        assignee: 'zhang_leader',
        approvalMode: 'single',
        dueHours: 24,
        description: '核实部门预算充足性及出差合理性',
      },
    },
    {
      id: 'gateway-audit',
      type: FlowNodeType.EXCLUSIVE_GATEWAY,
      x: 380,
      y: 180,
      text: '金额分流',
      properties: {
        description: '判断金额是否超过部门限额',
      },
    },
    {
      id: 'task-cfo',
      type: FlowNodeType.USER_TASK,
      x: 600,
      y: 110,
      text: '财务总监加签',
      properties: {
        assigneeType: 'role',
        assignee: 'role:finance_director',
        approvalMode: 'countersign',
        dueHours: 48,
        description: '大额资金支出合规性复核',
      },
    },
    {
      id: 'service-tax',
      type: FlowNodeType.SERVICE_TASK,
      x: 600,
      y: 260,
      text: '自动入账服务',
      properties: {
        serviceUrl: 'https://internal.erp.example.com/tax/sync',
        retryCount: 3,
        description: '自动化服务节点，不应显示审批人配置',
      },
    },
    {
      id: 'cc-applicant',
      type: FlowNodeType.CC_TASK,
      x: 820,
      y: 180,
      text: '抄送申请人',
      properties: {
        notifyChannel: 'feishu',
        description: '流程完结后推送站内与飞书通知',
      },
    },
  ],
  edges: [
    {
      id: 'edge-lead-gate',
      type: 'polyline',
      sourceNodeId: 'task-leader',
      targetNodeId: 'gateway-audit',
      text: '主管同意',
    },
    {
      id: 'edge-gate-cfo',
      type: 'polyline',
      sourceNodeId: 'gateway-audit',
      targetNodeId: 'task-cfo',
      text: '金额 > 20,000 元',
      properties: {
        condition: '${amount > 20000}',
        priority: 1,
        isDefault: false,
      },
    },
    {
      id: 'edge-gate-service',
      type: 'polyline',
      sourceNodeId: 'gateway-audit',
      targetNodeId: 'service-tax',
      text: '默认分支',
      properties: {
        condition: '',
        isDefault: true,
        priority: 99,
      },
    },
    {
      id: 'edge-service-cc',
      type: 'polyline',
      sourceNodeId: 'service-tax',
      targetNodeId: 'cc-applicant',
      text: '自动流转',
    },
  ],
};

const graphData = ref<FlowGraph>(JSON.parse(JSON.stringify(initialGraph)) as FlowGraph);

const handleSelectionChange = (element: FlowElementData | null) => {
  currentSelected.value = element;
};

const handleElementUpdate = (element: FlowElementData) => {
  currentSelected.value = element;
};

const resolveElementName = (element: FlowElementData): string => {
  if (typeof element.name === 'string') {
    return element.name;
  }
  if (typeof element.text === 'string') {
    return element.text;
  }
  if (element.text && typeof element.text === 'object' && 'value' in element.text) {
    return element.text.value;
  }
  return '';
};
</script>

<template>
  <div class="scenario-property-panel">
    <div class="scenario-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">元素属性配置、精确节点识别与表单插槽接管展厅</span>
        <el-tag size="small" type="success">精准审批识别 + 增量回写插槽</el-tag>
      </div>
      <div class="toolbar-right">
        <span class="mode-label">抽屉表单形态:</span>
        <el-radio-group v-model="useCustomPanel" size="small">
          <el-radio-button :value="false">原生表单 + 增量扩展插槽</el-radio-button>
          <el-radio-button :value="true">⭐ Element Plus 全量接管</el-radio-button>
        </el-radio-group>
      </div>
    </div>

    <div class="info-tip">
      <span class="tip-icon">💡</span>
      <span>
        提示：分别点击“部门主管审批”（显示审批配置）、“自动入账服务”（隐藏审批配置并通过
        <code>#node-fields</code> 注入服务重试扩展）及“默认分支”连线（支持勾选
        <code>isDefault</code> 默认分支）验证精确面板行为。
      </span>
    </div>

    <div class="designer-canvas-box">
      <AtengFlowDesigner
        ref="designerRef"
        v-model="graphData"
        :stencil-groups="DEFAULT_STENCIL_GROUPS"
        :panel-width="360"
        @selection:change="handleSelectionChange"
        @element:update="handleElementUpdate"
      >
        <!-- 模式一：保留原生面板，通过 #node-fields / #edge-fields / #panel-extra 增量注入业务字段 -->
        <template #node-fields="{ element, disabled, isApprovalNode, updateProperty }">
          <section class="native-slot-section">
            <h4 class="native-slot-title">
              {{ isApprovalNode ? '节点扩展 (#node-fields)' : '自动化 / 抄送配置 (#node-fields)' }}
            </h4>
            <template v-if="element.type === FlowNodeType.SERVICE_TASK">
              <div class="native-slot-item">
                <span class="native-slot-label">服务调用端点</span>
                <el-input
                  size="small"
                  :disabled="disabled"
                  :model-value="String(element.properties.serviceUrl || '')"
                  @update:model-value="val => updateProperty('serviceUrl', val)"
                />
              </div>
              <div class="native-slot-item">
                <span class="native-slot-label">失败自动重试次数</span>
                <el-input-number
                  size="small"
                  :disabled="disabled"
                  :min="0"
                  :max="10"
                  :model-value="Number(element.properties.retryCount ?? 3)"
                  style="width: 100%"
                  @update:model-value="val => updateProperty('retryCount', val)"
                />
              </div>
            </template>
            <template v-else>
              <div class="native-slot-item">
                <span class="native-slot-label">审批时效 / 提醒 (小时)</span>
                <el-input-number
                  size="small"
                  :disabled="disabled"
                  :min="1"
                  :max="720"
                  :model-value="Number(element.properties.dueHours ?? 24)"
                  style="width: 100%"
                  @update:model-value="val => updateProperty('dueHours', val)"
                />
              </div>
            </template>
          </section>
        </template>

        <template #edge-fields="{ element, disabled, updateProperty }">
          <div class="native-slot-item" style="margin-top: 4px">
            <span class="native-slot-label">路由优先级 (#edge-fields)</span>
            <el-input-number
              size="small"
              :disabled="disabled"
              :min="1"
              :max="99"
              :model-value="Number(element.properties.priority ?? 1)"
              style="width: 100%"
              @update:model-value="val => updateProperty('priority', val)"
            />
          </div>
        </template>

        <!-- 模式二：使用 Element Plus 表单全量接管属性面板 (#panel 插槽) -->
        <template v-if="useCustomPanel" #panel="{ element, updateProperty, close }">
          <div class="custom-panel-wrapper">
            <div class="custom-panel-header">
              <div class="header-title-box">
                <span class="header-icon">{{ element.elementType === 'node' ? '📌' : '🔀' }}</span>
                <span class="header-title">
                  {{ element.elementType === 'node' ? '节点业务属性' : '连线流转条件' }}
                </span>
              </div>
              <el-button link type="primary" size="small" @click="close">关闭</el-button>
            </div>

            <el-form label-position="top" size="small" class="custom-panel-form">
              <el-form-item label="图元标识 (ID)">
                <el-input :model-value="element.id" disabled />
              </el-form-item>

              <el-form-item label="显示名称">
                <el-input
                  :model-value="resolveElementName(element)"
                  placeholder="请输入图元显示名称"
                  @update:model-value="val => updateProperty('name', val)"
                />
              </el-form-item>

              <!-- 节点特有业务属性 -->
              <template v-if="element.elementType === 'node'">
                <el-form-item label="审批人指派模式">
                  <el-select
                    :model-value="String(element.properties?.assigneeType || 'user')"
                    style="width: 100%"
                    @update:model-value="val => updateProperty('assigneeType', val)"
                  >
                    <el-option label="指定具体用户" value="user" />
                    <el-option label="指定业务角色" value="role" />
                    <el-option label="部门负责人" value="dept_head" />
                  </el-select>
                </el-form-item>

                <el-form-item label="审批办理人/角色标识">
                  <el-input
                    :model-value="String(element.properties?.assignee || '')"
                    placeholder="如: zhang_leader 或 role:finance"
                    @update:model-value="val => updateProperty('assignee', val)"
                  />
                </el-form-item>

                <el-form-item label="会签决策机制">
                  <el-radio-group
                    :model-value="String(element.properties?.approvalMode || 'single')"
                    @update:model-value="val => updateProperty('approvalMode', val)"
                  >
                    <el-radio value="single">单人通过即流转</el-radio>
                    <el-radio value="countersign">全员会签一致同意</el-radio>
                  </el-radio-group>
                </el-form-item>

                <el-form-item label="审批超时时效 (小时)">
                  <el-input-number
                    :model-value="Number(element.properties?.dueHours ?? 24)"
                    :min="1"
                    :max="720"
                    style="width: 100%"
                    @update:model-value="val => updateProperty('dueHours', val)"
                  />
                </el-form-item>
              </template>

              <!-- 连线特有条件属性 -->
              <template v-else>
                <el-form-item label="流转条件表达式 (UEL / SpEL)">
                  <el-input
                    :model-value="String(element.properties?.condition || '')"
                    placeholder="如: ${amount > 20000}"
                    type="textarea"
                    :rows="3"
                    @update:model-value="val => updateProperty('condition', val)"
                  />
                </el-form-item>

                <el-form-item label="默认兜底分支">
                  <el-switch
                    :model-value="Boolean(element.properties?.isDefault)"
                    active-text="设为网关默认流"
                    @update:model-value="val => updateProperty('isDefault', Boolean(val))"
                  />
                </el-form-item>

                <el-form-item label="分支计算优先级">
                  <el-input-number
                    :model-value="Number(element.properties?.priority ?? 1)"
                    :min="1"
                    :max="99"
                    style="width: 100%"
                    @update:model-value="val => updateProperty('priority', val)"
                  />
                </el-form-item>
              </template>

              <el-form-item label="业务备注说明">
                <el-input
                  :model-value="String(element.properties?.description || '')"
                  type="textarea"
                  :rows="2"
                  placeholder="填写用于工单审计的业务描述"
                  @update:model-value="val => updateProperty('description', val)"
                />
              </el-form-item>
            </el-form>

            <div class="custom-panel-footer">
              <el-alert
                title="数据双向实时同步：表单属性修改立即原地回写至流程内存图谱"
                type="info"
                :closable="false"
                show-icon
              />
            </div>
          </div>
        </template>
      </AtengFlowDesigner>
    </div>
  </div>
</template>

<style scoped>
.scenario-property-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  gap: 8px;
  background-color: var(--sample-surface);
  border-radius: 8px;
  border: 1px solid var(--sample-border);
  padding: 10px;
  box-sizing: border-box;
}

.scenario-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.toolbar-title {
  font-weight: 700;
  font-size: 14px;
  color: var(--sample-text);
}

.toolbar-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.toolbar-right :deep(.el-radio-group) {
  display: flex;
  flex-wrap: wrap;
}

.mode-label {
  font-size: 12px;
  color: var(--sample-text-muted);
  font-weight: 500;
  white-space: nowrap;
}

.info-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  background-color: var(--sample-tip-blue-bg);
  border: 1px solid var(--sample-tip-blue-border);
  color: var(--sample-tip-blue-text);
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.tip-icon {
  font-size: 14px;
  flex-shrink: 0;
}

.designer-canvas-box {
  flex: 1;
  min-width: 0;
  min-height: 520px;
  border: 1px solid var(--sample-border);
  border-radius: 6px;
  overflow: hidden;
}

.native-slot-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--sample-border);
}

.native-slot-title {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--sample-text-muted);
}

.native-slot-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.native-slot-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--sample-text-secondary);
}

.custom-panel-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
  box-sizing: border-box;
  background-color: var(--sample-surface);
  color: var(--sample-text);
}

.custom-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--sample-border);
  margin-bottom: 16px;
}

.header-title-box {
  display: flex;
  align-items: center;
  gap: 6px;
}

.header-icon {
  font-size: 16px;
}

.header-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--sample-text-strong);
}

.custom-panel-form {
  flex: 1;
  overflow-y: auto;
}

.custom-panel-footer {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--sample-border);
}

@media (max-width: 1024px) {
  .designer-canvas-box {
    height: 520px;
    min-height: 520px;
  }
}
</style>
