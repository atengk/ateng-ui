<script setup lang="ts">
/**
 * 分段验证码输入框 AtengOtpInput 自验展厅页面。
 *
 * 验证维度：
 * 1. 6 位纯数字 MFA/短信验证码：自动切格、退格回退、方向键导航、整段粘贴与 @complete 回调；
 * 2. 自定义 #separator 格间分隔符插槽与 8 位字母数字大写模式（alphanumeric + uppercase）；
 * 3. 掩码脱敏模式（mask）、尺寸规格（small / default / large）与禁用/只读态；
 * 4. ElForm / ElFormItem 深度表单校验联动与错误红框高亮。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref, reactive } from 'vue';
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElSwitch,
  ElTag,
  type FormInstance,
  type FormRules,
} from 'element-plus';
import {
  AtengCard,
  AtengOtpInput,
  AtengPageContainer,
  type AtengOtpInputInstance,
  type OtpInputSize,
} from '@atengk/element-plus';

// 1. 6 位纯数字验证码
const smsOtpRef = ref<AtengOtpInputInstance | null>(null);
const smsCode = ref('246');
const smsCompleted = ref('');

const handleSmsComplete = (val: string) => {
  smsCompleted.value = val;
  ElMessage.success(`6 位验证码已填满：${val}`);
};

const fillMockSmsCode = () => {
  smsCode.value = '839205';
  smsCompleted.value = '839205';
  ElMessage.info('已模拟填充 6 位短信验证码：839205');
};

// 2. 8 位字母数字大写激活码
const licenseCode = ref('AT26');

// 3. 掩码、尺寸与状态态控制
const pinCode = ref('1357');
const pinMask = ref(true);
const demoSize = ref<OtpInputSize>('default');
const demoReadonly = ref(false);
const demoDisabled = ref(false);

// 4. ElForm 深度表单校验联动
const formRef = ref<FormInstance | null>(null);
const formModel = reactive({
  mfaCode: '',
});

const formRules: FormRules<typeof formModel> = {
  mfaCode: [
    { required: true, message: '请输入 6 位动态安全口令', trigger: ['change', 'blur'] },
    { len: 6, message: '安全口令长度必须为 6 位数字', trigger: ['change', 'blur'] },
  ],
};

const submitForm = async () => {
  if (!formRef.value) return;
  try {
    await formRef.value.validate();
    ElMessage.success(`二次验证通过，口令：${formModel.mfaCode}`);
  } catch {
    ElMessage.error('表单校验未通过，请补全 6 位动态口令');
  }
};

const resetForm = () => {
  formRef.value?.resetFields();
};
</script>

<template>
  <AtengPageContainer
    title="分段验证码输入框 (AtengOtpInput)"
    sub-title="纯受控单字符输入格：支持移动端数字键盘、整段粘贴分配、方向键/退格丝滑切换、掩码与 ElForm 校验联动"
  >
    <div class="otp-input-view">
      <!-- 1. 6 位数字 MFA 验证码 -->
      <AtengCard title="🔢 1. 6 位纯数字 MFA 验证码（带格间分隔符与实例方法）">
        <template #extra>
          <ElTag :type="smsCode.length === 6 ? 'success' : 'info'" size="small">
            当前值：{{ smsCode || '空' }} ({{ smsCode.length }}/6)
          </ElTag>
        </template>

        <div class="otp-scroll-wrap">
          <AtengOtpInput
            ref="smsOtpRef"
            v-model="smsCode"
            :length="6"
            placeholder="·"
            @complete="handleSmsComplete"
            @enter="val => ElMessage.info(`触发回车提交：${val}`)"
          >
            <template #separator="{ index }">
              <span v-if="index === 2" class="otp-dash" aria-hidden="true">-</span>
            </template>
          </AtengOtpInput>
        </div>

        <div class="action-row">
          <ElButton size="small" type="primary" @click="smsOtpRef?.focus()">聚焦首个空位</ElButton>
          <ElButton size="small" @click="fillMockSmsCode">模拟填充 839205</ElButton>
          <ElButton size="small" @click="smsOtpRef?.clear()">清空并复位</ElButton>
          <span v-if="smsCompleted" class="hint-text">最近完成值：{{ smsCompleted }}</span>
        </div>
      </AtengCard>

      <!-- 2. 8 位字母数字自动转大写 -->
      <AtengCard title="🔤 2. 8 位字母数字大写激活码（alphanumeric + uppercase）">
        <template #extra>
          <ElTag type="primary" size="small">{{ licenseCode || '待输入' }}</ElTag>
        </template>
        <p class="desc">
          开启 <code>type="alphanumeric"</code> 与
          <code>uppercase</code> 后，自动过滤非法符号并将小写字母归一化为大写。
        </p>
        <div class="otp-scroll-wrap">
          <AtengOtpInput
            v-model="licenseCode"
            :length="8"
            type="alphanumeric"
            uppercase
            size="small"
            placeholder="0"
          >
            <template #separator="{ index }">
              <span v-if="index === 3" class="otp-dash" aria-hidden="true">—</span>
            </template>
          </AtengOtpInput>
        </div>
      </AtengCard>

      <!-- 3. 掩码脱敏与多尺寸/状态矩阵 -->
      <AtengCard title="🛡️ 3. 掩码脱敏 PIN、多尺寸规格与只读/禁用态">
        <div class="ctrl-row">
          <div class="ctrl-item">
            <span class="ctrl-label">尺寸规格：</span>
            <ElRadioGroup v-model="demoSize" size="small">
              <ElRadioButton value="small">Small</ElRadioButton>
              <ElRadioButton value="default">Default</ElRadioButton>
              <ElRadioButton value="large">Large</ElRadioButton>
            </ElRadioGroup>
          </div>
          <div class="ctrl-item">
            <span class="ctrl-label">掩码（<code>mask</code>）：</span>
            <ElSwitch v-model="pinMask" />
          </div>
          <div class="ctrl-item">
            <span class="ctrl-label">只读：</span>
            <ElSwitch v-model="demoReadonly" />
          </div>
          <div class="ctrl-item">
            <span class="ctrl-label">禁用：</span>
            <ElSwitch v-model="demoDisabled" />
          </div>
        </div>

        <div class="otp-scroll-wrap">
          <AtengOtpInput
            v-model="pinCode"
            :length="4"
            :size="demoSize"
            :mask="pinMask"
            :readonly="demoReadonly"
            :disabled="demoDisabled"
          />
        </div>
      </AtengCard>

      <!-- 4. ElForm 校验联动 -->
      <AtengCard title="✅ 4. ElForm / ElFormItem 表单校验与错误高亮联动">
        <ElForm ref="formRef" :model="formModel" :rules="formRules" label-position="top">
          <ElFormItem label="二次验证动态口令（6 位数字）" prop="mfaCode">
            <div class="otp-scroll-wrap">
              <AtengOtpInput v-model="formModel.mfaCode" :length="6" placeholder="0" />
            </div>
          </ElFormItem>
          <div class="action-row">
            <ElButton type="primary" @click="submitForm">提交校验</ElButton>
            <ElButton @click="resetForm">重置表单</ElButton>
          </div>
        </ElForm>
      </AtengCard>
    </div>
  </AtengPageContainer>
</template>

<style scoped>
.otp-input-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.otp-scroll-wrap {
  max-width: 100%;
  overflow-x: auto;
  padding: 4px 2px;
}

.otp-dash {
  color: var(--el-text-color-secondary);
  font-weight: 700;
  padding: 0 2px;
}

.desc {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}

.ctrl-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 14px;
}

.ctrl-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ctrl-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.hint-text {
  font-size: 12px;
  color: var(--el-color-success);
  font-family: var(--at-font-mono, monospace);
}
</style>
