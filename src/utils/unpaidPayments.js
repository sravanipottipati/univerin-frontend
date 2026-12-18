// Payments that were opened and closed without paying. The buyer may pay again at once,
// but a UPI payment can still arrive late, so each one is checked quietly for a day.
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../api/client';

const DAY = 24 * 60 * 60 * 1000;
const keyOf = (userId) => `univerin_unpaid_checks_${userId}`;

const read = async (userId) => {
  try {
    const list = JSON.parse(await AsyncStorage.getItem(keyOf(userId)));
    return Array.isArray(list) ? list.filter((x) => x?.razorpay_order_id && Date.now() - x.at < DAY) : [];
  } catch { return []; }
};

export async function rememberUnpaid(userId, pending) {
  const list = (await read(userId)).filter((x) => x.razorpay_order_id !== pending.razorpay_order_id);
  list.push({ razorpay_order_id: pending.razorpay_order_id, vendor_id: pending.vendor_id || null, at: Date.now() });
  await AsyncStorage.setItem(keyOf(userId), JSON.stringify(list.slice(-5)));
}

/** A payment that arrived late becomes a real order here. Returns [{ order, vendorId }], usually empty. */
export async function findLatePayments(userId) {
  if (!userId) return [];
  const list = await read(userId);
  const found = [];
  for (const x of list) {
    try {
      const res = await client.post('/orders/payment/recover-checkout/', { razorpay_order_id: x.razorpay_order_id });
      if (res.data?.order) found.push({ order: res.data.order, vendorId: x.vendor_id, id: x.razorpay_order_id });
    } catch { /* still unpaid, or no network: check again next time */ }
  }
  if (found.length) {
    const done = found.map((f) => f.id);
    const rest = (await read(userId)).filter((x) => !done.includes(x.razorpay_order_id));
    await AsyncStorage.setItem(keyOf(userId), JSON.stringify(rest)).catch(() => {});
  }
  return found;
}
