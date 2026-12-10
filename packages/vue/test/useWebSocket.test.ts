/**
 * useWebSocket 全双工长连接状态机 Hook 单元测试。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, effectScope, h, isReadonly, ref } from 'vue';
import {
  authManager,
  createAuthManager,
  createTenantManager,
  createWebSocketClient,
  MemoryAuthStorage,
  MemoryTenantStorage,
  tenantManager,
} from '@atengk/core';
import { createAtengVue, useWebSocket } from '../src';

/**
 * 单测专用的 MockWebSocket 模拟类
 */
class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  url: string;
  protocols?: string | string[];
  readyState: number = MockWebSocket.CONNECTING;

  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;

  sentData: (string | ArrayBufferLike | Blob | ArrayBufferView)[] = [];

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    MockWebSocket.instances.push(this);
  }

  static instances: MockWebSocket[] = [];

  static clearInstances(): void {
    MockWebSocket.instances = [];
  }

  static get latest(): MockWebSocket | undefined {
    return MockWebSocket.instances[MockWebSocket.instances.length - 1];
  }

  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open');
    }
    this.sentData.push(data);
  }

  close(code = 1000, reason = ''): void {
    this.readyState = MockWebSocket.CLOSING;
    setTimeout(() => {
      this.readyState = MockWebSocket.CLOSED;
      this.onclose?.({ code, reason, wasClean: true } as CloseEvent);
    }, 0);
  }

  simulateOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  simulateMessage(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }

  simulateError(errorEvent = new Event('error')): void {
    this.onerror?.(errorEvent);
  }

  simulateClose(code = 1000, reason = ''): void {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason, wasClean: true } as CloseEvent);
  }
}

