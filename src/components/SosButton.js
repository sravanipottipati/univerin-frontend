// SOS for delivery partners (sir, 18 Dec 2026). It calls at once, and UNIVERIN sees the
// partner's live place on the admin Alerts page until the partner says "I am safe".
import React, { useEffect, useState } from 'react';
import { Linking, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import Alert from './AppAlert';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';
import BottomSpace from './BottomSpace';

// Used until the server has sent the numbers once; they can be changed in Railway (SOS_NUMBERS).
const NUMBERS = ['7095124427', '9000869619'];
const KEY = 'dp_sos_numbers';

export default function SosButton({ active, numbers, onChange }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(NUMBERS);
  // Kept on the phone, so SOS has the right numbers without internet too.
  const fresh = numbers?.length ? numbers.join() : '';
  useEffect(() => {
    if (fresh) { setSaved(fresh.split(',')); AsyncStorage.setItem(KEY, fresh).catch(() => {}); return; }
    AsyncStorage.getItem(KEY).then((v) => { if (v) setSaved(v.split(',')); }).catch(() => {});
  }, [fresh]);

  const start = async (number) => {
    // The call comes first; nothing else may delay it.
    Linking.openURL(`tel:+91${number}`).catch(() => Alert.alert(t('sos.title'), t('sos.callFailed', { number })));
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
          {saved.map((number, i) => (
            <TouchableOpacity key={number} style={i ? s.second : s.red} onPress={() => start(number)} accessibilityRole="button">
              <Ionicons name="call" size={20} color={i ? colors.danger600 : '#fff'} />
              <Text style={i ? s.secondText : s.redText}>{t(i ? 'sos.callSecond' : 'sos.callFirst')} · {number}</Text>
            </TouchableOpacity>
          ))}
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
  btn: { minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.danger600, alignItems: 'center', justifyContent: 'center' },
  btnOn: { backgroundColor: colors.danger600 },
  btnText: { fontSize: 13, fontWeight: '900', color: colors.danger600 },
  white: { color: '#fff' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  title: { fontSize: 19, fontWeight: '800', color: colors.danger600 },
  text: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginTop: 4 },
  red: { ...row, backgroundColor: colors.danger600 },
  redText: { flexShrink: 1, fontSize: 17, fontWeight: '800', color: '#fff', textAlign: 'center' },
  second: { ...row, borderWidth: 1, borderColor: colors.danger600 },
  secondText: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.danger600, textAlign: 'center' },
  safe: { ...row, backgroundColor: colors.success50 },
  safeText: { flexShrink: 1, fontSize: 16, fontWeight: '800', color: colors.success700, textAlign: 'center' },
  close: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  closeText: { fontSize: 15, fontWeight: '700', color: colors.ink2 },
});
