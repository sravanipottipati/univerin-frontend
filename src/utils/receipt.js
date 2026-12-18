// What goes on the paper. Line types are drawn by modules/univerin-printer (ReceiptRenderer.kt).
// Sizes are printer dots: 8 dots = 1 mm. Only what the kitchen needs: no buyer phone or address.
import { shortOrderNo } from './orderNo';
import qrRows from './qrRows';
import { comboOf, comboLine } from './combo';
import { customisationRows } from './customisation';

const rs = (n) => `₹${Number(n || 0).toFixed(2)}`;
const two = (n) => String(n).padStart(2, '0');
const stamp = (d) => {
  const h = d.getHours();
  return `${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()} ${two(h % 12 || 12)}:${two(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
};

const text = (value, more) => ({ t: 'text', text: String(value ?? ''), size: 26, ...more });
const row = (left, right, more) => ({ t: 'row', left: String(left ?? ''), right: String(right ?? ''), size: 26, ...more });
const LINE = { t: 'line' };

function paymentLine(order) {
  if (order.payment_mode === 'cod') return 'CASH ON DELIVERY';
  return order.payment_status === 'paid' ? 'PAID ONLINE' : 'PAYMENT PENDING';
}

export function receiptLines(order, { reprint = false } = {}) {
  const items = order.items || [];
  const count = items.reduce((n, i) => n + (Number(i.quantity) || 0), 0);
  const lines = [
    text('UNIVERIN', { align: 'center', bold: true, size: 34 }),
    text(order.shop_name, { align: 'center', bold: true, size: 28 }),
    LINE,
  ];
  if (reprint) lines.push({ t: 'box', text: 'REPRINT', size: 34, bold: true, align: 'center' });
  lines.push(
    text(`ORDER #${shortOrderNo(order)}`, { align: 'center', bold: true, size: 52 }),
    text(order.order_number, { align: 'center' }),
    text(stamp(new Date(order.created_at || Date.now())), { align: 'center' }),
    text('DELIVERY', { align: 'center', bold: true }),
    LINE,
    row('ITEM', 'QTY', { bold: true }),
  );
  items.forEach((i) => {
    lines.push(row(i.product_name || i.name, i.quantity, { bold: true, size: 32 }));
    comboOf(i).forEach((c) => lines.push(text(comboLine(c), { indent: 20 })));
    customisationRows(i.customisation).forEach((r) => lines.push(text(`+ ${r}`, { indent: 20 })));
  });
  lines.push(LINE, row('Total items', count));
  if (order.instructions) {
    lines.push({ t: 'space', h: 6 }, { t: 'box', text: `NOTE: ${order.instructions}`, size: 30, bold: true });
  }
  lines.push(LINE);
  if (order.subtotal != null) lines.push(row('Food total', rs(order.subtotal)));
  lines.push(
    row('Order total', rs(order.total_amount), { bold: true }),
    text(paymentLine(order), { bold: true, size: 30 }),
    text(`Customer: ${order.buyer_name || ''}`),
    LINE,
  );
  // The delivery partner scans this (or types the code) at pickup.
  if (order.pickup_qr) {
    lines.push(
      { t: 'qr', rows: qrRows(order.pickup_qr), size: 240 },
      text(`Pickup code: ${order.pickup_code}`, { align: 'center', bold: true, size: 34 }),
      LINE,
    );
  }
  lines.push(text('Thank you • Univerin', { align: 'center' }));
  return lines;
}

export const testLines = (printerName) => [
  text('UNIVERIN', { align: 'center', bold: true, size: 34 }),
  text('TEST PRINT', { align: 'center', bold: true, size: 40 }),
  text(stamp(new Date()), { align: 'center' }),
  LINE,
  row('ITEM', 'QTY', { bold: true }),
  row('Chicken Biryani', 2, { bold: true, size: 32 }),
  text('+ Extra spicy', { indent: 20 }),
  row('చికెన్ బిర్యానీ', 1, { bold: true, size: 32 }),
  text('+ కారం ఎక్కువ', { indent: 20 }),
  LINE,
  row('Total', '₹1,234.50', { bold: true }),
  text('0123456789 ABCDEFGHIJ abcdefghij'),
  { t: 'box', text: 'Both sides of this box should be visible.', size: 26, align: 'center' },
  LINE,
  text(printerName, { align: 'center' }),
];
