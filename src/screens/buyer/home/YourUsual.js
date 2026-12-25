// "Your usual" on Home (25 Dec 2026): the food this buyer usually orders at this time, one tap to the cart.
// The server decides (orders/usual.py) and only sends food that can be ordered exactly the same now.
import React, { useCallback, useState } from 'react';
import { View, TouchableOpacity, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import Alert from '../../../components/AppAlert';
import { Text } from '../../../components/AppText';
import { useCart } from '../../../context/CartContext';
import { useLanguage } from '../../../i18n';
import { colors, radius, lift } from '../../../theme';
import { thumb } from '../../../utils/imageSize';

const PHOTO = require('../../../../assets/default_product.png');
const rupees = (v) => `₹${Number(v).toFixed(2).replace(/\.00$/, '')}`;

export default function YourUsual({ shops, navigation }) {
  const { t } = useLanguage();
  const { fetchCartFromDb } = useCart();
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(null);
  useFocusEffect(useCallback(() => {
    let live = true;
    client.get('/orders/usual/').then((r) => live && setRows(r.data?.usual || [])).catch(() => {});
    return () => { live = false; };
  }, []));

  const near = new Set(shops.map((x) => String(x.id)));
  const u = rows.find((o) => near.has(String(o.vendor_id)));
  if (!u) return null;

  const why = u.why_kind === 'day' ? t('usual.day', { day: t(`day.${u.why_day}`) })
    : u.why_kind === 'hour' ? t('usual.hour', { time: u.why_time }) : t('usual.times', { n: u.times });

  const order = async () => {
    if (busy) return;
    setBusy(u.order_id);
    try {
      await client.post(`/orders/again/${u.order_id}/`);
      await fetchCartFromDb();
      navigation.navigate('Cart');
    } catch (e) {
      const reason = e.response?.data?.reason;
      Alert.alert(t('common.error'), t(reason === 'closed' ? 'again.closed' : reason === 'gone' ? 'again.gone' : 'again.failed'));
      setRows([]);
    } finally { setBusy(null); }
  };

  return (
    <View style={s.card}>
      <View style={s.head}><Ionicons name="sparkles" size={16} color={colors.brand600} /><Text style={s.title}>{t('usual.title')}</Text></View>
      <TouchableOpacity style={s.top} activeOpacity={0.8} onPress={() => navigation.navigate('ShopDetail', { vendorId: u.vendor_id, shopName: u.shop_name })}>
        <Image source={u.image ? { uri: thumb(u.image, 200) } : PHOTO} style={s.photo} resizeMode="cover" />
        <View style={{ flex: 1 }}>
          <Text style={s.items} numberOfLines={2}>{u.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</Text>
          <Text style={s.shop} numberOfLines={1}>{u.shop_name} · {rupees(u.food_total)}</Text>
          <Text style={s.why} numberOfLines={1}>{why}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity style={s.btn} disabled={!!busy} onPress={order} accessibilityRole="button">
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="flash" size={16} color="#fff" />}
        <Text style={s.btnText}>{t('usual.order')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 14, marginBottom: 4, backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 14, borderWidth: 1.5, borderColor: colors.brand50 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '800', color: colors.brand600 },
  top: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  photo: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.brand50 },
  items: { fontSize: 16, fontWeight: '700', color: colors.ink },
  shop: { fontSize: 13, color: colors.muted, marginTop: 2 },
  why: { fontSize: 12.5, color: colors.brand600, marginTop: 4, fontWeight: '600' },
  btn: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.brand600, borderRadius: radius.md, minHeight: 46 },
  btnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
});
