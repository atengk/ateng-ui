<script setup lang="ts">
/**
 * AtengFormCanvasLeaf 画布叶子控件预览桩组件。
 *
 * 在设计态呈现基础与扩展控件的外观轮廓，屏蔽原生输入指针事件以保障点击精准选中。
 * 统一通过 getWidgetOptions 读取选项（优先 props.options，兼容顶层 options）并兼容短名与 el-* 前缀。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed } from 'vue';
import type { FormWidget } from '../types';
import { getWidgetOptions, normalizeWidgetShortType } from '../utils/widget';

interface Props {
  widget: FormWidget;
  colon?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  colon: true,
});

const shortType = computed(() => normalizeWidgetShortType(props.widget.type));
const options = computed(() => getWidgetOptions(props.widget));
</script>

<template>
  <div class="at-canvas-leaf">
    <div class="at-canvas-leaf__label">
      <span v-if="widget.rules?.some(r => r.required)" class="at-canvas-leaf__required">*</span>
      <span>{{ widget.label || widget.type }}</span>
      <span v-if="colon" class="at-canvas-leaf__colon">:</span>
    </div>

    <div class="at-canvas-leaf__field">
      <input
        v-if="shortType === 'input'"
        class="at-canvas-leaf__input"
        :placeholder="widget.placeholder || '请输入...'"
        disabled
      />
      <textarea
        v-else-if="shortType === 'textarea'"
        class="at-canvas-leaf__textarea"
        :placeholder="widget.placeholder || '请输入多行文本...'"
        disabled
        rows="2"
      />
      <div v-else-if="shortType === 'input-number'" class="at-canvas-leaf__number">
        <span class="at-canvas-leaf__step-btn">-</span>
        <span class="at-canvas-leaf__number-val">
          {{ widget.defaultValue ?? 0 }}
        </span>
        <span class="at-canvas-leaf__step-btn">+</span>
      </div>
      <select v-else-if="shortType === 'select'" class="at-canvas-leaf__select" disabled>
        <option>{{ widget.placeholder || '请选择' }} ({{ options.length }} 项)</option>
      </select>
      <div
        v-else-if="shortType === 'checkbox' || shortType === 'checkbox-group'"
        class="at-canvas-leaf__checkbox-group"
      >
        <template v-if="options.length > 0">
          <label v-for="opt in options" :key="String(opt.value)" class="at-canvas-leaf__opt">
            <input type="checkbox" disabled />
            <span>{{ opt.label }}</span>
          </label>
        </template>
        <label v-else class="at-canvas-leaf__opt">
          <input type="checkbox" disabled />
          <span>{{ (widget.props?.content as string) || widget.label || '同意并确认' }}</span>
        </label>
      </div>
      <div v-else-if="shortType === 'radio'" class="at-canvas-leaf__radio-group">
        <label
          v-for="opt in options.length > 0 ? options : [{ label: '选项一', value: '1' }]"
          :key="String(opt.value)"
          class="at-canvas-leaf__opt"
        >
          <input type="radio" disabled />
          <span>{{ opt.label }}</span>
        </label>
      </div>
      <div v-else-if="shortType === 'switch'" class="at-canvas-leaf__switch-stub">
        <span class="at-canvas-leaf__switch-track">
          <span class="at-canvas-leaf__switch-thumb"></span>
        </span>
        <span class="at-canvas-leaf__stub-hint">
          {{ (widget.props?.activeText as string) || '开关' }}
        </span>
      </div>
      <div
        v-else-if="shortType === 'date-picker' || shortType === 'time-picker'"
        class="at-canvas-leaf__input at-canvas-leaf__date-stub"
      >
        <span>📅</span>
        <span class="at-canvas-leaf__stub-placeholder">
          {{ widget.placeholder || (shortType === 'time-picker' ? '请选择时间' : '请选择日期') }}
        </span>
      </div>
      <div v-else-if="shortType === 'rate'" class="at-canvas-leaf__rate-stub">
        <span>★★★★★</span>
      </div>
      <div v-else-if="shortType === 'slider'" class="at-canvas-leaf__slider-stub">
        <span class="at-canvas-leaf__slider-track">
          <span class="at-canvas-leaf__slider-fill"></span>
          <span class="at-canvas-leaf__slider-thumb"></span>
        </span>
      </div>
      <div v-else-if="shortType === 'chunk-upload'" class="at-canvas-leaf__upload-stub">
        <span>📎 点击或拖拽文件上传</span>
      </div>
      <div v-else class="at-canvas-leaf__fallback">
        <span>[{{ widget.type }} 控件]</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-canvas-leaf {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px;
  pointer-events: none;
}

.at-canvas-leaf__label {
  font-size: 13px;
  color: var(--el-text-color-regular, #606266);
}

.at-canvas-leaf__required {
  color: var(--el-color-danger, #f56c6c);
  margin-right: 2px;
}

.at-canvas-leaf__field {
  width: 100%;
}

.at-canvas-leaf__input,
.at-canvas-leaf__textarea,
.at-canvas-leaf__select {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 10px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  background: var(--el-fill-color-blank, #ffffff);
  font-size: 13px;
  color: var(--el-text-color-primary, #303133);
}

.at-canvas-leaf__number {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  background: var(--el-fill-color-blank, #ffffff);
  overflow: hidden;
  font-size: 13px;
}

.at-canvas-leaf__step-btn {
  padding: 4px 10px;
  background: var(--el-fill-color-light, #f5f7fa);
  color: var(--el-text-color-regular, #606266);
}

.at-canvas-leaf__number-val {
  min-width: 48px;
  text-align: center;
  color: var(--el-text-color-primary, #303133);
}

.at-canvas-leaf__checkbox-group,
.at-canvas-leaf__radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 13px;
}

.at-canvas-leaf__opt {
  display: flex;
  align-items: center;
  gap: 4px;
}

.at-canvas-leaf__switch-stub {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary, #909399);
}

.at-canvas-leaf__switch-track {
  position: relative;
  display: inline-block;
  width: 36px;
  height: 18px;
  border-radius: 9px;
  background: var(--el-border-color, #dcdfe6);
}

.at-canvas-leaf__switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--el-bg-color, #ffffff);
}

.at-canvas-leaf__date-stub {
  display: flex;
  align-items: center;
  gap: 6px;
}

.at-canvas-leaf__stub-placeholder {
  color: var(--el-text-color-placeholder, #a8abb2);
}

.at-canvas-leaf__rate-stub {
  color: var(--el-color-warning, #e6a23c);
  font-size: 16px;
  letter-spacing: 2px;
}

.at-canvas-leaf__slider-stub {
  padding: 8px 0;
}

.at-canvas-leaf__slider-track {
  position: relative;
  display: block;
  height: 4px;
  border-radius: 2px;
  background: var(--el-border-color-light, #e4e7ed);
}

.at-canvas-leaf__slider-fill {
  display: block;
  width: 40%;
  height: 100%;
  border-radius: 2px;
  background: var(--el-color-primary, #409eff);
}

.at-canvas-leaf__slider-thumb {
  position: absolute;
  top: -5px;
  left: 38%;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid var(--el-color-primary, #409eff);
  background: var(--el-bg-color, #ffffff);
}

.at-canvas-leaf__upload-stub {
  padding: 10px 12px;
  border: 1px dashed var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-secondary, #909399);
  background: var(--el-fill-color-lighter, #fafafa);
}

.at-canvas-leaf__fallback {
  padding: 6px 10px;
  border: 1px dashed var(--el-border-color, #dcdfe6);
  border-radius: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary, #909399);
}
</style>
