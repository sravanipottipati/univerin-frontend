// Kitchen order ticket (KOT) for thermal printers (founder, 12 Dec 2026).
// Prints straight to the Bluetooth printer saved in Printer settings. With no saved
// printer (or an app older than 1.0.4) it opens the phone's print service instead.
import { shortOrderNo } from './orderNo';
import qrRows from './qrRows';
import * as Print from 'expo-print';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { customisationRows } from './customisation';
import { directPrint, getPrinter, printLines } from './printer';
import { receiptLines } from './receipt';

export const AUTO_PRINT_KEY = 'univ_auto_print_kot';

export async function getAutoPrint() {
  try { return (await AsyncStorage.getItem(AUTO_PRINT_KEY)) === '1'; } catch { return false; }
}

export async function setAutoPrint(on) {
  try { await AsyncStorage.setItem(AUTO_PRINT_KEY, on ? '1' : '0'); } catch {}
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rs = (n) => `Rs ${Number(n || 0).toFixed(2)}`;

// QR as plain SVG squares, so the print page needs no internet.
function qrSvg(value) {
  const rows = qrRows(value);
  const path = rows.map((r, y) => [...r].map((v, x) => (v === '1' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return `<svg viewBox="-2 -2 ${rows.length + 4} ${rows.length + 4}" width="32mm" height="32mm" shape-rendering="crispEdges"><path d="${path}" fill="#000"/></svg>`;
}

export function kotHtml(order, shop) {
  const when = new Date(order.created_at || Date.now());
  const stamp = when.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' });
  const items = (order.items || []).map((i) => {
    const extras = customisationRows(i.customisation).map((r) => `<div class="sub">+ ${esc(r)}</div>`).join('');
    return `<tr><td>${esc(i.product_name || i.name)}${extras}</td><td class="q">${esc(i.quantity)}</td></tr>`;
  }).join('');
  const count = (order.items || []).reduce((n, i) => n + (Number(i.quantity) || 0), 0);
  const cod = order.payment_mode === 'cod';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: 72mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body { width: 68mm; margin: 0; font-family: 'Courier New', monospace; font-size: 13px; color: #000; }
    .c { text-align: center; } .b { font-weight: bold; } .big { font-size: 20px; font-weight: bold; }
    .line { border-top: 1px dashed #000; margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; } td { vertical-align: top; padding: 2px 0; }
    .q { text-align: right; width: 12mm; font-weight: bold; font-size: 15px; }
    .sub { font-size: 11px; padding-left: 6px; }
    .note { border: 1px solid #000; padding: 4px; margin-top: 4px; font-weight: bold; }
  </style></head><body>
    <div class="c">${esc(stamp)}</div>
    <div class="c big">ORDER #${esc(shortOrderNo(order))}</div>
    <div class="c">${esc(order.order_number || '')}</div>
    <div class="line"></div>
    <div class="c b">UNIVERIN DELIVERY</div>
    <div class="line"></div>
    <div class="c">${esc(shop?.shop_name || order.shop_name || '')}${shop?.town ? ', ' + esc(shop.town) : ''}</div>
    <div class="line"></div>
    <table><tr class="b"><td>Item</td><td class="q">Qty</td></tr>${items}</table>
    <div class="line"></div>
    <div>Items: ${count}</div>
    ${order.instructions ? `<div class="note">Note: ${esc(order.instructions)}</div>` : ''}
    <div class="line"></div>
    <div class="b">${cod ? `CASH ON DELIVERY: collect ${rs(order.total_amount)}` : 'PAID ONLINE'}</div>
    <div>Total: ${rs(order.total_amount)}</div>
    <div>Customer: ${esc(order.buyer_name || '')}</div>
    <div class="line"></div>
    ${order.pickup_qr ? `<div class="c">${qrSvg(order.pickup_qr)}<div class="b">Pickup code: ${esc(order.pickup_code)}</div></div><div class="line"></div>` : ''}
    <div class="c">Thank you!</div>
  </body></html>`;
}

// What happened to each order's ticket on this phone: 'ok' or 'unsure' (the printer stopped
// part-way, so it may have printed). A print that never started is not recorded.
const LOG_KEY = 'univ_print_log';
const LOG_MAX = 300;
const printing = new Set();

async function readLog() {
  try { return JSON.parse(await AsyncStorage.getItem(LOG_KEY)) || []; } catch { return []; }
}
export async function printState(orderId) {
  return (await readLog()).find((e) => e.id === orderId)?.state || null;
}
async function remember(orderId, state) {
  const rest = (await readLog()).filter((e) => e.id !== orderId);
  try { await AsyncStorage.setItem(LOG_KEY, JSON.stringify([{ id: orderId, state, at: Date.now() }, ...rest].slice(0, LOG_MAX))); } catch {}
}

// Never retries by itself. Returns false when there was nothing to do: the same order is
// already printing, or auto-print found that it was printed before.
export async function printOrderTicket(order, shop, { auto = false } = {}) {
  if (printing.has(order.id)) return false;
  printing.add(order.id);
  try {
    if (!directPrint || !(await getPrinter())) {
      await Print.printAsync({ html: kotHtml(order, shop) });
      return true;
    }
    const before = await printState(order.id);
    if (auto && before) return false;
    try {
      await printLines(receiptLines(order, { reprint: !!before }));
    } catch (e) {
      if (e?.code === 'E_INTERRUPTED') await remember(order.id, 'unsure');
      throw e;
    }
    await remember(order.id, 'ok');
    return true;
  } finally { printing.delete(order.id); }
}
