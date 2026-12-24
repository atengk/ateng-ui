<script setup lang="ts">
/**
 * sample-vue 异步任务轮询退避状态机自验卡片组件。
 *
 * 演示 useAsyncTask 的提交（submit）、接管（attach）、渐进退避轮询、
 * 终态自动停止、失败判定、手动校准（refresh）、取消（cancel）与重置（reset）。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref } from 'vue';
import { useAsyncTask } from '@atengk/vue';

interface ExportJobSnapshot {
  id: string;
  state: 'QUEUED' | 'PROCESSING' | 'DONE' | 'FAILED';
  percent: number;
  message: string;
}

const logs = ref<string[]>([]);
const simulateFail = ref(false);
const pollStepMap = new Map<string, number>();

const addLog = (msg: string): void => {
  logs.value.unshift(`[${new Date().toLocaleTimeString()}] ${msg}`);
  if (logs.value.length > 16) {
    logs.value.pop();
  }
};

const asyncTask = useAsyncTask<ExportJobSnapshot, string, [string], ExportJobSnapshot['state']>({
  backoff: [400, 700, 1000],
  maxConsecutiveErrors: 1,
  submitFn: async (jobName: string) => {
    await new Promise(resolve => setTimeout(resolve, 180));
    const id = `JOB-${Date.now().toString().slice(-6)}`;
    pollStepMap.set(id, 0);
    addLog(`[submit] 提交异步任务 "${jobName}" 成功，返回 taskId=${id}`);
    return id;
  },
  pollFn: async (id, signal, { attempt, isManual }) => {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 150);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('轮询已取消', 'AbortError'));
      });
    });

    const step = (pollStepMap.get(id) ?? 0) + 1;
    pollStepMap.set(id, step);

    if (simulateFail.value && step >= 2) {
      return {
        id,
        state: 'FAILED',
        percent: 45,
        message: '模拟后端任务执行失败（已触发 isFailed 停轮）',
      };
    }

    if (step === 1) {
      return {
        id,
        state: 'QUEUED',
        percent: 20,
        message: `任务排队预处理中 (attempt=${attempt}, manual=${isManual})`,
      };
    }
    if (step === 2) {
      return {
        id,
        state: 'PROCESSING',
        percent: 65,
        message: `正在生成分片报表 (attempt=${attempt}, manual=${isManual})`,
      };
    }
    return {
      id,
      state: 'DONE',
      percent: 100,
      message: '任务执行完成，产物已就绪',
    };
  },
  cancelFn: async id => {
    await new Promise(resolve => setTimeout(resolve, 80));
    addLog(`[cancelFn] 已向模拟服务端发送取消指令 taskId=${id}`);
  },
  stopWhen: task => task.state === 'DONE',
  isFailed: task => task.state === 'FAILED',
  getProgress: task => task.percent,
  getStatus: task => task.state,
  onPoll: (task, ctx) => {
    addLog(
      `[onPoll #${ctx.attempt}] status=${task.state} progress=${task.percent}% stopped=${ctx.stopped}`,
    );
  },
  onSuccess: task => {
    addLog(`[onSuccess] 终态达成: ${task.id} (${task.message})`);
  },
  onCancel: id => {
    addLog(`[onCancel] 已取消任务: ${id ?? '无'}`);
  },
  onError: err => {
    addLog(`[onError] ${String(err)}`);
  },
});

const handleSubmit = async (): Promise<void> => {
  try {
    await asyncTask.submit('年度财务明细导出');
  } catch {
    // 错误已通过 onError 展示
  }
};

const handleAttach = async (): Promise<void> => {
  const resumeId = 'JOB-RESUME-01';
  pollStepMap.set(resumeId, 1);
  addLog(`[attach] 模拟页面刷新后断点接管任务 taskId=${resumeId}`);
  await asyncTask.attach(resumeId);
};

const handleCancel = async (): Promise<void> => {
  try {
    await asyncTask.cancel();
  } catch {
    // 错误已通过 onError 展示
  }
};

const handleReset = (): void => {
  asyncTask.reset();
  addLog('[reset] 本地状态机已重置为 idle（未触发远端 cancelFn）');
};
</script>

<template>
  <section class="card">
    <h2>4. 异步任务轮询退避状态机自验 (useAsyncTask)</h2>
    <p class="desc">
      提供“提交 / 断点接管 ➔ 渐进退避轮询 (<code>[400, 700, 1000]ms</code>) ➔ 终态自停 /
      失焦暂停与回前台校准 ➔ 物理取消与作用域清理”完整闭环。
    </p>

    <div class="meta-bar">
      <div class="meta-item">
        状态:
        <span :class="['status-tag', asyncTask.isRunning.value ? 'status-active' : 'status-idle']">
          {{ asyncTask.status.value }}
        </span>
      </div>
      <div class="meta-item">
        taskId:
        <code>{{ asyncTask.taskId.value || '(无)' }}</code>
      </div>
      <div class="meta-item">
        轮询中:
        <strong>{{ asyncTask.isPolling.value ? '是' : '否' }}</strong>
      </div>
      <div class="meta-item">
        进度:
        <strong>{{ asyncTask.progress.value }}%</strong>
      </div>
    </div>

    <div class="progress-track">
      <div
        class="progress-fill"
        :class="{ 'is-failed': asyncTask.status.value === 'FAILED' }"
        :style="{ width: `${asyncTask.progress.value}%` }"
      ></div>
    </div>

    <div class="config-row">
      <label class="toggle-label">
        <input v-model="simulateFail" type="checkbox" :disabled="asyncTask.isRunning.value" />
        模拟任务执行失败 (验证 <code>isFailed</code> 自动停轮且不触发 <code>onSuccess</code>)
      </label>
    </div>

    <div class="btn-group">
      <button class="btn" :disabled="asyncTask.isRunning.value" @click="handleSubmit">
        提交新任务 (submit)
      </button>
      <button class="btn btn-secondary" :disabled="asyncTask.isRunning.value" @click="handleAttach">
        接管既有任务 (attach)
      </button>
      <button
        class="btn btn-secondary"
        :disabled="!asyncTask.isRunning.value"
        @click="asyncTask.refresh()"
      >
        立即校准 (refresh)
      </button>
      <button class="btn btn-danger" :disabled="!asyncTask.isRunning.value" @click="handleCancel">
        取消任务 (cancel)
      </button>
      <button class="btn btn-secondary" @click="handleReset">重置 (reset)</button>
    </div>

    <p class="task-msg">
      最新快照消息:
      <strong>{{ asyncTask.data.value?.message || '尚未启动异步任务' }}</strong>
    </p>

    <div class="log-box">
      <div v-if="logs.length === 0" class="log-empty">
        [就绪] 点击“提交新任务”或“接管既有任务”观察渐进退避轮询轨迹...
      </div>
      <div v-for="(log, idx) in logs" :key="idx" class="log-line">{{ log }}</div>
    </div>
  </section>
</template>

<style scoped src="./async-task-demo.css"></style>
