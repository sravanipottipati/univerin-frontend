// The Veg mode switch (green when on).
import React from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { useLanguage } from '../i18n';
import { setVegMode, useVegMode } from '../utils/vegMode';

export default function VegSwitch({ style }) {
  const { t } = useLanguage();
  const on = useVegMode();
  return (
    <TouchableOpacity style={[s.box, on && s.boxOn, style]} onPress={() => setVegMode(!on)} accessibilityRole="switch"
      accessibilityState={{ checked: on }} accessibilityLabel={t('veg.mode')} activeOpacity={0.85}>
      <View style={[s.track, on && s.trackOn]}><View style={[s.knob, on && s.knobOn]} /></View>
      <Text style={[s.label, on && s.labelOn]}>{t('veg.short')}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 10, minHeight: 48 },
  boxOn: { backgroundColor: '#F0FDF4' },
  track: { width: 32, height: 18, borderRadius: 9, backgroundColor: '#CBD5E1', padding: 2 },
  trackOn: { backgroundColor: '#15803D' },
  knob: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff' },
  knobOn: { transform: [{ translateX: 14 }] },
  label: { fontSize: 14, fontWeight: '800', color: '#0B1F4D' },
  labelOn: { color: '#15803D' },
});
