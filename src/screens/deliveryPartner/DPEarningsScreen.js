// Delivery partner earnings (redesign, 13 Dec 2026): today / 7 days / all time, rating, recent deliveries.
import React, { useCallback, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift, sunset } from '../../theme';
import PartnerTabs from '../../components/PartnerTabs';
import { shortOrderNo } from '../../utils/orderNo';
import Alert from '../../components/AppAlert';
import { openStatement } from '../../utils/statement';

// Founder, 1 Jan 2027: this week, this month, last month, 6 months, 1 year, last year (server `periods`).
const PERIODS = [
  { key: 'today', label: 'vwallet.pToday', amount: 'today_earnings', count: 'today_deliveries', bonus: 'today_incentives' },
  { key: 'this_week', label: 'earnp.thisWeek', server: true },
  { key: 'this_month', label: 'earnp.thisMonth', server: true },
  { key: 'last_month', label: 'earnp.lastMonth', server: true },
  { key: 'six_months', label: 'earnp.sixMonths', server: true },
  { key: 'one_year', label: 'earnp.oneYear', server: true },
  { key: 'last_year', label: 'earnp.lastYear', server: true },
  { key: 'all', label: 'dpearn.allTime', amount: 'all_time_earnings', count: 'all_time_deliveries', bonus: 'all_time_incentives' },
];
const pick = (e, p) => (p.server
  ? { amount: e?.periods?.[p.key]?.earnings, count: e?.periods?.[p.key]?.deliveries, bonus: e?.periods?.[p.key]?.incentives }
  : { amount: e?.[p.amount], count: e?.[p.count], bonus: e?.[p.bonus] });
const rupees = (v) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;

