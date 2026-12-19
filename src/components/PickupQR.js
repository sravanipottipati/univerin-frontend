// Restaurant side of the pickup check (sir, 17 Dec 2026): shows the order's QR and
// 4-digit code, for shops without a printer. The delivery partner scans or types it.
import React from 'react';
import { Modal, View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import QRCode from './QRCode';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';
import { shortOrderNo } from '../utils/orderNo';

export default function PickupQR({ order, visible, onClose }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  if (!order?.pickup_qr) return null;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} accessibilityLabel={t('pick.close')} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <Text style={s.number}>#{shortOrderNo(order)}</Text>
        <Text style={s.hint}>{t('pick.sellerHint')}</Text>
        <QRCode value={order.pickup_qr} size={230} />
        <Text style={s.codeLabel}>{t('pick.code')}</Text>
        <Text style={s.code}>{order.pickup_code}</Text>
        <TouchableOpacity style={s.close} onPress={onClose} accessibilityRole="button"><Text style={s.closeText}>{t('pick.close')}</Text></TouchableOpacity>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, padding: 16, alignItems: 'center', width: '100%', maxWidth: 560, alignSelf: 'center' },
  number: { fontSize: 26, fontWeight: '800', color: colors.ink },
  hint: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 4, marginBottom: 8 },
  codeLabel: { fontSize: 13, color: colors.muted, marginTop: 4 },
  code: { fontSize: 34, fontWeight: '800', letterSpacing: 8, color: colors.ink },
  close: { minHeight: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginTop: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong },
  closeText: { fontSize: 15, fontWeight: '600', color: colors.ink2 },
});
