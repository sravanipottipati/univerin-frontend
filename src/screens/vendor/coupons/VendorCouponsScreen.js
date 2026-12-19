// Restaurant offers & coupons (founder's addendum A, 12 Dec 2026).
import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import Alert from '../../../components/AppAlert';
import { Text } from '../../../components/AppText';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { colors, radius, lift } from '../../../theme';
import ScreenHeader from '../../../components/ScreenHeader';
import BottomSpace from '../../../components/BottomSpace';

const TONE = { active: ['#DCFCE7', '#15803D'], pending: ['#FEF3C7', '#B45309'], paused: ['#EEF2F9', '#42506F'],
  rejected: ['#FEE2E2', '#B91C1C'], suspended: ['#FEE2E2', '#B91C1C'], ended: ['#EEF2F9', '#5B6785'] };

export default function VendorCouponsScreen({ navigation }) {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(() => client.get('/offers/seller/coupons/').then((r) => setData(r.data)).catch(() => setData({ coupons: [] })), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = (c, action) => {
    const run = () => client.post(`/offers/seller/coupons/${c.id}/${action}/`).then(load)
      .catch((e) => Alert.alert(t('vcoup.error'), e.response?.data?.error || t('vcoup.failed')));
    if (action === 'end') Alert.alert(t('vcoup.endTitle'), t('vcoup.endMsg'), [{ text: t('vcoup.cancel'), style: 'cancel' }, { text: t('vcoup.end'), style: 'destructive', onPress: run }]);
    else run();
  };

  return (
    <View style={s.container}>
      <ScreenHeader title={t('vcoup.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <View style={s.actions}>
          <TouchableOpacity style={[s.bigBtn, { backgroundColor: colors.brand600 || '#1669ef' }]} onPress={() => navigation.navigate('VendorCouponScan')}>
            <Ionicons name="qr-code-outline" size={22} color="#fff" />
            <Text style={s.bigBtnText}>{t('vcoup.scan')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.bigBtn, { backgroundColor: '#0B1F4D' }]} onPress={() => navigation.navigate('VendorCouponForm')}>
            <Ionicons name="add-circle-outline" size={22} color="#fff" />
            <Text style={s.bigBtnText}>{t('vcoup.new')}</Text>
          </TouchableOpacity>
        </View>
        {!data ? <ActivityIndicator style={{ marginTop: 40 }} color="#1669ef" /> : data.coupons.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="pricetags-outline" size={40} color="#9CA3AF" />
            <Text style={s.emptyTitle}>{t('vcoup.emptyTitle')}</Text>
            <Text style={s.emptySub}>{t('vcoup.emptySub')}</Text>
          </View>
        ) : data.coupons.map((c) => {
          const [bg, fg] = TONE[c.status] || TONE.ended;
          return (
            <TouchableOpacity key={c.id} style={s.card} onPress={() => navigation.navigate('VendorCouponForm', { coupon: c })}
              disabled={c.status === 'ended' || c.status === 'suspended'}>
              <View style={s.rowBetween}>
                <Text style={s.name} numberOfLines={1}>{c.name}</Text>
                <View style={[s.badge, { backgroundColor: bg }]}><Text style={[s.badgeText, { color: fg }]}>{t(`vcoup.status.${c.status}`)}</Text></View>
              </View>
              <Text style={s.headline}>{c.headline}</Text>
              <Text style={s.meta}>{c.code} · {c.lifetime ? t('coupons.noEnd') : t('vcoup.till', { date: new Date(c.ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) })}{c.first_time_only ? ` · ${t('vcoup.firstTime')}` : ''}</Text>
              {c.review_note ? <Text style={[s.meta, { color: '#B91C1C' }]}>{c.review_note}</Text> : null}
              <View style={s.stats}>
                <Stat label={t('vcoup.claimed')} value={c.claims} />
                <Stat label={t('vcoup.used')} value={c.used} />
                <Stat label={t('vcoup.left')} value={c.remaining == null ? '∞' : c.remaining} />
                <Stat label={t('vcoup.given')} value={`₹${Math.round(Number(c.discount_given))}`} />
              </View>
              {(c.status === 'active' || c.status === 'paused' || c.status === 'pending') && (
                <View style={s.rowEnd}>
                  {c.status === 'active' && <Small label={t('vcoup.pause')} onPress={() => act(c, 'pause')} />}
                  {c.status === 'paused' && <Small label={t('vcoup.resume')} onPress={() => act(c, 'resume')} />}
                  <Small label={t('vcoup.end')} danger onPress={() => act(c, 'end')} />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
        <BottomSpace have={40} />
      </ScrollView>
    </View>
  );
}

const Stat = ({ label, value }) => (
  <View style={{ flex: 1 }}><Text style={s.statValue}>{value}</Text><Text style={s.statLabel}>{label}</Text></View>
);
const Small = ({ label, onPress, danger }) => (
  <TouchableOpacity onPress={onPress} style={[s.small, danger && { borderColor: '#FCA5A5' }]}>
    <Text style={[s.smallText, danger && { color: '#B91C1C' }]}>{label}</Text>
  </TouchableOpacity>
);

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },
  actions: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  bigBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.md },
  bigBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0B1F4D' },
  emptySub: { fontSize: 13, color: '#5B6785', textAlign: 'center' },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: '700', color: '#0B1F4D' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill },
  badgeText: { fontSize: 12, fontWeight: '700' },
  headline: { fontSize: 15, color: '#1669ef', fontWeight: '700', marginTop: 6 },
  meta: { fontSize: 12, color: '#5B6785', marginTop: 4 },
  stats: { flexDirection: 'row', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF2F9' },
  statValue: { fontSize: 16, fontWeight: '700', color: '#0B1F4D' },
  statLabel: { fontSize: 11, color: '#5B6785', marginTop: 2 },
  rowEnd: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  small: { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  smallText: { fontSize: 13, fontWeight: '600', color: '#42506F' },
});
