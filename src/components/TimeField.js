// A tap-to-pick time like "2:30 PM" (hour, minutes, AM/PM chips in a sheet).
import React, { useState } from 'react';
import { Modal, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../i18n';
import { radius } from '../theme';
import { Button } from './ui';
import BottomSpace from './BottomSpace';

const HOURS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const MINUTES = ['00', '15', '30', '45'];

export default function TimeField({ label, value, onChange, style }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(value || '') || [null, '9', '00', 'AM'];
  const [h, setH] = useState(m[1]);
  const [mi, setMi] = useState(MINUTES.includes(m[2]) ? m[2] : '00');
  const [ap, setAp] = useState(m[3]);
  const chip = (txt, on, press) => (
    <TouchableOpacity key={txt} onPress={press} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{txt}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={style}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TouchableOpacity style={s.input} onPress={() => setOpen(true)}>
        <Ionicons name="time-outline" size={18} color="#42506F" />
        <Text style={s.value}>{value}</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.back}>
          <View style={s.sheet}>
            <Text style={s.title}>{label}</Text>
            <Text style={s.label}>{t('vreg.hour')}</Text>
            <View style={s.grid}>{HOURS.map(x => chip(x, h === x, () => setH(x)))}</View>
            <Text style={s.label}>{t('vreg.minutes')}</Text>
            <View style={s.grid}>{MINUTES.map(x => chip(x, mi === x, () => setMi(x)))}</View>
            <View style={[s.grid, { marginTop: 8 }]}>{['AM', 'PM'].map(x => chip(x, ap === x, () => setAp(x)))}</View>
            <Button onPress={() => { onChange(`${h}:${mi} ${ap}`); setOpen(false); }} style={{ marginTop: 16 }}>
              {t('vreg.set')}{' '}{h}:{mi} {ap}
            </Button>
            <BottomSpace have={20} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: '#42506F', marginBottom: 6, marginTop: 12 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#fff' },
  value: { fontSize: 15, color: '#0B1F4D' },
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  title: { fontSize: 17, fontWeight: '700', color: '#0B1F4D', marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minWidth: 48, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E6EAF2', backgroundColor: '#F5F7FC' },
  chipOn: { backgroundColor: '#1669ef', borderColor: '#1669ef' },
  chipText: { fontSize: 14, fontWeight: '600', color: '#42506F' },
  chipTextOn: { color: '#fff' },
});
