// Refundable security deposit, Phase 1 (founder's document v2.0, sections 3.2, 3.3 and 9).
// The app only opens Razorpay; the server decides the payment is done.
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import ScreenHeader from '../../components/ScreenHeader';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import { buildRazorpayHtml } from '../buyer/checkout/razorpayHtml';
import { openStatement } from '../../utils/statement';

const rupees = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const when = (v) => new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function DPDepositScreen({ navigation }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pay, setPay] = useState(null);           // Razorpay details while the payment window is open
  const [refreshing, setRefreshing] = useState(false);
  const [code, setCode] = useState('');            // founder's code: free month, then parts
  const [codeBusy, setCodeBusy] = useState(false);
  const poll = useRef(null);

  const load = useCallback(async () => {
    try { setD((await client.get('/dp/deposit/')).data); } catch { /* keep what is shown */ }
    finally { setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); return () => clearInterval(poll.current); }, [load]));

  const useCode = async () => {
    if (!code.trim() || codeBusy) return;
    setCodeBusy(true);
    try { const r = await client.post('/dp/deposit/code/', { code: code.trim() }); setD(r.data); setCode(''); Alert.alert(t('ref.appliedTitle'), t('dep.codeOk')); }
    catch (e) { Alert.alert(t('common.error'), e.response?.data?.error || t('ref.failed')); }
    finally { setCodeBusy(false); }
  };
  const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  const start = async () => {
    setBusy(true);
    try {
      const r = (await client.post('/dp/deposit/pay/')).data;
      setPay({ ...r, description: t('dep.payFor'), prefill_contact: user?.phone_number || '', prefill_name: user?.full_name || '' });
    } catch (e) {
      Alert.alert(t('dep.title'), e.response?.data?.error || t('dep.failed'));
      load();
    } finally { setBusy(false); }
  };

  // "Still processing": ask the server every 4 seconds for a minute. Never ask the rider to pay again.
  const waitForServer = () => {
    setChecking(true);
    let n = 0;
    clearInterval(poll.current);
    poll.current = setInterval(async () => {
      n += 1;
      try {
        const r = (await client.get('/dp/deposit/')).data;
        if (r.can_take_orders || n >= 15) {
          clearInterval(poll.current); setChecking(false); setD(r);
          if (r.can_take_orders) Alert.alert(t('dep.paidTitle'), t('dep.paidMsg'));
        }
      } catch { /* try again */ }
    }, 4000);
  };

  const onPaid = async (msg) => {
    setPay(null);
    if (msg.cancelled || msg.failed || msg.error) {
      if (msg.failed) Alert.alert(t('dep.title'), t('dep.payFailed'));
      load();
      return;
    }
    setChecking(true);
    try {
      const r = await client.post('/dp/deposit/verify/', msg);
      if (r.status === 202 || r.data?.pending) { waitForServer(); return; }
      setD(r.data); setChecking(false);
      Alert.alert(t('dep.paidTitle'), t('dep.paidMsg'));
    } catch (e) {
      // The server could not confirm yet (network, Razorpay busy): it keeps checking by itself.
      if (!e.response || e.response.status >= 500) { waitForServer(); return; }
      setChecking(false);
      Alert.alert(t('dep.title'), e.response?.data?.error || t('dep.failed'));
      load();
    }
  };

  if (pay) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title={t('dep.payAmount', { amount: rupees(pay.amount / 100) })} onBack={() => { setPay(null); load(); }} />
        <WebView source={{ html: buildRazorpayHtml(pay) }} javaScriptEnabled domStorageEnabled originWhitelist={['*']}
          onMessage={(e) => { try { onPaid(JSON.parse(e.nativeEvent.data)); } catch { /* ignore */ } }}
          startInLoadingState renderLoading={() => <ActivityIndicator style={{ flex: 1 }} color={colors.brand600} />} />
      </View>
    );
  }

  const owes = d?.required && !d.can_take_orders && Number(d.due) > 0;
  return (
    <View style={s.page}>
      <ScreenHeader title={t('dep.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.brand600} />}>
        {!d ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.brand600} /> : !d.required ? (
          <View style={s.card}><Text style={s.text}>{t('dep.notNeeded')}</Text></View>
        ) : (
          <>
            <View style={[s.hero, d.can_take_orders ? s.heroOk : s.heroDue]}>
              <Text style={s.heroLabel}>{t('dep.refundable')}</Text>
              <Text style={s.heroValue}>{rupees(owes ? d.due : d.balance)}</Text>
              <View style={s.pill}>
                <Ionicons name={d.can_take_orders ? 'checkmark-circle' : 'alert-circle'} size={16} color={d.can_take_orders ? colors.success700 : colors.warning700} />
                <Text style={[s.pillText, { color: d.can_take_orders ? colors.success700 : colors.warning700 }]}>
                  {d.waived ? t('dep.waived') : d.plan && d.status !== 'paid' ? (d.can_take_orders ? (d.plan.free_now ? t('dep.freeUntil', { date: day(d.plan.free_until) }) : t('dep.inParts')) : t('dep.partDue'))
                    : d.can_take_orders ? t('dep.paid') : t(d.status === 'top_up' ? 'dep.topUpNeeded' : 'dep.notPaid')}
                </Text>
              </View>
            </View>

            {checking && (
              <View style={[s.card, s.row]}><ActivityIndicator color={colors.brand600} /><Text style={[s.text, { flex: 1 }]}>{t('dep.checking')}</Text></View>
            )}

            {owes && !checking && (
              <>
                <TouchableOpacity style={s.main} onPress={start} disabled={busy} accessibilityRole="button">
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.mainText}>{t('dep.payAmount', { amount: rupees(d.due) })}</Text>}
                </TouchableOpacity>
                <Text style={s.small}>{t('dep.blocked')}</Text>
              </>
            )}

            {d.plan && d.status !== 'paid' && (
              <View style={s.card}>
                <Text style={s.cardTitle}>{t('dep.planTitle')}</Text>
                <Text style={s.text}>{t('dep.planText', { date: day(d.plan.free_until), parts: d.plan.parts, part: rupees(d.plan.part), days: d.plan.every_days })}</Text>
                {d.plan.next_at && <Text style={[s.text, { fontWeight: '700', marginTop: 6 }]}>{t('dep.nextPart', { amount: rupees(d.plan.next_amount), date: day(d.plan.next_at) })}</Text>}
                {d.can_take_orders && Number(d.due) > 0 && !checking && (
                  <TouchableOpacity style={[s.main, { marginTop: 10 }]} onPress={start} disabled={busy} accessibilityRole="button">
                    {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.mainText}>{t('dep.payEarly', { amount: rupees(d.due) })}</Text>}
                  </TouchableOpacity>
                )}
              </View>
            )}

            {!d.plan && d.status === 'not_paid' && (
              <View style={s.card}>
                <Text style={s.cardTitle}>{t('dep.haveCode')}</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <TextInput style={s.codeInput} value={code} onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))}
                    placeholder="CODE" placeholderTextColor="#9CA3AF" autoCapitalize="characters" />
                  <TouchableOpacity style={[s.codeBtn, !code && { opacity: 0.5 }]} disabled={!code || codeBusy} onPress={useCode}>
                    {codeBusy ? <ActivityIndicator color="#fff" /> : <Text style={s.mainText}>{t('ref.apply')}</Text>}
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <View style={s.card}>
              <Text style={s.cardTitle}>{t('dep.whatTitle')}</Text>
              <Text style={s.text}>{t('dep.what')}</Text>
            </View>

            {d.history?.length > 0 && (
              <>
                <Text style={s.section}>{t('dep.history')}</Text>
                <View style={[s.card, { padding: 0 }]}>
                  {d.history.map((l, i) => (
                    <View key={l.reference} style={[s.line, i < d.history.length - 1 && s.lineBorder]}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.lineTitle}>{t(`dep.kind.${l.kind}`)}</Text>
                        <Text style={s.meta}>{when(l.at)} · {l.reference}</Text>
                        {l.receipt && (
                          <TouchableOpacity onPress={() => openStatement(`/dp/deposit/receipt/${l.reference}/`, `UNIVERIN deposit receipt ${l.reference}.pdf`, '/dp/deposit/')
                            .catch(() => Alert.alert(t('dep.title'), t('vwallet.statementFailed')))} accessibilityRole="button">
                            <Text style={[s.meta, { color: colors.brand700, fontWeight: '700', marginTop: 4 }]}>{t('dep.receipt')} ›</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[s.lineTitle, Number(l.amount) < 0 && { color: colors.warning700 }]}>{Number(l.amount) < 0 ? '−' : '+'}{rupees(Math.abs(Number(l.amount)))}</Text>
                        <Text style={s.meta}>{t('dep.balanceAfter', { amount: rupees(l.balance_after) })}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  hero: { borderRadius: radius.lg, padding: 18, alignItems: 'center', marginBottom: 12 },
  heroOk: { backgroundColor: colors.success50 },
  heroDue: { backgroundColor: '#FFFBEB' },
  heroLabel: { fontSize: 13, fontWeight: '800', letterSpacing: 1, color: colors.ink2 },
  heroValue: { fontSize: 36, fontWeight: '800', color: colors.ink, marginVertical: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  pillText: { fontSize: 13, fontWeight: '700' },
  main: { backgroundColor: colors.brand600, borderRadius: radius.md, paddingVertical: 15, alignItems: 'center' },
  mainText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  small: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 8, marginBottom: 12 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, marginBottom: 12, ...lift },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  text: { fontSize: 14, lineHeight: 21, color: colors.ink2 },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: 4, marginBottom: 8, marginLeft: 4 },
  line: { flexDirection: 'row', gap: 10, padding: 14 },
  lineBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  lineTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  codeInput: { flex: 1, borderWidth: 1.5, borderColor: '#E3E9F6', borderRadius: radius.md, paddingHorizontal: 12, minHeight: 46, fontSize: 17, letterSpacing: 2, color: '#0B1F4D' },
  codeBtn: { backgroundColor: colors.brand600, borderRadius: radius.md, paddingHorizontal: 18, justifyContent: 'center' },
});
