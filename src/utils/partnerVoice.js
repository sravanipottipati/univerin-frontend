// Voice guide for delivery partners, Telugu or English (sir, 18 Dec 2026). It tells the
// new order, the money and where to go next, so the rider need not look at the phone.
// Works while the app is open; when it is closed the normal notification sound comes.
import AsyncStorage from '@react-native-async-storage/async-storage';

let Speech = null;
try { Speech = require('expo-speech'); } catch (e) { Speech = null; }

const KEY = 'dp_voice_guide';
let on = null;
let telugu = null;
const said = new Set();      // the same sentence is never said twice for one step

export async function voiceOn() {
  if (on === null) { try { on = (await AsyncStorage.getItem(KEY)) !== '0'; } catch { on = true; } }
  return on;
}
export async function setVoice(value) {
  on = value;
  if (!value) Speech?.stop?.();
  try { await AsyncStorage.setItem(KEY, value ? '1' : '0'); } catch {}
}

const rs = (v) => Math.round(Number(v) || 0);
const LINES = {
  en: {
    newOrder: (p) => `New order. You earn ${rs(p.pay)} rupees.${p.km != null ? ` The shop is ${Number(p.km)} kilometres away.` : ''}`,
    addOrder: (p) => `One more order. ${rs(p.pay)} rupees, ${Number(p.km || 0)} kilometres more.`,
    accepted: (p) => `Go to ${p.shop}.`,
    arrived_at_shop: () => 'Take the food, and scan the code on the packet.',
    picked_up: () => 'Now go to the customer.',
    arrived_at_buyer: () => 'Ask the customer for the O T P.',
    near: () => 'You have reached. Please confirm in the app.',
  },
  te: {
    newOrder: (p) => `కొత్త ఆర్డర్. మీకు ${rs(p.pay)} రూపాయలు.${p.km != null ? ` షాప్ ${Number(p.km)} కిలోమీటర్ల దూరంలో ఉంది.` : ''}`,
    addOrder: (p) => `ఇంకో ఆర్డర్ ఉంది. ${rs(p.pay)} రూపాయలు, ${Number(p.km || 0)} కిలోమీటర్లు ఎక్కువ.`,
    accepted: (p) => `${p.shop} కి వెళ్ళండి.`,
    arrived_at_shop: () => 'ఆహారం తీసుకోండి, ప్యాకెట్ మీద కోడ్ స్కాన్ చేయండి.',
    picked_up: () => 'ఇప్పుడు కస్టమర్ దగ్గరికి వెళ్ళండి.',
    arrived_at_buyer: () => 'కస్టమర్‌ని ఓటీపీ అడగండి.',
    near: () => 'మీరు చేరుకున్నారు. యాప్‌లో కన్ఫర్మ్ చేయండి.',
  },
};

/** Say one line once. `id` is the order and step it belongs to. */
export async function say(line, id, params = {}, lang = 'en') {
  const key = `${line}:${id}`;
  if (said.has(key)) return;
  said.add(key);
  if (!Speech?.speak || !(await voiceOn())) return;
  if (lang === 'te' && telugu === null) {
    // Many phones have no Telugu voice; then Telugu text is silent, so speak English.
    try { telugu = ((await Speech.getAvailableVoicesAsync()) || []).some((v) => String(v.language || '').toLowerCase().startsWith('te')); } catch { telugu = false; }
  }
  const use = lang === 'te' && telugu ? 'te' : 'en';
  Speech.speak(LINES[use][line](params), { language: use === 'te' ? 'te-IN' : 'en-IN', rate: 0.95 });
}

/** New orders offered to this partner. */
export const sayOffers = (offers, lang) => (offers || []).forEach((o) => (
  o.offer_kind && o.offer_kind !== 'normal'
    ? say('addOrder', o.id, { pay: o.pay_total, km: o.extra_km }, lang)
    : say('newOrder', o.id, { pay: o.pay_total ?? o.delivery_fee, km: o.to_shop_km }, lang)));
