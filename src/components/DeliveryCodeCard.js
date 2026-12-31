// Buyer's home screen: the delivery code, big, while the food is on the way (founder, 31 Dec 2026).
import React, { useCallback, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import client from '../api/client';

export default function DeliveryCodeCard({ navigation, t }) {
  const [rows, setRows] = useState([]);
  useFocusEffect(useCallback(() => {
    let live = true;
    const load = () => client.get('/orders/on-the-way/').then((r) => live && setRows(r.data?.orders || [])).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => { live = false; clearInterval(timer); };
  }, []));
  if (!rows.length) return null;
  return rows.map((o) => (
    <TouchableOpacity key={o.id} style={s.card} activeOpacity={0.9} onPress={() => navigation.navigate('OrderDetail', { orderId: o.id })}>
      <View style={s.row}>
        <Ionicons name="bicycle" size={20} color="#fff" />
        <Text style={s.title} numberOfLines={1}>
          {o.dp_status === 'arrived_at_buyer' ? t('code.here', { name: o.rider_name || t('code.partner') }) : t('code.onWay', { shop: o.shop_name })}
        </Text>
      </View>
      <Text style={s.label}>{t('code.give')}</Text>
      <Text style={s.code} accessibilityLabel={o.delivery_otp.split('').join(' ')}>{o.delivery_otp.split('').join(' ')}</Text>
      <Text style={s.sub}>{t('code.sub')}</Text>
    </TouchableOpacity>
  ));
}

const s = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, padding: 16, borderRadius: 18, backgroundColor: '#1257C7' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '800' },
  label: { color: '#D6E4FD', fontSize: 13, marginTop: 10 },
  code: { color: '#fff', fontSize: 40, fontWeight: '900', letterSpacing: 4, marginTop: 2 },
  sub: { color: '#D6E4FD', fontSize: 12, marginTop: 4 },
});
