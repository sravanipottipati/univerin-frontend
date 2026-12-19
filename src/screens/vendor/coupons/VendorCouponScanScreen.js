// Scan or type a buyer's coupon, enter the bill, see the discount, confirm.
// The server checks everything and records the use once (founder's addendum A).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import Alert from '../../../components/AppAlert';
import { Text, TextInput } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { radius } from '../../../theme';
import { Button } from '../../../components/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import BottomSpace from '../../../components/BottomSpace';

// Loaded only here, so a phone without the camera module can still type codes.
let Cam = null;
try { Cam = require('expo-camera'); } catch (e) { Cam = null; }

const newRequestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export default function VendorCouponScanScreen({ navigation }) {
  const { t } = useLanguage();
  const [scanning, setScanning] = useState(false);
  const [permission, setPermission] = useState(null);
  const [code, setCode] = useState('');
  const [bill, setBill] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState([]);
  const requestId = useRef(newRequestId());
  const lastScan = useRef('');

  const loadRecent = useCallback(() => client.get('/offers/seller/redemptions/').then((r) => setRecent(r.data.redemptions.slice(0, 10))).catch(() => {}), []);
  useEffect(() => { loadRecent(); }, [loadRecent]);

  const startScan = async () => {
    if (!Cam?.Camera?.requestCameraPermissionsAsync) { Alert.alert(t('vcoup.noCamera'), t('vcoup.typeInstead')); return; }
    const p = await Cam.Camera.requestCameraPermissionsAsync();
    setPermission(p.granted);
    if (p.granted) { lastScan.current = ''; setScanning(true); }
    else Alert.alert(t('vcoup.cameraDenied'), t('vcoup.typeInstead'));
  };

  const onScanned = ({ data }) => {
    if (!data || data === lastScan.current) return;
    lastScan.current = data;
    setScanning(false);
    setCode(data);
    setResult(null);
    requestId.current = newRequestId();
  };

  const verify = async () => {
    setBusy(true); setResult(null);
    try {
      const r = await client.post('/offers/seller/verify/', { code, bill_amount: bill });
      setResult(r.data);
    } catch (e) {
      setResult({ ok: false, error: e.response?.data?.error || t('vcoup.failed') });
    } finally { setBusy(false); }
  };

  const redeem = async () => {
    setBusy(true);
    try {
      const r = await client.post('/offers/seller/redeem/', { code, bill_amount: bill, request_id: requestId.current });
      const red = r.data.redemption;
      Alert.alert(t('vcoup.applied'), t('vcoup.appliedMsg', { discount: Math.round(Number(red.discount)), pay: Number(red.to_pay).toFixed(2) }));
      setCode(''); setBill(''); setResult(null); requestId.current = newRequestId();
      loadRecent();
    } catch (e) {
      setResult({ ok: false, error: e.response?.data?.error || t('vcoup.failed') });
    } finally { setBusy(false); }
  };

  const undo = (r) => {
    const run = (reason) => client.post(`/offers/seller/redemptions/${r.id}/reverse/`, { reason }).then(loadRecent)
      .catch((e) => Alert.alert(t('vcoup.error'), e.response?.data?.error || t('vcoup.failed')));
    Alert.alert(t('vcoup.undoTitle'), t('vcoup.undoMsg'), [
      { text: t('vcoup.reasonWrongBill'), onPress: () => run('Wrong bill amount entered') },
      { text: t('vcoup.reasonMistake'), onPress: () => run('Scanned by mistake') },
      { text: t('vcoup.cancel'), style: 'cancel' },
    ]);
  };

  const CameraView = Cam?.CameraView;
  return (
    <View style={s.container}>
      <ScreenHeader title={t('vcoup.scan')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {scanning && CameraView ? (
          <View style={s.cameraBox}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
            <TouchableOpacity style={s.closeCam} onPress={() => setScanning(false)}><Ionicons name="close" size={22} color="#fff" /></TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={s.scanBtn} onPress={startScan}>
            <Ionicons name="scan-outline" size={28} color="#1669ef" />
            <Text style={s.scanText}>{t('vcoup.tapToScan')}</Text>
          </TouchableOpacity>
        )}

        <Text style={s.label}>{t('vcoup.orTypeCode')}</Text>
        <TextInput style={s.input} value={code.startsWith('UNIVERIN:CPN:') ? t('vcoup.qrScanned') : code}
          onChangeText={(x) => { setCode(x.toUpperCase()); setResult(null); requestId.current = newRequestId(); }}
          placeholder="ABCD2345" autoCapitalize="characters" editable={!code.startsWith('UNIVERIN:CPN:')} />
        {code.startsWith('UNIVERIN:CPN:') && <TouchableOpacity onPress={() => { setCode(''); setResult(null); }}><Text style={s.link}>{t('vcoup.clear')}</Text></TouchableOpacity>}

        <Text style={s.label}>{t('vcoup.billAmount')}</Text>
        <TextInput style={s.input} value={bill} onChangeText={(x) => { setBill(x.replace(/[^0-9.]/g, '')); setResult(null); }} keyboardType="numeric" placeholder="₹" />

        <Button onPress={verify} loading={busy && !result} disabled={busy || !code || !bill} style={{ marginTop: 16 }}>{t('vcoup.check')}</Button>

        {result && (result.ok ? (
          <View style={[s.result, s.ok]}>
            <Text style={s.okTitle}>✓ {result.coupon}</Text>
            <Text style={s.okLine}>{result.headline}</Text>
            <Text style={s.okLine}>{t('vcoup.customer')}: {result.customer}</Text>
            <View style={s.sum}><Text>{t('vcoup.billAmount')}</Text><Text>₹{Number(result.bill).toFixed(2)}</Text></View>
            <View style={s.sum}><Text style={{ color: '#15803D' }}>{t('vcoup.discount')}</Text><Text style={{ color: '#15803D' }}>− ₹{Number(result.discount).toFixed(2)}</Text></View>
            <View style={s.sum}><Text style={[s.payText, { flexShrink: 1 }]}>{t('vcoup.toPay')}</Text><Text style={s.payText}>₹{Number(result.to_pay).toFixed(2)}</Text></View>
            <Button onPress={redeem} loading={busy} disabled={busy} style={{ marginTop: 12 }}>{t('vcoup.confirmApply')}</Button>
          </View>
        ) : (
          <View style={[s.result, s.bad]}><Text style={s.badText}>✕ {result.error}</Text></View>
        ))}

        <Text style={[s.label, { marginTop: 28 }]}>{t('vcoup.recent')}</Text>
        {recent.length === 0 ? <Text style={s.hint}>{t('vcoup.noRecent')}</Text> : recent.map((r) => (
          <View key={r.id} style={s.recent}>
            <View style={{ flex: 1 }}>
              <Text style={s.recentTitle}>{r.customer} · {r.coupon}</Text>
              <Text style={s.hint}>₹{Math.round(Number(r.bill))} − ₹{Math.round(Number(r.discount))} · {new Date(r.redeemed_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{r.reversed ? ` · ${t('vcoup.undone')}` : ''}</Text>
            </View>
            {r.can_reverse && <TouchableOpacity onPress={() => undo(r)}><Text style={[s.link, { color: '#B91C1C' }]}>{t('vcoup.undo')}</Text></TouchableOpacity>}
          </View>
        ))}
        <BottomSpace have={40} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  cameraBox: { height: 300, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  closeCam: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 6 },
  scanBtn: { height: 140, borderRadius: radius.lg, borderWidth: 2, borderColor: '#BFDBFE', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#EAF1FE' },
  scanText: { fontSize: 15, fontWeight: '700', color: '#1669ef' },
  label: { fontSize: 13, fontWeight: '600', color: '#42506F', marginTop: 16, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#0B1F4D' },
  link: { color: '#1669ef', fontWeight: '600', marginTop: 6 },
  result: { marginTop: 16, borderRadius: radius.md, padding: 14 },
  ok: { backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0' },
  okTitle: { fontSize: 16, fontWeight: '700', color: '#15803D' },
  okLine: { fontSize: 13, color: '#42506F', marginTop: 4 },
  sum: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  payText: { fontSize: 17, fontWeight: '800', color: '#0B1F4D' },
  bad: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  badText: { color: '#B91C1C', fontWeight: '700' },
  hint: { fontSize: 12, color: '#5B6785' },
  recent: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2F9', gap: 8 },
  recentTitle: { fontSize: 14, fontWeight: '600', color: '#0B1F4D' },
});
