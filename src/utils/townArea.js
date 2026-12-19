// The UNIVERIN town of a place (founder, 19 Dec 2026). Phones name the village, like Utukuru;
// the admin sets each town's centre and radius, so that place shows as its town, Rajampet.
import client from '../api/client';

const KEEP_MS = 30 * 60 * 1000;
let saved = null;          // { at, areas }

const km = (aLat, aLng, bLat, bLng) => {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** The town's name, or '' when the place is in no town area. Never throws and never waits long. */
export async function townOf(lat, lng) {
  try {
    if (!saved || Date.now() - saved.at > KEEP_MS) {
      const r = await client.get('/towns/', { timeout: 5000 });
      saved = { at: Date.now(), areas: r.data?.areas || [] };
    }
    const near = saved.areas.map((a) => ({ name: a.name, d: km(lat, lng, a.lat, a.lng), max: a.km }))
      .filter((a) => a.d <= a.max).sort((a, b) => a.d - b.d);
    return near[0]?.name || '';
  } catch (e) {
    return '';
  }
}
