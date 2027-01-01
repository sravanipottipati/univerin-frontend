// Big new-order card for delivery partners (founder, 1 Jan 2027): shown on top of Home the moment an
// offer comes, and in the Orders tab. Shop, distances, order value without GST, "You get Rs X",
// and big Accept / Decline buttons.
import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';

const rs = (v) => `₹${Math.round(Number(v || 0)).toLocaleString('en-IN')}`;
const km = (v) => (v == null ? null : `${Number(v).toFixed(1)} km`);

export default function DPOfferCard({ item, onAccept, onDecline, onOpen, busy }) {
  const { t } = useLanguage();
  const [left, setLeft] = useState(item.expires_in ?? null);
  useEffect(() => {
    setLeft(item.expires_in ?? null);
    if (item.expires_in == null) return undefined;
    const timer = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [item.id, item.expires_in]);
  const earn = item.pay_total ?? item.delivery_fee;
  const cod = item.payment_mode === 'cod';
  const extra = item.offer_kind && item.offer_kind !== 'normal';
  const total = item.to_shop_km != null && item.shop_to_buyer_km != null ? Number(item.to_shop_km) + Number(item.shop_to_buyer_km) : null;
  return (
    <View style={s.card} accessibilityLabel={t('offer.a11y', { shop: item.shop_name, amount: rs(earn) })}>
      <View style={s.top}>
        <View style={s.badge}><Ionicons name="flash" size={14} color="#fff" /><Text style={s.badgeText}>{extra ? t('offer.oneMore') : t('offer.new')}</Text></View>
        {left != null && <Text style={s.timer}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text>}
      </View>
      <Text style={s.getLabel}>{t('offer.youGet')}</Text>
      <Text style={s.get}>{rs(earn)}</Text>
      {Number(item.pay_bonus) > 0 && <Text style={s.bonus}>{t('offer.withBonus', { amount: rs(item.pay_bonus) })}</Text>}
      <View style={s.facts}>
        <Fact icon="receipt-outline" label={t('offer.orderValue')} value={rs(item.food_value)} />
        <Fact icon="storefront-outline" label={t('offer.toShop')} value={km(item.to_shop_km) || '—'} />
        <Fact icon="navigate-outline" label={t('offer.totalTrip')} value={km(total) || '—'} />
      </View>
      <TouchableOpacity onPress={onOpen} accessibilityRole="button">
        <Text style={s.shop} numberOfLines={1}>{item.shop_name}</Text>
        <Text style={s.addr} numberOfLines={1}>{t('offer.dropNear', { place: (item.delivery_address || '').split(',').slice(-3, -1).join(',').trim() || '—' })}</Text>
        {cod && <Text style={s.cod}>{t('offer.collectCash', { amount: rs(item.total_amount) })}</Text>}
        <Text style={s.more}>{t('offer.seeDetails')}</Text>
      </TouchableOpacity>
      <View style={s.row}>
        <TouchableOpacity style={s.decline} onPress={onDecline} disabled={busy} accessibilityRole="button">
          <Text style={s.declineText}>{t('offer.decline')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.accept} onPress={onAccept} disabled={busy} accessibilityRole="button">
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.acceptText}>{t('offer.accept')}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Fact({ icon, label, value }) {
  return (
    <View style={s.fact}>
      <Ionicons name={icon} size={16} color={colors.brand700} />
      <Text style={s.factValue} numberOfLines={1}>{value}</Text>
      <Text style={s.factLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 16, borderWidth: 2, borderColor: colors.success700, marginBottom: 14, boxShadow: '0px 8px 24px rgba(11,31,77,0.14)' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.success700, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  timer: { fontSize: 16, fontWeight: '800', color: colors.warning700 },
  getLabel: { marginTop: 10, fontSize: 13, color: colors.ink2 },
  get: { fontSize: 40, fontWeight: '900', color: colors.success700, lineHeight: 46 },
  bonus: { fontSize: 13, color: colors.warning700, fontWeight: '700' },
  facts: { flexDirection: 'row', gap: 8, marginTop: 12 },
  fact: { flex: 1, backgroundColor: colors.page, borderRadius: radius.md, padding: 10, alignItems: 'center', gap: 2 },
  factValue: { fontSize: 16, fontWeight: '800', color: colors.ink },
  factLabel: { fontSize: 11, color: colors.muted },
  shop: { marginTop: 12, fontSize: 17, fontWeight: '800', color: colors.ink },
  addr: { fontSize: 13, color: colors.ink2, marginTop: 2 },
  cod: { fontSize: 13, color: colors.danger600, fontWeight: '700', marginTop: 4 },
  more: { fontSize: 13, color: colors.brand600, fontWeight: '700', marginTop: 6 },
  row: { flexDirection: 'row', gap: 10, marginTop: 14 },
  decline: { flex: 1, minHeight: 56, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  declineText: { fontSize: 16, fontWeight: '700', color: colors.ink2 },
  accept: { flex: 2, minHeight: 56, borderRadius: radius.md, backgroundColor: colors.success700, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 19, fontWeight: '900', color: '#fff' },
});