export default function DPEarningsScreen({ navigation }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [e, setE] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState('today');
  const [month, setMonth] = useState(null);      // Silver / Gold status, moved here from Home (1 Jan 2027)

  const load = async () => {
    try { setE((await client.get('/dp/earnings/')).data); } catch { /* keep what is shown */ } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); client.get('/dp/month/').then((r) => setMonth(r.data)).catch(() => {}); }, []));

  const shown = PERIODS.filter((x) => !x.server || e?.periods);    // an older server has no periods
  const p = shown.find((x) => x.key === period) || shown[0];
  const v = pick(e, p);
  const bonus = Number(v.bonus || 0);

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>{t('dpearn.earnings')}</Text>
        <TouchableOpacity style={s.bell} onPress={() => navigation.navigate('DPPayout')} accessibilityLabel={t('dppay.title')}>
          <Ionicons name="card-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.brand600} /> : (
        <ScrollView showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.brand600} colors={[colors.brand600]} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 110 + insets.bottom }}>
          <View style={s.chips}>
            {shown.map((x) => {
              const on = x.key === period;
              return (
                <TouchableOpacity key={x.key} style={[s.chip, on && s.chipOn]} onPress={() => setPeriod(x.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                  <Text style={[s.chipText, on && s.chipTextOn]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{t(x.label)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={s.hero}>
            <Text style={s.heroLabel}>{t('vwallet.youEarned')}</Text>
            <Text style={s.heroValue}>{rupees(v.amount)}</Text>
            <View style={s.tiles}>
              <View style={s.tile}>
                <Text style={s.tileValue}>{v.count || 0}</Text>
                <Text style={s.tileLabel}>{t('dphome.deliveries')}</Text>
              </View>
              <View style={s.tile}>
                <Text style={s.tileValue}>{rupees(bonus)}</Text>
                <Text style={s.tileLabel}>{t('dpearn.bonuses')}</Text>
              </View>
            </View>
          </View>

          {month?.enabled && (
            <View style={[s.card, s.row]}>
              <View style={[s.icon, { backgroundColor: colors.warning50 }]}><Ionicons name="medal-outline" size={20} color={colors.warning700} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{t(`mon.${month.status}`)} · {t('mon.thisMonth', { n: month.deliveries })}</Text>
                <Text style={s.meta}>{month.next ? t('mon.next', { left: month.next.left, status: t(`mon.${month.next.status}`), amount: `₹${Math.round(Number(month.next.reward))}` }) : t('mon.top', { amount: `₹${Math.round(Number(month.champion))}` })}</Text>
              </View>
            </View>
          )}

          <TouchableOpacity style={[s.card, s.row]} onPress={() => navigation.navigate('DPWeek')}>
            <View style={[s.icon, { backgroundColor: colors.success50 }]}><Ionicons name="bar-chart-outline" size={20} color={colors.success700} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{t('goal.myWeek')}</Text>
              <Text style={s.meta}>{t('week.linkSub')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.disabled} />
          </TouchableOpacity>

          {e?.balance != null && (
            <View style={s.card}>
              <View style={s.balRow}><Text style={[s.meta, { flexShrink: 1 }]}>{t('earn.unpaidPay')}</Text><Text style={s.balValue}>{rupees(e.unpaid_pay)}</Text></View>
              {Number(e.unpaid_bonus) > 0 && <Text style={[s.meta, { color: colors.success700 }]}>{t('bonus.included', { amount: rupees(e.unpaid_bonus) })}</Text>}
              <View style={s.balRow}><Text style={[s.meta, { flexShrink: 1 }]}>{t('earn.cashInHand')}</Text><Text style={s.balValue}>−{rupees(e.cash_in_hand)}</Text></View>
              <View style={[s.balRow, s.balTotal]}>
                <Text style={[s.cardTitle, { flexShrink: 1 }]}>{t(Number(e.balance) < 0 ? 'earn.youGive' : 'earn.youGetNext')}</Text>
                <Text style={[s.cardTitle, { color: Number(e.balance) < 0 ? colors.warning700 : colors.success700 }]}>{rupees(Math.abs(Number(e.balance)))}</Text>
              </View>
            </View>
          )}

          {e?.rating?.count > 0 && (
            <View style={[s.card, s.row]}>
              <View style={[s.icon, { backgroundColor: colors.warning50 }]}><Ionicons name="star" size={20} color="#F59E0B" /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{t('dpearn.myRating')}: {e.rating.average} ★</Text>
                <Text style={s.meta}>
                  {t('dpearn.ratingFrom', { n: e.rating.count })}{e.rating.top_tags?.length ? ` · ${e.rating.top_tags.slice(0, 3).map((x) => t(`rate.dpTag.${x.tag}`)).join(', ')}` : ''}
                </Text>
              </View>
            </View>
          )}

          <TouchableOpacity style={[s.card, s.row]} onPress={() => navigation.navigate('DPPayout')}>
            <View style={[s.icon, { backgroundColor: colors.brand50 }]}><Ionicons name="card-outline" size={20} color={colors.brand700} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{t('dppay.title')}</Text>
              <Text style={s.meta}>{t('dpearn.payoutHint')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.disabled} />
          </TouchableOpacity>

          {e?.payouts?.length > 0 && (
            <>
              <Text style={s.section}>{t('dpearn.payments')}</Text>
              <View style={[s.card, { padding: 0 }]}>
                {e.payouts.map((p, i) => {
                  const day = (v) => new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                  const owe = Number(p.amount) < 0;
                  return (
                    <TouchableOpacity key={p.id} style={[s.line, i < e.payouts.length - 1 && s.lineBorder]} accessibilityRole="button"
                      onPress={() => openStatement(`/statement/${p.id}/`, `UNIVERIN statement ${p.from}.pdf`, '/dp/earnings/')
                        .catch(() => Alert.alert(t('vwallet.statement'), t('vwallet.statementFailed')))}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={s.lineTitle}>{p.from === p.to ? day(p.to) : `${day(p.from)} – ${day(p.to)}`}</Text>
                        <Text style={s.meta}>{t(p.status === 'paid' ? (owe ? 'dpearn.received' : 'dpearn.paid') : 'dpearn.notPaid')}{p.reference ? ` · ${p.reference}` : ''}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[s.lineTitle, owe && { color: colors.warning700 }]}>{owe ? '−' : ''}{rupees(Math.abs(Number(p.amount)))}</Text>
                        <Text style={[s.meta, { color: colors.brand700, fontWeight: '700' }]}>{t('vwallet.statement')} ›</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {e?.details && (
            <>
              <Text style={s.section}>{t('earnp.last10')}</Text>
              {!e.details.length ? (
                <View style={[s.card, s.empty]}><Ionicons name="bicycle-outline" size={28} color={colors.muted} /><Text style={s.meta}>{t('dpearn.noDeliveries')}</Text></View>
              ) : e.details.map((d, i) => (
                <View key={d.order_number + i} style={s.card}>
                  <View style={s.balRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.lineTitle} numberOfLines={1}>{d.shop}</Text>
                      <Text style={s.meta}>#{shortOrderNo(d)} · {new Date(d.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
                    </View>
                    <Text style={s.lineAmount}>{rupees(d.pay_total)}</Text>
                  </View>
                  <Line label={t('earnp.orderValue')} value={rupees(d.food_value)} />
                  {d.pay_share != null && <Line label={t('earnp.share')} value={rupees(d.pay_share)} />}
                  {d.pay_buyer_fee != null && Number(d.pay_buyer_fee) > 0 && <Line label={t('earnp.buyerFee')} value={rupees(d.pay_buyer_fee)} />}
                  {d.pay_univerin != null && Number(d.pay_univerin) > 0 && <Line label={t('earnp.univerin')} value={rupees(d.pay_univerin)} />}
                  {Number(d.pay_bonus) > 0 && <Line label={t('dpearn.bonus')} value={rupees(d.pay_bonus)} />}
                  {Number(d.pay_tip) > 0 && <Line label={t('earnp.tip')} value={rupees(d.pay_tip)} />}
                </View>
              ))}
            </>
          )}

          {!e?.details && <Text style={s.section}>{t('dpearn.recent')}</Text>}
          {!e?.details && <View style={[s.card, { padding: 0 }]}>
            {!e?.recent?.length ? (
              <View style={s.empty}>
                <Ionicons name="bicycle-outline" size={28} color={colors.muted} />
                <Text style={s.meta}>{t('dpearn.noDeliveries')}</Text>
              </View>
            ) : e.recent.map((r, i) => (
              <View key={r.order_number + i} style={[s.line, i < e.recent.length - 1 && s.lineBorder]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.lineTitle} numberOfLines={1}>{r.shop}</Text>
                  <Text style={s.meta}>#{shortOrderNo(r)} · {new Date(r.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.lineAmount}>{rupees(r.total)}</Text>
                  {Number(r.bonus) > 0 && <Text style={[s.meta, { color: colors.success700 }]}>+{rupees(r.bonus)} {t('dpearn.bonus')}</Text>}
                </View>
              </View>
            ))}
          </View>}
        </ScrollView>
      )}
      <PartnerTabs navigation={navigation} active="earnings" />
    </View>
  );
}

const s = StyleSheet.create({
  balRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 4 },
  balValue: { fontSize: 14, fontWeight: '600', color: colors.ink },
  balTotal: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 6, paddingTop: 10 },
  container: { flex: 1, backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0A2472', paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: '#fff'},
  bell: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minWidth: '22%', flexGrow: 1, height: 40, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  chipOn: { backgroundColor: colors.deep, borderColor: colors.deep },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.ink2 },
  chipTextOn: { color: '#fff' },
  hero: { marginTop: 12, ...sunset, borderRadius: radius.lg, padding: 16 },
  heroLabel: { fontSize: 12, fontWeight: '500', color: '#FFD9A6' },
  heroValue: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', marginTop: 2 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tile: { flex: 1, backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: radius.md, padding: 10 },
  tileValue: { fontSize: 18, fontWeight: '800', color: '#fff' },
  tileLabel: { fontSize: 12, color: '#FFD9A6', marginTop: 2 },
  card: { marginTop: 12, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: 2 },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 20, marginLeft: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  lineBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  lineTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  lineAmount: { fontSize: 15, fontWeight: '800', color: colors.ink },
  empty: { alignItems: 'center', gap: 6, padding: 24 },
});

function Line({ label, value }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
      <Text style={{ fontSize: 13, color: colors.ink2, flexShrink: 1 }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{value}</Text>
    </View>
  );
}
