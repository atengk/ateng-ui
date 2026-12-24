<script setup lang="ts">
/**
 * 场景七：官方 Element Plus 适配预设、远程数据源与兄弟生态装配切片看板。
 *
 * 遵循 ADR-0039 与 ADR-0044 规约：
 * 1. 通过 `./renderer` + `./presets/element-plus` 双子路径轻量消费，支持短名与 `el-*` 别名渲染；
 * 2. 验证 `readonly` 脱壳可读视图（文本、选项标签映射、日期区间、色块、可读文件列表）与 `disabled` 禁用解耦；
 * 3. 验证 DataSourceConfig 级联依赖重拉与 ElUpload 自定义直传 (`httpRequest` + `FormUploadFileItem[]`)。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, reactive } from 'vue';
import { ElMessage } from 'element-plus';
import { AtengFormRenderer, FormWidgetRegistry } from '@atengk/form-designer-vue/renderer';
import type {
  FormSchema,
  DataSourceConfig,
  FormRendererInstance,
  FormUploadFileItem,
} from '@atengk/form-designer-vue/renderer';
import { installElementPlusPreset } from '@atengk/form-designer-vue/presets/element-plus';

// 实例化专属注册中心并一键安装全套 Element Plus 预设与生态物料（同时挂载短名 aliases 与上传钩子）
const customRegistry = installElementPlusPreset(new FormWidgetRegistry(), {
  uploadOptions: {
    maxSizeMb: 20,
    headers: () => ({ 'X-Demo-Token': 'sample-demo-token' }),
    onPreview: (file: FormUploadFileItem) => {
      ElMessage.info(`预览文件：${file.fileName} (${file.fileUrl || '无外链'})`);
    },
    httpRequest: async opt => {
      await new Promise(resolve => setTimeout(resolve, 260));
      const mockItem: FormUploadFileItem = {
        fileName: opt.file.name,
        fileUrl: `https://files.example.com/mock/${encodeURIComponent(opt.file.name)}`,
        objectKey: `uploads/${Date.now()}_${opt.file.name}`,
        size: opt.file.size,
        contentType: opt.file.type || 'application/octet-stream',
      };
      opt.onSuccess?.({ code: 200, data: mockItem });
      ElMessage.success(`模拟直传成功：${mockItem.fileName}`);
      return mockItem;
    },
  },
});

const isReadonly = ref<boolean>(false);
const isDisabled = ref<boolean>(false);

// 表单数据双向模型
const formData = reactive<Record<string, unknown>>({
  username: '张三',
  age: 28,
  province: '110000',
  city: '110108',
  dateRange: ['2026-12-01', '2026-12-14'],
  urgency: true,
  tags: ['perf', 'type-safe'],
  score: 4.5,
  sliderVal: 60,
  themeColor: '#409EFF',
  notes: '企业核心供应链管理系统上线审批申请，支持 readonly 滚动脱壳展示。',
  codeSnippet: '{\n  "status": "APPROVED",\n  "approver": "CTO"\n}',
  signatureImg: '',
  attachmentFiles: [
    {
      fileName: '架构评审纪要.pdf',
      fileUrl: 'https://files.example.com/architecture-review.pdf',
      size: 245760,
    },
  ],
});

// 模拟省份与城市的远程数据源
const cityDataSource: DataSourceConfig = {
  type: 'api',
  url: '/api/cities',
  params: { provinceId: '{{ province }}' },
  dependencies: ['province'],
  loader: async (_config, formState) => {
    const pId = formState.province as string;
    if (pId === '110000') {
      return [
        { label: '北京市海淀区', value: '110108' },
        { label: '北京市朝阳区', value: '110105' },
      ];
    }
    if (pId === '310000') {
      return [
        { label: '上海市黄浦区', value: '310101' },
        { label: '上海市浦东新区', value: '310115' },
      ];
    }
    return [];
  },
};

// 预设 Element Plus 完整全功能 Schema（混用规范短名与 el-* 前缀）
const elSchema: FormSchema = {
  version: '1.0',
  formConfig: {
    layout: 'vertical',
    labelPosition: 'top',
    colon: true,
  },
  widgetList: [
    {
      id: 'w_grid_1',
      type: 'grid',
      isContainer: true,
      containerType: 'layout',
      props: { cols: 3, gutter: 16 },
      children: [
        {
          id: 'w_user',
          type: 'input',
          modelKey: 'username',
          label: '申请员工 (短名 input → ElInput)',
          props: { placeholder: '请输入员工姓名', clearable: true },
          rules: [{ required: true, message: '员工姓名必填' }],
        },
        {
          id: 'w_age',
          type: 'el-input-number',
          modelKey: 'age',
          label: '员工年龄 (ElInputNumber)',
          props: { min: 18, max: 65, step: 1 },
        },
        {
          id: 'w_urgency',
          type: 'switch',
          modelKey: 'urgency',
          label: '加急审批 (短名 switch)',
          props: { activeText: '加急', inactiveText: '常规' },
        },
      ],
    },
    {
      id: 'w_grid_2',
      type: 'grid',
      isContainer: true,
      containerType: 'layout',
      props: { cols: 3, gutter: 16 },
      children: [
        {
          id: 'w_prov',
          type: 'select',
          modelKey: 'province',
          label: '上游省份 (静态 props.options)',
          props: {
            options: [
              { label: '北京市 (110000)', value: '110000' },
              { label: '上海市 (310000)', value: '310000' },
            ],
          },
        },
        {
          id: 'w_city',
          type: 'el-select',
          modelKey: 'city',
          label: '下属城区 (DataSource 级联动态拉取)',
          props: {
            placeholder: '请先选择上游省份',
            dataSource: cityDataSource,
          },
        },
        {
          id: 'w_date_range',
          type: 'date-picker',
          modelKey: 'dateRange',
          label: '实施周期 (daterange 日期区间)',
          props: {
            dateType: 'daterange',
            rangeSeparator: '至',
            startPlaceholder: '开始日期',
            endPlaceholder: '结束日期',
          },
        },
      ],
    },
    {
      id: 'w_tags',
      type: 'checkbox',
      modelKey: 'tags',
      label: '关注重点 (短名 checkbox 有选项切换为复选组)',
      props: {
        options: [
          { label: '性能优先', value: 'perf' },
          { label: '强类型契约', value: 'type-safe' },
          { label: '高可用容灾', value: 'ha' },
        ],
      },
    },
    {
      id: 'w_grid_3',
      type: 'grid',
      isContainer: true,
      containerType: 'layout',
      props: { cols: 3, gutter: 16 },
      children: [
        {
          id: 'w_score',
          type: 'el-rate',
          modelKey: 'score',
          label: '满意度评估 (ElRate)',
          props: { allowHalf: true },
        },
        {
          id: 'w_slider',
          type: 'el-slider',
          modelKey: 'sliderVal',
          label: '进度权重 (ElSlider)',
          props: { min: 0, max: 100 },
        },
        {
          id: 'w_color',
          type: 'el-color-picker',
          modelKey: 'themeColor',
          label: '主题标识色 (ElColorPicker)',
          props: { showAlpha: true },
        },
      ],
    },
    {
      id: 'w_card_eco',
      type: 'card',
      isContainer: true,
      containerType: 'layout',
      props: {
        title: '四大兄弟生态物料装配实测 (Editor / Code / Signature / Upload)',
        bordered: true,
      },
      children: [
        {
          id: 'w_code',
          type: 'code-editor',
          modelKey: 'codeSnippet',
          label: '审批策略规则 (code-editor)',
          props: { language: 'json', height: '140px' },
        },
        {
          id: 'w_editor',
          type: 'rich-editor',
          modelKey: 'notes',
          label: '详细审批批注 (rich-editor)',
          props: { minHeight: '120px' },
        },
        {
          id: 'w_sign',
          type: 'signature',
          modelKey: 'signatureImg',
          label: '审批人手写电子签名 (signature)',
          props: { height: 150 },
        },
        {
          id: 'w_upload',
          type: 'chunk-upload',
          modelKey: 'attachmentFiles',
          label: '附件上传 (ElUpload 模拟直传 + FormUploadFileItem[])',
          props: { drag: true, tip: '点击或拖拽任意文件体验模拟直传与 Result<T> 解包' },
        },
      ],
    },
  ],
};

const formRendererRef = ref<FormRendererInstance | null>(null);

const handleSubmitSuccess = (data: Record<string, unknown>): void => {
  ElMessage.success(`表单校验通过，已采集 ${Object.keys(data).length} 项字段！`);
};

const handleTriggerCascadeTest = async (): Promise<void> => {
  formData.province = formData.province === '110000' ? '310000' : '110000';
  formData.city = '';
  ElMessage.info(
    `已切换上游省份为 ${formData.province === '110000' ? '北京市' : '上海市'}，下游城市已重拉！`,
  );
};
</script>

<template>
  <div class="element-plus-scenario">
    <div class="scenario-intro">
      <div class="intro-header">
        <h2 class="title">场景七：./renderer + Element Plus 预设、短名别名与直传上传实测</h2>
        <div class="actions">
          <el-switch v-model="isReadonly" active-text="只读脱壳" inactive-text="可编辑" />
          <el-switch v-model="isDisabled" active-text="全表禁用" inactive-text="未禁用" />
          <el-button type="warning" size="small" @click="handleTriggerCascadeTest">
            🔄 模拟级联重拉
          </el-button>
          <el-button type="primary" size="small" @click="formRendererRef?.validate()">
            ✅ 触发全表单校验
          </el-button>
        </div>
      </div>
      <p class="subtitle">
        通过 <code>@atengk/form-designer-vue/renderer</code> 与
        <code>@atengk/form-designer-vue/presets/element-plus</code>
        协同装配：短名与 <code>el-*</code> 共享一套 EP 控件，<code>readonly</code>
        渲染清晰脱壳视图，并验证 <code>ElUpload</code> 自定义直传钩子。
      </p>
    </div>

    <div class="scenario-content">
      <div class="renderer-box">
        <AtengFormRenderer
          ref="formRendererRef"
          :schema="elSchema"
          :form-data="formData"
          :registry="customRegistry"
          :readonly="isReadonly"
          :disabled="isDisabled"
          @submit="handleSubmitSuccess"
        />
      </div>

      <div class="debug-box">
        <div class="debug-header">
          <span class="debug-title">🔍 表单数据模型 (formData) 实时响应监控</span>
        </div>
        <pre class="debug-code"><code>{{ JSON.stringify(formData, null, 2) }}</code></pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.element-plus-scenario {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 700px;
}

.scenario-intro {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 20px;
  background: var(--el-bg-color, #ffffff);
  border-radius: 6px;
  border: 1px solid var(--el-border-color-light, #e4e7ed);
}

.intro-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary, #303133);
}

.subtitle {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--el-text-color-secondary, #909399);
}

.subtitle code {
  padding: 2px 6px;
  background-color: var(--el-fill-color-light, #f5f7fa);
  border-radius: 4px;
  font-family: monospace;
  color: var(--el-color-primary, #409eff);
}

.scenario-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 16px;
  align-items: start;
}

.renderer-box {
  padding: 20px;
  background: var(--at-form-bg-color, #ffffff);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 10px;
  min-width: 0;
}

.debug-box {
  background: var(--at-form-bg-color, #ffffff);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 10px;
  overflow: hidden;
  min-width: 0;
}

.debug-header {
  padding: 10px 14px;
  background: var(--at-form-header-bg, #f8fafc);
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
}

.debug-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.debug-code {
  margin: 0;
  padding: 14px;
  max-height: 600px;
  overflow: auto;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  line-height: 1.5;
  background-color: var(--at-code-bg, #0f172a);
  color: var(--at-code-fg, #e2e8f0);
}

@media (max-width: 992px) {
  .scenario-content {
    grid-template-columns: 1fr;
  }

  .renderer-box {
    padding: 14px;
    overflow-x: auto;
  }

  .renderer-box :deep(.el-date-editor) {
    max-width: 100%;
    width: 100%;
  }

  .renderer-box :deep(.el-input-number),
  .renderer-box :deep(.el-select),
  .renderer-box :deep(.el-cascader) {
    max-width: 100%;
    width: 100%;
  }
}
</style>
