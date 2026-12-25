// Instant app (25 Dec 2026): shop pages kept on the phone, so a shop opened before (or pre-loaded from Home)
// shows at once, even with no internet. Fresh data from the server always replaces it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../api/client';
import { isSlow } from './net';

const KEY = 'shop_cache_v1';
const KEEP = 15;
const mem = new Map();
let loaded = false;

AsyncStorage.getItem(KEY).then((raw) => {
  try { (JSON.parse(raw) || []).forEach(([id, v]) => { if (!mem.has(id)) mem.set(id, v); }); } catch { /* old data */ }
  loaded = true;
}).catch(() => { loaded = true; });

let saving = null;
function save() {
  clearTimeout(saving);
  saving = setTimeout(() => {
    const rows = [...mem.entries()].sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, KEEP);
    AsyncStorage.setItem(KEY, JSON.stringify(rows)).catch(() => {});
  }, 800);
}

export const getShop = (id) => mem.get(String(id));
export function putShop(id, shop, products) {
  mem.set(String(id), { shop, products, at: Date.now() });
  save();
}
export async function loadSaved(id) {           // after a cold start the phone copy may still be loading
  for (let i = 0; !loaded && i < 10; i += 1) await new Promise((r) => setTimeout(r, 50));
  return mem.get(String(id));
}

// Quietly load the menus of the first few open shops on Home, so tapping one is instant.
// Not on slow internet, and never more than once every 10 minutes per shop.
export function preload(shops, count = 3) {
  if (isSlow()) return;
  shops.filter((s) => s.is_open !== false).slice(0, count).forEach((s, i) => {
    const have = mem.get(String(s.id));
    if (have && Date.now() - have.at < 10 * 60 * 1000) return;
    setTimeout(() => {
      client.get(`/vendors/${s.id}/`).then((res) => {
        putShop(s.id, res.data, Array.isArray(res.data.products) ? res.data.products : []);
      }).catch(() => {});
    }, 1200 + i * 700);
  });
}
