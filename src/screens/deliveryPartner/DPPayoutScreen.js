// Where my earnings are paid: UPI ID or bank account (12 Dec 2026).
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';
import { Button } from '../../components/ui';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import BottomSpace from '../../components/BottomSpace';

export default function DPPayoutScreen({ navigation }) {
  const { t } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState(null);
  const [method, setMethod] = useState('upi');
  const [upi, setUpi] = useState('');
  const [name, setName] = useState('');
  const [acc, setAcc] = useState('');
  const [acc2, setAcc2] = useState('');
  const [ifsc, setIfsc] = useState('');

  useEffect(() => {
    client.get('/dp/payout/').then((r) => { setCurrent(r.data.payout); if (r.data.payout?.method) setMethod(r.data.payout.method); })
      .catch(() => {}).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const body = method === 'upi' ? { method, upi_id: upi.trim() }
        : { method, bank_account_name: name, bank_account_number: acc, confirm_account_number: acc2, bank_ifsc: ifsc };
      const r = await client.put('/dp/payout/', body);
      setCurrent(r.data.payout); setUpi(''); setAcc(''); setAcc2('');
      Alert.alert(t('dppay.saved'), t('dppay.savedMsg'), [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert(t('dpavail.error'), e.response?.data?.error || t('dpavail.saveFailed'));
    } finally { setSaving(false); }
  };

  if (loading) return <View style={[s.container, { justifyContent: 'center' }]}><ActivityIndicator color="#1669ef" /></View>;
  const chip = (key, label) => (
    <TouchableOpacity style={[s.chip, method === key && s.chipOn]} onPress={() => setMethod(key)}>
      <Text style={[s.chipText, method === key && s.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={s.container}>
    <ScreenHeader title={t('dppay.title')} onBack={() => navigation.goBack()} />
    <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} contentContainerStyle={{ padding: 16, paddingBottom: 40 + kb.bottomPad }} keyboardShouldPersistTaps="handled">
      <Text style={s.sub}>{t('dppay.sub')}</Text>

      <View style={s.currentBox}>
        <Text style={s.currentLabel}>{t('dppay.current')}</Text>
        <Text style={s.currentValue}>{!current?.method ? t('dppay.none')
          : current.method === 'upi' ? `UPI · ${current.upi_id}` : `${current.bank_account_name} · ${current.bank_account_number} · ${current.bank_ifsc}`}</Text>
      </View>

      <View style={s.card}>
      <Text style={[s.label, { marginTop: 0 }]}>{t('dppay.change')}</Text>
      <View style={s.row}>{chip('upi', 'UPI')}{chip('bank', t('dppay.bank'))}</View>
      {method === 'upi' ? (
        <>
          <Text style={s.label}>{t('dppay.upiId')}</Text>
          <TextInput style={s.input} value={upi} onChangeText={setUpi} placeholder="9876543210@ybl" autoCapitalize="none" autoCorrect={false} />
        </>
      ) : (
        <>
          <Text style={s.label}>{t('dppay.holder')}</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} />
          <Text style={s.label}>{t('dppay.account')}</Text>
          <TextInput style={s.input} value={acc} onChangeText={(x) => setAcc(x.replace(/[^0-9]/g, ''))} keyboardType="number-pad" secureTextEntry />
          <Text style={s.label}>{t('dppay.account2')}</Text>
          <TextInput style={s.input} value={acc2} onChangeText={(x) => setAcc2(x.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
          <Text style={s.label}>IFSC</Text>
          <TextInput style={s.input} value={ifsc} onChangeText={(x) => setIfsc(x.toUpperCase())} placeholder="SBIN0001234" autoCapitalize="characters" maxLength={11} />
        </>
      )}
      </View>
      <Text style={s.hint}>{t('dppay.safety')}</Text>
      <Button onPress={save} loading={saving} disabled={saving} style={{ marginTop: 16 }}>{t('dpavail.save')}</Button>
      <BottomSpace have={40} />
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  sub: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  currentBox: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, marginTop: 12, borderWidth: 1, borderColor: colors.line },
  currentLabel: { fontSize: 12, color: colors.muted },
  currentValue: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 4 },
  card: { marginTop: 12, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14 },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 14, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 18, height: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.deep, borderColor: colors.deep },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink2 },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, paddingHorizontal: 12, height: 48, fontSize: 15, color: colors.ink },
  hint: { fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: 10 },
});
