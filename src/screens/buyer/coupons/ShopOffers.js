// Dine-in offers on a restaurant's page, with "Get coupon" (founder's addendum A).
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { radius } from '../../../theme';

export default function ShopOffers({ vendorId, navigation }) {
  const { t } = useLanguage();
  const [offers, setOffers] = useState([]);
  const [busy, setBusy] = useState(null);
  const load = useCallback(() => {
    if (!vendorId) return;
    client.get(`/offers/shop/${vendorId}/`).then((r) => setOffers(r.data.offers || [])).catch(() => setOffers([]));
  }, [vendorId]);
  useEffect(() => { load(); }, [load]);
  if (!offers.length) return null;

  const getIt = async (o) => {
    if (o.claimed) { navigation.navigate('MyCoupons'); return; }
    setBusy(o.id);
    try {
      await client.post(`/offers/coupons/${o.id}/claim/`);
      load();
      Alert.alert(t('coupons.savedTitle'), t('coupons.savedMsg'), [
        { text: t('coupons.later'), style: 'cancel' }, { text: t('coupons.showQr'), onPress: () => navigation.navigate('MyCoupons') }]);
    } catch (e) {
      Alert.alert(t('coupons.sorry'), e.response?.data?.error || t('coupons.failed'));
    } finally { setBusy(null); }
  };

  return (
    <View style={s.wrap}>
      <Text style={s.title}>{t('coupons.dineInOffers')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
        {offers.map((o) => (
          <View key={o.id} style={s.card}>
            <View style={s.row}><Ionicons name="pricetag" size={16} color="#B45309" /><Text style={s.head} numberOfLines={2}>{o.headline}</Text></View>
            <Text style={s.sub} numberOfLines={1}>{o.name}{o.first_time_only ? ` · ${t('coupons.newCustomers')}` : ''}</Text>
            <Text style={s.sub}>{o.lifetime ? t('coupons.noEnd') : t('coupons.till', { date: new Date(o.ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) })}{o.start_time ? ` · ${o.start_time}–${o.end_time}` : ''}</Text>
            <TouchableOpacity style={[s.btn, o.claimed && s.btnDone]} onPress={() => getIt(o)} disabled={busy === o.id}>
              <Text style={[s.btnText, o.claimed && { color: '#15803D' }]}>{o.claimed ? t('coupons.saved') : t('coupons.getCoupon')}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingVertical: 12 },
  title: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8, paddingHorizontal: 16 },
  card: { width: 240, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderStyle: 'dashed', borderRadius: radius.md, padding: 12 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  head: { flex: 1, fontSize: 14, fontWeight: '700', color: '#92400E' },
  sub: { fontSize: 12, color: '#78716C', marginTop: 4 },
  btn: { marginTop: 10, backgroundColor: '#1669ef', borderRadius: radius.pill, paddingVertical: 7, alignItems: 'center' },
  btnDone: { backgroundColor: '#DCFCE7' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
