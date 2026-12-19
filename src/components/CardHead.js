// Card heading used on buyer cards (Checkout, Order details, Profile …): icon, title, optional subtitle and action.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, type } from '../theme';

export default function CardHead({ icon, title, subtitle, optional, right }) {
  return (
    <View style={s.row}>
      <View style={s.iconBox}><Ionicons name={icon} size={20} color={colors.brand600} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>
          {title}
          {optional ? <Text style={s.optional}>  {optional}</Text> : null}
        </Text>
        {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  row:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  iconBox:  { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  title:    { ...type.title, color: colors.ink },
  optional: { ...type.small, fontWeight: '400', color: colors.muted },
  sub:      { ...type.small, color: colors.muted, marginTop: 1 },
});
