// "When?" at checkout (25 Dec 2026): as soon as possible, or a time today or tomorrow.
// The server gives the free times (orders/schedule.py) and checks the chosen one again when paying.
import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import client from '../../../api/client';
import { Text } from '../../../components/AppText';
import { useLanguage } from '../../../i18n';
import { colors, radius, lift } from '../../../theme';

export default function WhenCard({ vendorId, value, onChange }) {
  const { t } = useLanguage();
  const [slots, setSlots] = useState([]);
  const [day, setDay] = useState('today');
  useEffect(() => {
    let live = true;
    if (!vendorId) return undefined;
    client.get(`/orders/schedule/${vendorId}/`).then((r) => live && setSlots(r.data?.enabled ? r.data.slots || [] : [])).catch(() => {});
    return () => { live = false; };
  }, [vendorId]);
  if (!slots.length) return null;
  const days = ['today', 'tomorrow'].filter((d) => slots.some((x) => x.day === d));
  const pickLater = () => { const first = slots.find((x) => x.day === day) || slots[0]; setDay(first.day); onChange(first.at); };
  const Choice = ({ on, title, sub, onPress, icon }) => (
    <TouchableOpacity style={[s.choice, on && s.choiceOn]} onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }}>
      <Ionicons name={icon} size={18} color={on ? colors.brand600 : colors.muted} />
      <View style={{ flex: 1 }}><Text style={s.choiceTitle}>{title}</Text><Text style={s.sub}>{sub}</Text></View>
    </TouchableOpacity>
  );
  return (
    <View style={s.card}>
      <Text style={s.title}>{t('sched.title')}</Text>
      <Choice on={!value} icon="flash-outline" title={t('sched.now')} sub={t('sched.nowSub')} onPress={() => onChange('')} />
      <Choice on={!!value} icon="calendar-outline" title={t('sched.later')} sub={t('sched.laterSub')} onPress={pickLater} />
      {!!value && (
        <>
          <View style={s.tabs}>{days.map((d) => (
            <TouchableOpacity key={d} style={[s.tab, day === d && s.tabOn]} onPress={() => { setDay(d); onChange(slots.find((x) => x.day === d).at); }}>
              <Text style={[s.tabText, day === d && { color: '#fff' }]}>{t(d === 'today' ? 'sched.todayTab' : 'sched.tomorrow')}</Text>
            </TouchableOpacity>))}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
            {slots.filter((x) => x.day === day).map((x) => (
              <TouchableOpacity key={x.at} style={[s.slot, value === x.at && s.slotOn]} onPress={() => onChange(x.at)}>
                <Text style={[s.slotText, value === x.at && { color: '#fff' }]}>{x.time}</Text>
              </TouchableOpacity>))}
          </ScrollView>
          <Text style={[s.sub, { marginTop: 6 }]}>{t('sched.hint')}</Text>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: '#0B1F4D' },
  choice: { flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1.5, borderColor: '#E3E9F6', borderRadius: radius.md, padding: 12 },
  choiceOn: { borderColor: colors.brand600, backgroundColor: '#EFF6FF' },
  choiceTitle: { fontSize: 14.5, fontWeight: '700', color: '#0B1F4D' },
  sub: { fontSize: 12, color: '#5B6785', marginTop: 1 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 4 },
  tab: { paddingHorizontal: 16, minHeight: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#E3E9F6', justifyContent: 'center' },
  tabOn: { backgroundColor: '#0B1F4D', borderColor: '#0B1F4D' },
  tabText: { fontWeight: '700', color: '#0B1F4D' },
  slot: { paddingHorizontal: 14, minHeight: 40, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#E3E9F6', justifyContent: 'center' },
  slotOn: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  slotText: { fontWeight: '700', color: '#0B1F4D' },
});
