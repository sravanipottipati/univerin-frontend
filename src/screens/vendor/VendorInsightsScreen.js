// Restaurant insights: best sellers, busy hours, customers, coupons and ratings (12 Dec 2026).
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';
import BottomSpace from '../../components/BottomSpace';

const BLUE = '#1669ef';
const PERIODS = [7, 30, 90];
const SHOW_HOURS = Array.from({ length: 18 }, (_, i) => i + 6);   // 6 AM to 11 PM

const rupees = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const hourLabel = (h) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);
const hourLong = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;

function Change({ value, t }) {
  if (value == null) return null;
  const up = value >= 0;
  return (
    <Text style={[s.change, { color: up ? '#15803D' : '#B91C1C' }]}>
      {up ? '▲' : '▼'} {Math.abs(value)}% {t('vins.vsBefore')}
    </Text>
  );
}

export default function VendorInsightsScreen({ navigation }) {
  const { t } = useLanguage();
  const [days, setDays] = useState(30);
  const [d, setD] = useState(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (n = days) => {
    setError(false);
    try { setD((await client.get(`/vendors/insights/?days=${n}`)).data); } catch { setError(true); }
  }, [days]);

  useEffect(() => { setD(null); load(days); }, [days]);

  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const maxHour = d ? Math.max(1, ...SHOW_HOURS.map((h) => d.hours[h])) : 1;
  const maxDay = d ? Math.max(1, ...d.weekdays.map((w) => w.orders)) : 1;
  const maxQty = d?.best_sellers?.length ? d.best_sellers[0].qty : 1;

  return (
    <View style={s.container}>
      <ScreenHeader title={t('vins.title')} onBack={() => navigation.goBack()} />
      <View style={s.periods}>
        {PERIODS.map((n) => (
          <TouchableOpacity key={n} style={[s.period, days === n && s.periodOn]} onPress={() => setDays(n)}>
            <Text style={[s.periodText, days === n && s.periodTextOn]}>{t('vins.lastDays', { n })}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {!d ? (error ? <Text style={s.empty}>{t('vcoup.failed')}</Text> : <ActivityIndicator style={{ marginTop: 40 }} color={BLUE} />) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>

          <View style={s.kpis}>
            <View style={s.kpi}>
              <Text style={s.kpiLabel}>{t('vins.orders')}</Text>
              <Text style={s.kpiValue}>{d.orders}</Text>
              <Change value={d.orders_change} t={t} />
            </View>
            <View style={s.kpi}>
              <Text style={s.kpiLabel}>{t('vins.sales')}</Text>
              <Text style={s.kpiValue}>{rupees(d.sales)}</Text>
              <Change value={d.sales_change} t={t} />
            </View>
          </View>
          <View style={s.kpis}>
            <View style={s.kpi}>
              <Text style={s.kpiLabel}>{t('vins.avgOrder')}</Text>
              <Text style={s.kpiValue}>{rupees(d.average_order)}</Text>
            </View>
            <View style={s.kpi}>
              <Text style={s.kpiLabel}>{t('vins.missed')}</Text>
              <Text style={[s.kpiValue, d.missed > 0 && { color: '#B91C1C' }]}>{d.missed}</Text>
              <Text style={s.kpiFoot}>{t('vins.missedSub')}</Text>
            </View>
          </View>

          {d.orders === 0 ? (
            <View style={s.card}><Text style={s.sub}>{t('vins.noOrders')}</Text></View>
          ) : (
            <>
              <View style={s.card}>
                <Text style={s.cardTitle}>{t('vins.bestSellers')}</Text>
                {d.best_sellers.map((b, i) => (
                  <View key={b.name + i} style={s.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemName} numberOfLines={1}>{i + 1}. {b.name}</Text>
                      <View style={s.barTrack}><View style={[s.barFill, { width: `${(b.qty / maxQty) * 100}%` }]} /></View>
                    </View>
                    <View style={{ alignItems: 'flex-end', marginLeft: 12 }}>
                      <Text style={s.itemQty}>{t('vins.sold', { n: b.qty })}</Text>
                      <Text style={s.sub}>{rupees(b.sales)}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={s.card}>
                <Text style={s.cardTitle}>{t('vins.busyHours')}</Text>
                {d.busiest_hour != null && (
                  <Text style={s.sub}>{t('vins.busiest', { from: hourLong(d.busiest_hour), to: hourLong((d.busiest_hour + 1) % 24) })}</Text>
                )}
                <View style={s.chart}>
                  {SHOW_HOURS.map((h) => (
                    <View key={h} style={s.col}>
                      <View style={[s.colBar, { height: Math.max(2, (d.hours[h] / maxHour) * 90), backgroundColor: h === d.busiest_hour ? BLUE : '#BFD4FB' }]} />
                      {h % 3 === 0 ? <Text style={s.colLabel}>{hourLabel(h)}</Text> : <Text style={s.colLabel}> </Text>}
                    </View>
                  ))}
                </View>
                <Text style={[s.cardTitle, { marginTop: 16, fontSize: 14 }]}>{t('vins.byDay')}</Text>
                {d.weekdays.map((w) => (
                  <View key={w.day} style={s.dayRow}>
                    <Text style={s.dayName}>{t(`vins.day.${w.day}`)}</Text>
                    <View style={[s.barTrack, { flex: 1, marginTop: 0 }]}><View style={[s.barFill, { width: `${(w.orders / maxDay) * 100}%` }]} /></View>
                    <Text style={s.dayCount}>{w.orders}</Text>
                  </View>
                ))}
              </View>

              <View style={s.card}>
                <Text style={s.cardTitle}>{t('vins.customers')}</Text>
                <View style={s.kpis}>
                  <View style={s.mini}><Text style={s.miniValue}>{d.customers.total}</Text><Text style={s.sub}>{t('vins.custTotal')}</Text></View>
                  <View style={s.mini}><Text style={s.miniValue}>{d.customers.new}</Text><Text style={s.sub}>{t('vins.custNew')}</Text></View>
                  <View style={s.mini}><Text style={[s.miniValue, { color: '#15803D' }]}>{d.customers.returning}</Text><Text style={s.sub}>{t('vins.custReturning')}</Text></View>
                </View>
                <Text style={s.hint}>{t('vins.custHint')}</Text>
              </View>
            </>
          )}

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('vins.coupons')}</Text>
            {d.coupons.length === 0 ? <Text style={s.sub}>{t('vins.noCoupons')}</Text> : d.coupons.map((c) => (
              <View key={c.code} style={s.couponRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.itemName}>{c.name} <Text style={s.sub}>({c.code})</Text></Text>
                  <Text style={s.sub}>{t('vins.couponUses', { n: c.uses, online: c.online, dine: c.dine_in })}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.itemQty}>{rupees(c.bills)}</Text>
                  <Text style={s.sub}>{t('vins.couponGave', { amount: rupees(c.discount) })}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('vins.ratings')}</Text>
            {!d.rating.count ? <Text style={s.sub}>{t('vins.noRatings')}</Text> : (
              <>
                <View style={s.ratingRow}>
                  <Ionicons name="star" size={22} color="#F59E0B" />
                  <Text style={s.ratingValue}>{d.rating.average}</Text>
                  <Text style={[s.sub, { flexShrink: 1 }]}>{t('vins.ratingFrom', { n: d.rating.count })}</Text>
                </View>
                {d.rating.liked.length > 0 && (
                  <View style={s.tags}>
                    {d.rating.liked.map((x) => <Text key={x.tag} style={s.tag}>{x.tag} · {x.count}</Text>)}
                  </View>
                )}
                {d.rating.low.length > 0 && <Text style={[s.cardTitle, { fontSize: 14, marginTop: 12 }]}>{t('vins.lowRatings')}</Text>}
                {d.rating.low.map((r, i) => (
                  <Text key={i} style={s.lowLine}>{'★'.repeat(r.stars)}  {r.comment || t('vins.noComment')}</Text>
                ))}
              </>
            )}
          </View>
          <BottomSpace have={40} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  periods: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  period: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#fff', alignItems: 'center' },
  periodOn: { backgroundColor: BLUE, borderColor: BLUE },
  periodText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  periodTextOn: { color: '#fff' },
  empty: { padding: 20, color: '#6B7280' },
  kpis: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  kpi: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: '#E5E7EB', padding: 14 },
  kpiLabel: { fontSize: 12, color: '#6B7280' },
  kpiValue: { fontSize: 22, fontWeight: '700', color: '#111', marginTop: 4 },
  kpiFoot: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  change: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 10 },
  sub: { fontSize: 12, color: '#6B7280' },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  itemName: { fontSize: 14, fontWeight: '600', color: '#111' },
  itemQty: { fontSize: 14, fontWeight: '700', color: '#111' },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: '#EEF2FF', marginTop: 6, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: BLUE },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 112, marginTop: 12 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  colBar: { width: '70%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  colLabel: { fontSize: 9, color: '#9CA3AF', marginTop: 4 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  dayName: { width: 40, fontSize: 13, color: '#374151' },
  dayCount: { width: 28, textAlign: 'right', fontSize: 13, fontWeight: '600', color: '#111' },
  mini: { flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: '#F9FAFB', borderRadius: radius.md },
  miniValue: { fontSize: 20, fontWeight: '700', color: '#111' },
  couponRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingValue: { fontSize: 22, fontWeight: '700', color: '#111' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { fontSize: 12, color: '#1E3A8A', backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, overflow: 'hidden' },
  lowLine: { fontSize: 13, color: '#374151', marginTop: 6 },
});
