// QR code drawn with plain Views (no native module), so it works in the
// installed app version. Used for dine-in coupon redemption.
import React, { useMemo } from 'react';
import { View } from 'react-native';
import qrcode from 'qrcode-generator';

export default function QRCode({ value, size = 220, color = '#111827', background = '#fff' }) {
  const matrix = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(String(value || ''));
    qr.make();
    const n = qr.getModuleCount();
    const rows = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) row.push(qr.isDark(r, c));
      rows.push(row);
    }
    return rows;
  }, [value]);
  const quiet = 4;
  const cell = size / (matrix.length + quiet * 2);
  return (
    <View style={{ width: size, height: size, backgroundColor: background, padding: cell * quiet }}>
      {matrix.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {row.map((dark, c) => (
            <View key={c} style={{ width: cell, height: cell, backgroundColor: dark ? color : background }} />
          ))}
        </View>
      ))}
    </View>
  );
}
