// Order again on Home: the buyer's last orders from shops that deliver here, one tap to the cart.
// The server gives today's prices and leaves out what cannot be ordered now.
import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, Image, StyleSheet, ActivityIndicator, Dimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import Alert from '../../../components/AppAlert';
import { Text } from '../../../components/AppText';
import { useCart } from '../../../context/CartContext';
import { useLanguage } from '../../../i18n';
import { colors, radius, lift } from '../../../theme';
import { thumb } from '../../../utils/imageSize';
import { closedLabel } from '../../../utils/shopOpen';
import { hs } from './styles';

const PHOTO = require('../../../../assets/default_product.png');
const rupees = (v) => `₹${Number(v).toFixed(2).replace(/\.00$/, '')}`;

const WIDE = Dimensions.get('window').width;   // fit small phones (31 Dec 2026)

export default function OrderAgain({ shops, navigation }) {
  const { t } = useLanguage();
  const { fetchCartFromDb } = useCart();
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(null);
  const load = useCallback(() => client.get('/orders/again/').then((r) => setOrders(r.data?.orders || [])).catch(() => {}), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const near = new Set(shops.map((x) => String(x.id)));
  const shown = orders.filter((o) => near.has(String(o.vendor_id)));
  if (!shown.length) return null;

  const again = async (o) => {
    if (busy) return;
    setBusy(o.order_id);
    try {
      const { data } = await client.post(`/orders/again/${o.order_id}/`);
      await fetchCartFromDb();
      if (data.left_out?.length) {
        Alert.alert(t('again.partTitle'), t('again.partBody', { items: data.left_out.join(', ') }),
          [{ text: t('orders.viewCart'), onPress: () => navigation.navigate('Cart') }]);
      } else navigation.navigate('Cart');
    } catch (e) {
      const reason = e.response?.data?.reason;
      Alert.alert(t('common.error'), t(reason === 'closed' ? 'again.closed' : reason === 'gone' ? 'again.gone' : 'again.failed'));
      load();
    } finally { setBusy(null); }
  };

  return (
    <>
      <View style={hs.sectionHead}><Text style={hs.sectionTitle}>{t('again.title')}</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.list}>
        {shown.map((o) => (
          <View key={o.order_id} style={[s.card, shown.length === 1 && { width: Math.min(320, WIDE - 32) }]}>
            <TouchableOpacity style={s.top} activeOpacity={0.8} onPress={() => navigation.navigate('ShopDetail', { vendorId: o.vendor_id, shopName: o.shop_name })}>
              <Image source={o.image ? { uri: thumb(o.image, 200) } : PHOTO} style={s.photo} resizeMode="cover" />
              <View style={{ flex: 1 }}>
                <Text style={s.shop} numberOfLines={1}>{o.shop_name}</Text>
                <Text style={s.items} numberOfLines={2}>{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</Text>
              </View>
            </TouchableOpacity>
            <View style={s.foot}>
              <Text style={s.price}>{rupees(o.food_total)}</Text>
              {o.is_open ? (
                <TouchableOpacity style={s.btn} disabled={!!busy} onPress={() => again(o)} accessibilityRole="button">
                  {busy === o.order_id ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="refresh" size={16} color="#fff" />}
                  <Text style={s.btnText}>{t('orders.reorder')}</Text>
                </TouchableOpacity>
              ) : <Text style={s.closed} numberOfLines={2}>{closedLabel(o, t)}</Text>}
            </View>
          </View>
        ))}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 10, gap: 12 },
  card: { width: 276, backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 12, justifyContent: 'space-between' },
  top: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  photo: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.brand50 },
  shop: { fontSize: 16, fontWeight: '700', color: colors.ink },
  items: { fontSize: 13, color: colors.muted, marginTop: 2 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12 },
  price: { fontSize: 17, fontWeight: '800', color: colors.ink },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.brand600, borderRadius: radius.md, paddingHorizontal: 16, minHeight: 42 },
  btnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  closed: { flexShrink: 1, fontSize: 13, fontWeight: '700', color: colors.danger600, textAlign: 'right' },
});
