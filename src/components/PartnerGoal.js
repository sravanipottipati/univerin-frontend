// Today's target, the level and going home mode, on the delivery partner's home screen
// (sir, 18 Dec 2026). They count deliveries only, never speed.
import React, { useState } from 'react';
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import Alert from './AppAlert';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius, lift } from '../theme';

export const LEVELS = { bronze: '#B45309', silver: '#64748B', gold: '#CA8A04' };
export const Bar = ({ value, color }) => (
  <View style={s.track}><View style={[s.fill, { width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, backgroundColor: color }]} /></View>
);
export const clockHour = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;

export function GoalCard({ data, onPress }) {
  const { t } = useLanguage();
  // With a daily bonus in this town the card shows the next bonus; otherwise the simple target.
  const bonus = data.bonus && !data.bonus.budget_over ? data.bonus : null;
  const done = bonus ? bonus.done : data.target.done;
  const goal = bonus ? bonus.next?.at || Math.max(done, 1) : data.target.goal;
  const full = done >= goal;
  const won = bonus && Number(bonus.amount) > 0;
  return (
    <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.85} accessibilityRole="button">
      <View style={s.row}>
        <Ionicons name={full ? 'trophy' : 'flag'} size={20} color={full ? LEVELS.gold : colors.brand600} />
        <Text style={s.title}>{t(bonus ? 'bonus.today' : 'goal.today')}</Text>
        {won && <Text style={s.won}>₹{Number(bonus.amount)}</Text>}
        <Text style={s.count}>{done} / {goal}</Text>
      </View>
      <Bar value={done / goal} color={full ? colors.success700 : colors.brand600} />
      <Text style={s.sub}>
        {!bonus ? (full ? t('goal.reached') : t('goal.left', { n: goal - done }))
          : bonus.next ? t('bonus.next', { n: bonus.next.left, amount: Number(bonus.next.amount) }) : t('bonus.top')}
      </Text>
      {!!data.bonus?.budget_over && <Text style={s.sub}>{t('bonus.over')}</Text>}
      <View style={[s.row, s.level]}>
        <View style={[s.medal, { backgroundColor: LEVELS[data.level.name] }]}><Ionicons name="ribbon" size={15} color="#fff" /></View>
        <Text style={s.levelText}>{t(`goal.${data.level.name}`)}{data.level.next ? ` · ${t('goal.toNext', { n: data.level.left, level: t(`goal.${data.level.next}`) })}` : ''}</Text>
        <Text style={s.link}>{t('goal.myWeek')}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.brand700} />
      </View>
    </TouchableOpacity>
  );
}

export function GoingHome({ home, onChange }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  const send = async (body) => {
    setBusy(true);
    try { onChange((await client.post('/dp/going-home/', body)).data); }
    catch (e) { Alert.alert(t('home.mode'), e.response?.data?.error || t('help.failed')); }
    finally { setBusy(false); }
  };
  const save = (on) => Alert.alert(t('home.saveTitle'), t('home.saveMsg'), [
    { text: t('home.notNow'), style: 'cancel' },
    { text: t('home.saveYes'), onPress: async () => {
      setBusy(true);
      try {
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        await send({ latitude: coords.latitude, longitude: coords.longitude, ...(on ? { on: true } : {}) });
      } catch { Alert.alert(t('home.mode'), t('home.noGps')); } finally { setBusy(false); }
    } },
  ]);
  const until = home.until && new Date(home.until).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return (
    <View style={[s.card, home.on && s.homeOn]}>
      <View style={s.row}>
        <Ionicons name="home" size={20} color={home.on ? colors.success700 : colors.ink2} />
        <View style={s.flex}>
          <Text style={s.title}>{t('home.mode')}</Text>
          <Text style={s.sub}>{home.on ? t('home.onMsg', { time: until }) : t(home.saved ? 'home.offMsg' : 'home.notSaved')}</Text>
        </View>
        <Switch value={home.on} disabled={busy} onValueChange={(v) => (v && !home.saved ? save(true) : send({ on: v }))} accessibilityLabel={t('home.mode')}
          trackColor={{ false: colors.lineStrong, true: colors.success700 }} thumbColor="#fff" />
      </View>
      {home.saved && <TouchableOpacity style={s.change} onPress={() => save(false)} disabled={busy}><Text style={s.link}>{t('home.change')}</Text></TouchableOpacity>}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { marginTop: 12, padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift },
  homeOn: { backgroundColor: colors.success50, borderColor: '#BBF7D0' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.ink },
  won: { fontSize: 14, fontWeight: '800', color: colors.success700, backgroundColor: colors.success50, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' },
  count: { fontSize: 17, fontWeight: '900', color: colors.ink },
  sub: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: 'hidden', marginVertical: 10 },
  fill: { height: 10, borderRadius: 5 },
  level: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, gap: 8 },
  medal: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  levelText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.ink },
  link: { fontSize: 13, fontWeight: '700', color: colors.brand700 },
  change: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', marginTop: 4, marginLeft: 30 },
});
