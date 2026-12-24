/**
 * 批量打印队列模拟出库单数据与安全 HTML 模板生成器。
 *
 * 所有动态业务字段统一经 escapeHtml 转义后拼接，防止不可信客户名/物料名引发打印沙箱注入。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { escapeHtml } from '@atengk/print-vue';

export interface OutboundItem {
  name: string;
  spec: string;
  qty: number;
  unit: string;
  price: number;
}

export interface OutboundOrder {
  id: number;
  orderNo: string;
  customer: string;
  warehouse: string;
  date: string;
  operator: string;
  items: OutboundItem[];
  totalAmount: number;
  status: 'pending' | 'printing' | 'success' | 'failed';
  errorMsg?: string;
}

const customerPool = [
  '杭州蚂蚁智能科技有限公司',
  '上海未来智能机器人制造有限公司',
  '深圳大族精密机械有限公司',
  '苏州汇川工控设备有限公司',
  '北京航天精工动力设备厂',
  '南京微创医疗器械有限公司',
  '武汉华工激光工程股份有限公司',
  '成飞精工航空零部件制造部',
];

const materialPool: OutboundItem[] = [
  { name: '微型无刷直流伺服电机', spec: '24V 3000RPM 直径 28mm', unit: '台', price: 185.0, qty: 2 },
  { name: '高精度工业光学编码器', spec: '1024 脉冲/转 差分输出', unit: '个', price: 92.5, qty: 5 },
  { name: '精密行星齿轮减速箱', spec: '减速比 1:10 额定 15N.m', unit: '套', price: 260.0, qty: 1 },
  {
    name: '嵌入式 CANopen 驱动器',
    spec: 'DC12-48V 10A 峰值 20A',
    unit: '块',
    price: 340.0,
    qty: 3,
  },
  { name: '高柔性屏蔽编码器电缆', spec: '4*0.2 + 2*0.5 耐弯曲', unit: '米', price: 14.8, qty: 20 },
  {
    name: '工业航空插头线束公母对插',
    spec: 'M12-8芯 A-Code IP67',
    unit: '套',
    price: 28.0,
    qty: 10,
  },
];

/**
 * 生成指定数量的模拟出库单待打印数据。
 */
export function generateOutboundOrders(count: number): OutboundOrder[] {
  const list: OutboundOrder[] = [];
  const baseDate = new Date();
  const ym = `${baseDate.getFullYear()}${String(baseDate.getMonth() + 1).padStart(2, '0')}`;
  const day = String(baseDate.getDate()).padStart(2, '0');
  const dateStr = baseDate.toISOString().slice(0, 10);

  for (let i = 1; i <= count; i++) {
    const padIndex = String(i).padStart(3, '0');
    const orderNo = `CK-${ym}${day}-${padIndex}`;
    const customer = customerPool[(i - 1) % customerPool.length] ?? '默认客户单位';
    const warehouse = i % 2 === 0 ? '华东甲区 1 号立体库' : '华南乙区 3 号综合库';
    const itemCount = 2 + (i % 3);
    const items: OutboundItem[] = [];
    let total = 0;

    for (let j = 0; j < itemCount; j++) {
      const mat = materialPool[(i + j) % materialPool.length];
      if (!mat) continue;
      const qty = ((i * 3 + j * 7) % 15) + 1;
      items.push({ ...mat, qty });
      total += mat.price * qty;
    }

    list.push({
      id: i,
      orderNo,
      customer,
      warehouse,
      date: dateStr,
      operator: i % 2 === 0 ? '张建国' : '李志远',
      items,
      totalAmount: Math.round(total * 100) / 100,
      status: 'pending',
    });
  }
  return list;
}

/**
 * 渲染经过 HTML 转义的出库核验单打印片段。
 */
export function renderOutboundOrderHtml(order: OutboundOrder): string {
  const rows = order.items
    .map(
      (item, idx) => `
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center;">${idx + 1}</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px;">${escapeHtml(item.name)}</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 11px; color: #475569;">${escapeHtml(item.spec)}</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right;">${item.qty} ${escapeHtml(item.unit)}</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right;">¥${item.price.toFixed(2)}</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; font-weight: bold;">¥${(item.qty * item.price).toFixed(2)}</td>
    </tr>
  `,
    )
    .join('');

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #0f172a; max-width: 800px; margin: 0 auto;">
      <div style="text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px;">
        <h2 style="margin: 0; font-size: 20px; letter-spacing: 2px;">企业标准物资出库核验单</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #64748b;">单据编号: ${escapeHtml(order.orderNo)} | 发货仓库: ${escapeHtml(order.warehouse)}</p>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 12px;">
        <div><strong>收货客户：</strong>${escapeHtml(order.customer)}</div>
        <div><strong>制单日期：</strong>${escapeHtml(order.date)}</div>
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px;">
        <thead>
          <tr style="background-color: #f8fafc;">
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; width: 40px;">序号</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left;">物资名称</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left;">规格型号</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; width: 70px;">数量</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; width: 80px;">单价</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; width: 90px;">小计</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr style="background-color: #f1f5f9; font-weight: bold;">
            <td colspan="5" style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right;">合计出库总金额：</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; color: #0284c7;">¥${order.totalAmount.toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>
      <div style="display: flex; justify-content: space-between; font-size: 12px; color: #475569; margin-top: 24px; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
        <div>出库经办人：${escapeHtml(order.operator)}</div>
        <div>仓库核对人：____________</div>
        <div>承运签收人：____________</div>
      </div>
    </div>
  `;
}
