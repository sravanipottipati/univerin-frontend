// "My availability" (founder's addendum B, 12 Dec 2026): optional preferences
// only. Partners always choose when to go online; nothing here is a shift.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import TimeField from '../../components/TimeField';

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
      Alert.alert(t('dpavail.saved'), t('dpavail.savedMsg'), [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert(t('dpavail.error'), e.response?.data?.error || t('dpavail.saveFailed'));
    } finally { setSaving(false); }
  };

  if (loading) return <View style={[s.container, { justifyContent: 'center' }]}><ActivityIndicator color="#1669ef" /></View>;
  const chip = (label, on, onPress, key) => (
    <TouchableOpacity key={key || label} style={[s.chip, on && s.chipOn]} onPress={onPress}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
  const untilChoices = [[null, t('dpavail.available')], [plusDays(1), t('dpavail.tomorrow')], [plusDays(3), t('dpavail.days3')], [plusDays(7), t('dpavail.week')]];

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
        <Ionicons name="chevron-back" size={22} color="#1669ef" />
        <Text style={s.backText}>{t('dphelp.back')}</Text>
      </TouchableOpacity>
      <Text style={s.title}>{t('dpavail.title')}</Text>
      <Text style={s.sub}>{t('dpavail.sub')}</Text>

      {today && (
        <View style={s.todayCard}>
          <Ionicons name="time-outline" size={20} color="#1669ef" />
          <Text style={s.todayText}>{t('dpavail.onlineToday', { h: Math.floor(today.online_minutes / 60), m: today.online_minutes % 60 })}</Text>
        </View>
      )}

      <Text style={s.label}>{t('dpavail.days')}</Text>
      <View style={s.row}>{DAYS.map((d, i) => chip(t(`dpavail.day.${d}`), days.includes(i), () => setDays(days.includes(i) ? days.filter(x => x !== i) : [...days, i]), d))}</View>

      <Text style={s.label}>{t('dpavail.hours')}</Text>
      <View style={s.row}>
        {chip(t('dpavail.anyTime'), !hasHours, () => setHasHours(false), 'any')}
        {chip(t('dpavail.setHours'), hasHours, () => setHasHours(true), 'set')}
      </View>
      {hasHours && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TimeField style={{ flex: 1 }} label={t('dpavail.from')} value={start} onChange={setStart} />
          <TimeField style={{ flex: 1 }} label={t('dpavail.to')} value={end} onChange={setEnd} />
        </View>
      )}

      {towns.length > 0 && <>
        <Text style={s.label}>{t('dpavail.town')}</Text>
        <View style={s.row}>{towns.map((n) => chip(n, town === n, () => setTown(n)))}</View>
      </>}

      <Text style={s.label}>{t('dpavail.away')}</Text>
      <View style={s.row}>{untilChoices.map(([v, label]) => chip(label, until === v, () => setUntil(v), String(v)))}</View>
      {until && <Text style={s.hint}>{t('dpavail.awayHint', { date: until })}</Text>}

      <Text style={s.label}>{t('dpavail.note')}</Text>
      <TextInput style={s.input} value={note} onChangeText={setNote} maxLength={200} placeholder={t('dpavail.notePh')} placeholderTextColor="#9CA3AF" />

      <Text style={s.hint}>{t('dpavail.footer')}</Text>
      <Button onPress={save} loading={saving} disabled={saving} style={{ marginTop: 16 }}>{t('dpavail.save')}</Button>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  back: { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 12 },
  backText: { fontSize: 16, color: '#1669ef', fontWeight: '600' },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  sub: { fontSize: 13, color: '#6B7280', marginTop: 4, marginBottom: 8 },
  todayCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#EFF6FF', borderRadius: radius.md, padding: 12, marginTop: 8 },
  todayText: { fontSize: 14, color: '#1E3A8A', fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 18, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  chipOn: { backgroundColor: '#1669ef', borderColor: '#1669ef' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111827' },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 8 },
});
