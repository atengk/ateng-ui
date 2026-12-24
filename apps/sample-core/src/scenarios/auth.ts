/**
 * 双轨 Token 鉴权门面、401 广播、PKCE/OAuthState、多租户上下文与时效本地缓存看板（卡片 11 ~ 13）。
 *
 * @author Ateng
 * @since 2026-11-04
 */

import {
  BusinessException,
  authManager,
  cacheStorage,
  createAuthManager,
  createHttpClient,
  deriveS256CodeChallenge,
  generateCodeVerifier,
  generateOAuthState,
  http,
  tenantManager,
} from '@atengk/core';
import { registerUnauthorizedCallback } from '../client';
import { installMockAdapter } from '../mock';

const adminAuthManager = createAuthManager({
  tokenKey: 'satoken-admin',
  headerName: 'satoken-admin',
});
const adminHttp = createHttpClient({
  authManager: adminAuthManager,
});
installMockAdapter(adminHttp.instance);

function updateAuthStatusUI(extraMsg?: string): void {
  const token = authManager.getToken();
  const tokenDot = document.getElementById('token-dot');
  const tokenStatusText = document.getElementById('token-status-text');
  const logBox = document.getElementById('log-token');

  if (token) {
    tokenDot?.classList.add('active');
    tokenDot?.classList.remove('inactive');
    if (tokenStatusText) tokenStatusText.textContent = '已鉴权 (Token 在线)';
  } else {
    tokenDot?.classList.remove('active');
    tokenDot?.classList.add('inactive');
    if (tokenStatusText) tokenStatusText.textContent = '未登录 (无凭据)';
  }

  if (logBox) {
    const headers = authManager.getHeaders();
    const adminHeaders = adminAuthManager.getHeaders();
    logBox.textContent = [
      extraMsg ? `[通知] ${extraMsg}` : null,
      `当前 Token: ${token || '(null)'}`,
      `注入请求头 (token): ${headers['token'] || '(无)'}`,
      `注入请求头 (Authorization): ${headers['Authorization'] || '(无)'}`,
      `多账号隔离头 (satoken-admin): ${adminHeaders['satoken-admin'] || '(未登录)'}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
}

/**
 * 渲染鉴权凭据、PKCE 与时效缓存看板 HTML 模板。
 */
export function renderAuthCard(): string {
  return `
    <!-- 卡片 11: 双轨 Token 鉴权与 401 闭环 -->
    <div class="dashboard-card" id="card-auth-token">
      <div class="card-title">
        <span>11. 通用 Token 双轨凭据门面</span>
        <div class="status-indicator">
          <span class="status-dot" id="token-dot"></span>
          <span id="token-status-text">未登录</span>
        </div>
      </div>
      <p class="card-desc">自动注入 token 与 Authorization: Bearer 双轨请求头，401 自动清理并广播 onUnauthorized。</p>
      <div class="actions-row">
        <button class="btn btn-primary" id="btn-token-login">登录注入凭据</button>
        <button class="btn btn-secondary" id="btn-token-multi-account">多账号隔离请求</button>
        <button class="btn btn-secondary" id="btn-token-clear">主动清空</button>
        <button class="btn btn-danger" id="btn-token-401">模拟 401 过期</button>
      </div>
      <div class="log-box" id="log-token">// 当前请求头挂载状态将在此打印...</div>
    </div>

    <!-- 卡片 12: OAuth2 PKCE S256 与 CSRF State -->
    <div class="dashboard-card" id="card-auth-pkce">
      <div class="card-title">
        <span>12. OAuth2 PKCE S256 与 State</span>
        <span class="card-badge" style="color: #4f46e5;">RFC 7636 WebCrypto</span>
      </div>
      <p class="card-desc">纯原生 WebCrypto 生成无填充 Base64URL code_verifier、S256 code_challenge 与防 CSRF state。</p>
      <div class="actions-row">
        <button class="btn btn-primary" id="btn-pkce-gen">生成 PKCE 挑战码与 State</button>
      </div>
      <div class="log-box" id="log-pkce">// 点击生成 RFC 7636 PKCE 参数...</div>
    </div>

    <!-- 卡片 13: 多租户隔离与带 TTL 本地缓存 -->
    <div class="dashboard-card" id="card-auth-tenant-cache">
      <div class="card-title">
        <span>13. 多租户与时效缓存</span>
        <span class="card-badge" style="color: #0d9488;">TTL 命名空间</span>
      </div>
      <p class="card-desc">自动透传 X-Tenant-Id 租户请求头；本地缓存支持指定毫秒 TTL、字面量 null 存在性识别与惰性过期清理。</p>
      <div class="actions-row">
        <button class="btn btn-secondary" id="btn-tenant-switch">切换租户 ID</button>
        <button class="btn btn-primary" id="btn-cache-set">写入 5秒 TTL 缓存</button>
        <button class="btn btn-success" id="btn-cache-get">读取缓存 (含 has(null))</button>
      </div>
      <div class="log-box" id="log-tenant">// 租户与时效缓存状态日志...</div>
    </div>
  `;
}

/**
 * 初始化鉴权凭据、PKCE 与时效缓存场景交互事件。
 */
export function initAuthScenario(): () => void {
  const disposeUnauthorized = registerUnauthorizedCallback((msg: string) => {
    updateAuthStatusUI(msg);
  });

  document.getElementById('btn-token-login')?.addEventListener('click', () => {
    authManager.setToken('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.ateng-token-sample');
    updateAuthStatusUI('成功登录并注入 Token 凭据');
  });

  document.getElementById('btn-token-multi-account')?.addEventListener('click', async () => {
    if (adminAuthManager.getToken()) {
      adminAuthManager.clearToken();
      updateAuthStatusUI('已清空独立多账号 satoken-admin 凭据');
      return;
    }
    adminAuthManager.setToken('satoken_admin_isolated_token');
    try {
      const echo = await adminHttp.get<{ adminHeader: string | null }>('/api/auth/echo-headers');
      updateAuthStatusUI(`独立客户端请求回显 satoken-admin: ${echo.adminHeader}`);
    } catch (err) {
      updateAuthStatusUI(`独立客户端请求失败: ${String(err)}`);
    }
  });

  document.getElementById('btn-token-clear')?.addEventListener('click', () => {
    authManager.clearToken();
    adminAuthManager.clearToken();
    updateAuthStatusUI('凭据已手动清空');
  });

  document.getElementById('btn-token-401')?.addEventListener('click', async () => {
    try {
      await http.get('/api/auth/expire');
    } catch (err) {
      if (err instanceof BusinessException) {
        updateAuthStatusUI(`拦截到 401 异常: [${err.code}] ${err.msg}，凭据已自动销毁并完成广播`);
      }
    }
  });

  updateAuthStatusUI();

  const logPkce = document.getElementById('log-pkce');
  document.getElementById('btn-pkce-gen')?.addEventListener('click', async () => {
    try {
      const verifier = generateCodeVerifier();
      const challenge = await deriveS256CodeChallenge(verifier);
      const state = generateOAuthState();
      if (logPkce) {
        logPkce.textContent = [
          `code_verifier (${verifier.length} chars): ${verifier}`,
          `code_challenge (S256, ${challenge.length} chars): ${challenge}`,
          `state (${state.length} chars): ${state}`,
          `无填充 Base64URL 校验: ${![verifier, challenge, state].some(v => /[+/=]/.test(v))}`,
        ].join('\n');
      }
    } catch (err) {
      if (logPkce) logPkce.textContent = `[生成失败] ${String(err)}`;
    }
  });

  const logTenant = document.getElementById('log-tenant');
  document.getElementById('btn-tenant-switch')?.addEventListener('click', () => {
    const current = tenantManager.getTenantId();
    const nextTenant = current === 'tenant-888' ? 'tenant-001' : 'tenant-888';
    tenantManager.setTenantId(nextTenant);
    const headers = tenantManager.getHeaders();
    if (logTenant) {
      logTenant.textContent = `[租户切换成功]\n- 当前租户 ID: ${nextTenant}\n- 自动注入请求头: ${JSON.stringify(headers, null, 2)}`;
    }
  });

  document.getElementById('btn-cache-set')?.addEventListener('click', () => {
    cacheStorage.set('order_draft_key', { orderId: 'ORD-2026-999', title: '云服务器旗舰版' }, 5000);
    cacheStorage.set('nullable_sentinel', null, 5000);
    if (logTenant) {
      logTenant.textContent = `[写入缓存成功]\n- 键名: order_draft_key (TTL: 5000ms)\n- 额外写入字面量 null 键: nullable_sentinel\n- 写入时间: ${new Date().toLocaleTimeString()}`;
    }
  });

  document.getElementById('btn-cache-get')?.addEventListener('click', () => {
    const data = cacheStorage.get<{ orderId: string; title: string }>('order_draft_key');
    const hasNull = cacheStorage.has('nullable_sentinel');
    if (logTenant) {
      if (data) {
        logTenant.textContent = `[读取缓存成功 (未过期)]\n- 数据载荷: ${JSON.stringify(data, null, 2)}\n- has('nullable_sentinel'): ${hasNull} (字面量 null 仍正确存在)`;
      } else {
        logTenant.textContent = `[缓存已过期或未命中]\n- 返回值: null\n- has('nullable_sentinel'): ${hasNull}\n- 状态: 5000ms TTL 已耗尽，已惰性自动清理！`;
      }
    }
  });

  return disposeUnauthorized;
}
