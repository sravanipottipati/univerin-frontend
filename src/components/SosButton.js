// SOS for delivery partners (sir, 18 Dec 2026). It calls at once, and UNIVERIN sees the
// partner's live place on the admin Alerts page until the partner says "I am safe".
import React, { useState } from 'react';
import { Alert, Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';
import BottomSpace from './BottomSpace';

const EMERGENCY = '112';                // India's emergency number
const SUPPORT = '+919010056936';

export default function SosButton({ active, onChange }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  const start = async (number) => {
    // The call comes first; nothing else may delay it.
    Linking.openURL(`tel:${number}`).catch(() => Alert.alert(t('sos.title'), t('sos.callFailed', { number })));
    setOpen(false);
    let place = {};
    try {
      const p = await Location.getLastKnownPositionAsync();
      if (p) place = { latitude: p.coords.latitude, longitude: p.coords.longitude };
    } catch { /* the server uses the last place it knows */ }
    try { await client.post('/dp/sos/', { on: true, ...place }); onChange?.(true); } catch { Alert.alert(t('sos.title'), t('sos.notSent')); }
  };
  const safe = async () => {
    try { await client.post('/dp/sos/', { on: false }); onChange?.(false); setOpen(false); } catch { Alert.alert(t('sos.title'), t('help.failed')); }
  };

  return (
    <>
      <TouchableOpacity style={[s.btn, active && s.btnOn]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('sos.title')}>
        <Text style={[s.btnText, active && s.white]} maxFontSizeMultiplier={1.1}>SOS</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={() => setOpen(false)} accessibilityLabel={t('help.close')} />
        <View style={s.sheet}>
          <Text style={s.title}>{t(active ? 'sos.on' : 'sos.ask')}</Text>
          <Text style={s.text}>{t(active ? 'sos.onMsg' : 'sos.msg')}</Text>
          <TouchableOpacity style={s.red} onPress={() => start(EMERGENCY)}><Ionicons name="call" size={20} color="#fff" /><Text style={s.redText}>{t('sos.call112')}</Text></TouchableOpacity>
          <TouchableOpacity style={s.support} onPress={() => start(SUPPORT)}><Ionicons name="call-outline" size={20} color={colors.danger600} /><Text style={s.supportText}>{t('sos.callSupport')}</Text></TouchableOpacity>
          {active && <TouchableOpacity style={s.safe} onPress={safe}><Ionicons name="checkmark-circle" size={20} color={colors.success700} /><Text style={s.safeText}>{t('sos.safe')}</Text></TouchableOpacity>}
          <TouchableOpacity style={s.close} onPress={() => setOpen(false)}><Text style={s.closeText}>{t('help.close')}</Text></TouchableOpacity>
          <BottomSpace have={8} />
        </View>
      </Modal>
    </>
  );
}

const row = { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54, paddingHorizontal: 12, borderRadius: radius.md, marginTop: 10 };
const s = StyleSheet.create({
  btn: { minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.danger600, alignItems: 'center', justifyContent: 'center' },
  btnOn: { backgroundColor: colors.danger600 },
  btnText: { fontSize: 13, fontWeight: '900', color: colors.danger600 },
  white: { color: '#fff' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  title: { fontSize: 19, fontWeight: '800', color: colors.danger600 },
  text: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginTop: 4 },
  red: { ...row, backgroundColor: colors.danger600 },
  redText: { flexShrink: 1, fontSize: 17, fontWeight: '800', color: '#fff', textAlign: 'center' },
  support: { ...row, borderWidth: 1, borderColor: colors.danger600 },
  supportText: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.danger600, textAlign: 'center' },
  safe: { ...row, backgroundColor: colors.success50 },
  safeText: { flexShrink: 1, fontSize: 16, fontWeight: '800', color: colors.success700, textAlign: 'center' },
  close: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  closeText: { fontSize: 15, fontWeight: '700', color: colors.ink2 },
});
