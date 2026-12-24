<script setup lang="ts">
/**
 * 结构化异常分类诊断与加密文档原地密码解密场景看板。
 *
 * 验证 6 大异常分类（ADR-0004 403 双态拦截、老旧二进制格式建议、超时、损坏）
 * 以及受保护加密 PDF 原地密码输入状态机与一键解密重试。
 *
 * @author Ateng
 * @since 2026-11-05
 */

import { ref, computed, inject, type ComputedRef } from 'vue';
import {
  AtengFileViewer,
  useFileViewer,
  type FileViewerDiagnostic,
  type AtengFileViewerInstance,
} from '@atengk/file-viewer-vue';

const injectedTheme = inject<ComputedRef<'light' | 'dark'>>('sampleTheme');
const currentTheme = computed(() => injectedTheme?.value ?? 'light');

/**
 * 构造最小合法含 /Encrypt 安全字典的离线 PDF 二进制（Standard Security Handler V1/R2）。
 * PDF.js 解析时会真实触发 PasswordException，无需访问外部网络。
 */
function buildOfflineEncryptedPdfBlob(): Blob {
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n',
    '4 0 obj\n<< /Filter /Standard /V 1 /R 2 /P -4 /O <0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF> /U <FEDCBA9876543210FEDCBA9876543210FEDCBA9876543210FEDCBA9876543210> >>\nendobj\n',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefPos = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 4 0 R /ID [<00112233445566778899AABBCCDDEEFF> <00112233445566778899AABBCCDDEEFF>] >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([body], { type: 'application/pdf' });
}

/**
 * 构造含 OLE2 魔数头（D0 CF 11 E0 A1 B1 1A E1）的离线旧版 .doc 二进制。
 */
function buildOfflineLegacyDocBlob(): Blob {
  const header = new Uint8Array([
    0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  return new Blob([header], { type: 'application/msword' });
}

const viewerRef = ref<AtengFileViewerInstance | null>(null);
const currentUrl = ref<string>('/sample.docx');
const currentName = ref<string>('企业采购框架协议.docx');
const currentType = ref<string>('docx');
const selectedFile = ref<File | undefined>(undefined);
const lastDiagnostic = ref<FileViewerDiagnostic | null>(null);
const currentPasswordProp = ref<string>('');
const lastEventMsg = ref<string>('就绪 (健康状态)');

const { isPasswordRequired, submitPassword } = useFileViewer({
  viewerRef: () => viewerRef.value,
  fileName: () => currentName.value,
  fileType: () => currentType.value,
  password: () => currentPasswordProp.value,
});

function simulateBlobError(): void {
  const errorJson = JSON.stringify({
    code: 403,
    msg: '您无权查看该机密财务审计报告',
    traceId: 'tr-sec-403-' + Date.now().toString(36),
  });
  const errorBlob = new Blob([errorJson], { type: 'application/json' });
  selectedFile.value = errorBlob as File;
  currentUrl.value = '';
  currentName.value = '集团绝密财务审计表.xlsx';
  currentType.value = 'xlsx';
  lastEventMsg.value = '已载入模拟 403 JSON 错误流，触发 ADR-0004 双态异常拦截！';
}

function simulateEncryptedDoc(): void {
  const encryptedPdf = buildOfflineEncryptedPdfBlob();
  selectedFile.value = new File([encryptedPdf], '企业高管薪酬机密汇总(受保护).pdf', {
    type: 'application/pdf',
  });
  currentUrl.value = '';
  currentName.value = '企业高管薪酬机密汇总(受保护).pdf';
  currentType.value = 'pdf';
  lastEventMsg.value = '已载入离线加密 PDF 字节流，正在激活原地密码解密状态机';
}

function simulateLegacyDoc(): void {
  const legacyDoc = buildOfflineLegacyDocBlob();
  selectedFile.value = new File([legacyDoc], '1998年历史外贸协议档案.doc', {
    type: 'application/msword',
  });
  currentUrl.value = '';
  currentName.value = '1998年历史外贸协议档案.doc';
  currentType.value = 'doc';
  lastEventMsg.value = '已载入离线早期二进制格式 (.doc)，已触发结构化升级建议！';
}

function simulateCorruptDoc(): void {
  const badBlob = new Blob(['INVALID_BINARY_BYTES_HEADER'], { type: 'application/pdf' });
  selectedFile.value = badBlob as File;
  currentUrl.value = '';
  currentName.value = '已损坏的技术草案.pdf';
  currentType.value = 'pdf';
  lastEventMsg.value = '已载入伪造损坏文件，触发格式损坏诊断分类！';
}

function resetNormal(): void {
  selectedFile.value = undefined;
  currentUrl.value = '/sample.docx';
  currentName.value = '企业采购框架协议.docx';
  currentType.value = 'docx';
  lastDiagnostic.value = null;
  lastEventMsg.value = '已恢复正常健康文档';
}

function handleDiagnostic(diag: FileViewerDiagnostic): void {
  lastDiagnostic.value = diag;
  lastEventMsg.value = `[${diag.category}] ${diag.title}: ${diag.message}`;
}

function handlePasswordSubmit(pwd: string): void {
  lastEventMsg.value = `密码提交: 已尝试使用密码 "${pwd}" 原地解密`;
}
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-toolbar">
      <div class="sim-buttons">
        <span class="toolbar-label">模拟异常注入:</span>
        <button type="button" class="ctrl-btn ctrl-btn--danger" @click="simulateBlobError">
          🛡️ 403 权限受阻 (ADR-0004)
        </button>
        <button type="button" class="ctrl-btn ctrl-btn--amber" @click="simulateEncryptedDoc">
          🔒 加密 PDF (原地解密)
        </button>
        <button type="button" class="ctrl-btn ctrl-btn--info" @click="simulateLegacyDoc">
          📜 老旧 .doc 二进制 (升级建议)
        </button>
        <button type="button" class="ctrl-btn ctrl-btn--purple" @click="simulateCorruptDoc">
          💥 损坏二进制 (格式损坏)
        </button>
        <button type="button" class="ctrl-btn" @click="resetNormal">🔄 恢复健康状态</button>
      </div>

      <div v-if="isPasswordRequired" class="password-action">
        <button type="button" class="ctrl-btn ctrl-btn--primary" @click="submitPassword('123456')">
          🔑 一键代填密码 "123456" 原地解密
        </button>
      </div>
    </div>

    <!-- 诊断结果展示条 -->
    <div class="diagnostic-card" :class="{ 'diagnostic-card--active': !!lastDiagnostic }">
      <div class="diag-header">
        <span class="diag-category-badge">{{
          lastDiagnostic ? lastDiagnostic.category.toUpperCase() : 'HEALTHY'
        }}</span>
        <strong class="diag-title">{{
          lastDiagnostic ? lastDiagnostic.title : '系统与网络运行正常，未检测到任何格式或传输异常'
        }}</strong>
      </div>
      <p class="diag-desc">
        {{
          lastDiagnostic
            ? lastDiagnostic.message
            : '所有预设与渲染器处于健康就绪状态，点击上方模拟按钮可注入特定故障。'
        }}
      </p>
      <div v-if="lastDiagnostic?.suggestion" class="diag-suggestion">
        💡 建议指引: {{ lastDiagnostic.suggestion }}
      </div>
    </div>

    <div class="viewer-container">
      <AtengFileViewer
        ref="viewerRef"
        :url="currentUrl"
        :file="selectedFile"
        :file-name="currentName"
        :file-type="currentType"
        :password="currentPasswordProp"
        :theme="currentTheme"
        height="100%"
        @diagnostic="handleDiagnostic"
        @password-submit="handlePasswordSubmit"
      />
    </div>
  </div>
</template>

<style scoped>
.scenario-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 10px;
}

.scenario-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background-color: var(--fv-sample-surface);
  border: 1px solid var(--fv-sample-border);
  padding: 8px 16px;
  border-radius: 8px;
  flex-wrap: wrap;
}

