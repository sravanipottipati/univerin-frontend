// Pickup check (sir, 17 Dec 2026): the partner scans the QR on the packet, or types
// the 4-digit code, before the order becomes "picked up". A wrong packet is refused.
import React, { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import BottomSpace from '../../components/BottomSpace';
import ScreenHeader from '../../components/ScreenHeader';
import { Button } from '../../components/ui';
import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';

let Cam = null;
try { Cam = require('expo-camera'); } catch (e) { Cam = null; }

export default function DPPickupScreen({ route, navigation }) {
  const { t } = useLanguage();
  const { orderId, number, codeNeeded = true } = route.params;   // the restaurant chooses (31 Dec 2026)
  const [camera, setCamera] = useState(null);     // null = asking, true / false
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);   // { title, text }
  const sending = useRef(false);

  const askCamera = async () => {
    try {
      const p = await Cam.Camera.requestCameraPermissionsAsync();
      setCamera(!!p.granted);
    } catch (e) { setCamera(false); }
  };
  useEffect(() => { askCamera(); }, []);

  const send = async (body) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await client.post(`/dp/orders/${orderId}/status/`, { dp_status: 'picked_up', ...body });
      navigation.goBack();   // the order screen loads the next step
    } catch (e) {
      const d = e.response?.data || {};
      const kind = d.pickup_error;
      sending.current = false;
      setProblem({
        title: t(kind === 'wrong_order' ? 'pick.wrongOrder' : 'pick.notDone'),
        text: kind === 'wrong_order' ? t('pick.wrongOrderMsg', { packet: d.packet, mine: number })
          : kind === 'wrong_code' ? t('pick.wrongCode') : kind === 'too_many' ? t('pick.tooMany') : d.error || t('dpact.updateFailed'),
      });
    } finally { setBusy(false); }
  };

  const noCode = () => Alert.alert(t('pick.noCodeTitle'), t('pick.noCodeMsg', { mine: number }), [
    { text: t('pick.back'), style: 'cancel' },
    { text: t('pick.noCodeYes'), onPress: () => send({ no_pickup_code: true }) },
  ]);

  const CameraView = Cam?.CameraView;
  return (
    <View style={s.container}>
      <ScreenHeader title={t('pick.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={s.mine}>{t('pick.yourOrder')}</Text>
        <Text style={s.number}>#{number}</Text>

        {problem ? (
          <View style={s.bad} accessibilityRole="alert">
            <Ionicons name="close-circle" size={44} color={colors.danger600} />
            <Text style={s.badTitle}>{problem.title}</Text>
            <Text style={s.badText}>{problem.text}</Text>
            <Button onPress={() => { setProblem(null); setCode(''); }} style={s.full}>{t('pick.again')}</Button>
          </View>
        ) : (
          <>
            {camera && CameraView ? (
              <View style={s.cameraBox}>
                <CameraView style={s.fill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={busy ? undefined : ({ data }) => data && send({ pickup_code: data })} />
                {busy && <View style={s.wait}><ActivityIndicator size="large" color="#fff" /></View>}
              </View>
            ) : camera === false ? (
              <TouchableOpacity style={s.noCam} onPress={askCamera} accessibilityRole="button">
                <Ionicons name="camera-outline" size={28} color={colors.brand700} />
                <Text style={s.noCamText}>{t('pick.allowCamera')}</Text>
              </TouchableOpacity>
            ) : <View style={s.cameraBox} />}
            <Text style={s.hint}>{t('pick.scanHint')}</Text>

            <Text style={s.label}>{t('pick.orType')}</Text>
            <View style={s.row}>
              <TextInput style={s.input} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad" placeholder="0000" placeholderTextColor={colors.muted} accessibilityLabel={t('pick.code')} />
              <Button onPress={() => send({ pickup_code: code })} disabled={busy || code.length !== 4} style={s.confirm}>{t('pick.confirm')}</Button>
            </View>
            {/* Founder, 31 Dec 2026: the code is optional unless the restaurant asks for it. */}
            {codeNeeded ? <Text style={s.hint}>{t('pick.askShop')}</Text> : (
              <Button onPress={() => send({ no_pickup_code: true })} disabled={busy} variant="secondary" style={[s.full, { marginTop: 16 }]}>
                {t('pick.withoutCode')}
              </Button>
            )}
          </>
        )}
        <BottomSpace have={24} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  body: { padding: 16, paddingBottom: 24 },
  fill: { flex: 1 },
  full: { alignSelf: 'stretch', marginTop: 16 },
  mine: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  number: { fontSize: 30, fontWeight: '800', color: colors.ink, textAlign: 'center', marginBottom: 12 },
  cameraBox: { height: 300, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  wait: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  noCam: { minHeight: 120, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16 },
  noCamText: { fontSize: 15, fontWeight: '600', color: colors.brand700, textAlign: 'center' },
  hint: { fontSize: 14, color: colors.ink2, textAlign: 'center', marginTop: 10 },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink, marginTop: 20, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: { flex: 1, height: 52, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.surface, fontSize: 24, fontWeight: '700', letterSpacing: 8, textAlign: 'center', color: colors.ink },
  confirm: { flex: 1 },
  skip: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  skipText: { fontSize: 14, fontWeight: '600', color: colors.muted, textDecorationLine: 'underline' },
  bad: { backgroundColor: colors.danger50, borderRadius: radius.lg, padding: 20, alignItems: 'center' },
  badTitle: { fontSize: 20, fontWeight: '800', color: colors.danger600, marginTop: 8 },
  badText: { fontSize: 15, lineHeight: 21, color: colors.ink, textAlign: 'center', marginTop: 6 },
});
