// Take over another rider's order (founder, 24 Dec 2026): type the 6-digit code shown on their phone.
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import ScreenHeader from '../../components/ScreenHeader';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';

export default function DPTakeOverScreen({ navigation }) {
  const { t } = useLanguage();
  const [code, setCode] = useState('');
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const look = async () => {
    setBusy(true); setError(''); setFound(null);
    try { setFound((await client.get('/dp/transfer/', { params: { code } })).data); }
    catch (e) { setError(e.response?.data?.error || t('handover.failed')); }
    finally { setBusy(false); }
  };
  const take = async () => {
    setBusy(true); setError('');
    try {
      const r = await client.post('/dp/transfer/', { code });
      navigation.reset({ index: 1, routes: [{ name: 'DPHome' }, { name: 'DPActiveOrder', params: { orderId: r.data.order_id } }] });
    } catch (e) { setError(e.response?.data?.error || t('handover.failed')); setBusy(false); }
  };

  return (
    <View style={s.page}>
      <ScreenHeader title={t('takeover.title')} onBack={() => navigation.goBack()} />
      <View style={s.body}>
        <Text style={s.text}>{t('takeover.how')}</Text>
        <TextInput style={s.input} value={code} onChangeText={(v) => { setCode(v.replace(/\D/g, '').slice(0, 6)); setFound(null); }}
          keyboardType="number-pad" maxLength={6} placeholder="000000" placeholderTextColor={colors.disabled}
          accessibilityLabel={t('takeover.codeLabel')} autoFocus />
        {!found && (
          <TouchableOpacity style={[s.main, code.length !== 6 && { opacity: 0.5 }]} disabled={code.length !== 6 || busy} onPress={look} accessibilityRole="button">
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.mainText}>{t('takeover.check')}</Text>}
          </TouchableOpacity>
        )}
        {!!error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
        {found && (
          <View style={s.card}>
            <Text style={s.cardTitle}>#{found.order} · {found.shop}</Text>
            <Text style={s.meta}>{t('takeover.from', { name: found.from, reason: found.reason })}</Text>
            <Text style={s.meta}>{t(found.picked_up ? 'takeover.withFood' : 'takeover.notPicked')}</Text>
            {found.collect ? (
              <View style={s.cash}><Ionicons name="cash-outline" size={18} color={colors.warning700} /><Text style={s.cashText}>{t('dpoffer.collectCash', { amount: `₹${Math.round(Number(found.collect))}` })}</Text></View>
            ) : <Text style={[s.meta, { color: colors.success700 }]}>{t('dpoffer.paidOnline')}</Text>}
            <TouchableOpacity style={s.main} disabled={busy} onPress={take} accessibilityRole="button">
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.mainText}>{t('takeover.take')}</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  body: { padding: 16 },
  text: { fontSize: 15, lineHeight: 22, color: colors.ink2, marginBottom: 14 },
  input: { fontSize: 34, fontWeight: '800', letterSpacing: 10, textAlign: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, color: colors.ink },
  main: { marginTop: 14, paddingVertical: 15, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center' },
  mainText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  error: { marginTop: 12, fontSize: 14, color: colors.danger600, textAlign: 'center' },
  card: { marginTop: 16, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface, gap: 6, ...lift },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 14, lineHeight: 20, color: colors.ink2 },
  cash: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.warning50 },
  cashText: { fontSize: 14, fontWeight: '700', color: colors.warning700, flexShrink: 1 },
});
