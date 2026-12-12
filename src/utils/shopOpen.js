// "Closed · opens 4:00 PM" / "On break · till 4:00 PM" (server decides; 12 Dec 2026).
export function closedLabel(shop, t) {
  if (!shop || shop.is_open !== false) return t('search.open');
  if (shop.closed_reason === 'break' && shop.opens_at) return t('shop.onBreakTill', { time: shop.opens_at });
  if (shop.opens_at) return t('shop.closedOpens', { time: shop.opens_at });
  return t('home.closed');
}
