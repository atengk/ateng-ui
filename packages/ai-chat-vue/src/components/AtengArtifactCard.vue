<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 消息气泡内紧凑产物卡片组件。
 *
 * 遵循 L2 零 Element Plus 依赖纯净律，采用纯原生 CSS 变量驱动，
 * 以轻量紧凑的胶囊卡片形式展示代码产物信息，点击唤起侧边栏工作台。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed } from 'vue';
import type { AtengArtifactCardProps, AtengArtifactCardEmits } from '../types';
import { IconFileCode, IconChevronDown } from './icons';

const props = withDefaults(defineProps<AtengArtifactCardProps>(), {
  active: false,
});

const emit = defineEmits<AtengArtifactCardEmits>();

const versionCount = computed<number>(() => props.artifact.versions?.length ?? 1);

const latestVersion = computed<number>(() => {
  if (!props.artifact.versions || props.artifact.versions.length === 0) {
    return 1;
  }
  const last = props.artifact.versions[props.artifact.versions.length - 1];
  return last ? last.version : 1;
});

const uppercaseLanguage = computed<string>(() => {
  return (props.artifact.language || 'code').toUpperCase();
});

const handleClick = (): void => {
  emit('click', props.artifact);
};
</script>

<template>
  <div
    class="at-artifact-card"
    :class="{ 'at-artifact-card--active': props.active }"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.space.prevent="handleClick"
  >
    <div class="at-artifact-card__icon-wrapper" aria-hidden="true">
      <IconFileCode class="at-artifact-card__icon" />
    </div>

    <div class="at-artifact-card__content">
      <div class="at-artifact-card__title">{{ props.artifact.title }}</div>
      <div class="at-artifact-card__meta">
        <span class="at-artifact-card__badge at-artifact-card__badge--lang">
          {{ uppercaseLanguage }}
        </span>
        <span class="at-artifact-card__badge at-artifact-card__badge--version">
          v{{ latestVersion }}
        </span>
        <span v-if="versionCount > 1" class="at-artifact-card__version-count">
          共 {{ versionCount }} 个版本
        </span>
      </div>
    </div>

    <div class="at-artifact-card__action">
      <span class="at-artifact-card__action-text">查看产物</span>
      <IconChevronDown class="at-artifact-card__arrow" />
    </div>
  </div>
</template>

<style scoped>
.at-artifact-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  margin: 8px 0;
  border-radius: var(--at-chat-radius-md, 10px);
  border: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-bg);
  color: var(--at-chat-text);
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s ease;
  user-select: none;
}

.at-artifact-card:hover {
  border-color: var(--at-chat-primary);
  background-color: var(--at-chat-primary-soft);
  box-shadow: var(--at-chat-shadow-sm);
  transform: translateY(-1px);
}

.at-artifact-card--active {
  border-color: var(--at-chat-primary);
  background-color: var(--at-chat-primary-soft);
}

.at-artifact-card__icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--at-chat-radius-md, 8px);
  background-color: var(--at-chat-primary-soft);
  color: var(--at-chat-primary);
  flex-shrink: 0;
}

.at-artifact-card__content {
  flex: 1;
  min-width: 0;
}

.at-artifact-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-chat-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 3px;
}

.at-artifact-card__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.at-artifact-card__badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: var(--at-chat-radius-sm, 4px);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.at-artifact-card__badge--lang {
  background-color: var(--at-chat-surface-elevated);
  color: var(--at-chat-text-secondary);
}

.at-artifact-card__badge--version {
  background-color: var(--at-chat-success-bg);
  color: var(--at-chat-success);
  font-weight: 600;
}

.at-artifact-card__version-count {
  font-size: 11px;
  color: var(--at-chat-text-muted);
}

.at-artifact-card__action {
  display: flex;
  align-items: center;
  gap: 3px;
  color: var(--at-chat-primary);
  font-size: 12px;
  font-weight: 500;
  flex-shrink: 0;
}

.at-artifact-card__arrow {
  transform: rotate(-90deg);
  width: 12px;
  height: 12px;
  transition: transform 0.2s ease;
}

.at-artifact-card:hover .at-artifact-card__arrow {
  transform: rotate(-90deg) translateX(2px);
}
</style>
