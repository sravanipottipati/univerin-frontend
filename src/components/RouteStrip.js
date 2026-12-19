// The delivery route as pictures: partner on a bike → shop → customer, with the
// distance above each arrow (sir, 18 Dec 2026). Each stage shows only what is still ahead:
//   offer            You → Shop → Customer
//   accepted         You → Shop
//   arrived_at_shop  Shop → Customer
//   picked_up        You → Customer (the distance left)
//   arrived_at_buyer nothing: the partner is there
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';

const PLACES = {
  you: { icon: 'bicycle', color: colors.ink },
  shop: { icon: 'storefront', color: colors.brand600 },
  customer: { icon: 'home', color: colors.success700 },
};

const STAGES = {
  offer: (o) => ['you', o.to_shop_km, 'shop', o.shop_to_buyer_km, 'customer'],
  accepted: (o) => ['you', o.to_shop_km, 'shop'],
  arrived_at_shop: (o) => ['shop', o.shop_to_buyer_km, 'customer'],
  picked_up: (o) => ['you', o.to_customer_km ?? o.shop_to_buyer_km, 'customer'],
};

export function useKm() {
  const { t } = useLanguage();
  return (km) => (km === null || km === undefined ? '–' : Number(km) < 0.1 ? t('route.near') : `${Number(km)} ${t('common.km')}`);
}

export default function RouteStrip({ order, stage, style }) {
  const { t } = useLanguage();
  const km = useKm();
  const parts = STAGES[stage]?.(order);
  if (!parts) return null;
  const places = parts.filter((_, i) => i % 2 === 0);
  const spoken = places.slice(1).map((p, i) => `${t(`route.${places[i]}`)} – ${t(`route.${p}`)}: ${km(parts[i * 2 + 1])}`).join('. ');
  return (
    <View style={[s.box, style]} accessible accessibilityLabel={spoken}>
      {parts.map((part, i) => (i % 2 === 0 ? (
        <View key={part} style={s.place}>
          <View style={[s.circle, { backgroundColor: PLACES[part].color }]}><Ionicons name={PLACES[part].icon} size={26} color="#fff" /></View>
          <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit>{t(`route.${part}`)}</Text>
        </View>
      ) : (
        <View key={`leg${i}`} style={s.leg}>
          <Text style={s.km} numberOfLines={1} adjustsFontSizeToFit>{km(part)}</Text>
          <View style={s.arrow}><View style={s.line} /><Ionicons name="caret-forward" size={14} color={colors.brand600} style={s.head} /></View>
        </View>
      )))}
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12, paddingHorizontal: 4, borderRadius: radius.md, backgroundColor: colors.page },
  place: { width: 58, alignItems: 'center' },
  circle: { width: 46, height: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.ink2, marginTop: 4 },
  leg: { flex: 1, height: 46 },      // the arrow sits at the middle of the circles
  km: { fontSize: 13, lineHeight: 16, fontWeight: '800', color: colors.ink, textAlign: 'center', marginHorizontal: -6 },
  arrow: { flexDirection: 'row', alignItems: 'center', height: 14 },
  line: { flex: 1, height: 2, backgroundColor: colors.brand600 },
  head: { marginLeft: -5 },
});
