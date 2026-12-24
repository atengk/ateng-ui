/**
 * useFlowCore 轻量零扩展无头响应式状态机。
 *
 * 依据 ADR-0033 与工单 #406，封装纯 `@logicflow/core` 实例全生命周期、视口控制、定义态导出
 * 与可选的桌面级快捷键体系；绝对不导入 `@logicflow/extension`，以支撑 `./viewer` 轻量子路径拆包。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import LogicFlow from '@logicflow/core';
import type { Options } from '@logicflow/core';
import {
  ref,
  shallowRef,
  onScopeDispose,
  onUnmounted,
  getCurrentScope,
  getCurrentInstance,
} from 'vue';
import { exportDefinitionGraph, type SanitizeFlowGraphOptions } from '../graph';
import type { FlowGraph, FlowOptions, UseFlowOptions, UseFlowReturn } from '../types';

/**
 * useFlowCore 无头状态机入参配置。
 */
export interface UseFlowCoreOptions extends UseFlowOptions {
  /** 是否挂载画布编辑快捷键（Delete / Undo / Redo / Copy / Paste / Space 拖拽），查看器默认 false */
  enableKeyboard?: boolean;
  /** 底层默认追加挂载的 LogicFlow 插件列表 */
  defaultPlugins?: LogicFlow.ExtensionType[];
}

