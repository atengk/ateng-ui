<script setup lang="ts">
/**
 * 轻量变量模板编辑器 AtengTemplateEditor 自验展厅页面。
 *
 * 验证维度：
 * 1. ${var} 短信/通知模板语法：点击变量 Chip 在光标处精准插入与实时引用/未声明诊断；
 * 2. {{var}} 双大括号（double-brace）AI Prompt 语法与嵌套反射路径（allowNestedPath）动态开关校验；
 * 3. 实时渲染预览与 ElForm 表单校验阻断（存在未声明变量时拒绝提交）。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref, reactive, computed } from 'vue';
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElMessage,
  ElSwitch,
  ElTag,
  type FormInstance,
  type FormRules,
} from 'element-plus';
import {
  AtengCard,
  AtengPageContainer,
  AtengTemplateEditor,
  type AtengTemplateEditorInstance,
  type TemplateVariableItem,
} from '@atengk/element-plus';

// 1. 短信模板 (${var})
const smsEditorRef = ref<AtengTemplateEditorInstance | null>(null);
const smsVariables: TemplateVariableItem[] = [
  { key: 'userName', label: '用户姓名', description: '当前触发通知的客户昵称' },
  { key: 'code', label: '验证码', description: '6 位一次性动态验证码' },
  { key: 'expireMinutes', label: '有效分钟数', description: '验证码失效时长，如 5' },
  { key: 'orderNo', label: '订单编号', description: '关联交易流水号' },
  { key: 'deprecatedKey', label: '已废弃字段', description: '演示禁用变量芯片', disabled: true },
];

const smsTemplate = ref(
  '尊敬的 ${userName}，您的安全验证码为 ${code}，有效期 ${expireMinutes} 分钟，请勿向他人泄露。',
);

const sampleSmsValues: Record<string, string> = {
  userName: '张明远',
  code: '839205',
  expireMinutes: '5',
  orderNo: 'ORD-20261224-0081',
};

const renderedSmsPreview = computed(() =>
  smsTemplate.value.replace(/\$\{([a-zA-Z0-9_.]+)\}/g, (raw, key: string) => {
    return Object.prototype.hasOwnProperty.call(sampleSmsValues, key)
      ? (sampleSmsValues[key] ?? raw)
      : raw;
  }),
);

const injectUndeclaredVar = () => {
  smsTemplate.value = `${smsTemplate.value}（附加参数：\${unknownField}）`;
};

const resetSmsTemplate = () => {
  smsTemplate.value =
    '尊敬的 ${userName}，您的安全验证码为 ${code}，有效期 ${expireMinutes} 分钟，请勿向他人泄露。';
};

// 2. Mustache 语法与嵌套路径校验
const allowNestedPath = ref(true);
const promptVariables: TemplateVariableItem[] = [
  { key: 'tenant.name', label: '租户名称', description: '嵌套路径示例' },
  { key: 'user.role', label: '用户角色', description: '嵌套路径示例' },
  { key: 'taskSummary', label: '任务摘要', description: '单层扁平变量' },
];
const promptTemplate = ref(
  '你正在服务企业租户 {{tenant.name}}，当前操作人角色为 {{user.role}}，请基于以下摘要生成审计报告：{{taskSummary}}。',
);

// 3. ElForm 校验阻断
const formRef = ref<FormInstance | null>(null);
const formEditorRef = ref<AtengTemplateEditorInstance | null>(null);
const formModel = reactive({
  notifyBody: '您好 ${userName}，订单 ${orderNo} 已发货。',
});

const formRules: FormRules<typeof formModel> = {
  notifyBody: [
    { required: true, message: '请输入通知模板正文', trigger: ['change', 'blur'] },
    {
      validator: (_rule, _value, callback) => {
        const result = formEditorRef.value?.getValidationResult();
        if (result && !result.valid) {
          callback(new Error(`存在非法或未声明变量：${result.undeclared.join(', ')}`));
          return;
        }
        callback();
      },
      trigger: ['change', 'blur'],
    },
  ],
};

const handleValidateForm = async () => {
  if (!formRef.value) return;
  try {
    await formRef.value.validate();
    ElMessage.success('模板变量校验通过，可安全保存发布');
  } catch {
    ElMessage.error('模板校验未通过，请清理未声明变量后重试');
  }
};
</script>

<template>
  <AtengPageContainer
    title="轻量变量模板编辑器 (AtengTemplateEditor)"
    sub-title="基于 @atengk/core 零依赖模板校验引擎：变量芯片光标精准插入、未声明变量告警与多语法切换"
  >
    <div class="template-editor-view">
      <!-- 1. ${var} 短信通知模板 -->
      <AtengCard title="💬 1. 短信与站内信模板（dollar-brace 语法：${var}）">
        <template #extra>
          <div class="extra-actions">
            <ElButton size="small" type="warning" plain @click="injectUndeclaredVar">
              注入未声明变量测试告警
            </ElButton>
            <ElButton size="small" @click="resetSmsTemplate">恢复示例</ElButton>
          </div>
        </template>

        <AtengTemplateEditor
          ref="smsEditorRef"
          v-model="smsTemplate"
          :variables="smsVariables"
          syntax="dollar-brace"
          :rows="4"
          :maxlength="300"
          show-word-limit
        />

        <div class="preview-box">
          <div class="preview-header">
            <span class="preview-title">实时模拟渲染预览</span>
            <ElTag size="small" type="success">样本数据自动替换</ElTag>
          </div>
          <p class="preview-text">{{ renderedSmsPreview }}</p>
        </div>
      </AtengCard>

      <!-- 2. {{var}} 双大括号与嵌套路径开关 -->
      <AtengCard title="🤖 2. 双大括号 / AI Prompt 模板（double-brace：{{var}}）与嵌套路径开关">
        <template #extra>
          <div class="switch-ctrl">
            <span class="ctrl-label">允许嵌套路径（<code>allow-nested-path</code>）：</span>
            <ElSwitch v-model="allowNestedPath" />
          </div>
        </template>

        <AtengTemplateEditor
          v-model="promptTemplate"
          :variables="promptVariables"
          syntax="double-brace"
          :allow-nested-path="allowNestedPath"
          variable-panel-title="Prompt 上下文变量"
          :rows="4"
        />
      </AtengCard>

      <!-- 3. ElForm 校验联动 -->
      <AtengCard title="✅ 3. 联动 ElForm 阻止未声明变量提交">
        <ElForm ref="formRef" :model="formModel" :rules="formRules" label-position="top">
          <ElFormItem label="发货通知正文（尝试输入 ${badVar} 后点击提交）" prop="notifyBody">
            <AtengTemplateEditor
              ref="formEditorRef"
              v-model="formModel.notifyBody"
              :variables="smsVariables"
              :rows="3"
            />
          </ElFormItem>
          <ElButton type="primary" @click="handleValidateForm">校验并发布模板</ElButton>
        </ElForm>
      </AtengCard>
    </div>
  </AtengPageContainer>
</template>

<style scoped>
.template-editor-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.extra-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.switch-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ctrl-label {
  font-size: 12.5px;
  color: var(--el-text-color-regular);
}

.preview-box {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: var(--el-border-radius-base);
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  gap: 8px;
}

.preview-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.preview-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-text-color-regular);
  word-break: break-word;
}
</style>
