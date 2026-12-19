// Change the login number (founder, 15 Dec 2026): OTP on both numbers, or admin approval when the old SIM is lost.
import React, { useCallback, useEffect, useState } from 'react';
import { View, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import BottomSpace from '../../components/BottomSpace';

const digits = (x) => x.replace(/\D/g, '');

export default function VendorLoginNumberScreen({ navigation }) {
  const { t } = useLanguage();
  const { user, setUser } = useAuth();
  const kb = useKeyboardAwareScroll();
  const [info, setInfo] = useState(null);      // { phone_number, last }
  const [failed, setFailed] = useState(false);
  const [phone, setPhone] = useState('');
  const [lost, setLost] = useState(false);
  const [sent, setSent] = useState(null);      // { needs_old_otp, new_phone }
  const [newOtp, setNewOtp] = useState('');
  const [oldOtp, setOldOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    try { setInfo((await client.get('/users/login-number/')).data); } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (work) => {
    setBusy(true); setError('');
    try { await work(); } catch (e) { setError(e.response?.data?.error || t('loginNo.failed')); } finally { setBusy(false); }
  };

  const send = () => run(async () => {
    const res = await client.post('/users/login-number/', { new_phone: phone, old_lost: lost });
    setNewOtp(''); setOldOtp('');
    setSent(res.data);
  });

  const confirm = () => run(async () => {
    const { change } = (await client.put('/users/login-number/', { new_otp: newOtp, old_otp: oldOtp })).data;
    setSent(null); setPhone('');
    if (change.status === 'done') {
      const next = { ...user, phone_number: change.new_phone };
      await AsyncStorage.setItem('user', JSON.stringify(next)).catch(() => {});
      setUser(next);
      Alert.alert(t('loginNo.doneTitle'), t('loginNo.done', { phone: change.new_phone }), [{ text: t('prn.ok'), onPress: () => navigation.goBack() }]);
    } else await load();
  });

  const last = info?.last;
  const ready = newOtp.length === 6 && (!sent?.needs_old_otp || oldOtp.length === 6);

  return (
    <View style={s.page}>
      <ScreenHeader title={t('loginNo.title')} onBack={() => navigation.goBack()} />
      {failed ? (
        <View style={s.centre}><Text style={s.hint}>{t('loginNo.failed')}</Text><Button onPress={load} style={s.gap}>{t('loginNo.retry')}</Button></View>
      ) : !info ? <ActivityIndicator style={s.gap} color={colors.brand600} /> : (
        <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: 40 + kb.bottomPad }}>
          <View style={s.card}>
            <Text style={s.hint}>{t('loginNo.current')}</Text>
            <Text style={s.number}>{info.phone_number}</Text>
          </View>

          {last?.status === 'pending' && !sent && (
            <View style={[s.card, s.gap, s.waiting]}>
              <Text style={s.label}>{t('loginNo.waitingTitle')}</Text>
              <Text style={s.hint}>{t('loginNo.waiting', { phone: last.new_phone })}</Text>
            </View>
          )}
          {last?.status === 'rejected' && !sent && (
            <View style={[s.card, s.gap, s.rejected]}>
              <Text style={s.label}>{t('loginNo.rejected')}</Text>
              <Text style={s.hint}>{last.reason}</Text>
            </View>
          )}

          {!sent && last?.status !== 'pending' && (
            <View style={[s.card, s.gap]}>
              <Text style={s.label}>{t('loginNo.new')}</Text>
              <TextInput style={s.input} value={phone} onChangeText={(x) => setPhone(digits(x))} maxLength={10} keyboardType="number-pad"
                placeholder={t('loginNo.newPh')} placeholderTextColor={colors.muted} />
              <TouchableOpacity style={s.check} onPress={() => setLost(!lost)} accessibilityRole="checkbox" accessibilityState={{ checked: lost }}>
                <Ionicons name={lost ? 'checkbox' : 'square-outline'} size={24} color={lost ? colors.brand600 : colors.muted} />
                <View style={s.flex}>
                  <Text style={s.checkText}>{t('loginNo.lost')}</Text>
                  <Text style={s.hint}>{t(lost ? 'loginNo.lostHint' : 'loginNo.bothHint')}</Text>
                </View>
              </TouchableOpacity>
              {!!error && <Text style={s.error}>{error}</Text>}
              <Button onPress={send} disabled={phone.length !== 10} loading={busy} style={s.gap}>{t('loginNo.send')}</Button>
            </View>
          )}

          {sent && (
            <View style={[s.card, s.gap]}>
              <Text style={s.label}>{t('loginNo.otpFor', { phone: sent.new_phone })}</Text>
              <TextInput style={[s.input, s.otp]} value={newOtp} onChangeText={(x) => setNewOtp(digits(x))} maxLength={6} keyboardType="number-pad" />
              {sent.needs_old_otp && (
                <>
                  <Text style={[s.label, s.gap]}>{t('loginNo.otpFor', { phone: info.phone_number })}</Text>
                  <TextInput style={[s.input, s.otp]} value={oldOtp} onChangeText={(x) => setOldOtp(digits(x))} maxLength={6} keyboardType="number-pad" />
                </>
              )}
              {!!error && <Text style={s.error}>{error}</Text>}
              <Button onPress={confirm} disabled={!ready} loading={busy} style={s.gap}>{t('loginNo.confirm')}</Button>
              <TouchableOpacity style={s.link} onPress={() => { setSent(null); setError(''); }}><Text style={s.linkText}>{t('loginNo.back')}</Text></TouchableOpacity>
            </View>
          )}
          <BottomSpace have={40} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  centre: { padding: 24, alignItems: 'center' },
  flex: { flex: 1 },
  gap: { marginTop: 16 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 16 },
  waiting: { backgroundColor: colors.warning50, borderColor: '#FED7AA' },
  rejected: { backgroundColor: colors.danger50, borderColor: '#FECACA' },
  number: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 4 },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, lineHeight: 18, color: colors.ink2, marginTop: 4 },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, height: 52, paddingHorizontal: 14, fontSize: 17, color: colors.ink, marginTop: 8 },
  otp: { letterSpacing: 6, textAlign: 'center', fontSize: 22 },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 14, minHeight: 44 },
  checkText: { fontSize: 15, color: colors.ink },
  error: { fontSize: 13, color: colors.danger600, marginTop: 12 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  linkText: { fontSize: 14, fontWeight: '600', color: colors.ink2 },
});
