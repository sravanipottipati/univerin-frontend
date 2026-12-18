// The orders a delivery partner carries now: { orders, stops }. Works with a server that sends only one.
import client from '../api/client';

export async function loadPartnerOrders() {
  const { data } = await client.get('/dp/orders/active/?all=1');
  if (!data) return { orders: [], stops: [] };
  return data.orders ? { orders: data.orders, stops: data.stops || [] } : { orders: [data], stops: [] };
}
