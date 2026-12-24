/**
 * HTTP 客户端管道、网关路由、防竞态、幂等重试、去重合并、签名加解密、重定向清洗与模板变量看板（卡片 04 ~ 10）。
 *
 * @author Ateng
 * @since 2026-11-04
 */

import {
  BusinessException,
  http,
  insertVariableAtCursor,
  isAbortError,
  parseTemplateVariables,
  sanitizeRedirectTarget,
  validateTemplateVariables,
} from '@atengk/core';
import { getEncryptedClient, microserviceClient, signedClient } from '../client';

/**
 * 渲染 HTTP 客户端管道、安全与工具域看板 HTML 模板。
 */
export function renderHttpCard(): string {
  return `
    <!-- 卡片 04: 微服务网关多路由分发 -->
    <div class="dashboard-card" id="card-http-routing">
      <div class="card-title">
        <span>04. 微服务多路由映射引擎</span>
        <span class="card-badge" style="color: #6366f1;">最长前缀 / 覆盖</span>
      </div>
      <p class="card-desc">自动将请求匹配分发至目标服务网关并重写路径参数与查询参数。</p>
      <div class="actions-row">
        <button class="btn btn-secondary" id="btn-route-order">请求 /order/detail/100</button>
        <button class="btn btn-secondary" id="btn-route-vip">显式覆盖 service: vip</button>
      </div>
      <div class="log-box" id="log-routing">// 路由分发解析日志...</div>
    </div>

    <!-- 卡片 05: 取消协调器与防竞态 -->
    <div class="dashboard-card" id="card-http-race">
      <div class="card-title">
        <span>05. 异步取消协调器与防竞态</span>
        <span class="card-badge" style="color: #d97706;">未决请求: <span id="pending-count">0</span></span>
      </div>
      <p class="card-desc">快速翻页或频繁搜索时，cancelDuplicate: true 自动中断旧未决请求，杜绝数据倒挂。</p>
      <div class="actions-row">
        <button class="btn btn-primary" id="btn-race-test">连续高频点击搜索 (模拟竞态)</button>
      </div>
      <div class="log-box" id="log-race">// 竞态中断监听记录...</div>
    </div>

    <!-- 卡片 06: API 请求防重放与标准 HMAC-SHA256 签名 -->
    <div class="dashboard-card" id="card-http-sign">
      <div class="card-title">
        <span>06. 标准 HMAC-SHA256 双向验签</span>
        <span class="card-badge" style="color: #7c3aed;">WebCrypto 规范签</span>
      </div>
      <p class="card-desc">对齐 6 行入站待签串与 X-App-Id 注入，Mock 端真实复算并校验入站签名，同时完成 3 行响应验签。</p>
      <div class="actions-row">
        <button class="btn btn-primary" id="btn-sign-post">发起 POST 双向验签请求</button>
      </div>
      <div class="log-box" id="log-sign">// 签名计算与服务端双向验签结果...</div>
    </div>

    <!-- 卡片 07: 幂等安全重试与飞行中合并去重 -->
    <div class="dashboard-card full-width" id="card-http-resilience">
      <div class="card-title">
        <span>07. 幂等安全重试与飞行中请求合并去重 (RetryPolicy & RequestDeduplicator)</span>
        <span class="card-badge" style="color: #8b5cf6;">高可用韧性防线</span>
      </div>
      <p class="card-desc">针对 GET/HEAD 幂等只读请求遭遇网络或 5xx 抖动执行指数退避自动重试，写操作严格禁止重试；并发相同只读请求复用单一飞行中 Promise，向后端并发从 N 降为 1。</p>
      <div class="actions-row">
        <button class="btn btn-primary" id="btn-retry-get">GET 瞬态抖动重试 (retry: 2)</button>
        <button class="btn btn-danger" id="btn-retry-post">POST 写操作故障 (严禁重试防重复扣款)</button>
        <button class="btn btn-success" id="btn-dedupe-flight">并发 5 个相同 GET (去重合并为 1 次网络)</button>
      </div>
      <div class="log-box" id="log-resilience">// 韧性重试与去重合并执行日志...</div>
    </div>

    <!-- 卡片 08: 传输层混合加解密与 Encrypt-then-Sign 协同 -->
    <div class="dashboard-card" id="card-http-cipher">
      <div class="card-title">
        <span>08. Encrypt-then-Sign 混合加解密</span>
        <span class="card-badge" style="color: #059669;">RSA + AES-GCM</span>
      </div>
      <p class="card-desc">请求阶段先加密为密文信封再计算 HMAC 签名；响应阶段先验签再解密并保护 64 位雪花 ID。</p>
      <div class="actions-row">
        <button class="btn btn-success" id="btn-cipher-post">发起双向加密与验签请求</button>
      </div>
      <div class="log-box" id="log-cipher">// 混合加解密信封与雪花大数还原结果...</div>
    </div>

    <!-- 卡片 09: 开放重定向安全清洗 -->
    <div class="dashboard-card" id="card-routing-redirect">
      <div class="card-title">
        <span>09. 开放重定向安全清洗</span>
        <span class="card-badge" style="color: #dc2626;">白名单防绕过</span>
      </div>
      <p class="card-desc">sanitizeRedirectTarget 严格拦截协议相对 //、反斜杠混淆与未授权外域，仅放行站内路径或白名单源。</p>
      <div class="actions-row">
        <button class="btn btn-primary" id="btn-redirect-check">执行开放重定向攻防自检</button>
      </div>
      <div class="log-box" id="log-redirect">// 点击执行重定向白名单校验对比...</div>
    </div>

    <!-- 卡片 10: 模板变量解析校验与选区插入 -->
    <div class="dashboard-card" id="card-template-vars">
      <div class="card-title">
        <span>10. 模板变量解析与防反射校验</span>
        <span class="card-badge" style="color: #0d9488;">扁平 \${var}</span>
      </div>
      <p class="card-desc">提取扁平占位符、诊断未声明/未使用/嵌套反射路径，并支持无 DOM 光标选区插入。</p>
      <div class="actions-row">
        <button class="btn btn-secondary" id="btn-tpl-validate">解析并校验模板一致性</button>
        <button class="btn btn-success" id="btn-tpl-insert">在光标处插入 \${orderNo}</button>
      </div>
      <div class="log-box" id="log-template">// 模板变量诊断与插入结果...</div>
    </div>
  `;
}

