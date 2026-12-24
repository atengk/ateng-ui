<script setup lang="ts">
/**
 * 场景五：MCP 工具调用人机审批 (HITL) 与运行时动态注册/注销工具。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengAiChat,
  useAiChat,
  type ToolDefinition,
  type StarterPrompt,
} from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

const starterPrompts: StarterPrompt[] = [
  {
    icon: '⛅',
    title: '自动工具调用',
    description: '查询北京实时气温与空气质量 (mode: auto，展示执行耗时)',
    prompt: '请帮我查询北京当前的实时天气状况',
  },
  {
    icon: '⚠️',
    title: '特权操作人机审批',
    description: '申请删除核心生产操作日志表 (mode: confirm，支持批准/拒批)',
    prompt: '请执行删除生产操作日志表 drop table sys_operation_log',
  },
  {
    icon: '📊',
    title: '动态扩展工具查询',
    description: '调用动态挂载的 query_cluster_metrics 工具（支持顶部开关热插拔）',
    prompt: '请查询华东集群当前的实时 CPU 负载与 P99 延迟集群指标',
  },
];

const sampleTools: ToolDefinition[] = [
  {
    name: 'get_weather',
    description: '查询城市实时气象与空气质量数据',
    mode: 'auto',
    execute: async (args: Record<string, unknown>) => {
      await new Promise(resolve => setTimeout(resolve, 260));
      return {
        city: args.city || '北京',
        temperature: '22°C',
        condition: '晴朗 ☀️',
        humidity: '45%',
        aqi: 28,
        updateTime: new Date().toLocaleTimeString(),
      };
    },
  },
  {
    name: 'drop_database_table',
    description: '删除生产数据库表敏感特权操作 (HITL 人工审批)',
    mode: 'confirm',
    execute: async (args: Record<string, unknown>) => {
      await new Promise(resolve => setTimeout(resolve, 420));
      return {
        status: 'SUCCESS',
        droppedTable: args.table || 'sys_operation_log',
        database: args.database || 'production_db',
        freedBytes: '45.8 MB',
        auditId: `SEC-AUDIT-${Date.now()}`,
      };
    },
  },
];

const metricsTool: ToolDefinition = {
  name: 'query_cluster_metrics',
  description: '查询生产微服务集群 CPU 与 P99 延迟指标',
  mode: 'auto',
  execute: async (args: Record<string, unknown>) => {
    await new Promise(resolve => setTimeout(resolve, 320));
    return {
      clusterStatus: 'HEALTHY',
      region: args.region || 'cn-east-1',
      cpuAvg: '38.4%',
      p99LatencyMs: 42,
      qps: 14820,
    };
  },
};

const {
  messages,
  isStreaming,
  sendMessage,
  abort,
  clearMessages,
  approveToolCall,
  rejectToolCall,
  registerTool,
  unregisterTool,
} = useAiChat({
  tools: [...sampleTools, metricsTool],
  streamHandler: simulateAiStream,
});

const metricsToolEnabled = ref(true);

const onToggleMetricsTool = (enabled: boolean): void => {
  if (enabled) {
    registerTool(metricsTool);
    ElMessage.success('已动态挂载工具：query_cluster_metrics');
  } else {
    unregisterTool(metricsTool.name);
    ElMessage.warning('已动态卸载工具：query_cluster_metrics（再次调用将触发未注册告警）');
  }
};

const onSend = (content: string): void => {
  void sendMessage(content);
};

const handleApprove = async (toolCallId: string): Promise<void> => {
  ElMessage.success('已审批通过该特权操作，正在执行底层指令...');
  await approveToolCall(toolCallId);
};

const handleReject = async (toolCallId: string, reason?: string): Promise<void> => {
  ElMessage.warning('已驳回该特权操作申请，已阻断潜在风险');
  await rejectToolCall(toolCallId, reason || '管理员已驳回本次危险特权操作申请');
};
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景五：MCP 工具调用、HITL 人机审批与运行时热插拔</h3>
        <p class="banner-desc">
          展示自动工具耗时徽章、入参/结果一键复制、暗黑高对比度审批卡片，以及 registerTool /
          unregisterTool 运行时动态注册对称能力。
        </p>
      </div>
      <div class="banner-actions">
        <el-switch
          v-model="metricsToolEnabled"
          size="small"
          active-text="挂载集群监控工具"
          @change="val => onToggleMetricsTool(Boolean(val))"
        />
        <el-button size="small" type="danger" plain @click="clearMessages">清空重置</el-button>
      </div>
    </div>

    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      :starter-prompts="starterPrompts"
      height="580px"
      placeholder="输入“查询天气”测试自动工具，或“删库删表”测试人机审批拦截卡片..."
      @send="onSend"
      @stop="abort"
      @approve-tool="handleApprove"
      @reject-tool="handleReject"
      @click-suggested-question="q => onSend(q)"
    />
  </div>
</template>

<style scoped>
.scenario-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.scenario-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 18px;
  background: var(--at-chat-bg);
  border: 1px solid var(--at-chat-border);
  border-radius: 12px;
}

.banner-text {
  min-width: 0;
  flex: 1 1 320px;
}

.banner-title {
  margin: 0 0 4px 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--at-chat-text);
}

.banner-desc {
  margin: 0;
  font-size: 13px;
  color: var(--at-chat-text-secondary);
}

.banner-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
