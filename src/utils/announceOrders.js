// Speak new orders aloud on the restaurant's phone or tablet (founder, 12 Dec 2026).
// expo-speech is part of app version 1.0.3; on older installs this quietly does nothing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { spokenOrderNo } from './orderNo';

let Speech = null;
try { Speech = require('expo-speech'); } catch (e) { Speech = null; }

export const ANNOUNCE_KEY = 'univ_announce_orders';

export async function getAnnounce() {
  try { return (await AsyncStorage.getItem(ANNOUNCE_KEY)) !== '0'; } catch { return true; }   // on by default
}
export async function setAnnounce(on) {
  try { await AsyncStorage.setItem(ANNOUNCE_KEY, on ? '1' : '0'); } catch {}
}

function sentence(o, lang) {
  const items = (o.items || []).slice(0, 4).map((i) => `${i.quantity} ${i.product_name || i.name}`).join(', ');
  const more = (o.items || []).length > 4 ? (lang === 'te' ? ', ఇంకా మరిన్ని' : ', and more') : '';
  const amount = Math.round(Number(o.total_amount) || 0);
  if (lang === 'te') {
    const pay = o.payment_mode === 'cod' ? `క్యాష్ ఆన్ డెలివరీ, ${amount} రూపాయలు` : 'ఆన్‌లైన్‌లో చెల్లించారు';
    return `${o.status === 'placed' ? 'కొత్త ఆర్డర్. ' : ''}ఆర్డర్ నంబర్ ${spokenOrderNo(o)}. ${items}${more}. ${pay}.`;
  }
  const pay = o.payment_mode === 'cod' ? `Cash on delivery, ${amount} rupees` : 'Paid online';
  return `${o.status === 'placed' ? 'New order. ' : ''}Order number ${spokenOrderNo(o)}. ${items}${more}. ${pay}.`;
}

export function canSpeak() {
  return !!Speech?.speak;
}

// Many phones have no Telugu voice installed; then Telugu text is silent. Fall back to English.
let teluguVoice = null;
async function hasTelugu() {
  if (teluguVoice !== null) return teluguVoice;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    teluguVoice = (voices || []).some((v) => String(v.language || '').toLowerCase().startsWith('te'));
  } catch { teluguVoice = false; }
  return teluguVoice;
}

export async function announce(orders, lang) {
  if (!canSpeak() || !orders.length) return;
  const useTe = lang === 'te' && (await hasTelugu());
  for (const o of orders) {
    Speech.speak(sentence(o, useTe ? 'te' : 'en'), { language: useTe ? 'te-IN' : 'en-IN', rate: 0.95 });
  }
}

export function testAnnounce(lang) {
  return announce([{ order_number: 'UNI-261217-UN001', payment_mode: 'online', status: 'placed', total_amount: 250,
    items: [{ quantity: 2, product_name: lang === 'te' ? 'బిర్యానీ' : 'Biryani' }] }], lang);
}
