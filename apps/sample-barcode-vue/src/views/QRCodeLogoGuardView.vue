<script setup lang="ts">
/**
 * 看板 4: Logo 防干扰与跨域防污损展厅。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, watch } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengQRCode,
  clampLogoSize,
  elevateErrorCorrectionLevel,
  type QRCodePreset,
  type ErrorCorrectionLevel,
} from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

const SAMPLE_LOGOS = [
  {
    name: '品牌 SVG',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%232563eb"/><text x="50" y="62" font-size="36" font-family="sans-serif" font-weight="bold" fill="white" text-anchor="middle">AT</text></svg>',
  },
  {
    name: '成功绿盾',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%2310b981"/><path d="M30 50 L45 65 L70 35" stroke="white" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
  {
    name: '无 CORS 跨域',
    url: 'https://example-forbidden-cors.invalid/logo.png',
  },
  {
    name: '危险协议拦截',
    url: 'javascript:alert(1)',
  },
];

const selectedLogo = ref(SAMPLE_LOGOS[0]?.url || '');
const customLogoUrl = ref('');
const activeLogoUrl = computed(() => customLogoUrl.value.trim() || selectedLogo.value);

const qrValue = ref('https://github.com/atengk/ateng-ui');
const selectedPreset = ref<QRCodePreset>('tech-blue');
const requestedErrorLevel = ref<ErrorCorrectionLevel>('L');
const autoElevate = ref(true);

const hideBackgroundDots = ref(true);
const logoMargin = ref(4);
const logoSize = ref(0.24);

const enableCenterSlot = ref(false);
const centerSlotText = ref('PRO');

const lastLogoError = ref<string | null>(null);
const qrRef = ref<InstanceType<typeof AtengQRCode> | null>(null);

// 切换 Logo 来源时清除上一次拦截提示，避免陈旧告警常驻
watch(activeLogoUrl, () => {
  lastLogoError.value = null;
});

const effectiveErrorLevel = computed(() =>
  elevateErrorCorrectionLevel(
    requestedErrorLevel.value,
    Boolean(activeLogoUrl.value),
    autoElevate.value,
  ),
);

const clampedRatio = computed(() => clampLogoSize(logoSize.value, 0.25, 0.3));

const handleLogoError = (err: Error) => {
  lastLogoError.value = err.message;
  ElMessage.warning(`安全守卫拦截: ${err.message}`);
};

const handleExport = async (format: 'png' | 'jpeg') => {
  if (!qrRef.value) return;
  try {
    await qrRef.value.download({
      filename: 'ateng-qrcode-logo-guard',
      format,
    });
    ElMessage.success(`已安全导出并触发 ${format.toUpperCase()} 下载，Canvas 未受污损`);
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '导出失败');
  }
};
</script>

<template>
  <div class="qrcode-logo-guard-view">
    <el-card shadow="never" class="overview-card">
      <div class="overview-header">
        <div class="overview-text">
          <h2 class="title">Logo 内嵌安全护栏、协议白名单与 CORS 防污损守卫</h2>
          <p class="subtitle">
            内嵌 Logo 自动提升纠错级别至 <code>Q(25%)</code> 或 <code>H(30%)</code> 保障扫码率；标配
            <code>loadSafeImage</code> 协议白名单与 CORS 预检，拦截高危协议及未放行跨域图片，杜绝
            Canvas <code>Tainted</code> 污损与导出报错。
          </p>
        </div>
        <div class="status-tags">
          <el-tag type="success" effect="plain"
            >容错智能提升: {{ autoElevate ? '已开启' : '关闭' }}</el-tag
          >
          <el-tag type="warning" effect="plain">协议与 CORS 守卫: 在线</el-tag>
        </div>
      </div>
    </el-card>

    <div class="split-layout">
      <!-- 左侧控制面板 -->
      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="title-with-icon header-text">
            <SampleIcon name="shield" :size="16" />
            <span>Logo 护栏与容错配置</span>
          </span>
        </template>

        <el-form label-position="top">
          <el-form-item label="Logo 来源选择">
            <el-radio-group v-model="selectedLogo" class="wrap-group" @change="customLogoUrl = ''">
              <el-radio-button v-for="item in SAMPLE_LOGOS" :key="item.name" :value="item.url">
                {{ item.name }}
              </el-radio-button>
            </el-radio-group>
          </el-form-item>

          <el-form-item label="自定义远程 Logo URL (支持测试第三方地址或危险协议)">
            <el-input
              v-model="customLogoUrl"
              placeholder="输入 http/https 链接、DataURL 或留空使用上方预设"
              clearable
            />
          </el-form-item>

          <el-divider content-position="left">容错与保护圈调优</el-divider>

          <div class="form-grid">
            <el-form-item label="期望纠错级别">
              <el-select v-model="requestedErrorLevel" class="w-full">
                <el-option label="L (7% - 基础)" value="L" />
                <el-option label="M (15% - 常规)" value="M" />
                <el-option label="Q (25% - Logo 保底)" value="Q" />
                <el-option label="H (30% - 工业极限)" value="H" />
              </el-select>
            </el-form-item>

            <el-form-item label="容错自动保底提升">
              <el-switch v-model="autoElevate" active-text="开启" inactive-text="关闭" />
            </el-form-item>

            <el-form-item label="清空 Logo 底层码点">
              <el-switch v-model="hideBackgroundDots" active-text="清空" inactive-text="保留" />
            </el-form-item>

            <el-form-item :label="`保护圈边距 (${logoMargin}px)`">
              <el-slider v-model="logoMargin" :min="0" :max="12" :step="1" />
            </el-form-item>
          </div>

          <el-form-item :label="`Logo 尺寸比例 (${(logoSize * 100).toFixed(0)}%，安全上限 30%)`">
            <el-slider v-model="logoSize" :min="0.1" :max="0.38" :step="0.02" />
          </el-form-item>

          <el-divider content-position="left">中心富媒体插槽 (#logo)</el-divider>

          <div class="form-grid">
            <el-form-item label="开启中心徽章插槽">
              <el-switch v-model="enableCenterSlot" active-text="开启" inactive-text="关闭" />
            </el-form-item>

            <el-form-item label="徽章文字">
              <el-input v-model="centerSlotText" :disabled="!enableCenterSlot" maxlength="8" />
            </el-form-item>
          </div>
        </el-form>
      </el-card>

      <!-- 右侧实测与安全导出 -->
      <el-card shadow="never" class="preview-card">
        <template #header>
          <div class="card-header">
            <span class="title-with-icon header-text">
              <SampleIcon name="qrcode" :size="16" />
              <span>实时安全预览与导出</span>
            </span>
            <div class="actions">
              <el-button size="small" type="primary" plain @click="handleExport('png')">
                <SampleIcon name="download" :size="13" />
                <span>导出 PNG</span>
              </el-button>
              <el-button size="small" type="success" plain @click="handleExport('jpeg')">
                <SampleIcon name="download" :size="13" />
                <span>导出 JPEG</span>
              </el-button>
            </div>
          </div>
        </template>

        <div class="preview-stage">
          <div class="qr-render-box">
            <AtengQRCode
              ref="qrRef"
              :value="qrValue"
              :preset="selectedPreset"
              :logo="activeLogoUrl"
              :width="230"
              :height="230"
              :auto-elevate-error-correction="autoElevate"
              :logo-margin="logoMargin"
              :logo-size="logoSize"
              :image-options="{ hideBackgroundDots }"
              :qr-options="{ errorCorrectionLevel: requestedErrorLevel }"
              @logo-error="handleLogoError"
            >
              <template v-if="enableCenterSlot" #logo>
                <div class="badge-slot">
                  <span>{{ centerSlotText }}</span>
                </div>
              </template>
              <div class="qr-sub-info">
                <el-tag size="small" type="info">内嵌 Logo 容错测试</el-tag>
              </div>
            </AtengQRCode>
          </div>

          <el-alert
            v-if="lastLogoError"
            type="warning"
            show-icon
            :closable="false"
            class="security-alert"
          >
            <template #title>
              <strong>安全守卫已拦截异常 Logo</strong>
            </template>
            {{ lastLogoError }}。二维码主体仍保持纯净未污损状态，图像导出可正常执行。
          </el-alert>

          <div class="metrics-box">
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="原始请求容错">
                <el-tag size="small">{{ requestedErrorLevel }}</el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="实际生效容错">
                <el-tag size="small" type="success">
                  {{ effectiveErrorLevel }}
                  {{ effectiveErrorLevel !== requestedErrorLevel ? '(已自动提升)' : '' }}
                </el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="Logo 区域清空">
                {{ hideBackgroundDots ? '是' : '否' }}
              </el-descriptions-item>
              <el-descriptions-item label="约束后比例">
                {{ (clampedRatio * 100).toFixed(0) }}%
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.qrcode-logo-guard-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.overview-card,
.control-card,
.preview-card {
  border-radius: 10px;
  border-color: var(--el-border-color-light);
  min-width: 0;
}

.overview-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.overview-text {
  flex: 1 1 320px;
  min-width: 0;
}

.title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.subtitle {
  margin: 0;
  font-size: 13.5px;
  color: var(--el-text-color-secondary);
  line-height: 1.65;
}

.subtitle code {
  color: var(--el-color-primary);
  background-color: var(--el-fill-color-light);
  padding: 2px 6px;
  border-radius: 4px;
}

.status-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  gap: 18px;
  align-items: start;
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.header-text {
  font-weight: 600;
  font-size: 15px;
  color: var(--el-text-color-primary);
}

.title-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.actions :deep(.el-button) {
  margin-left: 0;
}

.actions :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
}

.wrap-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 0;
}

.preview-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  padding: 12px 0;
}

.qr-render-box {
  padding: 20px;
  background: var(--el-fill-color-lighter);
  border: 1px dashed var(--el-border-color);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  box-sizing: border-box;
}

.qr-sub-info {
  margin-top: 8px;
}

.badge-slot {
  background: var(--el-color-primary);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.5px;
  border: 2px solid var(--el-bg-color);
}

.security-alert,
.metrics-box {
  width: 100%;
  max-width: 520px;
}

.w-full {
  width: 100%;
}

@media (max-width: 960px) {
  .split-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
