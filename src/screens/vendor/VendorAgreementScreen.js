// "My agreement": the commission, fees and rules this restaurant works under.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';

const LABELS = ['commission', 'commission_gst', 'tcs', 'tds', 'delivery_share', 'free_delivery_above', 'food_gst', 'platform_fee'];

export default function VendorAgreementScreen({ navigation }) {
  const { t } = useLanguage();
  const [d, setD] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => { client.get('/billing/my-agreement/').then((r) => setD(r.data)).catch(() => setError(true)); }, []);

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
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 6 },
  sub: { fontSize: 12, color: '#6B7280', marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', gap: 12 },
  k: { fontSize: 14, color: '#4B5563', flex: 1 },
  v: { fontSize: 14, fontWeight: '700', color: '#111827', flexShrink: 1, textAlign: 'right' },
  line: { fontSize: 13, color: '#374151', flex: 1, lineHeight: 19 },
  ruleRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  note: { fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 4 },
});
