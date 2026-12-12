// Kitchen order ticket (KOT) for thermal printers (founder, 12 Dec 2026).
// Uses the phone's print service: a Bluetooth/USB thermal printer works once its
// print-service app is installed (e.g. RawBT or the printer brand's app).
import * as Print from 'expo-print';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { customisationRows } from './customisation';

export const AUTO_PRINT_KEY = 'univ_auto_print_kot';

export async function getAutoPrint() {
  try { return (await AsyncStorage.getItem(AUTO_PRINT_KEY)) === '1'; } catch { return false; }
}

export async function setAutoPrint(on) {
  try { await AsyncStorage.setItem(AUTO_PRINT_KEY, on ? '1' : '0'); } catch {}
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rs = (n) => `Rs ${Number(n || 0).toFixed(2)}`;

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
    <div class="c big">ORDER #${esc(order.order_number || '')}</div>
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
    <div class="c">Thank you!</div>
  </body></html>`;
}

export async function printOrderTicket(order, shop) {
  await Print.printAsync({ html: kotHtml(order, shop) });
}
