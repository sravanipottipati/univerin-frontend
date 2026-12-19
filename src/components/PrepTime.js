// Preparation time (founder, 13 Dec 2026): seller picks it when accepting (default 10 min)
// and can add 5 minutes any time with one tap. No confirmations.
import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';

export const PREP_CHOICES = [10, 15, 20, 30];            // on a new order
export const PRODUCT_PREP = [0, 5, 10, 15, 20, 30, 45, 60];   // on a product; 0 = readily available

export function PrepChips({ value, onChange }) {
  const { t } = useLanguage();
  // The order's own suggestion (say 45) is offered next to the usual choices.
  const choices = PREP_CHOICES.includes(value) ? PREP_CHOICES : [...PREP_CHOICES, value].sort((a, b) => a - b);
  return (
    <View style={s.chipsRow}>
      <Text style={s.chipsLabel}>{t('prep.readyIn')}</Text>
      {choices.map((m) => {
        const on = m === value;
        return (
          <TouchableOpacity key={m} style={[s.chip, on && s.chipOn]} onPress={() => onChange(m)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
            <Text style={[s.chipText, on && s.chipTextOn]}>{m === 0 ? t('prep.ready') : t('prep.min', { n: m })}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function minutesLeft(order, now) {
  if (!order?.ready_at) return null;
  return Math.max(0, Math.ceil((new Date(order.ready_at).getTime() - now) / 60000));
}

// "Food ready in 8 min  [+5 min]" — one tap adds 5 minutes.
export function ReadyIn({ order, now, onChanged }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const left = minutesLeft(order, now);
  if (order?.food_ready_at) {
    return (
      <View style={[s.readyRow, s.readyDone]}>
        <Ionicons name="checkmark-circle" size={18} color={colors.success700} />
        <Text style={[s.readyText, { color: colors.success700 }]}>{t('prep.foodIsReady')}</Text>
      </View>
    );
  }
  if (left === null) return null;
  const add = async () => {
    setBusy(true);
    try { await client.post(`/orders/${order.id}/prep-time/`, { add: 5 }); await onChanged?.(); } catch { /* keep as is */ }
    finally { setBusy(false); }
  };
  return (
    <View style={s.readyRow}>
      <Ionicons name="flame-outline" size={16} color={left === 0 ? colors.success700 : colors.warning700} />
      <Text style={[s.readyText, { color: left === 0 ? colors.success700 : colors.warning700 }]}>
        {left === 0 ? t('prep.readyNow') : t('prep.readyInMin', { n: left })}
      </Text>
      <TouchableOpacity style={s.addBtn} onPress={add} disabled={busy} accessibilityLabel={t('prep.add5')}>
        {busy ? <ActivityIndicator size="small" color={colors.brand700} /> : <Text style={s.addText}>{t('prep.add5')}</Text>}
      </TouchableOpacity>
    </View>
  );
}

export function FindingPartner() {
  const { t } = useLanguage();
  return (
    <View style={s.finding}>
      <ActivityIndicator size="small" color={colors.brand600} />
      <Text style={[s.findingText, { flexShrink: 1 }]}>{t('prep.findingPartner')}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, flexWrap: 'wrap' },
  chipsLabel: { fontSize: 13, fontWeight: '700', color: colors.ink2, marginRight: 2 },
  chip: { paddingHorizontal: 12, height: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.deep, borderColor: colors.deep },
  chipText: { fontSize: 13, fontWeight: '700', color: colors.ink2 },
  chipTextOn: { color: '#fff' },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, padding: 8, borderRadius: radius.sm, backgroundColor: colors.warning50 },
  readyDone: { backgroundColor: colors.success50, minHeight: 40 },
  readyText: { flex: 1, fontSize: 14, fontWeight: '700' },
  addBtn: { paddingHorizontal: 12, height: 40, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand600 },
  addText: { fontSize: 13, fontWeight: '800', color: colors.brand700 },
  finding: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 8, borderRadius: radius.sm, backgroundColor: colors.brand50 },
  findingText: { fontSize: 13, fontWeight: '600', color: colors.brand700 },
});
