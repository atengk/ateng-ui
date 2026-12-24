<script setup lang="ts">
/**
 * 故障注入与异常熔断模拟面板。
 *
 * @author Ateng
 * @since 2026-10-31
 */

import { ref, onUnmounted } from 'vue';
import { ElButton, ElMessage, ElCard, ElTag } from 'element-plus';
import { setupSampleMonitor } from '../monitor';
import { captureVueError } from '@atengk/monitor';

const monitor = setupSampleMonitor();
const errorCount = ref(monitor.circuitBreaker.errorCount);
const isTripped = ref(monitor.circuitBreaker.isTripped);
const injectedElements: Element[] = [];

const syncBreakerState = () => {
  errorCount.value = monitor.circuitBreaker.errorCount;
  isTripped.value = monitor.circuitBreaker.isTripped;
};

// 重置会话级熔断断路器与去重窗口，便于继续演练
const resetBreaker = () => {
  monitor.circuitBreaker.reset();
  monitor.deduplicator.clear();
  syncBreakerState();
  ElMessage.success('已重置会话熔断断路器与去重窗口');
};

// 1. 同步运行时异常
const triggerSyncError = () => {
  setTimeout(() => {
    throw new ReferenceError('测试同步运行时异常: userProfile is not defined');
  }, 0);
  setTimeout(syncBreakerState, 30);
  ElMessage.warning('已触发同步异常抛出');
};

// 2. 异步 Promise 拒付异常
const triggerPromiseError = () => {
  Promise.reject(new Error('测试异步 Promise 未捕获异常: Network Timeout'));
  ElMessage.warning('已触发异步 Promise 拒付');
};

// 3. 静态资源 404 加载崩溃
const triggerResourceError = () => {
  const img = document.createElement('img');
  img.src = 'http://localhost:3010/assets/non-existent-banner-404.png';
  img.id = `crash-resource-img-${Date.now()}`;
  img.style.display = 'none';
  img.onerror = () => {
    // 资源加载失败被采集后，延迟清理 DOM 节点，杜绝内存泄漏
    setTimeout(() => {
      img.remove();
    }, 500);
  };
  document.body.appendChild(img);
  injectedElements.push(img);
  ElMessage.warning('已插入 404 异常静态资源');
};

onUnmounted(() => {
  for (const el of injectedElements) {
    el.remove();
  }
  injectedElements.length = 0;
});

// 4. Vue 框架异常模拟
const triggerVueError = () => {
  captureVueError(
    monitor,
    new TypeError('Cannot read property of undefined (reading "userName")'),
    { $options: { name: 'UserProfileView' } },
    'render function',
  );
  syncBreakerState();
  ElMessage.warning('已模拟 Vue 组件运行时异常');
};

// 5. 高频连续异常触发熔断断路器
const triggerBatchErrors = () => {
  for (let i = 1; i <= 15; i++) {
    monitor.captureException(new Error(`高频风暴异常 #${i}`), {
      category: 'custom',
    });
  }
  syncBreakerState();
  ElMessage.error('已批量触发 15 次异常，断路器应进入熔断保护态');
};
</script>

<template>
  <el-card shadow="never" class="panel-card">
    <template #header>
      <div class="card-header">
        <span class="title">1. 故障注入与异常熔断控制台</span>
        <div class="header-tags">
          <el-tag :type="isTripped ? 'danger' : 'success'" effect="light">
            {{ isTripped ? '已熔断休眠' : '运行正常' }}
          </el-tag>
          <el-tag type="danger" effect="plain">Fault Injection & Circuit Breaker</el-tag>
        </div>
      </div>
    </template>

    <div class="actions-grid">
      <el-button type="danger" plain @click="triggerSyncError"> 模拟 JS 同步运行时抛错 </el-button>
      <el-button type="warning" plain @click="triggerPromiseError">
        模拟 Promise 异步拒付异常
      </el-button>
      <el-button type="info" plain @click="triggerResourceError">
        模拟静态资源 404 加载崩溃
      </el-button>
      <el-button type="primary" plain @click="triggerVueError"> 模拟 Vue 组件渲染异常 </el-button>
      <el-button type="danger" @click="triggerBatchErrors">
        连续抛错 15 次 (触发熔断断路器)
      </el-button>
      <el-button type="success" plain @click="resetBreaker">
        重置熔断器 ({{ errorCount }}/{{ monitor.circuitBreaker.maxErrors }})
      </el-button>
    </div>
  </el-card>
</template>

<style scoped>
.panel-card {
  margin-bottom: 20px;
}
.card-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.header-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.title {
  font-weight: 600;
  font-size: 16px;
}
.actions-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
</style>
