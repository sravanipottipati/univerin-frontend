// App error reports (founder, 22 Dec 2026): "App crash aithe reports record ayyela pettu ma, error yento
// immediately telisela". Every report gets a short code (E-7K2QD) made here, so the error screen can show
// it at once. Reports wait in the phone's storage and are sent when there is internet, also on the next
// start if the app closed. Only what helps to fix the bug is sent: no addresses, no payment details.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { API_BASE_URL } from '../config';

const QUEUE = 'univerin_error_queue';
const MAX_QUEUE = 20;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O or 1/I, easy to read out on the phone

let screen = '';
export const setScreen = (name) => { screen = name || ''; };

export function makeCode() {
  let c = 'E-';
  for (let i = 0; i < 5; i += 1) c += LETTERS[Math.floor(Math.random() * LETTERS.length)];
  return c;
}

function payload(error, { fatal = false, extra = '' } = {}) {
  const e = error instanceof Error ? error : new Error(String(error?.message || error || 'Unknown error'));
  return {
    code: makeCode(),
    message: `${e.name || 'Error'}: ${e.message || ''}`.slice(0, 500),
    stack: `${e.stack || ''}${extra ? `\n--- component\n${extra}` : ''}`.slice(0, 4000),
    screen, fatal,
    app_version: Constants.expoConfig?.version || '',
    platform: `${Platform.OS} ${Platform.Version}`,
    device: [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 80),
    happened_at: new Date().toISOString(),
  };
}

async function readQueue() {
  try { return JSON.parse(await AsyncStorage.getItem(QUEUE)) || []; } catch { return []; }
}

let flushing = false;
// Sends what is waiting. Plain fetch, not the app's client: a report must never sign anyone out or loop.
export async function flushReports() {
  if (flushing) return;
  flushing = true;
  try {
    let queue = await readQueue();
    if (!queue.length) return;
    const token = await AsyncStorage.getItem('access_token').catch(() => null);
    const left = [];
    for (const r of queue) {
      try {
        const res = await fetch(`${API_BASE_URL}/users/app-errors/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify(r),
        });
        if (res.status >= 500) left.push(r);              // server trouble: try again later; 4xx: drop it
      } catch { left.push(r); }                           // no internet: try again later
    }
    queue = left.slice(-MAX_QUEUE);
    await AsyncStorage.setItem(QUEUE, JSON.stringify(queue));
  } catch { /* never let reporting break the app */ } finally { flushing = false; }
}

// Saves the report and tries to send it. Returns the code at once.
export function reportError(error, options) {
  let p;
  try { p = payload(error, options); } catch { return makeCode(); }
  readQueue()
    .then((q) => AsyncStorage.setItem(QUEUE, JSON.stringify([...q, p].slice(-MAX_QUEUE))))
    .then(flushReports)
    .catch(() => {});
  return p.code;
}

// Errors outside drawing (a button handler, a timer) come here. A fatal one shows the error screen
// instead of closing the app; others are only reported.
let showScreen = null;
export const onFatal = (fn) => { showScreen = fn; };

export function installErrorHandler() {
  const EU = global.ErrorUtils;
  if (!EU || installErrorHandler.done) return;
  installErrorHandler.done = true;
  const previous = EU.getGlobalHandler();
  EU.setGlobalHandler((error, isFatal) => {
    const code = reportError(error, { fatal: !!isFatal });
    if (isFatal && showScreen) { showScreen(code); return; }
    if (isFatal) previous(error, isFatal);
  });
}
