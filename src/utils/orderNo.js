// Short order number for the shop and the rider (sir, 17 Dec 2026).
// Full number: UNI-261217-RB001 (kept for search, bills and support). Short: RB001.
export const shortOrderNo = (order) =>
  String(order?.order_number || '').split('-').pop() || String(order?.id || '').slice(0, 8).toUpperCase();

// What the voice says: "1" for RB001, the shop's first order today.
export function spokenOrderNo(order) {
  const short = shortOrderNo(order);
  const daily = short.length <= 7 ? short.match(/\d{3}$/) : null;
  return daily && Number(daily[0]) > 0 ? String(Number(daily[0])) : short.split('').join(' ');
}
