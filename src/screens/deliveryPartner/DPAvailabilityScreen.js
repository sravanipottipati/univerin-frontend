// "My availability" (founder's addendum B, 12 Dec 2026): optional preferences
// only. Partners always choose when to go online; nothing here is a shift.
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PartnerTabs from '../../components/PartnerTabs';
import { Button } from '../../components/ui';
import TimeField from '../../components/TimeField';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// "14:30" ⇄ "2:30 PM"
const to12 = (hhmm) => {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const to24 = (txt) => {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(txt || '');
  if (!m) return null;
  const h = (Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
};
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

export default function DPAvailabilityScreen({ navigation }) {
  const { t } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [days, setDays] = useState([]);
  const [hasHours, setHasHours] = useState(false);
  const [start, setStart] = useState('10:00 AM');
  const [end, setEnd] = useState('10:00 PM');
  const [town, setTown] = useState('');
  const [towns, setTowns] = useState([]);
  const [until, setUntil] = useState(null);
  const [note, setNote] = useState('');
  const [today, setToday] = useState(null);

  useEffect(() => {
    client.get('/towns/').then((r) => setTowns(r.data?.towns || [])).catch(() => {});
    client.get('/dp/availability/').then((r) => {
      const p = r.data.preferences || {};
      setDays(p.days || []);
      if (p.start_time && p.end_time) { setHasHours(true); setStart(to12(p.start_time)); setEnd(to12(p.end_time)); }
      setTown(p.preferred_town || '');
      setUntil(p.unavailable_until || null);
      setNote(p.note || '');
      setToday(r.data.today);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await client.put('/dp/availability/', {
        days, preferred_town: town, unavailable_until: until, note,
        start_time: hasHours ? to24(start) : null, end_time: hasHours ? to24(end) : null,
      });
      Alert.alert(t('dpavail.saved'), t('dpavail.savedMsg'));
    } catch (e) {
      Alert.alert(t('dpavail.error'), e.response?.data?.error || t('dpavail.saveFailed'));
    } finally { setSaving(false); }
  };

  if (loading) return <View style={[s.container, { justifyContent: 'center' }]}><ActivityIndicator color={colors.brand600} /></View>;
  const chip = (label, on, onPress, key) => (
    <TouchableOpacity key={key || label} style={[s.chip, on && s.chipOn]} onPress={onPress}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
  const untilChoices = [[null, t('dpavail.available')], [plusDays(1), t('dpavail.tomorrow')], [plusDays(3), t('dpavail.days3')], [plusDays(7), t('dpavail.week')]];

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>{t('dpavail.title')}</Text>
      </View>
      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110 + insets.bottom + kb.bottomPad }} keyboardShouldPersistTaps="handled">
        <Text style={s.sub}>{t('dpavail.sub')}</Text>

        {today && (
          <View style={s.todayCard}>
            <Ionicons name="time-outline" size={20} color={colors.brand700} />
            <Text style={[s.todayText, { flexShrink: 1 }]}>{t('dpavail.onlineToday', { h: Math.floor(today.online_minutes / 60), m: today.online_minutes % 60 })}</Text>
          </View>
        )}

        <View style={s.card}>
          <Text style={[s.label, { marginTop: 0 }]}>{t('dpavail.days')}</Text>
          <View style={s.row}>{DAYS.map((d, i) => chip(t(`dpavail.day.${d}`), days.includes(i), () => setDays(days.includes(i) ? days.filter(x => x !== i) : [...days, i]), d))}</View>

          <Text style={s.label}>{t('dpavail.hours')}</Text>
          <View style={s.row}>
            {chip(t('dpavail.anyTime'), !hasHours, () => setHasHours(false), 'any')}
            {chip(t('dpavail.setHours'), hasHours, () => setHasHours(true), 'set')}
          </View>
          {hasHours && (
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
              <TimeField style={{ flex: 1 }} label={t('dpavail.from')} value={start} onChange={setStart} />
              <TimeField style={{ flex: 1 }} label={t('dpavail.to')} value={end} onChange={setEnd} />
            </View>
          )}

          {towns.length > 0 && <>
            <Text style={s.label}>{t('dpavail.town')}</Text>
            <View style={s.row}>{towns.map((n) => chip(n, town === n, () => setTown(n)))}</View>
          </>}
        </View>

        <View style={s.card}>
          <Text style={[s.label, { marginTop: 0 }]}>{t('dpavail.away')}</Text>
          <View style={s.row}>{untilChoices.map(([v, label]) => chip(label, until === v, () => setUntil(v), String(v)))}</View>
          {until && <Text style={s.hint}>{t('dpavail.awayHint', { date: until })}</Text>}

          <Text style={s.label}>{t('dpavail.note')}</Text>
          <TextInput style={s.input} value={note} onChangeText={setNote} maxLength={200} placeholder={t('dpavail.notePh')} placeholderTextColor={colors.disabled} />
        </View>

        <Text style={s.hint}>{t('dpavail.footer')}</Text>
        <Button onPress={save} loading={saving} disabled={saving} style={{ marginTop: 16 }}>{t('dpavail.save')}</Button>
      </ScrollView>
      <PartnerTabs navigation={navigation} active="hours" />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  header: { backgroundColor: '#0A2472', paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: '#fff'},
  sub: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  todayCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.brand50, borderRadius: radius.md, padding: 12, marginTop: 12 },
  todayText: { fontSize: 14, color: colors.brand700, fontWeight: '700' },
  card: { marginTop: 12, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14 },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 16, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, height: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.deep, borderColor: colors.deep },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.ink2 },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, paddingHorizontal: 12, height: 48, fontSize: 15, color: colors.ink },
  hint: { fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: 10 },
});
