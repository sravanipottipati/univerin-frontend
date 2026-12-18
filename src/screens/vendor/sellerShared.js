import { shortOrderNo } from '../../utils/orderNo';
// Shared seller helpers (redesign, Dec 2026).
export const ACCEPT_MINUTES = 10;   // sellers must respond within 10 minutes (founder rule)

export const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

// What the seller earns from one order. With the new billing the server sends
// `restaurant_settlement`; before that it is the food total minus commission.
export const sellerShare = (o) => {
  if (o.restaurant_settlement != null) return parseFloat(o.restaurant_settlement) || 0;
  return (parseFloat(o.subtotal) || 0) - (parseFloat(o.commission_amount) || 0);
};

// Countdown to the 10-minute accept limit.
export const acceptTimer = (o, now, t) => {
  const ms = new Date(o.created_at).getTime() + ACCEPT_MINUTES * 60000 - now;
  if (ms <= 0) return { late: true, text: t('vhome.late') };
  const s = Math.floor(ms / 1000);
  return { late: false, urgent: ms < 3 * 60000, text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
};

export const minutesAgo = (o, now, t) => {
  const m = Math.floor((now - new Date(o.created_at).getTime()) / 60000);
  if (m < 1) return t('vhome.justNow');
  if (m < 60) return t('vhome.minsAgo', { n: m });
  if (m < 24 * 60) return t('vhome.hrsAgo', { n: Math.floor(m / 60) });
  const d = new Date(o.created_at);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

export const itemsLine = (o, max = 3) => {
  const items = o.items || [];
  const shown = items.slice(0, max).map(i => `${i.quantity} × ${i.product_name || i.name}`).join('  ·  ');
  return items.length > max ? `${shown}  +${items.length - max}` : shown;
};

export const orderLabel = (o) => `#${shortOrderNo(o)}`;
