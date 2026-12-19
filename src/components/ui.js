// Shared building blocks from the design system. New and redesigned screens
// use these so buttons, cards and badges look the same everywhere.
import React from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { colors, type, radius, statusColors, lift } from '../theme';

// The label can be given as title="..." or as children (for labels built from several parts).
export function Button({ title, children, onPress, variant = 'primary', disabled, loading, style, icon }) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled || loading} activeOpacity={0.85}
      style={[ui.btn, { backgroundColor: v.bg, borderColor: v.border }, (disabled || loading) && ui.btnOff, style]}>
      {loading ? <ActivityIndicator color={v.text} /> : (
        <>
          {icon}
          <Text style={[ui.btnText, { color: v.text }]}>{children ?? title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}
const VARIANTS = {
  primary:   { bg: colors.brand600, border: colors.brand600, text: '#fff' },
  secondary: { bg: colors.surface,  border: colors.lineStrong, text: colors.ink },
  tonal:     { bg: colors.brand50,  border: colors.brand50, text: colors.brand700 },
  danger:    { bg: colors.danger600, border: colors.danger600, text: '#fff' },
  dangerOutline: { bg: colors.surface, border: colors.danger600, text: colors.danger600 },
};

export const Card = ({ children, style }) => <View style={[ui.card, style]}>{children}</View>;

export function Badge({ label, tone = 'brand', style }) {
  const t = TONES[tone] || TONES.brand;
  return <Text style={[ui.badge, { color: t.text, backgroundColor: t.bg }, style]}>{label}</Text>;
}
const TONES = {
  brand:   { text: colors.brand700,   bg: colors.brand50 },
  success: { text: colors.success700, bg: colors.success50 },
  warning: { text: colors.warning700, bg: colors.warning50 },
  danger:  { text: colors.danger600,  bg: colors.danger50 },
  offer:   { text: colors.accent700,  bg: colors.accent50 },
  neutral: { text: colors.ink2,       bg: '#EEF2F9' },
};

// Order status pill, same on buyer, seller and delivery screens. icon is optional.
export function StatusBadge({ status, label, icon, style }) {
  const c = statusColors[status] || statusColors.placed;
  return (
    <View style={[ui.badgeBox, { backgroundColor: c.bg }, style]}>
      {icon}
      <Text style={[ui.badgeText, { color: c.text }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ emoji, title, subtitle, action }) {
  return (
    <View style={ui.empty}>
      {!!emoji && <Text style={{ fontSize: 44 }}>{emoji}</Text>}
      <Text style={[type.title, { color: colors.ink, marginTop: 10, textAlign: 'center' }]}>{title}</Text>
      {!!subtitle && <Text style={[type.small, { color: colors.muted, marginTop: 6, textAlign: 'center' }]}>{subtitle}</Text>}
      {action}
    </View>
  );
}

const ui = StyleSheet.create({
  btn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1.5, paddingVertical: 13, paddingHorizontal: 18 },
  btnOff:  { opacity: 0.5 },
  btnText: { ...type.bodyBold, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  card:    { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 16 },
  badge:   { ...type.caption, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden', alignSelf: 'flex-start' },
  badgeBox: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { ...type.caption, fontWeight: '700' },
  empty:   { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
});
