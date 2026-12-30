// Veg mode (founder, 25 Dec 2026, from restaurants' feedback): show only vegetarian food everywhere in the app.
// Kept on the phone; one switch on Home, also shown on shop pages.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'univerin_veg_mode';
let on = false;
const listeners = new Set();
AsyncStorage.getItem(KEY).then((v) => { on = v === '1'; listeners.forEach((f) => f(on)); }).catch(() => {});

export function setVegMode(next) {
  on = !!next;
  listeners.forEach((f) => f(on));
  AsyncStorage.setItem(KEY, on ? '1' : '0').catch(() => {});
}

export function useVegMode() {
  const [now, setNow] = useState(on);
  useEffect(() => { listeners.add(setNow); setNow(on); return () => listeners.delete(setNow); }, []);
  return now;
}

// Same rule as the veg dot on menus: food_type when the seller set it, else the veg / non-veg switch.
export const isVegProduct = (p) => (p?.food_type ? ['veg', 'vegan'].includes(p.food_type) : p?.is_veg !== false);
export const hasVeg = (shop) => (typeof shop?.has_veg === 'boolean' ? shop.has_veg : hasVegMenu(shop));
const hasVegMenu = (shop) => !Array.isArray(shop?.products) || !shop.products.length || shop.products.some((p) => !p.is_draft && isVegProduct(p));
export const pureVeg = (shop) => (typeof shop?.pure_veg === 'boolean' ? shop.pure_veg : pureVegMenu(shop));
const pureVegMenu = (shop) => Array.isArray(shop?.products) && shop.products.some((p) => !p.is_draft) && shop.products.filter((p) => !p.is_draft).every(isVegProduct);