/**
 * 初始化 HTTP 客户端管道与调度治理场景交互事件。
 */
export function initHttpScenario(): void {
  const logRouting = document.getElementById('log-routing');
  document.getElementById('btn-route-order')?.addEventListener('click', async () => {
    if (logRouting) logRouting.textContent = '请求 /order/detail/100...';
    try {
      const res = await microserviceClient.get('/order/detail/100');
      if (logRouting) {
        logRouting.textContent = `[网关匹配成功]\n已将 /order 路径重写分发至:\n${JSON.stringify(res, null, 2)}`;
      }
    } catch (err) {
      if (logRouting) logRouting.textContent = `[路由失败] ${String(err)}`;
    }
  });

  document.getElementById('btn-route-vip')?.addEventListener('click', async () => {
    if (logRouting) logRouting.textContent = '显式指定 service: vip...';
    try {
      const res = await microserviceClient.get('/order/detail/100', { service: 'vip' });
      if (logRouting) {
        logRouting.textContent = `[服务显式覆盖成功]\n已强制路由至 VIP 服务:\n${JSON.stringify(res, null, 2)}`;
      }
    } catch (err) {
      if (logRouting) logRouting.textContent = `[路由失败] ${String(err)}`;
    }
  });

  const logRace = document.getElementById('log-race');
  const pendingCountEl = document.getElementById('pending-count');
  let clickCount = 0;

  document.getElementById('btn-race-test')?.addEventListener('click', async () => {
    clickCount++;
    const currentNum = clickCount;
    if (logRace) {
      logRace.textContent += `\n[触发] 发起慢速搜索请求 #${currentNum} (q=slow)...`;
    }

    const reqPromise = microserviceClient.get('/api/search', { params: { q: 'slow' } });
    // 请求拦截器为异步执行，在下一微任务/宏任务刷出后读取真实未决计数
    setTimeout(() => {
      if (pendingCountEl) {
        pendingCountEl.textContent = String(microserviceClient.abortCoordinator.getPendingCount());
      }
    }, 0);

    try {
      const res = await reqPromise;
      if (logRace) {
        logRace.textContent += `\n[成功响应] 请求 #${currentNum} 顺利返回: ${JSON.stringify(res)}`;
      }
    } catch (err) {
      if (isAbortError(err)) {
        if (logRace) {
          logRace.textContent += `\n[防竞态拦截] 请求 #${currentNum} 已被自动中断 (Canceled duplicate request)`;
        }
      } else if (logRace) {
        logRace.textContent += `\n[异常] 请求 #${currentNum} 失败: ${String(err)}`;
      }
    } finally {
      if (pendingCountEl) {
        pendingCountEl.textContent = String(microserviceClient.abortCoordinator.getPendingCount());
      }
    }
  });

  const logResilience = document.getElementById('log-resilience');
  document.getElementById('btn-retry-get')?.addEventListener('click', async () => {
    if (logResilience) {
      logResilience.textContent =
        '[触发 GET 幂等请求] 配置 retry: 2, retryDelay: 300ms... 首次调用将模拟 500 抖动并自动指数退避重试...';
    }
    const startTime = Date.now();
    try {
      const res = await http.get<{ status: string; attempts: number }>(
        '/api/resilience/retry-transient',
        {
          retry: 2,
          retryDelay: 300,
        },
      );
      const elapsed = Date.now() - startTime;
      if (logResilience) {
        logResilience.textContent = `[GET 幂等重试成功]\n- 耗时: ${elapsed}ms (包含指数退避等待)\n- 响应数据: ${JSON.stringify(res, null, 2)}\n- 状态说明: 首次遭遇 500 故障，拦截器自动捕获并执行指数退避重试，第 2 次尝试成功恢复！`;
      }
    } catch (err) {
      if (logResilience) logResilience.textContent = `[重试最终失败] ${String(err)}`;
    }
  });

  document.getElementById('btn-retry-post')?.addEventListener('click', async () => {
    if (logResilience) {
      logResilience.textContent =
        '[触发 POST 写操作] 配置 retry: 3... 校验安全重试不变量（写操作默认严禁自动重试）...';
    }
    try {
      await http.post(
        '/api/resilience/write-forbidden',
        { orderId: '10086', amount: 500 },
        {
          retry: 3,
          retryDelay: 300,
        },
      );
      if (logResilience) logResilience.textContent = '[异常] 写操作本应抛出错误但成功返回！';
    } catch (err) {
      if (err instanceof BusinessException) {
        if (logResilience) {
          logResilience.textContent = `[安全重试不变量生效]\n成功拦截写操作自动重试！\n- 错误码: ${err.code}\n- 错误消息: ${err.msg}\n- 安全状态: POST 非幂等写操作严格禁止自动重试，杜绝了重复扣款与脏写！`;
        }
      } else if (logResilience) {
        logResilience.textContent = `[错误] ${String(err)}`;
      }
    }
  });

  document.getElementById('btn-dedupe-flight')?.addEventListener('click', async () => {
    if (logResilience) {
      logResilience.textContent = '[并发触发 5 个相同只读 GET 请求] 开启 dedupeInFlight: true...';
    }
    const startTime = Date.now();
    try {
      const results = await Promise.all([
        http.get('/api/resilience/dedupe-flight', { dedupeInFlight: true }),
        http.get('/api/resilience/dedupe-flight', { dedupeInFlight: true }),
        http.get('/api/resilience/dedupe-flight', { dedupeInFlight: true }),
        http.get('/api/resilience/dedupe-flight', { dedupeInFlight: true }),
        http.get('/api/resilience/dedupe-flight', { dedupeInFlight: true }),
      ]);
      const elapsed = Date.now() - startTime;
      if (logResilience) {
        logResilience.textContent = `[飞行中去重合并成功]\n- 5 个组件并发调用总耗时: ${elapsed}ms\n- 共享结果数量: ${results.length}\n- 飞行中队列当前大小: ${http.deduplicator.getInFlightCount()} (已确定性释放)\n- 5 个并发请求仅向后端发起了 1 次真实网络调用，其余 4 个共享同一未决 Promise！`;
      }
    } catch (err) {
      if (logResilience) logResilience.textContent = `[去重调用异常] ${String(err)}`;
    }
  });

  const logSign = document.getElementById('log-sign');
  document.getElementById('btn-sign-post')?.addEventListener('click', async () => {
    if (logSign) {
      logSign.textContent = '正在按 6 行标准规范串计算 HMAC-SHA256 签名并验证响应签名...';
    }

    try {
      const res = await signedClient.post<{
        verified: boolean;
        receivedAppId: string;
        receivedTimestamp: string;
        receivedNonce: string;
        receivedSignature: string;
      }>('/api/security/sign-verify', {
        goodsId: 'PROD-8888',
        price: 9900,
      });

      if (logSign) {
        logSign.textContent = [
          res.verified ? '[API 标准 HMAC-SHA256 双向验签成功]' : '[警告: 服务端签名不匹配]',
          `- 服务端入站真验签: ${res.verified ? '100% 匹配通过 (Verified)' : '失败'}`,
          `- 客户端出站响应验签: 已基于原始 JSON 字节通过 3 行响应验签`,
          `- 应用标识 (X-App-Id): ${res.receivedAppId}`,
          `- 时间戳 (X-Timestamp): ${res.receivedTimestamp}`,
          `- 唯一随机数 (X-Nonce): ${res.receivedNonce}`,
          `- Base64 签名 (X-Signature): ${res.receivedSignature}`,
        ].join('\n');
      }
    } catch (err) {
      if (logSign) logSign.textContent = `[签名请求失败] ${String(err)}`;
    }
  });

  const logCipher = document.getElementById('log-cipher');
  document.getElementById('btn-cipher-post')?.addEventListener('click', async () => {
    if (logCipher) {
      logCipher.textContent =
        '正在执行 RSA-OAEP-SHA256 + AES-256-GCM 加密与 Encrypt-then-Sign 加签...';
    }

    try {
      const client = await getEncryptedClient();
      const res = await client.post<{
        orderId: string;
        verifiedCipherTextLength: number;
        serverDecrypted: Record<string, unknown>;
      }>('/api/security/encrypt-then-sign', {
        orderNo: 'ORD-CIPHER-2026',
        amount: 18800,
      });

      if (logCipher) {
        logCipher.textContent = [
          '[Encrypt-then-Sign 双向加密与验签闭环成功]',
          `- 入站密文信封长度: ${res.verifiedCipherTextLength} bytes`,
          `- 服务端解密明文回显: ${JSON.stringify(res.serverDecrypted)}`,
          `- 出站解密后雪花 ID (string 保真): ${res.orderId} (${typeof res.orderId})`,
        ].join('\n');
      }
    } catch (err) {
      if (logCipher) logCipher.textContent = `[混合加解密调用失败] ${String(err)}`;
    }
  });

  const logRedirect = document.getElementById('log-redirect');
  document.getElementById('btn-redirect-check')?.addEventListener('click', () => {
    const cases = [
      '/dashboard/overview?tab=1#top',
      '//evil.example/phish',
      '/\\evil.example/phish',
      'javascript:alert(1)',
      'https://trusted.ateng.local/sso',
      'https://untrusted.example/sso',
    ];
    const lines = cases.map(
      target =>
        `${target}\n  ➔ ${sanitizeRedirectTarget(target, '/safe-home', { allowedOrigins: ['https://trusted.ateng.local'] })}`,
    );
    if (logRedirect) {
      logRedirect.textContent = `[开放重定向清洗结果]\n${lines.join('\n')}`;
    }
  });

  const logTemplate = document.getElementById('log-template');
  let tplDraft = '你好 ${userName}，订单 ${missingKey} 与 ${user.role} 已创建。';

  document.getElementById('btn-tpl-validate')?.addEventListener('click', () => {
    const vars = parseTemplateVariables(tplDraft);
    const report = validateTemplateVariables(tplDraft, ['userName', 'unusedKey']);
    if (logTemplate) {
      logTemplate.textContent = [
        `模板: ${tplDraft}`,
        `提取扁平变量: ${JSON.stringify(vars)}`,
        `校验通过 (valid): ${report.valid}`,
        `未声明变量 (undeclared): ${JSON.stringify(report.undeclared)}`,
        `未使用变量 (unused): ${JSON.stringify(report.unused)}`,
        `拦截嵌套反射 (nestedPaths): ${JSON.stringify(report.nestedPaths)}`,
      ].join('\n');
    }
  });

  document.getElementById('btn-tpl-insert')?.addEventListener('click', () => {
    const inserted = insertVariableAtCursor(tplDraft, 2, 2, 'orderNo');
    tplDraft = inserted.content;
    if (logTemplate) {
      logTemplate.textContent = [
        `[已于索引 2 插入 ${inserted.token}]`,
        `新模板: ${inserted.content}`,
        `最新光标位置: ${inserted.cursor}`,
      ].join('\n');
    }
  });
}
