// "My agreement": the commission, fees and rules this restaurant works under.
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';
import BottomSpace from '../../components/BottomSpace';

const LABELS = ['commission', 'commission_gst', 'tcs', 'tds', 'delivery_share', 'free_delivery_above', 'food_gst', 'platform_fee'];

export default function VendorAgreementScreen({ navigation }) {
  const { t } = useLanguage();
  const [d, setD] = useState(null);
  const [error, setError] = useState(false);
  const load = () => client.get('/billing/my-agreement/').then((r) => setD(r.data)).catch(() => setError(true));
  useEffect(() => { load(); }, []);
  const [busy, setBusy] = useState(false);

  // Billing model: Model A (UNIVERIN margin) or Model B (commission), founder 13 Dec 2026.
  const choose = (m) => {
    Alert.alert(t('vagr.chooseTitle', { m }), t(`vagr.chooseBody${m}`), [
      { text: t('vprof.cancel'), style: 'cancel' },
      { text: t('vagr.acceptChoose'), onPress: async () => {
        setBusy(true);
        try {
          await client.post('/billing/my-agreement/model/', { model: m, accept: true });
          Alert.alert(t('vagr.sentTitle'), t('vagr.sentBody'));
          await load();
        } catch (e) {
          Alert.alert(t('vcoup.failed'), e.response?.data?.error || t('vcoup.failed'));
        } finally { setBusy(false); }
      } },
    ]);
  };

  const ModelCard = ({ m, info, model }) => {
    const isNow = model.current === m && !model.next;
    const isNext = model.next === m;
    const isPending = model.pending?.to === m;
    const ex = info.example;
    return (
      <View style={[s.card, (isNow || isNext) && { borderColor: colors.brand600, borderWidth: 2 }]}>
        <View style={s.modelHead}>
          <Text style={s.cardTitle}>{t(`vagr.model${m}`)}</Text>
          {isNow && <Text style={[s.badge, { backgroundColor: colors.brand50, color: colors.brand700 }]}>{t('vagr.yourModel')}</Text>}
          {isNext && <Text style={[s.badge, { backgroundColor: colors.success50, color: colors.success700 }]}>{t('vagr.startsOn', { date: model.next_from })}</Text>}
          {isPending && <Text style={[s.badge, { backgroundColor: colors.warning50, color: colors.warning700 }]}>{t('vagr.waiting')}</Text>}
        </View>
        <Text style={s.sub}>{t(`vagr.model${m}Sub`)}</Text>
        {Object.entries(info.rates).map(([k, v]) => (
          <View key={k} style={s.row}><Text style={s.k}>{t(`vagr.rate.${k}`)}</Text><Text style={s.v}>{v}</Text></View>
        ))}
        <View style={s.example}>
          <Text style={s.exTitle}>{t('vagr.exampleTitle')}</Text>
          <Text style={s.exLine}>{t('vagr.exBuyer', { amount: `₹${Number(ex.buyer_sees).toFixed(2)}` })}</Text>
          <Text style={[s.exLine, { fontWeight: '800', color: colors.success700 }]}>{t('vagr.exYouGet', { amount: `₹${Number(ex.you_get).toFixed(2)}` })}</Text>
        </View>
        {!isNow && !isNext && !isPending && (
          <TouchableOpacity style={s.chooseBtn} disabled={busy} onPress={() => choose(m)}>
            <Text style={s.chooseText}>{t('vagr.choose', { m })}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const Terms = ({ title, terms, sub }) => (
    <View style={s.card}>
      <Text style={s.cardTitle}>{title}</Text>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
      {LABELS.filter((k) => terms[k] != null).map((k) => (
        <View key={k} style={s.row}><Text style={s.k}>{t(`vagr.${k}`)}</Text><Text style={s.v}>{terms[k]}</Text></View>
      ))}
    </View>
  );

  return (
    <View style={s.container}>
      <ScreenHeader title={t('vagr.title')} onBack={() => navigation.goBack()} />
      {!d ? (error ? <Text style={[s.sub, { padding: 20 }]}>{t('vcoup.failed')}</Text> : <ActivityIndicator style={{ marginTop: 40 }} color="#1669ef" />) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {d.model && (
            <>
              <Text style={s.section}>{t('vagr.billingModel')}</Text>
              <Text style={[s.sub, { marginBottom: 10 }]}>{t('vagr.billingModelSub')}</Text>
              {['A', 'B'].map((m) => d.model.models?.[m] && <ModelCard key={m} m={m} info={d.model.models[m]} model={d.model} />)}
              <Text style={s.section}>{t('vagr.otherTerms')}</Text>
            </>
          )}
          {d.current_terms && <Terms title={t('vagr.now')} terms={d.current_terms} />}
          <Terms title={d.in_use === 'new' ? t('vagr.now') : t('vagr.next')} terms={d.new_terms}
            sub={d.in_use === 'new' ? null : t('vagr.nextSub')} />
          {d.special.length > 0 && (
            <View style={[s.card, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
              <Text style={s.cardTitle}>{t('vagr.special')}</Text>
              {d.special.map((x, i) => (
                <Text key={i} style={s.line}>• {x.name}: {t(`vagr.type.${x.type}`)} {x.type.includes('rate') ? `${x.value}%` : `₹${x.value}`}{x.until ? ` (${t('vagr.until', { date: x.until })})` : ''}</Text>
              ))}
            </View>
          )}
          <View style={s.card}>
            <Text style={s.cardTitle}>{t('vagr.rules')}</Text>
            {d.rules.map((r, i) => (
              <View key={i} style={s.ruleRow}><Ionicons name="checkmark-circle-outline" size={18} color="#1669ef" /><Text style={s.line}>{r}</Text></View>
            ))}
          </View>
          <Text style={s.note}>{d.note}</Text>
          <BottomSpace have={40} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0B1F4D', marginBottom: 6 },
  sub: { fontSize: 12, color: '#5B6785', marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EEF2F9', gap: 12 },
  k: { fontSize: 14, color: '#42506F', flex: 1 },
  v: { fontSize: 14, fontWeight: '700', color: '#0B1F4D', flexShrink: 1, textAlign: 'right' },
  line: { fontSize: 13, color: '#42506F', flex: 1, lineHeight: 19 },
  ruleRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  note: { fontSize: 12, color: '#5B6785', textAlign: 'center', marginTop: 4 },
  section: { fontSize: 13, fontWeight: '700', color: '#5B6785', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 4, marginBottom: 6, marginLeft: 4 },
  modelHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  badge: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden', marginBottom: 6 },
  example: { backgroundColor: '#F5F7FC', borderRadius: radius.md, padding: 12, marginTop: 10 },
  exTitle: { fontSize: 12, fontWeight: '700', color: '#5B6785', marginBottom: 4 },
  exLine: { fontSize: 14, color: '#0B1F4D', marginTop: 2 },
  chooseBtn: { marginTop: 12, height: 46, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  chooseText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
