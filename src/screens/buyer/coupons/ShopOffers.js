// Offers on a restaurant's page: UNIVERIN's own for online orders (used at checkout),
// and the restaurant's dine-in offers with "Get coupon" (founder's addendum A).
import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, } from 'react-native';
import Alert from '../../../components/AppAlert';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { radius } from '../../../theme';

export default function ShopOffers({ vendorId, navigation }) {
  const { t } = useLanguage();
  const [offers, setOffers] = useState([]);
  const [ours, setOurs] = useState([]);
  const [busy, setBusy] = useState(null);
  const load = useCallback(() => {
    if (!vendorId) return;
    client.get(`/offers/shop/${vendorId}/`).then((r) => { setOffers(r.data.offers || []); setOurs(r.data.univerin_offers || []); })
      .catch(() => { setOffers([]); setOurs([]); });
  }, [vendorId]);
  useEffect(() => { load(); }, [load]);
  if (!offers.length && !ours.length) return null;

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
      {ours.length > 0 && <>
        <Text style={s.title}>{t('coupons.onlineOffers')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
          {ours.map((o) => (
            <View key={o.id} style={[s.card, s.ourCard]}>
              <View style={s.row}><Ionicons name="gift" size={16} color="#1669ef" /><Text style={[s.head, s.ourHead]} numberOfLines={3}>{o.headline}</Text></View>
              <Text style={s.sub}>{o.lifetime ? t('coupons.noEnd') : t('coupons.till', { date: new Date(new Date(o.ends_at).getTime() - 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) })}</Text>
              <Text style={s.sub}>{t('coupons.atCheckout', { code: o.code })}</Text>
            </View>
          ))}
        </ScrollView>
      </>}
      {offers.length > 0 && <>
        <Text style={[s.title, ours.length > 0 && { marginTop: 14 }]}>{t('coupons.dineInOffers')}</Text>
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
      </>}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingVertical: 12 },
  title: { fontSize: 15, fontWeight: '700', color: '#0B1F4D', marginBottom: 8, paddingHorizontal: 16 },
  card: { width: 240, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderStyle: 'dashed', borderRadius: radius.md, padding: 12 },
  ourCard: { backgroundColor: '#EAF1FE', borderColor: '#BFDBFE' },
  ourHead: { color: '#1E40AF' },
  row: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  head: { flex: 1, fontSize: 14, fontWeight: '700', color: '#92400E' },
  sub: { fontSize: 12, color: '#78716C', marginTop: 4 },
  btn: { marginTop: 10, backgroundColor: '#1669ef', borderRadius: radius.pill, paddingVertical: 7, alignItems: 'center' },
  btnDone: { backgroundColor: '#DCFCE7' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
