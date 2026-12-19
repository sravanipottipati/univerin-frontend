// All the orders of one multi-shop payment on one page. Each order has its own progress, tracking and refund.
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import CardHead from '../../components/CardHead';
import ScreenHeader from '../../components/ScreenHeader';
import { Button, EmptyState, StatusBadge } from '../../components/ui';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../i18n';
import { colors, radius, type, lift } from '../../theme';
import { fetchMultiOrder } from '../../utils/multiShop';

const rupees = (v) => `₹${Number(v).toFixed(2)}`;
const CLOSED = ['cancelled', 'rejected'];

export default function MultiOrderScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { checkoutId, fresh } = route.params;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [billBusy, setBillBusy] = useState(false);

  const load = useCallback(() => fetchMultiOrder(checkoutId)
    .then((d) => { setData(d); setFailed(false); }).catch(() => setFailed(true)), [checkoutId]);
  useFocusEffect(useCallback(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]));

  const back = () => (fresh || !navigation.canGoBack() ? navigation.navigate('BuyerTabs') : navigation.goBack());

  const openBill = async () => {
    setBillBusy(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      const res = await FileSystem.downloadAsync(`${API_BASE_URL}/invoices/multi/${checkoutId}/`,
        `${FileSystem.documentDirectory}platform_fee_${checkoutId}.pdf`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.status !== 200) throw new Error(String(res.status));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(res.uri, { mimeType: 'application/pdf' });
    } catch { Alert.alert(t('common.error'), t('order.invoiceFailed')); } finally { setBillBusy(false); }
  };

  if (!data) {
    return (
      <View style={s.page}>
        <ScreenHeader title={t('multi.ordersTitle')} onBack={back} />
        {failed ? <EmptyState emoji="📶" title={t('multi.loadFailed')} action={<Button style={{ marginTop: 20 }} onPress={load}>{t('multi.tryAgain')}</Button>} />
          : <ActivityIndicator style={{ marginTop: 60 }} size="large" color={colors.brand600} />}
      </View>
    );
  }

  const fee = Number(data.platform_fee) + Number(data.platform_gst);
  return (
    <View style={s.page}>
      <ScreenHeader title={t('multi.ordersTitle')} subtitle={t('multi.shops', { count: data.orders.length })} onBack={back} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.brand600} colors={[colors.brand600]}
          onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {fresh && data.status === 'active' ? (
          <View style={s.done}>
            <View style={s.tick}><Ionicons name="checkmark" size={34} color="#fff" /></View>
            <Text style={s.doneTitle}>{t('multi.placed', { count: data.orders.length })}</Text>
            <Text style={s.doneSub}>{t('multi.separate')}</Text>
          </View>
        ) : <Text style={s.lead}>{t(`multi.status.${data.status}`)}</Text>}

        {data.orders.map((o) => {
          const open = () => navigation.navigate('OrderDetail', { orderId: o.id });
          const closed = CLOSED.includes(o.status);
          const eta = !closed && o.status !== 'delivered' ? o.eta?.eta_minutes : null;
          return (
            <TouchableOpacity key={o.id} style={s.card} activeOpacity={0.9} onPress={open} accessibilityRole="button">
              <View style={s.top}>
                <View style={{ flex: 1 }}>
                  <Text style={s.shop} numberOfLines={1}>{o.shop_name}</Text>
                  <Text style={s.small}>#{o.order_number}</Text>
                </View>
                <StatusBadge status={o.status} label={t(`status.${o.status}`)} />
              </View>
              {(o.items || []).map((i) => <Text key={i.id} style={s.item} numberOfLines={1}>{i.quantity} × {i.product_name}</Text>)}
              {eta != null && (
                <View style={s.line}><Ionicons name="time-outline" size={17} color={colors.success700} />
                  <Text style={[s.lineText, { color: colors.success700 }]}>{t('order.etaLabel')}: {t('order.etaMin', { n: Math.max(1, eta) })}</Text></View>
              )}
              {o.refund && (
                <View style={s.line}><Ionicons name="return-down-back-outline" size={17} color={colors.brand700} />
                  <Text style={s.lineText}>{t(`refund.${o.refund.stage}`, { amount: o.refund.amount ? rupees(o.refund.amount) : '' })}</Text></View>
              )}
              <View style={s.bottom}>
                <Text style={s.amount}>{rupees(o.total_amount)}</Text>
                <View style={s.go}><Text style={s.goText}>{t(closed || o.status === 'delivered' ? 'orders.details' : 'multi.track')}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.brand600} /></View>
              </View>
            </TouchableOpacity>
          );
        })}

        <View style={s.card}>
          <CardHead icon="document-text-outline" title={t('multi.payment')} />
          {data.orders.map((o) => <Row key={o.id} label={o.shop_name} value={rupees(o.total_amount)} />)}
          <Row label={`${t('checkout.platformFeeV2')} + GST (${t('multi.once')})`} value={rupees(fee)} />
          <View style={s.total}><Text style={s.totalLabel}>{t('multi.paidOnline')}</Text><Text style={s.totalValue}>{rupees(data.amount / 100)}</Text></View>
          <Text style={s.small}>{t(data.platform_fee_returned ? 'multi.feeReturned' : 'multi.refundNote')}</Text>
          <Button variant="secondary" style={{ marginTop: 12 }} loading={billBusy} onPress={openBill}>{t('multi.feeBill')}</Button>
        </View>
        <View style={s.card}>
          <CardHead icon="location-outline" title={t('order.deliveringTo')} />
          <Text style={s.address}>{data.delivery_address}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const Row = ({ label, value }) => <View style={s.row}><Text style={s.rowLabel}>{label}</Text><Text style={s.rowValue}>{value}</Text></View>;

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  done: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 24, backgroundColor: colors.surface },
  tick: { width: 64, height: 64, borderRadius: radius.pill, backgroundColor: colors.success700, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { ...type.heading, color: colors.ink, marginTop: 12, textAlign: 'center' },
  doneSub: { ...type.small, color: colors.ink2, marginTop: 4, textAlign: 'center' },
  lead: { ...type.bodyBold, color: colors.ink, marginHorizontal: 16, marginTop: 16 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, marginHorizontal: 16, marginTop: 12, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  shop: { ...type.title, color: colors.ink },
  small: { ...type.small, color: colors.muted },
  item: { ...type.small, color: colors.ink2, marginBottom: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  lineText: { ...type.small, fontWeight: '600', color: colors.brand700, flex: 1 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  amount: { ...type.title, color: colors.ink },
  go: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  goText: { ...type.bodyBold, color: colors.brand600 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  rowLabel: { ...type.small, color: colors.ink2, flex: 1 },
  rowValue: { ...type.small, color: colors.ink, fontWeight: '600' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.brand50, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, marginVertical: 8 },
  totalLabel: { ...type.bodyBold, color: colors.ink },
  totalValue: { ...type.heading, color: colors.brand700 },
  address: { ...type.body, color: colors.ink2 },
});
