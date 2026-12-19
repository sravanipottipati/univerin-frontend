// My week: this week against last week, the level, and when and where orders are most
// (sir, 18 Dec 2026, smart assistant for delivery partners).
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import client from '../../api/client';
import BottomSpace from '../../components/BottomSpace';
import { Bar, LEVELS, clockHour } from '../../components/PartnerGoal';
import ScreenHeader from '../../components/ScreenHeader';
import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';

const rupees = (v) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;
const HEAT = { high: '#15803D', medium: '#86EFAC', low: '#DCFCE7' };
const STATE = { approved: colors.brand700, paid: colors.success700, held: colors.warning700, rejected: colors.muted };
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const dayOf = (date) => { const [y, m, d] = date.split('-').map(Number); return DAYS[new Date(y, m - 1, d).getDay()]; };

// "↑ 3" against last week; nothing when last week was empty.
function Change({ now, before, show }) {
  if (!before || now === before) return null;
  const up = now > before;
  return <Text style={[s.change, { color: up ? colors.success700 : colors.warning700 }]}>{up ? '↑' : '↓'} {show(Math.abs(now - before))}</Text>;
}

export default function DPWeekScreen({ navigation }) {
  const { t } = useLanguage();
  const [d, setD] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); client.get('/dp/assistant/').then((r) => setD(r.data)).catch(() => setFailed(true)); };
  useFocusEffect(useCallback(() => { load(); }, []));

  const hm = (m) => `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`;
  const w = d?.week;
  const top = Math.max(1, ...(w?.days || []).map((x) => x.earnings));
  const tiles = w && [
    ['cash-outline', t('vwallet.youEarned'), rupees(w.this.earnings), w.this.earnings, w.last.earnings, rupees],
    ['bicycle-outline', t('dphome.deliveries'), w.this.deliveries, w.this.deliveries, w.last.deliveries, String],
    ['time-outline', t('dphome.onlineTime'), hm(w.this.online_minutes), w.this.online_minutes, w.last.online_minutes, hm],
    ['star-outline', t('dphome.rating'), w.this.rating ? `${w.this.rating} ★` : '—', w.this.rating || 0, w.this.rating ? w.last.rating : 0, (v) => v.toFixed(1)],
  ];

  return (
    <View style={s.container}>
      <ScreenHeader title={t('goal.myWeek')} onBack={() => navigation.goBack()} />
      {!d ? (failed ? (
        <TouchableOpacity style={s.retry} onPress={load}><Text style={s.meta}>{t('help.failed')}</Text></TouchableOpacity>
      ) : <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.brand600} />) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4 }}>
          <View style={s.tiles}>
            {tiles.map(([icon, label, value, now, before, show]) => (
              <View key={label} style={s.tile}>
                <Ionicons name={icon} size={18} color={colors.brand600} />
                <Text style={s.value}>{value}</Text>
                <Text style={s.meta}>{label}</Text>
                <Change now={now} before={before} show={show} />
              </View>
            ))}
          </View>
          <Text style={s.hint}>{t('week.compare')}</Text>

          <View style={s.card}>
            <Text style={s.title}>{t('week.byDay')}</Text>
            <View style={s.chart}>
              {w.days.map((x) => (
                <View key={x.date} style={s.col}>
                  <Text style={s.tiny} numberOfLines={1} maxFontSizeMultiplier={1}>{x.earnings ? rupees(x.earnings) : ''}</Text>
                  <View style={[s.bar, { height: Math.max(3, (x.earnings / top) * 90), backgroundColor: x.date === w.best?.date ? colors.success700 : '#BFD4FB' }]} />
                  <Text style={s.tiny} numberOfLines={1} maxFontSizeMultiplier={1}>{t(`week.${dayOf(x.date)}`)}</Text>
                </View>
              ))}
            </View>
            {w.best && <Text style={s.best}>{t('week.best', { day: t(`week.${dayOf(w.best.date)}`), amount: rupees(w.best.earnings), n: w.best.deliveries })}</Text>}
          </View>

          {!!d.bonus && (
            <View style={s.card}>
              <Text style={s.title}>{t('bonus.title')}</Text>
              <Text style={s.meta}>{t('bonus.rule')}</Text>
              {d.bonus.tiers.map((x, i) => {
                const next = d.bonus.tiers[i + 1];
                const here = d.bonus.done >= x.min && (!next || d.bonus.done < next.min);
                return (
                  <View key={x.min} style={[s.tier, here && s.tierOn]}>
                    <Text style={[s.tierText, here && s.tierHere]}>{t('bonus.tier', { n: next ? `${x.min}–${next.min - 1}` : `${x.min}+` })}</Text>
                    <Text style={[s.tierText, s.tierPay, here && s.tierHere]}>₹{Number(x.amount)}</Text>
                  </View>
                );
              })}
              <Text style={s.hint}>{t(d.bonus.budget_over ? 'bonus.over' : 'bonus.safe')}</Text>
            </View>
          )}

          {d.rewards?.length > 0 && (
            <View style={s.card}>
              <Text style={s.title}>{t('bonus.history')}</Text>
              {d.rewards.map((r) => (
                <View key={r.day + r.kind} style={s.reward}>
                  <View style={s.flex}>
                    <Text style={s.shopName}>{new Date(`${r.day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {t('bonus.tier', { n: r.deliveries })}</Text>
                    <Text style={[s.meta, { color: STATE[r.state] }]}>{t(`bonus.state.${r.state}`)}{r.reason === 'budget' || r.reason === 'same_customer' ? ` · ${t(`bonus.why.${r.reason}`)}` : ''}</Text>
                  </View>
                  <Text style={s.rewardPay}>₹{Number(r.amount)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={s.card}>
            <View style={s.row}>
              <View style={[s.medal, { backgroundColor: LEVELS[d.level.name] }]}><Ionicons name="ribbon" size={20} color="#fff" /></View>
              <View style={s.flex}>
                <Text style={s.title}>{t(`goal.${d.level.name}`)}</Text>
                <Text style={s.meta}>{t('week.level', { n: d.level.deliveries })}</Text>
              </View>
            </View>
            <Bar value={d.level.progress} color={LEVELS[d.level.name]} />
            <Text style={s.meta}>{d.level.next ? t('goal.toNext', { n: d.level.left, level: t(`goal.${d.level.next}`) }) : t('week.top')}</Text>
            <Text style={s.safe}>{t('week.safe')}</Text>
          </View>

          <View style={s.card}>
            <Text style={s.title}>{t('busy.title')}</Text>
            {!d.busy ? <Text style={s.meta}>{t('busy.wait')}</Text> : (
              <>
                <Text style={s.best}>{t('busy.best', { from: clockHour(d.busy.best_from), to: clockHour(d.busy.best_to) })}</Text>
                <View style={s.hours}>
                  {d.busy.hours.map((h) => (
                    <View key={h.hour} style={[s.hour, { backgroundColor: HEAT[h.level] }]}>
                      <Text style={[s.hourText, h.level === 'high' && { color: '#fff' }]}>{clockHour(h.hour)}</Text>
                    </View>
                  ))}
                </View>
                <Text style={[s.meta, { marginTop: 12 }]}>{t('busy.shops')}</Text>
                {d.busy.shops.map((x) => (
                  <View key={x.name} style={[s.row, s.shop]}>
                    <Ionicons name="storefront" size={18} color={colors.brand600} />
                    <Text style={s.shopName}>{x.name}</Text>
                    {x.latitude != null && (
                      <TouchableOpacity style={s.go} accessibilityLabel={t('dpact.navigate_to_shop')}
                        onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${x.latitude},${x.longitude}`).catch(() => {})}>
                        <Ionicons name="navigate" size={18} color={colors.brand700} />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
                <Text style={s.hint}>{t('busy.note')}</Text>
              </>
            )}
          </View>
          <BottomSpace h={24} have={16} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1, minWidth: 0 },
  retry: { padding: 40, alignItems: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
  value: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: colors.ink, marginTop: 6 },
  meta: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  change: { fontSize: 13, fontWeight: '800', marginTop: 4 },
  hint: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 8 },
  card: { marginTop: 12, padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 132, marginTop: 8 },
  col: { flex: 1, alignItems: 'center', gap: 4 },
  bar: { alignSelf: 'stretch', borderRadius: 4 },
  tiny: { fontSize: 11, color: colors.ink2, fontWeight: '600' },
  best: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.success700, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  medal: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tier: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingHorizontal: 10, paddingVertical: 8, marginTop: 4, borderRadius: radius.sm },
  tierOn: { backgroundColor: colors.success50 },
  tierText: { flexShrink: 1, fontSize: 14, color: colors.ink },
  tierPay: { flexShrink: 0, fontWeight: '800' },
  tierHere: { color: colors.success700, fontWeight: '800' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rewardPay: { fontSize: 15, fontWeight: '800', color: colors.ink },
  safe: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 6 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  hour: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm },
  hourText: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  shop: { minHeight: 48 },
  shopName: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink },
  go: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
});
