/**
 * useFlow 无头响应式状态机。
 *
 * 封装 LogicFlow 核心实例全生命周期、视口导航、MiniMap 扩展与历史撤销重做状态。
 *
 * @author Ateng
 * @since 2026-10-27
 */

import type LogicFlow from '@logicflow/core';
import { MiniMap } from '@logicflow/extension';
import { useFlowCore } from './useFlowCore';
import type { UseFlowOptions, UseFlowReturn } from '../types';

export function useFlow(useOptions: UseFlowOptions = {}): UseFlowReturn {
  return useFlowCore({
    ...useOptions,
    enableKeyboard: true,
    defaultPlugins: [MiniMap as unknown as LogicFlow.ExtensionType],
  });
}
