// Birthday offer: the buyer gives the day and month once (never the year).
import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import Alert from '../../../components/AppAlert';
import { Text } from '../../../components/AppText';
import { colors, radius, lift } from '../../../theme';

const LAST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
export const birthdayText = (t, b) => `${b.day} ${t(`bday.m${b.month}`)}`;

export default function BirthdayCard({ birthday: b, rupees, t, onDone }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(0);
  const [day, setDay] = useState(0);
  const [busy, setBusy] = useState(false);
  const pickMonth = (m) => { setMonth(m); if (day > LAST[m - 1]) setDay(0); };
  const save = () => Alert.alert(t('bday.sureTitle', { date: birthdayText(t, { day, month }) }), t('bday.sureBody'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('bday.save'), onPress: async () => {
      setBusy(true);
      try { await client.post('/offers/rewards/birthday/', { day, month }); await onDone(); }
      catch (e) { Alert.alert(t('common.error'), t('bday.failed')); } finally { setBusy(false); }
    } },
  ]);
  const chip = (key, label, on, press, style) => (
    <TouchableOpacity key={key} style={[s.chip, style, on && s.chipOn]} onPress={press} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.icon}><Ionicons name="gift-outline" size={21} color={colors.rose} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{b.day ? t('bday.yours', { date: birthdayText(t, b) }) : t('bday.title')}</Text>
          <Text style={s.sub}>{t('bday.how', { amount: rupees(b.amount), min: rupees(b.min), days: b.days })}</Text>
        </View>
      </View>
      {!b.day && !open && <TouchableOpacity style={s.btn} onPress={() => setOpen(true)}><Text style={s.btnText}>{t('bday.add')}</Text></TouchableOpacity>}
      {!b.day && open && (
        <View>
          <Text style={s.label}>{t('bday.month')}</Text>
          <View style={s.grid}>{range(12).map((m) => chip(m, t(`bday.m${m}`), month === m, () => pickMonth(m), s.month))}</View>
          {!!month && <>
            <Text style={s.label}>{t('bday.day')}</Text>
            <View style={s.grid}>{range(LAST[month - 1]).map((d) => chip(d, String(d), day === d, () => setDay(d), s.day))}</View>
          </>}
          <Text style={s.sub}>{t('bday.note', { days: b.before })}</Text>
          <TouchableOpacity style={[s.btn, (!day || busy) && { opacity: 0.5 }]} disabled={!day || busy} onPress={save}><Text style={s.btnText}>{t('bday.save')}</Text></TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.accent50, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 3 },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink, marginTop: 14, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  chip: { minHeight: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm },
  chipOn: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  month: { width: '23%' },
  day: { width: '12.4%' },
  btn: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand600, borderRadius: radius.md, minHeight: 46, marginTop: 12 },
  btnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
