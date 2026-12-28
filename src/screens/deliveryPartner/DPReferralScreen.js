// Invite riders (founder's Rewards Guide, 28 Dec 2026): ₹200 when your rider completes 20 deliveries,
// another ₹300 at 50. Share your code; a new rider enters a code here in their first 14 days.
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Share, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import ScreenHeader from '../../components/ScreenHeader';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';

const PLAY = 'https://play.google.com/store/apps/details?id=com.univerin.app';
const rupees = (v) => `₹${Number(v || 0).toFixed(0)}`;

export default function DPReferralScreen({ navigation }) {
  const { t } = useLanguage();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const load = useCallback(() => client.get('/dp/referral/').then((r) => setD(r.data)).catch(() => setD({ enabled: false })), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const share = () => {
    const steps = (d.plan || []).map((x) => t('ref.step', { amount: rupees(x.amount), n: x.at })).join(', ');
    Share.share({ message: t('ref.shareText', { code: d.code, steps, link: PLAY }) }).catch(() => {});
  };
  const apply = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      const r = await client.post('/dp/referral/apply/', { code: code.trim() });
      Alert.alert(t('ref.appliedTitle'), r.data.deposit_plan ? t('dep.codeOk') : t('ref.appliedBody', { name: r.data.referrer }));
      setCode(''); load();
    } catch (e) { Alert.alert(t('common.error'), e.response?.data?.error || t('ref.failed')); }
    finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg || '#F6F8FC' }}>
      <ScreenHeader title={t('ref.title')} onBack={() => navigation.goBack()} />
      {!d ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.brand600} /> : !d.enabled ? (
        <Text style={s.empty}>{t('ref.soon')}</Text>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
          <View style={s.hero}>
            <Text style={s.heroBig}>{t('ref.earnUpTo', { amount: rupees(d.max) })}</Text>
            <Text style={s.heroSub}>{t('ref.perRider')}</Text>
            {(d.plan || []).map((x) => (
              <View key={x.at} style={s.stepRow}><Ionicons name="checkmark-circle" size={18} color="#fff" />
                <Text style={s.stepText}>{t('ref.step', { amount: rupees(x.amount), n: x.at })}</Text></View>))}
          </View>

          <View style={s.card}>
            <Text style={s.label}>{t('ref.yourCode')}</Text>
            <Text style={s.code} selectable>{d.code}</Text>
            <TouchableOpacity style={s.wa} onPress={share} accessibilityRole="button">
              <Ionicons name="logo-whatsapp" size={20} color="#fff" /><Text style={s.waText}>{t('ref.share')}</Text>
            </TouchableOpacity>
            <Text style={s.hint}>{t('ref.how')}</Text>
          </View>

          {d.can_enter_code && (
            <View style={s.card}>
              <Text style={s.label}>{t('ref.haveCode')}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <TextInput style={s.input} value={code} onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                  placeholder="AB12CD" placeholderTextColor="#9CA3AF" autoCapitalize="characters" />
                <TouchableOpacity style={[s.btn, !code && { opacity: 0.5 }]} disabled={!code || busy} onPress={apply}>
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>{t('ref.apply')}</Text>}
                </TouchableOpacity>
              </View>
              <Text style={s.hint}>{t('ref.enterHint')}</Text>
            </View>
          )}

          <View style={s.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={s.label}>{t('ref.yourRiders')}</Text><Text style={s.earned}>{t('ref.earned', { amount: rupees(d.earned) })}</Text>
            </View>
            {!d.riders?.length ? <Text style={s.hint}>{t('ref.none')}</Text> : d.riders.map((r, i) => {
              const last = r.plan[r.plan.length - 1]?.at || 1;
              return (
                <View key={i} style={s.rider}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={s.riderName}>{r.name}</Text>
                    <Text style={[s.riderState, r.status === 'done' && { color: colors.success700 }]}>
                      {r.status === 'done' ? t('ref.allPaid') : t('ref.progress', { done: Math.min(r.done, last), n: last })}</Text>
                  </View>
                  <View style={s.bar}><View style={[s.barFill, { width: `${Math.min(100, (r.done / last) * 100)}%` }]} /></View>
                  {Number(r.earned) > 0 && <Text style={s.hint}>{t('ref.youGot', { amount: rupees(r.earned) })}</Text>}
                </View>
              );
            })}
          </View>
          <Text style={s.fine}>{t('ref.fine')}</Text>
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  empty: { textAlign: 'center', marginTop: 40, color: '#5B6785', paddingHorizontal: 24 },
  hero: { backgroundColor: '#15803D', borderRadius: radius.lg, padding: 18, gap: 6 },
  heroBig: { color: '#fff', fontSize: 24, fontWeight: '800' },
  heroSub: { color: '#DCFCE7', fontSize: 14, marginBottom: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepText: { color: '#fff', fontWeight: '700', flexShrink: 1 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16 },
  label: { fontSize: 15, fontWeight: '800', color: '#0B1F4D' },
  code: { fontSize: 32, fontWeight: '800', letterSpacing: 6, color: colors.brand600, marginVertical: 8, textAlign: 'center' },
  wa: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#16A34A', borderRadius: radius.md, minHeight: 48 },
  waText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  hint: { fontSize: 12.5, color: '#5B6785', marginTop: 8 },
  input: { flex: 1, borderWidth: 1.5, borderColor: '#E3E9F6', borderRadius: radius.md, paddingHorizontal: 12, minHeight: 46, fontSize: 18, letterSpacing: 3, color: '#0B1F4D' },
  btn: { backgroundColor: colors.brand600, borderRadius: radius.md, paddingHorizontal: 18, justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '800' },
  earned: { fontWeight: '800', color: colors.success700 },
  rider: { marginTop: 12 },
  riderName: { fontWeight: '700', color: '#0B1F4D' },
  riderState: { fontSize: 13, color: '#5B6785', fontWeight: '700' },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#E5E7EB', marginTop: 6, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: '#16A34A' },
  fine: { fontSize: 12, color: '#5B6785', textAlign: 'center', paddingHorizontal: 10 },
});
