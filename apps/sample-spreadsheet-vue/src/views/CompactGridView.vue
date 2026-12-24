<script setup lang="ts">
/**
 * 紧凑批量填报与双轨数据绑定场景看板。
 *
 * 演示 v-model:data 双向行对象绑定、隐藏字段保全与实时回显。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref } from 'vue';
import {
  AtengSpreadsheet,
  type SpreadsheetColumn,
  type SpreadsheetRecord,
} from '@atengk/spreadsheet-vue';

const employeeList = ref<SpreadsheetRecord[]>([
  {
    _id: 'snowflake_98765432101',
    employeeNo: 'EMP-1001',
    name: '赵六',
    department: '架构设计中心',
    baseSalary: 28000,
    performanceScore: 98,
    entryDate: '2023-04-15',
    secretToken: 'sec_auth_token_001',
  },
  {
    _id: 'snowflake_98765432102',
    employeeNo: 'EMP-1002',
    name: '钱七',
    department: '基础设施运维部',
    baseSalary: 22000,
    performanceScore: 92,
    entryDate: '2023-08-01',
    secretToken: 'sec_auth_token_002',
  },
  {
    _id: 'snowflake_98765432103',
    employeeNo: 'EMP-1003',
    name: '孙八',
    department: '质量工程测试组',
    baseSalary: 19500,
    performanceScore: 89,
    entryDate: '2024-02-18',
    secretToken: 'sec_auth_token_003',
  },
]);

const tableColumns: SpreadsheetColumn[] = [
  { key: 'employeeNo', title: '工号', width: 110, required: true },
  { key: 'name', title: '姓名', width: 120, required: true },
  { key: 'department', title: '所属部门', width: 160 },
  { key: 'baseSalary', title: '基本薪资(元)', width: 130 },
  { key: 'performanceScore', title: '绩效评分', width: 110 },
  { key: 'entryDate', title: '入职日期', width: 130 },
];

const spreadsheetRef = ref<InstanceType<typeof AtengSpreadsheet> | null>(null);

const handleAddEmployee = (): void => {
  const idx = employeeList.value.length + 1;
  const newEmp: SpreadsheetRecord = {
    _id: `snowflake_${Date.now()}`,
    employeeNo: `EMP-${1000 + idx}`,
    name: `新员工_${idx}`,
    department: '前端研发组',
    baseSalary: 20000,
    performanceScore: 90,
    entryDate: new Date().toISOString().slice(0, 10),
    secretToken: `sec_token_${Date.now()}`,
  };

  employeeList.value = [...employeeList.value, newEmp];
};

const handleExportCsv = (): void => {
  spreadsheetRef.value?.exportCsv('employee-payroll.csv');
};
</script>

<template>
  <div class="compact-grid-view">
    <div class="dashboard-toolbar">
      <div class="toolbar-title">
        <h3>紧凑业务填报看板 (v-model:data 双向绑定)</h3>
        <p>
          隐藏 Ribbon 工具栏与底部工作表栏，仅保留公式栏与网格；编辑失焦后 200ms
          防抖同步且未展示内部字段完好保全
        </p>
      </div>

      <div class="toolbar-actions">
        <button class="at-demo-btn at-demo-btn--primary" type="button" @click="handleAddEmployee">
          追加新记录
        </button>
        <button class="at-demo-btn" type="button" @click="handleExportCsv">导出当前 CSV</button>
      </div>
    </div>

    <div class="spreadsheet-wrapper">
      <AtengSpreadsheet
        ref="spreadsheetRef"
        v-model:data="employeeList"
        :columns="tableColumns"
        mode="compact"
        height="420px"
      />
    </div>

    <div class="sync-monitor-card">
      <div class="monitor-header">
        <h4>v-model:data 响应式数据源实时状态 (已验证内部字段未丢失)</h4>
        <span class="record-counter">共 {{ employeeList.length }} 条记录</span>
      </div>

      <div class="table-preview">
        <table class="native-table">
          <thead>
            <tr>
              <th>隐藏内部 _id</th>
              <th>工号</th>
              <th>姓名</th>
              <th>部门</th>
              <th>基本薪资</th>
              <th>绩效</th>
              <th>隐藏凭据 Token</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="emp in employeeList" :key="String(emp._id)">
              <td class="text-mono">{{ emp._id }}</td>
              <td>{{ emp.employeeNo }}</td>
              <td>
                <strong>{{ emp.name }}</strong>
              </td>
              <td>{{ emp.department }}</td>
              <td>¥{{ emp.baseSalary }}</td>
              <td>{{ emp.performanceScore }}</td>
              <td class="text-mono text-muted">{{ emp.secretToken }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.compact-grid-view {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.dashboard-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background-color: var(--ss-demo-surface-bg);
  border: 1px solid var(--ss-demo-border);
  border-radius: 8px;
}

.toolbar-title {
  min-width: 0;
}

.toolbar-title h3 {
  margin: 0 0 4px;
  font-size: 16px;
  color: var(--ss-demo-text);
}

.toolbar-title p {
  margin: 0;
  font-size: 12.5px;
  color: var(--ss-demo-text-secondary);
  line-height: 1.45;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.spreadsheet-wrapper {
  background-color: var(--ss-demo-surface-bg);
  border-radius: 8px;
  overflow: hidden;
  min-width: 0;
}

.sync-monitor-card {
  padding: 16px;
  background-color: var(--ss-demo-surface-bg);
  border: 1px solid var(--ss-demo-border);
  border-radius: 8px;
  min-width: 0;
}

.monitor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.monitor-header h4 {
  margin: 0;
  font-size: 14px;
  color: var(--ss-demo-text);
}

.record-counter {
  font-size: 12px;
  color: var(--ss-demo-text-secondary);
}

.table-preview {
  overflow-x: auto;
  max-width: 100%;
}

.native-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  color: var(--ss-demo-text);
}

.native-table th,
.native-table td {
  padding: 8px 12px;
  border: 1px solid var(--ss-demo-border);
  text-align: left;
  white-space: nowrap;
}

.native-table th {
  background-color: var(--ss-demo-surface-muted);
  color: var(--ss-demo-text-secondary);
  font-weight: 600;
}

.text-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.text-muted {
  color: var(--ss-demo-text-secondary);
}

@media (max-width: 768px) {
  .dashboard-toolbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .toolbar-actions {
    width: 100%;
  }

  .sync-monitor-card {
    padding: 12px;
  }
}
</style>
