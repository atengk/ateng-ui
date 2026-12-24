<script setup lang="ts">
/**
 * 一次性敏感凭据展示弹窗 AtengSecretOnceDialog 自验展厅页面。
 *
 * 验证维度：
 * 1. API Key / AppSecret 签发回执：单条明文/掩码显隐切换、单项复制与一键全部复制；
 * 2. MFA 恢复码数组多行等宽呈现与强制二次勾选确认（require-acknowledge）；
 * 3. 关闭自动清空内存明文（@clear）与关闭尽力清空系统剪贴板（clear-clipboard-on-close）；
 * 4. 禁止遮罩点击与 ESC 误触关闭，完整记录生命周期事件时序。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref } from 'vue';
import { ElButton, ElSwitch, ElTag, ElAlert, ElMessage } from 'element-plus';
import {
  AtengCard,
  AtengPageContainer,
  AtengSecretOnceDialog,
  type SecretOnceItem,
  type SecretOnceCopyPayload,
} from '@atengk/element-plus';

const dialogVisible = ref(false);
const requireAcknowledge = ref(true);
const clearClipboardOnClose = ref(false);
const activeScenario = ref<'api-key' | 'mfa'>('api-key');

const currentItems = ref<SecretOnceItem[]>([]);
const auditLogs = ref<string[]>([]);

const pushLog = (message: string) => {
  const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  auditLogs.value.unshift(`[${time}] ${message}`);
  if (auditLogs.value.length > 12) {
    auditLogs.value.pop();
  }
};

const openApiKeyReceipt = () => {
  activeScenario.value = 'api-key';
  currentItems.value = [
    {
      key: 'appId',
      label: '应用标识 (AppId)',
      value: 'app_demo_ateng_20261224',
      masked: false,
      description: '公开标识，可安全配置在前端网关与服务端环境变量中。',
    },
    {
      key: 'appSecret',
      label: '应用密钥 (AppSecret)',
      value: 'sk_demo_placeholder_9a8b7c6d5e4f3a2b1c0d9e8f',
      masked: true,
      description: '默认以掩码隐藏，点击眼睛图标可临时切换明文核对，关闭后永不再展示。',
    },
    {
      key: 'webhookSecret',
      label: 'Webhook 签名密钥',
      value: 'whsec_demo_placeholder_7f6e5d4c3b2a1908',
      masked: true,
      description: '用于 HMAC-SHA256 回调验签。',
    },
  ];
  dialogVisible.value = true;
  pushLog('打开 API 凭据一次性签发弹窗（演示占位密钥）');
};

const openMfaRecoveryDialog = () => {
  activeScenario.value = 'mfa';
  requireAcknowledge.value = true;
  currentItems.value = [
    {
      key: 'recoveryCodes',
      label: 'MFA 一次性恢复码（共 6 组）',
      value: [
        'ATNG-4821-9034',
        'ATNG-7156-2289',
        'ATNG-3390-6412',
        'ATNG-8904-1753',
        'ATNG-5217-8640',
        'ATNG-6049-3195',
      ],
      masked: false,
      description: '每组恢复码仅可使用一次，建议打印或存入离线密码管理器。',
    },
  ];
  dialogVisible.value = true;
  pushLog('打开 MFA 恢复码一次性签发弹窗（强制勾选确认已启用）');
};

const handleCopy = (payload: SecretOnceCopyPayload) => {
  pushLog(
    payload.isAll
      ? `执行一键全部复制（共 ${payload.text.split('\n').length} 行）`
      : `复制单项凭据：${payload.label} (${payload.key})`,
  );
  ElMessage.success(payload.isAll ? '已复制全部凭据' : `已复制 ${payload.label}`);
};

const handleCopyError = () => {
  pushLog('剪贴板写入被浏览器环境拒绝，已派发 copy-error 事件');
  ElMessage.warning('剪贴板写入失败，请手动选中复制');
};

const handleClear = () => {
  currentItems.value = [];
  pushLog('收到 @clear 事件：组件已释放内部明文快照并清空演示状态');
};

const handleClose = () => {
  pushLog(
    clearClipboardOnClose.value
      ? '弹窗已关闭（已启用关闭后尽力清空剪贴板）'
      : '弹窗已关闭（保留剪贴板以便用户立即粘贴）',
  );
};
</script>

<template>
  <AtengPageContainer
    title="一次性敏感凭据弹窗 (AtengSecretOnceDialog)"
    sub-title="面向 API Key / AppSecret / MFA 恢复码等仅展示一次的高敏场景：防误关、单项显隐、一键复制与关闭自清明文"
  >
    <div class="secret-once-view">
      <ElAlert
        title="安全交互不变量说明"
        type="warning"
        show-icon
        :closable="false"
        description="本弹窗默认禁用遮罩点击与 ESC 键关闭以防误触；关闭时强制派发 @clear 并清理内部视图明文（演示页面使用占位示例值，非真实密钥）。"
      />

      <AtengCard title="🔐 1. 交互策略开关与典型场景触发">
        <div class="ctrl-row">
          <div class="ctrl-item">
            <span class="ctrl-label"
              >强制勾选“我已保存”才能关闭（<code>require-acknowledge</code>）：</span
            >
            <ElSwitch v-model="requireAcknowledge" />
          </div>
          <div class="ctrl-item">
            <span class="ctrl-label"
              >关闭后尽力清空剪贴板（<code>clear-clipboard-on-close</code>）：</span
            >
            <ElSwitch v-model="clearClipboardOnClose" />
          </div>
        </div>

        <div class="btn-row">
          <ElButton type="primary" @click="openApiKeyReceipt">
            🔑 签发 API Key / AppSecret 凭证
          </ElButton>
          <ElButton type="warning" plain @click="openMfaRecoveryDialog">
            🛡️ 生成 MFA 多行恢复码（强制勾选确认）
          </ElButton>
        </div>
      </AtengCard>

      <AtengCard title="📜 2. 生命周期与安全审计日志">
        <template #extra>
          <ElTag type="info" size="small">当前缓存条目数：{{ currentItems.length }}</ElTag>
        </template>
        <div v-if="auditLogs.length === 0" class="empty-log">
          尚未触发弹窗，点击上方按钮签发一次性演示凭据以观察完整事件链路。
        </div>
        <ul v-else class="log-list">
          <li v-for="(log, idx) in auditLogs" :key="idx" class="log-item">
            {{ log }}
          </li>
        </ul>
      </AtengCard>
    </div>

    <AtengSecretOnceDialog
      v-model="dialogVisible"
      :title="activeScenario === 'mfa' ? 'MFA 一次性恢复码仅展示一次' : '应用密钥仅展示一次'"
      :items="currentItems"
      :require-acknowledge="requireAcknowledge"
      :clear-clipboard-on-close="clearClipboardOnClose"
      @copy="handleCopy"
      @copy-error="handleCopyError"
      @clear="handleClear"
      @close="handleClose"
    />
  </AtengPageContainer>
</template>

<style scoped>
.secret-once-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ctrl-row {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 16px;
}

.ctrl-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ctrl-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.empty-log {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  padding: 12px 0;
}

.log-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.log-item {
  padding: 8px 12px;
  border-radius: var(--el-border-radius-base);
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  font-family: var(--at-font-mono, monospace);
  font-size: 12px;
  color: var(--el-text-color-primary);
  word-break: break-word;
}
</style>
