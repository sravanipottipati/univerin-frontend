// Multi-shop cart (founder, 17 Dec 2026): food from many shops, one online payment.
// The server decides who can use it (MULTI_SHOP_CART_ENABLED) and works out all the money.
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../api/client';

const PAY = '/orders/payment/multi/';
const DAY = 24 * 60 * 60 * 1000;
const pendingKey = (userId) => `univerin_multi_payment_${userId}`;

// { enabled, max }: asked with an empty cart, so the server only answers about the switch.
export async function multiShopStatus() {
  try {
    const res = await client.post('/billing/multi-quote/', {});
    return { enabled: !!res.data?.enabled, max: res.data?.max_shops || 3 };
  } catch (e) {
    const d = e.response?.data;
    return { enabled: !!d?.enabled, max: d?.max_shops || 3 };
  }
}

export const cartLines = (cart) => (cart?.products || [])
  .filter((p) => (cart.items[p.id] || 0) > 0)
  .map((p) => ({ ...p, qty: cart.items[p.id] }));

export const requestItems = (cart) => cartLines(cart).map((p) => ({
  product_id: p.base_product_id || p.id,
  variant_id: p.variant_id || null,
  quantity: p.qty,
  ...(p.selection ? { customisation: p.selection } : {}),
}));

// ── A payment that was started on this phone ────────────────────────────────
// Saved before Razorpay opens: the buyer may pay and the app may close before we hear of it.

export const savePending = (userId, pending) =>
  AsyncStorage.setItem(pendingKey(userId), JSON.stringify({ ...pending, saved_at: Date.now() }));

const clearPending = (userId) => AsyncStorage.removeItem(pendingKey(userId)).catch(() => {});

async function readPending(userId) {
  const saved = await AsyncStorage.getItem(pendingKey(userId));
  if (!saved) return null;
  try { return JSON.parse(saved); } catch { return null; }
}

/**
 * Ask the server what happened to the last payment started here. Safe to call any time.
 * { state: 'none' | 'paid' | 'unpaid' | 'pending' | 'unknown', checkout?, vendorIds? }
 * 'unpaid': nothing was taken, so the buyer may pay again. It is still checked for a day,
 * because a UPI payment can arrive late. 'pending' and 'unknown': do not pay again yet.
 */
export async function checkLastPayment(userId) {
  if (!userId) return { state: 'none' };
  let pending;
  try { pending = await readPending(userId); } catch { return { state: 'unknown' }; }
  if (!pending?.razorpay_order_id) return { state: 'none' };
  try {
    const res = await client.post(`${PAY}recover/`, { razorpay_order_id: pending.razorpay_order_id });
    await clearPending(userId);
    return { state: 'paid', checkout: res.data, vendorIds: pending.vendor_ids || [] };
  } catch (e) {
    const status = e.response?.data?.status;
    if (e.response?.status === 404) { await clearPending(userId); return { state: 'none' }; }
    if (status === 'unpaid') {
      if (Date.now() - pending.saved_at > DAY) await clearPending(userId);
      return { state: 'unpaid' };
    }
    return { state: status === 'pending' ? 'pending' : 'unknown' };
  }
}

/** After Razorpay says "paid": confirm with its signature, or ask the server if that call fails. */
export async function confirmPayment(userId, payment, vendorIds) {
  try {
    const res = await client.post(`${PAY}confirm/`, {
      razorpay_order_id: payment.razorpay_order_id,
      razorpay_payment_id: payment.razorpay_payment_id,
      razorpay_signature: payment.razorpay_signature,
    });
    await clearPending(userId);
    return { state: 'paid', checkout: res.data, vendorIds };
  } catch (e) {
    const again = await checkLastPayment(userId);
    // Razorpay told us it was paid, so never invite a second payment here.
    return again.state === 'paid' ? again : { state: 'unknown' };
  }
}

/**
 * A payment from the one-shop checkout that was not confirmed on this phone yet.
 * 'clear' (none, or nothing was paid), 'paid' (that order exists now) or 'wait'.
 */
export async function checkSingleShopPayment(userId) {
  const key = `univerin_pending_payment_${userId}`;
  let pending;
  try { pending = JSON.parse(await AsyncStorage.getItem(key)); } catch { return { state: 'wait' }; }
  if (!pending?.razorpay_order_id) return { state: 'clear' };
  try {
    const res = await client.post('/orders/payment/recover-checkout/', { razorpay_order_id: pending.razorpay_order_id });
    await AsyncStorage.removeItem(key).catch(() => {});
    return { state: 'paid', order: res.data?.order, vendorId: pending.order_data?.vendor_id || pending.vendor_id };
  } catch (e) {
    return { state: e.response?.data?.status === 'unpaid' ? 'clear' : 'wait' };
  }
}

export const startPayment = (body) => client.post(`${PAY}create/`, body).then((r) => r.data);
export const fetchMultiOrder = (id) => client.get(`${PAY}${id}/`).then((r) => r.data);