describe('useWebSocket', () => {
  beforeEach(() => {
    MockWebSocket.clearInstances();
    authManager.clearToken();
    tenantManager.clearTenantId();
  });

  afterEach(() => {
    authManager.clearToken();
    tenantManager.clearTenantId();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const createMockFactory = () => {
    return (url: string, protocols?: string | string[]) =>
      new MockWebSocket(url, protocols) as unknown as WebSocket;
  };

  describe('Seam 1: 开箱即用与只读响应式状态机', () => {
    it('初始化时所有状态应处于默认值且被 readonly 只读保护', () => {
      const ws = useWebSocket('ws://localhost:8080/ws', {
        webSocketFactory: createMockFactory(),
      });

      expect(ws.status.value).toBe('CLOSED');
      expect(ws.data.value).toBeUndefined();
      expect(ws.error.value).toBeUndefined();
      expect(ws.isOpen.value).toBe(false);
      expect(ws.isClosed.value).toBe(true);
      expect(ws.reconnectAttempt.value).toBe(0);

      // 只读保护验证
      expect(isReadonly(ws.status)).toBe(true);
      expect(isReadonly(ws.data)).toBe(true);
      expect(isReadonly(ws.error)).toBe(true);
      expect(isReadonly(ws.isOpen)).toBe(true);
      expect(isReadonly(ws.isClosed)).toBe(true);
      expect(isReadonly(ws.reconnectAttempt)).toBe(true);
    });

    it('支持 Vue 3.5 MaybeRefOrGetter 动态 URL 地址', async () => {
      const dynamicPort = ref(8081);
      const ws = useWebSocket(() => `ws://localhost:${dynamicPort.value}/feed`, {
        webSocketFactory: createMockFactory(),
      });

      const connectPromise = ws.open();
      const mockWs = MockWebSocket.latest;
      expect(mockWs).toBeDefined();
      expect(mockWs?.url).toBe('ws://localhost:8081/feed');

      mockWs?.simulateOpen();
      await connectPromise;
      expect(ws.isOpen.value).toBe(true);
    });
  });

  describe('Seam 2: 双向全双工通信与数据帧收发', () => {
    it('连接打开后应支持 send 上行消息与响应式接收下行推送数据', async () => {
      const onConnected = vi.fn();
      const onMessage = vi.fn();

      const ws = useWebSocket<{ msg: string }>('ws://localhost:8080/chat', {
        webSocketFactory: createMockFactory(),
        onConnected,
        onMessage,
      });

      const connectPromise = ws.open();
      expect(ws.status.value).toBe('CONNECTING');

      const mockWs = MockWebSocket.latest;
      mockWs?.simulateOpen();
      await connectPromise;

      expect(ws.status.value).toBe('OPEN');
      expect(ws.isOpen.value).toBe(true);
      expect(ws.isClosed.value).toBe(false);
      expect(onConnected).toHaveBeenCalled();

      // 发送上行消息
      const sentSuccess = ws.send({ text: 'hello server' });
      expect(sentSuccess).toBe(true);
      expect(mockWs?.sentData).toEqual([JSON.stringify({ text: 'hello server' })]);

      // 接收下行推送消息
      mockWs?.simulateMessage(JSON.stringify({ msg: 'welcome client' }));
      expect(ws.data.value).toEqual({ msg: 'welcome client' });
      expect(onMessage).toHaveBeenCalledWith(
        { msg: 'welcome client' },
        expect.objectContaining({ data: JSON.stringify({ msg: 'welcome client' }) }),
      );

      // 主动断开连接
      ws.close();
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(ws.status.value).toBe('CLOSED');
      expect(ws.isOpen.value).toBe(false);
      expect(ws.isClosed.value).toBe(true);
    });
  });

  describe('Seam 3: 自动连接模式 (autoConnect / immediate)', () => {
    it('配置 autoConnect: true 时应在创建时自动发起连接', async () => {
      const ws = useWebSocket('ws://localhost:8080/auto', {
        autoConnect: true,
        webSocketFactory: createMockFactory(),
      });

      expect(MockWebSocket.instances).toHaveLength(1);
      const mockWs = MockWebSocket.latest;
      mockWs?.simulateOpen();
      await new Promise(resolve => setTimeout(resolve, 20));

      expect(ws.isOpen.value).toBe(true);
    });
  });

  describe('Seam 4: 异常捕获与重连追踪', () => {
    it('发生异常与自动重连时应记录 error 并更新 reconnectAttempt 计数', async () => {
      const onError = vi.fn();
      const onReconnect = vi.fn();

      const ws = useWebSocket('ws://localhost:8080/reconnect', {
        webSocketFactory: createMockFactory(),
        reconnect: {
          enabled: true,
          baseDelay: 20,
          maxRetries: 3,
        },
        onError,
        onReconnect,
      });

      const connectPromise = ws.open();
      const mockWs = MockWebSocket.latest;
      mockWs?.simulateOpen();
      await connectPromise;

      // 模拟服务端连接异常中断
      mockWs?.simulateError();
      expect(ws.error.value).toBeDefined();
      expect(onError).toHaveBeenCalled();

      mockWs?.simulateClose(1006, 'Abnormal Closure');
      // 等待重连触发
      await new Promise(resolve => setTimeout(resolve, 50));

      expect(ws.reconnectAttempt.value).toBe(1);
      expect(onReconnect).toHaveBeenCalledWith(1, expect.any(Number));
    });
  });

  describe('Seam 5: 确定性生命周期清理 (tryOnScopeDispose)', () => {
    it('当 effectScope 销毁时应自动调用 close() 并注销事件监听', async () => {
      const scope = effectScope();
      let wsInstance: ReturnType<typeof useWebSocket> | null = null;

      scope.run(() => {
        wsInstance = useWebSocket('ws://localhost:8080/scope', {
          webSocketFactory: createMockFactory(),
        });
      });

      const connectPromise = wsInstance!.open();
      const mockWs = MockWebSocket.latest;
      mockWs?.simulateOpen();
      await connectPromise;

      expect(wsInstance!.isOpen.value).toBe(true);

      // 销毁作用域
      scope.stop();
      await new Promise(resolve => setTimeout(resolve, 20));

      expect(wsInstance!.status.value).toBe('CLOSED');
      expect(mockWs?.readyState).toBe(MockWebSocket.CLOSED);
    });
  });

  describe('Seam 6: 离线缓冲队列 (bufferWhileConnecting)', () => {
    it('开启 bufferWhileConnecting 时，未就绪时的 send 消息应在连接建立后自动冲刷', async () => {
      const ws = useWebSocket('ws://localhost:8080/buffered', {
        webSocketFactory: createMockFactory(),
        bufferWhileConnecting: true,
      });

      const connectPromise = ws.open();
      const mockWs = MockWebSocket.latest;

      // 在连接打开前发送离线数据
      const buffered = ws.send({ queued: 'item-1' });
      expect(buffered).toBe(true);

      mockWs?.simulateOpen();
      await connectPromise;

      expect(mockWs?.sentData).toEqual([JSON.stringify({ queued: 'item-1' })]);
    });
  });

  describe('Seam 7: 全局上下文凭据注入与外部链接豁免 (#397)', () => {
    it('应自动从 useAtengConfig() 注入 authManager 与 tenantManager 并透传自定义参数名', async () => {
      const appAuth = createAuthManager({ storage: new MemoryAuthStorage() });
      const appTenant = createTenantManager({ storage: new MemoryTenantStorage() });
      appAuth.setToken('ctx-token-001');
      appTenant.setTenantId('tenant-alpha');

      let wsHandle: ReturnType<typeof useWebSocket> | undefined;
      const app = createApp(
        defineComponent({
          setup() {
            wsHandle = useWebSocket('ws://localhost:8080/realtime', {
              webSocketFactory: createMockFactory(),
              tokenParamName: 'access_token',
              tenantParamName: 'tenant',
            });
            return () => h('div');
          },
        }),
      );
      app.use(createAtengVue({ authManager: appAuth, tenantManager: appTenant }));
      const root = document.createElement('div');
      app.mount(root);

      try {
        expect(wsHandle).toBeDefined();
        if (!wsHandle) {
          return;
        }
        const p = wsHandle.open();
        const mockWs = MockWebSocket.latest;
        expect(mockWs).toBeDefined();
        if (mockWs) {
          const parsedUrl = new URL(mockWs.url);
          expect(parsedUrl.searchParams.get('access_token')).toBe('ctx-token-001');
          expect(parsedUrl.searchParams.get('tenant')).toBe('tenant-alpha');
          mockWs.simulateOpen();
        }
        await p;
      } finally {
        app.unmount();
      }
    });

    it('显式传入 authManager: false / tenantManager: null 时应豁免自动拼接凭据参数', async () => {
      authManager.setToken('global-secret-token');
      tenantManager.setTenantId('global-tenant');

      const ws = useWebSocket('wss://public.example.org/stream', {
        webSocketFactory: createMockFactory(),
        authManager: false,
        tenantManager: null,
      });

      const p = ws.open();
      const mockWs = MockWebSocket.latest;
      expect(mockWs?.url).toBe('wss://public.example.org/stream');

      mockWs?.simulateOpen();
      await p;
      ws.close();
    });
  });

  describe('Seam 8: 作用域销毁彻底 destroy() 与共享客户端隔离 (#397)', () => {
    it('自建实例在作用域销毁时应调用 client.destroy() 并清空外部绑定监听与受管通道', async () => {
      const scope = effectScope();
      let wsHandle: ReturnType<typeof useWebSocket> | undefined;
      const externalTopicSpy = vi.fn();

      scope.run(() => {
        wsHandle = useWebSocket('ws://localhost:8080/destroy-check', {
          webSocketFactory: createMockFactory(),
        });
        wsHandle.client.subscribe('metric', externalTopicSpy);
        wsHandle.subscribeChannel('dashboard:main');
      });

      expect(wsHandle).toBeDefined();
      if (!wsHandle) {
        return;
      }

      const p = wsHandle.open();
      const mockWs = MockWebSocket.latest;
      mockWs?.simulateOpen();
      await p;
      expect(wsHandle.client.getSubscribedChannels()).toEqual(['dashboard:main']);

      scope.stop();
      expect(wsHandle.status.value).toBe('CLOSED');
      expect(wsHandle.client.getSubscribedChannels()).toEqual([]);

      mockWs?.simulateMessage(JSON.stringify({ event: 'metric', data: { cpu: 88 } }));
      expect(externalTopicSpy).not.toHaveBeenCalled();
    });

    it('复用共享 client 时，单个组件卸载应仅清理自身监听与受管订阅而不销毁共享连接', async () => {
      const sharedClient = createWebSocketClient({
        url: 'ws://localhost:8080/shared',
        webSocketFactory: createMockFactory(),
        subscription: {
          buildSubscribe: channel => ({ action: 'join', channel }),
          buildUnsubscribe: channel => ({ action: 'leave', channel }),
        },
      });

      const p = sharedClient.connect();
      const mockWs = MockWebSocket.latest;
      mockWs?.simulateOpen();
      await p;

      const scopeA = effectScope();
      const scopeB = effectScope();
      const spyA = vi.fn();
      const spyB = vi.fn();
      let handleA: ReturnType<typeof useWebSocket> | undefined;
      let handleB: ReturnType<typeof useWebSocket> | undefined;

      scopeA.run(() => {
        handleA = useWebSocket({ client: sharedClient });
        handleA.subscribe('notice', spyA);
        handleA.subscribeChannel('room:1');
      });

      scopeB.run(() => {
        handleB = useWebSocket({ client: sharedClient });
        handleB.subscribe('notice', spyB, { includeEnvelope: true });
        handleB.subscribeChannel('room:1');
      });

      expect(handleA?.isOpen.value).toBe(true);
      expect(handleB?.isOpen.value).toBe(true);

      // 卸载组件 A：共享连接保持 OPEN，room:1 因组件 B 仍持有引用不触发退订
      scopeA.stop();
      expect(sharedClient.getStatus()).toBe('OPEN');
      expect(sharedClient.getSubscribedChannels()).toEqual(['room:1']);

      mockWs?.simulateMessage(JSON.stringify({ event: 'notice', data: 'ping-b' }));
      expect(spyA).not.toHaveBeenCalled();
      expect(spyB).toHaveBeenCalledWith('ping-b', { event: 'notice', data: 'ping-b' });

      // 卸载组件 B：引用归零发送退订帧，但共享连接本身仍维持打开交由上层生命周期控制
      scopeB.stop();
      expect(sharedClient.getStatus()).toBe('OPEN');
      expect(sharedClient.getSubscribedChannels()).toEqual([]);
      expect(mockWs?.sentData).toEqual([
        JSON.stringify({ action: 'join', channel: 'room:1' }),
        JSON.stringify({ action: 'leave', channel: 'room:1' }),
      ]);

      sharedClient.destroy();
    });
  });

  describe('Seam 9: 每次连接/重连异步动态换取一次性短票据 (#397)', () => {
    it('应向动态 url 解析函数透传连接上下文并在重连时获取新票据', async () => {
      vi.useFakeTimers();
      const flushMicrotasks = async (): Promise<void> => {
        for (let i = 0; i < 6; i += 1) {
          await Promise.resolve();
        }
      };

      let ticketSeq = 0;

      const ws = useWebSocket(
        async ctx => {
          ticketSeq += 1;
          const tag = ctx?.isReconnect ? `r${ctx.attempt}` : 'init';
          return `wss://ws.example.com/live?ticket=${tag}-${ticketSeq}`;
        },
        {
          webSocketFactory: createMockFactory(),
          reconnect: { baseDelay: 100, maxRetries: 2 },
        },
      );

      const p1 = ws.open();
      await flushMicrotasks();
      const ws1 = MockWebSocket.latest;
      expect(ws1?.url).toBe('wss://ws.example.com/live?ticket=init-1');
      ws1?.simulateOpen();
      await p1;

      ws1?.simulateClose(1006, 'Network jitter');
      vi.advanceTimersByTime(100);
      await flushMicrotasks();

      const ws2 = MockWebSocket.latest;
      expect(ws2?.url).toBe('wss://ws.example.com/live?ticket=r1-2');
      ws.close();
    });
  });
});
