// Restaurant coupons and UNIVERIN's own offers at checkout. Only one is used per order.
// The server picks the best coupon automatically; the buyer can change or remove it.
import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, } from 'react-native';
import { Text, TextInput } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../../i18n';
import { radius, lift } from '../../../theme';

// A buyer reward shows its name, not its long code.
const label = (t, c) => (!c.reward ? c.code : c.kind === 'repeat' ? t('rw.forOrders', { n: c.milestone }) : c.kind === 'first' ? t('rw.first') : c.name);

export default function CouponCard({ meta, choice, setChoice }) {
  const { t } = useLanguage();
  const [typed, setTyped] = useState('');
  const applied = meta?.coupon;
  const available = (meta?.available || []).filter((c) => c.code !== applied?.code);
  if (!applied && !available.length && !meta?.error && choice === 'auto') return null;
  return (
    <View style={s.card}>
      <View style={s.head}><Ionicons name="pricetags-outline" size={18} color="#B45309" /><Text style={s.title}>{t('checkout.coupons')}</Text></View>
      {applied ? (
        <View style={s.applied}>
          <View style={{ flex: 1 }}>
            <Text style={s.appliedCode}>{label(t, applied)} · {t('checkout.youSave', { amount: Number(applied.discount).toFixed(2) })}</Text>
            <Text style={s.sub}>{applied.headline}</Text>
            {applied.paid_by === 'univerin' && <Text style={s.ours}>{t(applied.reward ? 'rw.yours' : 'checkout.univerinOffer')}</Text>}
          </View>
          <TouchableOpacity onPress={() => setChoice('')}><Text style={s.remove}>{t('checkout.removeCoupon')}</Text></TouchableOpacity>
        </View>
      ) : null}
      {meta?.error ? <Text style={s.error}>{meta.error}</Text> : null}
      {available.map((c) => (
        <TouchableOpacity key={c.code} style={s.option} onPress={() => setChoice(c.code)}>
          <View style={{ flex: 1 }}><Text style={s.optCode}>{label(t, c)}</Text><Text style={s.sub}>{c.headline}</Text>
            {c.paid_by === 'univerin' && <Text style={s.ours}>{t(c.reward ? 'rw.yours' : 'checkout.univerinOffer')}</Text>}</View>
          <Text style={s.apply}>{t('checkout.applyCoupon')}</Text>
        </TouchableOpacity>
      ))}
      <View style={s.row}>
        <TextInput style={s.input} value={typed} onChangeText={(x) => setTyped(x.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          placeholder={t('checkout.couponCodePh')} placeholderTextColor="#9CA3AF" autoCapitalize="characters" />
        <TouchableOpacity style={[s.btn, !typed && { opacity: 0.5 }]} disabled={!typed} onPress={() => { setChoice(typed); setTyped(''); }}>
          <Text style={s.btnText}>{t('checkout.applyCoupon')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginHorizontal: 16, marginTop: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  title: { fontSize: 15, fontWeight: '700', color: '#0B1F4D' },
  applied: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F0FDF4', borderRadius: radius.md, padding: 10, borderWidth: 1, borderColor: '#BBF7D0' },
  appliedCode: { fontSize: 14, fontWeight: '700', color: '#15803D' },
  sub: { fontSize: 12, color: '#5B6785', marginTop: 2 },
  ours: { fontSize: 12, fontWeight: '700', color: '#1669ef', marginTop: 2 },
  remove: { color: '#B91C1C', fontWeight: '700', fontSize: 13 },
  error: { color: '#B91C1C', fontSize: 13, marginTop: 6 },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2F9' },
  optCode: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  apply: { color: '#1669ef', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  btn: { backgroundColor: '#1669ef', borderRadius: radius.md, paddingHorizontal: 16, justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
});
