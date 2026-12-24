/**
 * @atengk/core 原生 TS 契约与网络层自验工程交互看板主入口。
 *
 * 按 6 大领域顺序挂载 19 张可视化协议场景看板（01 ~ 19 连续无重号），
 * 并在页面卸载（pagehide）时确定性清理监听器、流读取器与 WebSocket 连接。
 *
 * @author Ateng
 * @since 2026-10-20
 */

import './style.css';
import { VERSION } from '@atengk/core';
import { initSharedClients } from './client';
import { renderContractsCard, initContractsScenario } from './scenarios/contracts';
import { renderHttpCard, initHttpScenario } from './scenarios/http';
import { renderAuthCard, initAuthScenario } from './scenarios/auth';
import { renderStreamWsCard, initStreamWsScenario } from './scenarios/stream-ws';
import { renderUploadCard, initUploadScenario } from './scenarios/upload';
import { renderSecurityCard, initSecurityScenario } from './scenarios/security';

initSharedClients();

const app = document.getElementById('app');
if (app) {
  app.innerHTML = `
    <div class="dashboard-container">
      <header class="dashboard-header">
        <h1>
          <span>🛡️ @atengk/core 基础设施交互看板</span>
          <span class="version-badge">v${VERSION}</span>
        </h1>
        <div class="header-meta">
          自验展厅端口: <strong>3001</strong> | 宿主: 纯原生 TypeScript
        </div>
      </header>

      <div class="dashboard-grid">
        ${renderContractsCard()}
        ${renderHttpCard()}
        ${renderAuthCard()}
        ${renderStreamWsCard()}
        ${renderUploadCard()}
        ${renderSecurityCard()}
      </div>
    </div>
  `;

  initContractsScenario();
  initHttpScenario();
  const cleanupAuth = initAuthScenario();
  const cleanupStreamWs = initStreamWsScenario();
  const cleanupUpload = initUploadScenario();
  initSecurityScenario();

  window.addEventListener('pagehide', () => {
    cleanupAuth();
    cleanupStreamWs();
    cleanupUpload();
  });
}