export function useFlowCore(useOptions: UseFlowCoreOptions = {}): UseFlowReturn {
  const {
    options = {},
    initialGraph,
    autoResize = true,
    resizeDebounceMs = 100,
    enableKeyboard = false,
    defaultPlugins = [],
  } = useOptions;

  const lf = shallowRef<LogicFlow | null>(null);
  const containerRef = ref<HTMLElement | null>(null);
  const canUndo = ref<boolean>(false);
  const canRedo = ref<boolean>(false);

  let resizeObserver: ResizeObserver | null = null;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  const cleanups: Array<() => void> = [];

  /**
   * 为支持键盘编排的实例挂载桌面级快捷键与 Space + 拖拽平移交互。
   */
  const bindEditorKeyboard = (instance: LogicFlow, targetContainer: HTMLElement): void => {
    if (instance.keyboard) {
      // 1. Delete / Backspace 删除选中图元
      instance.keyboard.on(['delete', 'backspace'], () => {
        const kbOptions = instance.keyboard.options.keyboard;
        if (kbOptions?.enabled === false) return true;
        if (instance.graphModel.textEditElement) return true;
        const elements = instance.graphModel.getSelectElements(true);
        instance.clearSelectElements();
        elements.edges.forEach(edge => edge.id && instance.deleteEdge(edge.id));
        elements.nodes.forEach(node => node.id && instance.deleteNode(node.id));
        return false;
      });

      // 2. Ctrl+Z / Cmd+Z 撤销
      instance.keyboard.on(['ctrl + z', 'cmd + z'], () => {
        const kbOptions = instance.keyboard.options.keyboard;
        if (kbOptions?.enabled === false) return true;
        if (instance.graphModel.textEditElement) return true;
        instance.undo();
        return false;
      });

      // 3. Ctrl+Y / Cmd+Y / Ctrl+Shift+Z / Cmd+Shift+Z 重做
      instance.keyboard.on(['ctrl + y', 'cmd + y', 'ctrl + shift + z', 'cmd + shift + z'], () => {
        const kbOptions = instance.keyboard.options.keyboard;
        if (kbOptions?.enabled === false) return true;
        if (instance.graphModel.textEditElement) return true;
        instance.redo();
        return false;
      });

      // 4. Ctrl+C / Cmd+C 复制 & Ctrl+V / Cmd+V 粘贴
      let copiedElements: LogicFlow.GraphData | null = null;
      let pasteDistance = 40;

      instance.keyboard.on(['ctrl + c', 'cmd + c'], () => {
        const kbOptions = instance.keyboard.options.keyboard;
        if (kbOptions?.enabled === false) return true;
        if (instance.graphModel.textEditElement) return true;
        const selected = instance.graphModel.getSelectElements(false);
        if (selected.nodes.length === 0 && selected.edges.length === 0) return true;
        copiedElements = selected;
        pasteDistance = 40;
        return false;
      });

      instance.keyboard.on(['ctrl + v', 'cmd + v'], () => {
        const kbOptions = instance.keyboard.options.keyboard;
        if (kbOptions?.enabled === false) return true;
        if (instance.graphModel.textEditElement) return true;
        if (
          copiedElements &&
          (copiedElements.nodes.length > 0 || copiedElements.edges.length > 0)
        ) {
          instance.clearSelectElements();
          const added = instance.addElements(
            copiedElements as unknown as LogicFlow.GraphConfigData,
            pasteDistance,
          );
          if (added) {
            added.nodes.forEach(node => instance.selectElementById(node.id, true));
            added.edges.forEach(edge => instance.selectElementById(edge.id, true));
            pasteDistance += 40;
          }
        }
        return false;
      });
    }

    // 5. Space + 拖拽画布平移机制（输入控件内禁止劫持空格键）
    let isSpaceDown = false;
    let isDraggingCanvas = false;

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tagName = target.tagName.toLowerCase();
      return (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target.isContentEditable
      );
    };

    const handleSpaceKeyDown = (e: KeyboardEvent) => {
      const kbOptions = instance.keyboard?.options?.keyboard;
      if (kbOptions?.enabled === false) return;
      if (isEditableTarget(e.target)) return;
      if (e.code === 'Space' && !instance.graphModel.textEditElement) {
        e.preventDefault();
        if (!isSpaceDown) {
          isSpaceDown = true;
          targetContainer.style.cursor = 'grab';
        }
      }
    };

    const handleSpaceKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpaceDown = false;
        isDraggingCanvas = false;
        targetContainer.style.cursor = '';
      }
    };

    const handleContainerMouseDown = (e: MouseEvent) => {
      if (isSpaceDown) {
        isDraggingCanvas = true;
        targetContainer.style.cursor = 'grabbing';
        e.preventDefault();
      }
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (isSpaceDown && isDraggingCanvas) {
        instance.translate(e.movementX, e.movementY);
      }
    };

    const handleWindowMouseUp = () => {
      if (isDraggingCanvas) {
        isDraggingCanvas = false;
        targetContainer.style.cursor = isSpaceDown ? 'grab' : '';
      }
    };

    const handleWindowBlur = () => {
      isSpaceDown = false;
      isDraggingCanvas = false;
      targetContainer.style.cursor = '';
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleSpaceKeyDown);
      window.addEventListener('keyup', handleSpaceKeyUp);
      targetContainer.addEventListener('mousedown', handleContainerMouseDown);
      window.addEventListener('mousemove', handleWindowMouseMove);
      window.addEventListener('mouseup', handleWindowMouseUp);
      window.addEventListener('blur', handleWindowBlur);

      cleanups.push(() => {
        window.removeEventListener('keydown', handleSpaceKeyDown);
        window.removeEventListener('keyup', handleSpaceKeyUp);
        targetContainer.removeEventListener('mousedown', handleContainerMouseDown);
        window.removeEventListener('mousemove', handleWindowMouseMove);
        window.removeEventListener('mouseup', handleWindowMouseUp);
        window.removeEventListener('blur', handleWindowBlur);
      });
    }
  };

  /**
   * 触发布局尺寸重算自愈。
   */
  const resize = (): void => {
    if (!lf.value || !containerRef.value) {
      return;
    }
    const { clientWidth, clientHeight } = containerRef.value;
    if (clientWidth > 0 && clientHeight > 0) {
      lf.value.resize(clientWidth, clientHeight);
    }
  };

  /**
   * 确定性销毁与资源清理。
   */
  const destroy = (): void => {
    while (cleanups.length > 0) {
      const cleanup = cleanups.pop();
      cleanup?.();
    }
    if (resizeTimer) {
      clearTimeout(resizeTimer);
      resizeTimer = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (lf.value) {
      lf.value.destroy();
      lf.value = null;
    }
    canUndo.value = false;
    canRedo.value = false;
  };

  /**
   * 初始化 LogicFlow 画布实例。
   */
  const init = (container?: HTMLElement, customOptions?: FlowOptions): LogicFlow => {
    const targetContainer = container ?? containerRef.value;
    if (!targetContainer) {
      throw new Error('[@atengk/flow-vue]: 初始化画布失败，未提供有效的容器 DOM 元素。');
    }

    // 1. 若已存在旧实例，安全销毁
    if (lf.value) {
      destroy();
    }

    containerRef.value = targetContainer;

    // 2. 合并插件列表（保留 defaultPlugins，并去重并入外部自定义 plugins）
    const plugins: LogicFlow.ExtensionType[] = [];
    const appendPlugins = (candidate: unknown) => {
      if (!Array.isArray(candidate)) return;
      for (const plugin of candidate as LogicFlow.ExtensionType[]) {
        if (plugin && !plugins.includes(plugin)) {
          plugins.push(plugin);
        }
      }
    };
    appendPlugins(defaultPlugins);
    appendPlugins(options?.plugins);
    appendPlugins(customOptions?.plugins);

    const mergedOptions: Options.Definition = {
      container: targetContainer,
      grid: true,
      stopMoveGraph: false,
      isSilentMode: false,
      keyboard: {
        enabled: enableKeyboard,
      },
      ...options,
      ...customOptions,
      plugins,
    };

    const instance = new LogicFlow(mergedOptions);
    lf.value = instance;

    if (enableKeyboard) {
      bindEditorKeyboard(instance, targetContainer);
    }

    // 3. 订阅历史栈状态变化
    instance.on('history:change', (eventData: unknown) => {
      const data = (eventData as { data?: { undoAble?: boolean; redoAble?: boolean } })?.data;
      if (data) {
        canUndo.value = Boolean(data.undoAble);
        canRedo.value = Boolean(data.redoAble);
      }
    });

    // 4. 若传入初始图数据，立即渲染
    if (initialGraph && (initialGraph.nodes.length > 0 || initialGraph.edges.length > 0)) {
      instance.render(initialGraph as LogicFlow.GraphConfigData);
    }

    // 5. 绑定 ResizeObserver 几何自适应
    if (autoResize && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (resizeTimer) {
          clearTimeout(resizeTimer);
        }
        resizeTimer = setTimeout(() => {
          resize();
        }, resizeDebounceMs);
      });
      resizeObserver.observe(targetContainer);
    }

    return instance;
  };

  /**
   * 渲染图数据。
   */
  const render = (graphData?: FlowGraph): void => {
    if (!lf.value) {
      return;
    }
    const data = graphData ?? { nodes: [], edges: [] };
    lf.value.render(data as LogicFlow.GraphConfigData);
  };

  /**
   * 获取当前画布全景数据。
   */
  const getGraphData = (): FlowGraph => {
    if (!lf.value) {
      return { nodes: [], edges: [] };
    }
    const raw = lf.value.getGraphRawData() as unknown as FlowGraph;
    return {
      nodes: raw?.nodes ?? [],
      edges: raw?.edges ?? [],
    };
  };

  /**
   * 获取剥离运行态瞬态属性且保留完整几何信息的纯净定义图。
   */
  const getDefinitionGraph = (sanitizeOptions?: SanitizeFlowGraphOptions): FlowGraph => {
    return exportDefinitionGraph(lf.value, sanitizeOptions);
  };

  /**
   * 清空画布全部图元。
   */
  const clear = (): void => {
    if (!lf.value) {
      return;
    }
    lf.value.clearData();
    canUndo.value = false;
    canRedo.value = false;
  };

  /**
   * 视口放大。
   */
  const zoomIn = (): void => {
    lf.value?.zoom(true);
  };

  /**
   * 视口缩小。
   */
  const zoomOut = (): void => {
    lf.value?.zoom(false);
  };

  /**
   * 重置视口缩放比例至 1:1。
   */
  const resetZoom = (): void => {
    lf.value?.resetZoom();
  };

  /**
   * 适应并居中画布内容。
   */
  const fitView = (verticalOffset = 20, horizontalOffset = 20): void => {
    lf.value?.fitView(verticalOffset, horizontalOffset);
  };

  /**
   * 撤销操作。
   */
  const undo = (): void => {
    lf.value?.undo();
  };

  /**
   * 重做操作。
   */
  const redo = (): void => {
    lf.value?.redo();
  };

  // 确定性生命周期注销守卫
  if (getCurrentScope()) {
    onScopeDispose(destroy);
  } else if (getCurrentInstance()) {
    onUnmounted(destroy);
  }

  return {
    lf,
    containerRef,
    canUndo,
    canRedo,
    init,
    render,
    getGraphData,
    getDefinitionGraph,
    clear,
    zoomIn,
    zoomOut,
    resetZoom,
    fitView,
    undo,
    redo,
    resize,
    destroy,
  };
}
