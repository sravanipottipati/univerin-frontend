// Every place a delivery partner goes to next, in the best order (sir, 18 Dec 2026).
// Shown only when they carry more than one order. Orders from the same shop, or for the
// same customer, are one stop. Tapping a stop opens that order.
import React from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../i18n';
import { colors, radius, lift } from '../theme';
import { shortOrderNo } from '../utils/orderNo';
import { useKm } from './RouteStrip';

export function groupStops(stops) {
  const out = [];
  (stops || []).forEach((s) => {
    const last = out[out.length - 1];
    if (last && s.same_place && last.kind === s.kind) last.all.push(s);
    else out.push({ ...s, all: [s] });
  });
  return out;
}

// One Google Maps route through all the stops.
export function mapsUrl(groups) {
  const points = groups.filter((g) => !g.here && g.latitude != null && g.longitude != null).map((g) => `${g.latitude},${g.longitude}`);
  if (points.length < 2) return null;
  const end = points.pop();
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(end)}&waypoints=${encodeURIComponent(points.join('|'))}`;
}

export default function StopList({ stops, currentId, onPick, style }) {
  const { t } = useLanguage();
  const km = useKm();
  const groups = groupStops(stops);
  const url = mapsUrl(groups);
  return (
    <View style={[s.box, style]}>
      <Text style={s.title}>{t('many.stops')}</Text>
      {groups.map((g, i) => {
        const pickup = g.kind === 'pickup';
        const on = g.all.some((x) => x.order_id === currentId) && (i === 0 || groups.findIndex((x) => x.all.some((y) => y.order_id === currentId)) === i);
        return (
          <TouchableOpacity key={`${g.kind}${g.order_id}`} style={[s.row, on && s.rowOn]} onPress={() => onPick(g.order_id)} accessibilityRole="button">
            <View style={[s.dot, { backgroundColor: pickup ? colors.brand600 : colors.success700 }]}><Ionicons name={pickup ? 'storefront' : 'home'} size={15} color="#fff" /></View>
            <View style={s.mid}>
              <Text style={s.name} numberOfLines={1}>{i + 1}. {g.title || t('route.customer')}</Text>
              <Text style={s.sub} numberOfLines={2}>
                {t(pickup ? 'many.pickup' : 'many.drop')} {g.all.map((x) => `#${shortOrderNo(x)}`).join(', ')}
                {pickup && g.ready_in_minutes > 0 ? ` · ${t('dpoffer.readyIn', { n: Math.max(...g.all.map((x) => x.ready_in_minutes || 0)) })}` : ''}
              </Text>
            </View>
            <Text style={s.km}>{g.here ? t('many.here') : km(g.km)}</Text>
          </TouchableOpacity>
        );
      })}
      {!!url && (
        <TouchableOpacity style={s.map} onPress={() => Linking.openURL(url).catch(() => {})} accessibilityRole="button">
          <Ionicons name="map-outline" size={18} color={colors.brand700} />
          <Text style={s.mapText}>{t('many.fullRoute')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 6, paddingHorizontal: 8, borderRadius: radius.md },
  rowOn: { backgroundColor: colors.brand50 },
  dot: { width: 30, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  mid: { flex: 1, minWidth: 0 },
  name: { fontSize: 14, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 12, lineHeight: 16, color: colors.ink2, marginTop: 1 },
  km: { fontSize: 13, fontWeight: '800', color: colors.ink },
  map: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 8, marginTop: 8, borderRadius: radius.md, backgroundColor: colors.brand50 },
  mapText: { flexShrink: 1, textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.brand700 },
});
