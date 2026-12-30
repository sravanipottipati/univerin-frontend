// Offers and rewards: the buyer's progress, rewards ready to use, past ones and the terms (founder, 19 Dec 2026).
// A reward is a discount on a later order, never money. The server decides everything; this page only shows it.
import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { Text } from '../../../components/AppText';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../i18n';
import { colors, radius, lift, sunset } from '../../../theme';
import ScreenHeader from '../../../components/ScreenHeader';
import BottomSpace from '../../../components/BottomSpace';
import { TERMS } from './terms';
import InviteCard from './InviteCard';
import BirthdayCard from './BirthdayCard';

const rupees = (v) => `₹${Number(v).toFixed(2).replace(/\.00$/, '')}`;
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const rewardName = (t, r) => (r.kind === 'repeat' ? t('rw.forOrders', { n: r.milestone }) : t(`rw.${r.kind}`));

export default function RewardsScreen({ navigation }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState('');            // 'past' or 'terms'
  const town = user?.town || '';
  const load = useCallback(() => client.get('/offers/rewards/', { params: { town } })
    .then((r) => { setData(r.data); setFailed(false); }).catch(() => setFailed(true)), [town]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const refresh = async () => { setBusy(true); await load(); setBusy(false); };
  const toggle = (k) => setOpen((o) => (o === k ? '' : k));
  const p = data?.progress;

  return (
    <View style={s.page}>
      <ScreenHeader title={t('rw.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={busy} onRefresh={refresh} />}>
        {!data && !failed && <ActivityIndicator style={{ marginTop: 40 }} color={colors.brand600} />}
        {!data && failed && (
          <View style={s.empty}>
            <Text style={s.emptyText}>{t('rw.failed')}</Text>
            <TouchableOpacity onPress={load} style={s.retry}><Text style={s.link}>{t('rw.retry')}</Text></TouchableOpacity>
          </View>
        )}
        {data && !p && !data.ready?.length && !data.invite && <View style={s.empty}><Text style={s.emptyText}>{t('rw.notHere')}</Text></View>}
        {p && <Progress p={p} t={t} />}
        {!!data?.invite && <InviteCard invite={data.invite} rupees={rupees} t={t} onDone={load} />}
        {!!data?.birthday && <BirthdayCard birthday={data.birthday} rupees={rupees} t={t} onDone={load} />}
        {!!p?.level && <Level l={p.level} t={t} />}
        {!!p?.order_steps?.length && <Bigger p={p} t={t} />}

        {!!data && (!!p || !!data.ready?.length) && <Text style={s.section}>{t('rw.ready')}</Text>}
        {data?.ready?.map((r) => <Reward key={r.code} r={r} t={t} />)}
        {!!p && !data.ready.length && (
          <View style={s.card}><Text style={s.sub}>{t('rw.noneYet')}</Text></View>
        )}

        {!!data && (
          <View style={[s.card, { paddingVertical: 2, marginTop: 6 }]}>
            {!!data.past?.length && <Fold label={t('rw.past')} on={open === 'past'} onPress={() => toggle('past')} />}
            {open === 'past' && data.past.map((r) => (
              <View key={r.code} style={s.pastRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.pastName}>{t('rw.off', { amount: rupees(r.amount) })} · {rewardName(t, r)}</Text>
                  <Text style={s.sub}>{r.state === 'used' && r.used_at ? t('rw.usedOn', { date: day(r.used_at), order: r.used_order || '' })
                    : r.state === 'reversed' ? t('rw.reversedWhy') : t('rw.endedOn', { date: day(r.expires_at) })}</Text>
                </View>
                <Text style={s.state}>{t(`rw.state.${r.state}`)}</Text>
              </View>
            ))}
            <Fold label={t('rw.terms')} on={open === 'terms'} onPress={() => toggle('terms')} last={open !== 'terms'} />
            {open === 'terms' && <View style={{ paddingBottom: 14 }}>
              {TERMS.map((x, i) => <Text key={i} style={s.term}>{i + 1}. {x}</Text>)}
              <TouchableOpacity onPress={() => navigation.navigate('ContactUs')}><Text style={s.link}>{t('contact.contact_us')}</Text></TouchableOpacity>
            </View>}
          </View>
        )}
        {!!data && <Text style={s.foot}>{t('rw.notCash')}</Text>}
        <BottomSpace have={16} />
      </ScrollView>
    </View>
  );
}

function Progress({ p, t }) {
  const next = p.steps.find((x) => !x.got);
  const left = next ? Math.max(1, next.at - p.done) : 0;
  const last = p.steps[p.steps.length - 1].at;
  return (
    <View style={[s.card, { padding: 18 }]}>
      <Text style={s.big}>{next ? t(left === 1 ? 'rw.oneMore' : 'rw.more', { n: left, amount: rupees(next.amount) }) : t('rw.allDone')}</Text>
      <Text style={s.sub}>{p.ends_at ? t('rw.done', { n: p.done, date: day(p.ends_at) }) : t('rw.start', { days: p.cycle_days })}</Text>
      <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, (p.done / last) * 100)}%` }]} /></View>
      <View style={s.steps}>
        {p.steps.map((x) => (
          <View key={x.at} style={s.step}>
            <View style={[s.dot, (x.got || p.done >= x.at) && s.dotOn]}>{x.got && <Ionicons name="checkmark" size={15} color={colors.deep} />}</View>
            <Text style={s.stepAmount}>{rupees(x.amount)}</Text>
            <Text style={s.stepText}>{t('rw.nOrders', { n: x.at })}</Text>
          </View>
        ))}
      </View>
      {p.budget_over && <Text style={s.warn}>{t('rw.budgetOver')}</Text>}
      <View style={s.how}>
        {Number(p.first_amount) > 0 && <Text style={s.howText}>• {t('rw.howFirst', { amount: rupees(p.first_amount) })}</Text>}
        <Text style={s.howText}>• {t('rw.howCount', { town: p.town })}</Text>
        <Text style={s.howText}>• {t('rw.howUse', { min: rupees(p.min_order), days: p.valid_days })}</Text>
      </View>
    </View>
  );
}

// Silver and Gold: one coupon a month for regular buyers.
function Level({ l, t }) {
  const gold = l.name === 'gold';
  const next = gold ? null : l.name === 'silver' ? ['gold', l.gold_at] : ['silver', l.silver_at];
  const row = (k, at, amount) => Number(amount) > 0 && (
    <View style={s.levelRow}>
      <Ionicons name={l.name === k ? 'medal' : 'medal-outline'} size={20} color={k === 'gold' ? colors.warning700 : colors.muted} />
      <Text style={[s.howText, { flex: 1 }, l.name === k && { fontWeight: '700', color: colors.ink }]}>{t('rw.levelRow', { name: t(`rw.${k}`), n: at })}</Text>
      <Text style={s.value}>{t('rw.perMonth', { amount: rupees(amount) })}</Text>
    </View>
  );
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>{l.name ? t('rw.levelNow', { name: t(`rw.${l.name}`) }) : t('rw.levels')}</Text>
      <Text style={s.sub}>{t('rw.levelCount', { n: l.count, days: l.days })}{next ? ` ${t('rw.levelNext', { n: Math.max(1, next[1] - l.count), name: t(`rw.${next[0]}`) })}` : ''}</Text>
      <View style={{ marginTop: 6 }}>{row('silver', l.silver_at, l.silver_amount)}{row('gold', l.gold_at, l.gold_amount)}</View>
    </View>
  );
}

const Bigger = ({ p, t }) => (
  <View style={s.card}>
    <Text style={s.cardTitle}>{t('rw.biggerTitle')}</Text>
    <Text style={s.sub}>{t('rw.biggerSub')}</Text>
    <View style={{ marginTop: 6 }}>
      {p.order_steps.map((x, i) => (
        <View key={x.min} style={s.levelRow}>
          <Text style={[s.howText, { flex: 1 }]}>{p.order_steps[i + 1] ? `${rupees(x.min)} – ${rupees(p.order_steps[i + 1].min - 1)}` : t('rw.orMore', { min: rupees(x.min) })}</Text>
          <Text style={s.value}>{t('rw.off', { amount: rupees(x.amount) })}</Text>
        </View>
      ))}
    </View>
    <Text style={s.sub}>{t('rw.biggerNote', { cap: rupees(p.order_cap) })}</Text>
  </View>
);

const Reward = ({ r, t }) => (
  <View style={s.reward}>
    <View style={s.amountBox}><Text style={s.amount}>{rupees(r.amount)}</Text><Text style={s.offText}>{t('rw.offWord')}</Text></View>
    <View style={{ flex: 1, padding: 14 }}>
      <Text style={s.rewardName}>{rewardName(t, r)}</Text>
      <Text style={s.sub}>{t('rw.need', { min: rupees(r.min_order), town: r.town })}</Text>
      <Text style={s.till}>{t('rw.till', { date: day(r.expires_at) })}</Text>
    </View>
  </View>
);

const Fold = ({ label, on, onPress, last }) => (
  <TouchableOpacity style={[s.fold, last && { borderBottomWidth: 0 }]} onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: on }}>
    <Text style={s.foldText}>{label}</Text>
    <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={19} color={colors.muted} />
  </TouchableOpacity>
);

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginBottom: 12 },
  big: { fontSize: 20, fontWeight: '800', color: colors.ink },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 3 },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.line, marginTop: 16, overflow: 'hidden' },
  fill: { height: 10, borderRadius: radius.pill, backgroundColor: colors.sun },
  steps: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  step: { alignItems: 'center', flex: 1 },
  dot: { width: 26, height: 26, borderRadius: radius.pill, borderWidth: 2.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: colors.sun, borderColor: colors.sun },
  stepAmount: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 5 },
  stepText: { fontSize: 12, color: colors.muted },
  warn: { fontSize: 13, color: colors.warning700, backgroundColor: colors.warning50, borderRadius: radius.sm, padding: 10, marginTop: 14 },
  how: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 16, paddingTop: 12, gap: 5 },
  howText: { fontSize: 13, color: colors.ink2 },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 8, marginBottom: 10, marginLeft: 2 },
  reward: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: radius.lg, ...lift, marginBottom: 12, overflow: 'hidden' },
  amountBox: { width: 96, alignItems: 'center', justifyContent: 'center', ...sunset },
  amount: { fontSize: 25, fontWeight: '800', color: '#fff' },
  offText: { fontSize: 13, color: '#fff' },
  rewardName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  till: { fontSize: 13, fontWeight: '700', color: colors.warning700, marginTop: 4 },
  fold: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  foldText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  pastRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  pastName: { fontSize: 14, fontWeight: '600', color: colors.ink },
  state: { fontSize: 12, fontWeight: '700', color: colors.muted },
  term: { fontSize: 13, lineHeight: 19, color: colors.ink2, marginBottom: 8 },
  link: { fontSize: 14, fontWeight: '700', color: colors.brand600, paddingVertical: 6 },
  foot: { fontSize: 12, color: colors.muted, textAlign: 'center', paddingHorizontal: 12, marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  retry: { padding: 10 },
});
