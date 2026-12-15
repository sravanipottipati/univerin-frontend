// Direct Bluetooth receipt printing (founder, 15 Dec 2026). Needs app 1.0.4 or newer:
// the Bluetooth code is in modules/univerin-printer. On older installs directPrint is
// false and printing falls back to the phone's print service (printOrder.js).
import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Native = Platform.OS === 'android' ? requireOptionalNativeModule('UniverinPrinter') : null;
export const directPrint = !!Native;

const PRINTER_KEY = 'univ_printer';
const PAPER_DOTS = 576;   // 80 mm paper at 203 dpi (ATPOS AT 602)

const fail = (code) => Object.assign(new Error(code), { code });

// Saved on this phone only: { name, address, cut }
export async function getPrinter() {
  try { return JSON.parse(await AsyncStorage.getItem(PRINTER_KEY)) || null; } catch { return null; }
}
export async function savePrinter(printer) {
  if (printer) await AsyncStorage.setItem(PRINTER_KEY, JSON.stringify(printer));
  else await AsyncStorage.removeItem(PRINTER_KEY);
}

async function allow({ scan = false } = {}) {
  const P = PermissionsAndroid.PERMISSIONS;
  let wanted = [];
  if (Platform.Version >= 31) wanted = scan ? [P.BLUETOOTH_CONNECT, P.BLUETOOTH_SCAN] : [P.BLUETOOTH_CONNECT];
  else if (scan) wanted = [P.ACCESS_FINE_LOCATION];   // Android 11 and older tie Bluetooth search to location
  if (!wanted.length) return;
  const res = await PermissionsAndroid.requestMultiple(wanted);
  if (wanted.some((p) => res[p] !== PermissionsAndroid.RESULTS.GRANTED)) throw fail('E_PERMISSION');
}

// Printers first, then named devices; unnamed ones are noise.
const tidy = (list) => list.filter((d) => d.name || d.printer)
  .sort((a, b) => (b.printer - a.printer) || (b.paired - a.paired) || a.name.localeCompare(b.name));

export async function pairedPrinters() {
  await allow();
  return tidy(await Native.paired());
}
export async function findPrinters() {
  await allow({ scan: true });
  const [paired, found] = [await Native.paired(), await Native.scan(12)];
  const all = new Map();
  [...found, ...paired].forEach((d) => all.set(d.address, d));
  return tidy([...all.values()]);
}
export async function pairPrinter(address) { await allow({ scan: true }); await Native.pair(address); }
export async function checkPrinter(address) { await allow(); await Native.check(address); }

export async function printLines(lines) {
  const printer = await getPrinter();
  if (!printer) throw fail('E_NO_PRINTER');
  await allow();
  await Native.print(printer.address, JSON.stringify(lines), PAPER_DOTS, !!printer.cut);
}

const KNOWN = ['E_BT_OFF', 'E_PERMISSION', 'E_NO_PRINTER', 'E_NOT_PAIRED', 'E_PAIR', 'E_SCAN', 'E_CONNECT',
  'E_PAPER', 'E_COVER', 'E_INTERRUPTED'];
export const printerErrorKey = (e) => `prn.${KNOWN.includes(e?.code) ? e.code : 'E_OTHER'}`;
