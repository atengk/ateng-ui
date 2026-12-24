<script setup lang="ts">
/**
 * 国际化上下文与语言包热切换（AtengLocale）自验展厅页面。
 *
 * 验证维度：
 * 1. 通过 provideAtengLocale 注入响应式语言包，实时在 zhCN / enUS / 企业局部覆写三态之间热切换；
 * 2. 联动 ElConfigProvider 同步切换 Element Plus 底层组件语言包，消除中英文割裂；
 * 3. 同时实检 AtengEmpty、AtengQueryForm、AtengTable、AtengDialog、AtengExcelExport、AtengExcelFeedback 文案即时响应；
 * 4. 演示单组件 props.locale 局部深度覆写，仅作用于当前实例而不影响兄弟组件。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref, reactive, computed } from 'vue';
import {
  ElButton,
  ElConfigProvider,
  ElFormItem,
  ElInput,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElTableColumn,
  ElTag,
} from 'element-plus';
import epZhCn from 'element-plus/es/locale/lang/zh-cn';
import epEn from 'element-plus/es/locale/lang/en';
import {
  AtengCard,
  AtengDialog,
  AtengEmpty,
  AtengExcelExport,
  AtengExcelFeedback,
  AtengPageContainer,
  AtengQueryForm,
  AtengTable,
  enUS,
  provideAtengLocale,
  zhCN,
  type AtengLocaleInput,
  type ExcelFeedbackItem,
} from '@atengk/element-plus';

type LocalePreset = 'zh-CN' | 'en-US' | 'custom';

const currentLang = ref<LocalePreset>('zh-CN');
const emptyStatus = ref<'empty' | 'search' | '403' | 'network-error' | '500'>('empty');
const dialogVisible = ref(false);
const feedbackVisible = ref(false);

const customEnterpriseLocale: AtengLocaleInput = {
  empty: {
    empty: '当前工作区尚无归档记录（企业定制词条）',
    search: '未检索到匹配工单，请放宽过滤条件',
  },
  queryForm: {
    search: '立即检索',
    reset: '清空条件',
  },
  dialog: {
    confirmText: '确认提交',
    cancelText: '暂不处理',
  },
  excelExport: {
    text: '下载报表',
  },
};

const activeAtengLocale = computed<AtengLocaleInput>(() => {
  if (currentLang.value === 'en-US') return enUS;
  if (currentLang.value === 'custom') return customEnterpriseLocale;
  return zhCN;
});

const activeElementLocale = computed(() => (currentLang.value === 'en-US' ? epEn : epZhCn));

// 向当前视图子树注入响应式国际化上下文
provideAtengLocale(activeAtengLocale);

// QueryForm 与 Table 示例数据
const queryModel = reactive({
  keyword: '',
  owner: '',
  region: '',
  env: '',
});

interface DemoNode {
  id: string;
  name: string;
  region: string;
  status: string;
}

const tableData = ref<DemoNode[]>([
  { id: '1001', name: 'gateway-edge-01', region: 'cn-shanghai', status: 'Healthy' },
  { id: '1002', name: 'auth-center-02', region: 'ap-singapore', status: 'Healthy' },
]);

const mockFeedbackErrors: ExcelFeedbackItem[] = [
  { rowNum: 2, columnName: 'Email', errorMessage: 'Invalid format', rawValue: 'bad-email' },
  { rowNum: 5, columnName: 'Department', errorMessage: 'Required field missing', rawValue: '' },
];

const handleMockExport = async () => {
  await new Promise(resolve => setTimeout(resolve, 200));
  return new Blob(['id,name\n1001,gateway-edge-01\n'], { type: 'text/csv;charset=utf-8' });
};
</script>

<template>
  <AtengPageContainer
    title="轻量零依赖国际化引擎 (AtengLocale / provideAtengLocale)"
    sub-title="无需引入 vue-i18n，通过 Provide/Inject 实现 zhCN / enUS 毫秒级热切换与单组件 props.locale 局部深度覆写"
  >
    <ElConfigProvider :locale="activeElementLocale">
      <div class="locale-view">
        <!-- 1. 语言包实时热切换面板 -->
        <AtengCard title="🌐 1. 切换当前子树语言包上下文">
          <template #extra>
            <ElTag type="primary" size="small">当前模式：{{ currentLang }}</ElTag>
          </template>
          <div class="ctrl-bar">
            <ElRadioGroup v-model="currentLang">
              <ElRadioButton value="zh-CN">简体中文 (zhCN)</ElRadioButton>
              <ElRadioButton value="en-US">English (enUS)</ElRadioButton>
              <ElRadioButton value="custom">企业局部深度覆写 (Partial Override)</ElRadioButton>
            </ElRadioGroup>
            <ElButton size="small" @click="dialogVisible = true"
              >打开 AtengDialog 验证文案</ElButton
            >
            <ElButton size="small" type="warning" plain @click="feedbackVisible = true">
              打开 AtengExcelFeedback 验证文案
            </ElButton>
          </div>
        </AtengCard>

        <!-- 2. QueryForm + Table + ExcelExport 联动热切换 -->
        <AtengCard title="📊 2. 检索表单、数据表格与导出组件实时双语联动">
          <AtengQueryForm
            :model="queryModel"
            surface="plain"
            :collapsed-rows="1"
            @search="() => ElMessage.info('触发检索回调')"
            @reset="() => ElMessage.info('触发重置回调')"
          >
            <ElFormItem label="Keyword">
              <ElInput v-model="queryModel.keyword" placeholder="gateway-edge-01" />
            </ElFormItem>
            <ElFormItem label="Owner">
              <ElInput v-model="queryModel.owner" placeholder="Ateng" />
            </ElFormItem>
            <ElFormItem label="Region">
              <ElInput v-model="queryModel.region" placeholder="cn-shanghai" />
            </ElFormItem>
            <ElFormItem label="Env">
              <ElInput v-model="queryModel.env" placeholder="production" />
            </ElFormItem>
          </AtengQueryForm>

          <AtengTable :data="tableData" row-key="id" surface="plain" :show-pagination="false">
            <template #toolbar-left>
              <AtengExcelExport :action="handleMockExport" filename="locale-demo.csv" />
            </template>
            <ElTableColumn type="selection" width="48" />
            <ElTableColumn prop="id" label="ID" width="100" />
            <ElTableColumn prop="name" label="Service" min-width="160" />
            <ElTableColumn prop="region" label="Region" width="140" />
            <ElTableColumn prop="status" label="Status" width="120" />
          </AtengTable>
        </AtengCard>

        <!-- 3. AtengEmpty 上下文继承 vs 单组件 locale 覆写 -->
        <div class="empty-compare-grid">
          <AtengCard title="🧩 3.1 跟随上下文语言包 (AtengEmpty)">
            <template #extra>
              <ElRadioGroup v-model="emptyStatus" size="small">
                <ElRadioButton value="empty">empty</ElRadioButton>
                <ElRadioButton value="search">search</ElRadioButton>
                <ElRadioButton value="403">403</ElRadioButton>
                <ElRadioButton value="network-error">network</ElRadioButton>
              </ElRadioGroup>
            </template>
            <AtengEmpty :status="emptyStatus" :image-size="90" />
          </AtengCard>

          <AtengCard title="🎯 3.2 单组件 props.locale 独立覆写（不污染兄弟组件）">
            <AtengEmpty
              status="empty"
              :image-size="90"
              :locale="{ empty: '此卡片仅通过 :locale 覆写，始终保持专属提示文案' }"
            />
          </AtengCard>
        </div>

        <AtengDialog
          v-model="dialogVisible"
          title="Locale Dialog Preview"
          width="480px"
          confirm-on-close
        >
          <p class="dialog-tip">
            观察顶栏全屏/关闭按钮提示、底部确认/取消按钮，以及开启
            <code>confirm-on-close</code> 时的二次关闭确认文案，均随当前语言包即时切换。
          </p>
        </AtengDialog>

        <AtengExcelFeedback v-model="feedbackVisible" :errors="mockFeedbackErrors" />
      </div>
    </ElConfigProvider>
  </AtengPageContainer>
</template>

<style scoped>
.locale-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ctrl-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.empty-compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 16px;
}

.empty-compare-grid > * {
  min-width: 0;
}

.dialog-tip {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-text-color-regular);
}
</style>