.sim-buttons,
.password-action {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.toolbar-label {
  font-weight: 600;
  font-size: 13px;
  color: var(--fv-sample-text-secondary);
}

.ctrl-btn {
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  border: 1px solid var(--fv-sample-border-strong);
  background-color: var(--fv-sample-surface);
  color: var(--fv-sample-text-secondary);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.ctrl-btn:hover {
  background-color: var(--fv-sample-hover-bg);
}

.ctrl-btn--danger {
  background-color: var(--fv-sample-danger-bg);
  border-color: var(--fv-sample-danger-border);
  color: var(--fv-sample-danger-text);
}

.ctrl-btn--amber {
  background-color: var(--fv-sample-warning-bg);
  border-color: var(--fv-sample-warning-border);
  color: var(--fv-sample-warning-text);
}

.ctrl-btn--info {
  background-color: var(--fv-sample-info-bg);
  border-color: var(--fv-sample-info-border);
  color: var(--fv-sample-info-text);
}

.ctrl-btn--purple {
  background-color: var(--fv-sample-purple-bg);
  border-color: var(--fv-sample-purple-border);
  color: var(--fv-sample-purple-text);
}

.ctrl-btn--primary {
  background-color: var(--fv-sample-accent-soft);
  border-color: var(--fv-sample-accent-border);
  color: var(--fv-sample-accent-text);
  font-weight: 600;
}

.diagnostic-card {
  background-color: var(--fv-sample-surface);
  border: 1px solid var(--fv-sample-border);
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 13px;
}

.diagnostic-card--active {
  background-color: var(--fv-sample-danger-bg);
  border-color: var(--fv-sample-danger-border);
}

.diag-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 4px;
}

.diag-category-badge {
  background-color: var(--fv-sample-surface-subtle);
  color: var(--fv-sample-text-secondary);
  border: 1px solid var(--fv-sample-border);
  font-size: 11px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
}

.diagnostic-card--active .diag-category-badge {
  background-color: #e11d48;
  border-color: #e11d48;
  color: #ffffff;
}

.diag-title {
  color: var(--fv-sample-text);
  font-size: 13px;
}

.diag-desc {
  color: var(--fv-sample-text-muted);
  margin: 0 0 4px 0;
  font-size: 12px;
  word-break: break-word;
}

.diagnostic-card--active .diag-desc {
  color: var(--fv-sample-text-secondary);
}

.diag-suggestion {
  color: var(--fv-sample-warning-text);
  font-weight: 500;
  font-size: 12px;
}

.viewer-container {
  flex: 1;
  min-height: 460px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: var(--fv-sample-shadow);
  background-color: var(--fv-sample-surface);
}
</style>
