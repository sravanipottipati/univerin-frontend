// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
// Distance between two points (km) and the delivery fee slab for that distance.
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) * Math.sin(dLon/2)**2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)) * 10) / 10;
};

export const getDeliveryInfo = (distanceKm, subtotal, mov) => {
  const distanceUnknown = distanceKm === null || distanceKm === undefined || isNaN(parseFloat(distanceKm));
  const dist = parseFloat(distanceKm) || 0;
  const minOrderValue = parseFloat(mov) || 0;
  let fee = 0, slab = '', outOfRange = false;
  if (distanceUnknown) {
    // Don't assume safe distance when we genuinely don't know it yet
    slab = 'calculating'; outOfRange = false;
  } else if (dist <= 2)      { fee = 25; slab = '0-2 km'; }
  else if (dist <= 4) { fee = 35; slab = '2-4 km'; }
  else if (dist <= 6) { fee = 45; slab = '4-6 km'; }
  else                { fee = 0; slab = '>6 km'; outOfRange = true; }
  const isFree = !outOfRange && minOrderValue > 0 && subtotal >= minOrderValue;
  if (isFree) fee = 0;
  const amountLeft = minOrderValue > 0 ? Math.max(0, minOrderValue - subtotal) : 0;
  return { fee, slab, outOfRange, distanceUnknown, deliveryFee: fee, isFree, amountLeft, mov: minOrderValue };
};
