// Where my earnings are paid: UPI ID or bank account (12 Dec 2026).
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';

export default function DPPayoutScreen({ navigation }) {
  const { t } = useLanguage();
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
    <ScrollView style={s.container} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
        <Ionicons name="chevron-back" size={22} color="#1669ef" /><Text style={s.backText}>{t('dphelp.back')}</Text>
      </TouchableOpacity>
      <Text style={s.title}>{t('dppay.title')}</Text>
      <Text style={s.sub}>{t('dppay.sub')}</Text>

      <View style={s.currentBox}>
        <Text style={s.currentLabel}>{t('dppay.current')}</Text>
        <Text style={s.currentValue}>{!current?.method ? t('dppay.none')
          : current.method === 'upi' ? `UPI · ${current.upi_id}` : `${current.bank_account_name} · ${current.bank_account_number} · ${current.bank_ifsc}`}</Text>
      </View>

      <Text style={s.label}>{t('dppay.change')}</Text>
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
      <Text style={s.hint}>{t('dppay.safety')}</Text>
      <Button onPress={save} loading={saving} disabled={saving} style={{ marginTop: 16 }}>{t('dpavail.save')}</Button>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  back: { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 12 },
  backText: { fontSize: 16, color: '#1669ef', fontWeight: '600' },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  sub: { fontSize: 13, color: '#6B7280', marginTop: 4 },
  currentBox: { backgroundColor: '#F9FAFB', borderRadius: radius.md, padding: 12, marginTop: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  currentLabel: { fontSize: 12, color: '#6B7280' },
  currentValue: { fontSize: 15, fontWeight: '600', color: '#111827', marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 16, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  chipOn: { backgroundColor: '#1669ef', borderColor: '#1669ef' },
  chipText: { fontSize: 14, fontWeight: '600', color: '#4B5563' },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111827' },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 12 },
});
