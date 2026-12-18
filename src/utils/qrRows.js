// A QR code as rows of '1' (dark) and '0', for the receipt printer and the print page.
import qrcode from 'qrcode-generator';

export default function qrRows(value) {
  const qr = qrcode(0, 'M');
  qr.addData(String(value || ''));
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (__, c) => (qr.isDark(r, c) ? '1' : '0')).join(''));
}
