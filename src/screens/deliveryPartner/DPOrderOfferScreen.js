import React, { useState, useCallback } from 'react';
import {
  View, StyleSheet, TouchableOpacity, FlatList,
  ActivityIndicator, RefreshControl, Linking,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius, lift, sunset } from '../../theme';
import { comboOf, comboLine } from '../../utils/combo';
import RouteStrip from '../../components/RouteStrip';
import { ringFor } from '../../utils/orderRing';
import { loadPartnerOrders } from '../../utils/partnerOrders';
import { shortOrderNo } from '../../utils/orderNo';
import PartnerTabs from '../../components/PartnerTabs';
export default function DPOrderOfferScreen({ navigation }) {
  const { t } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
  const [mine, setMine] = useState([]);       // Orders tab (founder, 1 Jan 2027): deliveries in hand

  const fetchOrders = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const res = await client.get('/dp/orders/available/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(res.data);
      if (Array.isArray(res.data)) ringFor(res.data.map((o) => o.id));
      loadPartnerOrders().then((r) => setMine(r.orders || [])).catch(() => {});
    } catch (e) {
      // silent fail on background refresh, only alert on manual pull
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let fetching = false;

      const refreshOrders = async () => {
        if (!active || fetching) return;
        fetching = true;
        try {
          await fetchOrders();
        } finally {
          fetching = false;
        }
      };

      setLoading(true);
      refreshOrders();

      const interval = setInterval(refreshOrders, 10000);

      return () => {
        active = false;
        clearInterval(interval);
      };
    }, [])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const openNavigation = async (latitude, longitude, address) => {
    const lat = Number(latitude);
    const lng = Number(longitude);

    const hasCoordinates =
      latitude !== null && latitude !== undefined &&
      longitude !== null && longitude !== undefined &&
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

    const destination = hasCoordinates
      ? `${lat},${lng}`
      : address?.trim();

    if (!destination) {
      Alert.alert(t('dpoffer.location_unavailable'), t('dpoffer.no_navigation_location_is_available'));
      return;
    }

    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

    try {
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(t('dpoffer.navigation_error'), t('dpoffer.unable_to_open_google_maps'));
    }
  };

  const handleAccept = async (orderId) => {
    setAcceptingId(orderId);
    try {
      const token = await AsyncStorage.getItem('access_token');
      await client.post(
        `/dp/orders/${orderId}/accept/`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      navigation.reset({ index: 1, routes: [{ name: 'DPHome' }, { name: 'DPActiveOrder', params: { orderId } }] });
    } catch (e) {
      const msg = e.response?.data?.error || t('dpoffer.acceptFailed');
      Alert.alert(t('dpoffer.error'), msg);
      fetchOrders(); // refresh list since this one is likely gone now
    } finally {
      setAcceptingId(null);
    }
  };

  const handleReject = async (orderId) => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      await client.post(
        `/dp/orders/${orderId}/reject/`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (e) {
      // ignore
    }
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#1669ef" />
      </SafeAreaView>
    );
  }

  const money = (v) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn}
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('DPHome')}
          accessibilityLabel={t('dpoffer.backA11y')}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('dpoffer.available_orders')}</Text>
          <Text style={styles.subtitle}>{t('dpoffer.delivery_opportunities_near_you')}</Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={handleRefresh} disabled={refreshing} accessibilityLabel={t('dpoffer.refreshA11y')}>
          <Ionicons name="refresh" size={21} color="#fff" />
        </TouchableOpacity>
      </View>
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListHeaderComponent={
          <View>
            {mine.length > 0 && <Text style={styles.sectionTitle}>{t('orders.inHand')}</Text>}
            {mine.map((o) => (
              <TouchableOpacity key={o.id} style={styles.mineRow} onPress={() => navigation.navigate('DPActiveOrder', { orderId: o.id })} accessibilityRole="button">
                <Ionicons name="navigate" size={20} color={colors.brand700} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.mineTitle} numberOfLines={1}>#{shortOrderNo(o)} · {o.shop_name}</Text>
                  <Text style={styles.mineSub} numberOfLines={1}>{t('orders.youGet', { amount: `₹${Math.round(Number(o.pay_total ?? o.delivery_fee ?? 0))}` })} · {t('orders.value', { amount: `₹${Math.round(Number(o.food_value || 0))}` })}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.disabled} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.mineRow} onPress={() => navigation.navigate('DPTakeOver')} accessibilityRole="button">
              <Ionicons name="swap-horizontal" size={20} color={colors.brand700} />
              <View style={{ flex: 1 }}>
                <Text style={styles.mineTitle}>{t('takeover.title')}</Text>
                <Text style={styles.mineSub}>{t('takeover.homeSub')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.disabled} />
            </TouchableOpacity>
            {orders.length > 0 && <Text style={styles.sectionTitle}>{t('orders.newOnes')}</Text>}
          </View>
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.brand600} colors={[colors.brand600]} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}><Ionicons name="radio-outline" size={36} color={colors.brand600} /></View>
            <Text style={styles.emptyText}>{t('dpoffer.no_orders_available_yet')}</Text>
            <Text style={styles.emptySubtext}>{t('dpoffer.new_delivery_requests_will_appear')}</Text>
            <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh} disabled={refreshing}>
              <Ionicons name="refresh" size={18} color={colors.brand700} />
              <Text style={[styles.refreshButtonText, { flexShrink: 1 }]}>{refreshing ? t('dpoffer.refreshing') : t('dpoffer.refresh')}</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const cod = item.payment_mode === 'cod';
          const earn = item.pay_total ?? item.delivery_fee;
          return (
            <View style={styles.card}>
              {/* What the partner earns */}
              <View style={styles.earnBar}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.earnLabel}>{t('dpoffer.youEarn')}</Text>
                  <Text style={styles.earnValue}>{money(earn)}</Text>
                  {item.food_value != null && <Text style={styles.earnSub}>{t('offer.orderValue')}: {money(item.food_value)}</Text>}
                </View>
                {Number(item.pay_bonus) > 0 && (
                  <View style={styles.bonusPill}><Ionicons name="flash" size={14} color={colors.warning700} />
                    <Text style={styles.bonusText}>+{money(item.pay_bonus)} {t('dpearn.bonus')}</Text></View>
                )}
              </View>

              {/* Already on a delivery: what this order adds (sir, 18 Dec 2026) */}
              {!!item.offer_kind && item.offer_kind !== 'normal' && (
                <View style={[styles.extra, item.offer_kind === 'any_route' && styles.extraOther]}>
                  <Ionicons name={item.offer_kind === 'same_route' ? 'git-merge-outline' : 'hourglass-outline'} size={20} color={item.offer_kind === 'same_route' ? colors.success700 : colors.warning700} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.extraTitle, { color: item.offer_kind === 'same_route' ? colors.success700 : colors.warning700 }]}>{t(`many.offer.${item.offer_kind}`)}</Text>
                    <Text style={styles.extraText}>{t('many.extraKm', { km: Number(item.extra_km || 0) })}{item.extra_minutes > 0 ? ` · ${t('many.extraMin', { n: item.extra_minutes })}` : ''}</Text>
                  </View>
                </View>
              )}

              {/* Distances as pictures (sir, 18 Dec 2026) + when the food is ready */}
              <RouteStrip order={item} stage="offer" style={styles.route} />
              {item.ready_in_minutes != null && (
                <View style={styles.readyRow}>
                  <Ionicons name="flame-outline" size={15} color={colors.warning700} />
                  <Text style={[styles.readyText, { flexShrink: 1 }]}>{item.ready_in_minutes > 0 ? t('dpoffer.readyIn', { n: item.ready_in_minutes }) : t('prep.readyNow')}</Text>
                </View>
              )}

              {/* Route */}
              <View style={styles.stop}>
                <View style={[styles.stopDot, { backgroundColor: colors.brand600 }]}><Ionicons name="storefront" size={14} color="#fff" /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.stopLabel}>{t('dpoffer.pickupFrom')}</Text>
                  <Text style={styles.stopTitle} numberOfLines={1}>{item.shop_name}</Text>
                  <Text style={styles.stopAddr} numberOfLines={2}>{item.shop_address}</Text>
                </View>
                <TouchableOpacity style={styles.mapBtn} onPress={() => openNavigation(item.shop_latitude, item.shop_longitude, item.shop_address)} accessibilityLabel={t('dpoffer.navigate_to_shop')}>
                  <Ionicons name="navigate" size={18} color={colors.brand700} />
                </TouchableOpacity>
              </View>
              <View style={styles.stopLine} />
              <View style={styles.stop}>
                <View style={[styles.stopDot, { backgroundColor: colors.success700 }]}><Ionicons name="home" size={14} color="#fff" /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.stopLabel}>{t('dpoffer.dropAt')}</Text>
                  <Text style={styles.stopAddr} numberOfLines={3}>{item.delivery_address}</Text>
                </View>
                <TouchableOpacity style={styles.mapBtn} onPress={() => openNavigation(item.delivery_latitude, item.delivery_longitude, item.delivery_address)} accessibilityLabel={t('dpoffer.navigate_to_buyer')}>
                  <Ionicons name="navigate" size={18} color={colors.brand700} />
                </TouchableOpacity>
              </View>

              {/* Items */}
              <View style={styles.items}>
                <Text style={styles.itemsTitle}>{t('dpoffer.order_items')}</Text>
                {Array.isArray(item.items) && item.items.length > 0 ? item.items.map((product, index) => (
                  <View key={index}>
                    <Text style={styles.itemName}>{product.quantity} × {product.product_name}{product.prep_minutes != null ? `  ·  ${product.prep_minutes === 0 ? t('prep.readily') : t('prep.min', { n: product.prep_minutes })}` : ''}</Text>
                    {comboOf(product).map((c, ci) => <Text key={ci} style={styles.comboLine}>• {comboLine(c)}</Text>)}
                  </View>
                )) : <Text style={styles.itemName}>{t('dpoffer.item_details_unavailable')}</Text>}
              </View>

              {/* Payment */}
              <View style={[styles.payBar, cod ? styles.payCod : styles.payPaid]}>
                <Ionicons name={cod ? 'cash-outline' : 'checkmark-circle-outline'} size={18} color={cod ? colors.warning700 : colors.success700} />
                <Text style={[styles.payText, { color: cod ? colors.warning700 : colors.success700 }, { flexShrink: 1 }]}>
                  {cod ? t('dpoffer.collectCash', { amount: money(item.total_amount) }) : t('dpoffer.paidOnline')}
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: colors.muted, textAlign: 'center', marginBottom: 8 }}>{t('dpoffer.passHint')}</Text>
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAccept(item.id)} disabled={acceptingId === item.id}>
                  {acceptingId === item.id ? <ActivityIndicator color="#fff" /> : <Text style={styles.acceptText} numberOfLines={1} adjustsFontSizeToFit>{t('dpoffer.accept')}</Text>}
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    <PartnerTabs navigation={navigation} active="orders" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  iconBtn: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: '#fff'},
  subtitle: { fontSize: 12, color: '#FFD9A6', marginTop: 2 },

  emptyState: { alignItems: 'center', marginTop: 60, padding: 24, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: 10 },
  emptyIcon: { width: 72, height: 72, borderRadius: radius.pill, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptySubtext: { fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: 'center' },
  refreshButton: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 18, borderRadius: radius.md, backgroundColor: colors.brand50, marginTop: 6 },
  refreshButtonText: { color: colors.brand700, fontWeight: '700', fontSize: 14 },

  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, marginBottom: 14, overflow: 'hidden' },
  earnBar: { flexDirection: 'row', alignItems: 'center', gap: 10, ...sunset, paddingHorizontal: 16, paddingVertical: 12 },
  earnLabel: { fontSize: 12, color: '#FFD9A6' },
  earnValue: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: '#fff' },
  earnSub: { fontSize: 13, color: '#E0F2E9', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 6, marginBottom: 8 },
  mineRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, marginBottom: 10 },
  mineTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  mineSub: { fontSize: 13, color: colors.ink2, marginTop: 2 },
  bonusPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.warning50 },
  bonusText: { fontSize: 12, fontWeight: '800', color: colors.warning700 },

  stop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingTop: 14 },
  stopDot: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  stopLine: { width: 2, height: 10, backgroundColor: colors.line, marginLeft: 29 },
  stopLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  stopTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 1 },
  stopAddr: { fontSize: 13, lineHeight: 18, color: colors.ink2, marginTop: 1 },
  mapBtn: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },

  items: { marginHorizontal: 16, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, gap: 3 },
  itemsTitle: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 2 },
  itemName: { fontSize: 14, color: colors.ink },
  comboLine: { fontSize: 12, color: colors.muted, marginLeft: 14 },
  route: { marginHorizontal: 16, marginTop: 12 },
  extra: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.success50 },
  extraOther: { backgroundColor: colors.warning50 },
  extraTitle: { fontSize: 14, fontWeight: '800' },
  extraText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.ink2, marginTop: 1 },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 16, marginTop: 8 },
  readyText: { fontSize: 13, fontWeight: '700', color: colors.warning700 },

  payBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12, padding: 10, borderRadius: radius.md },
  payCod: { backgroundColor: colors.warning50 },
  payPaid: { backgroundColor: colors.success50 },
  payText: { fontSize: 14, fontWeight: '700' },

  actionRow: { flexDirection: 'row', gap: 10, padding: 16 },
  declineBtn: { flex: 1, minHeight: 52, paddingHorizontal: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  declineText: { fontSize: 15, fontWeight: '700', color: colors.ink2 },
  acceptBtn: { flex: 2, minHeight: 52, paddingHorizontal: 4, borderRadius: radius.md, backgroundColor: colors.success700, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 17, fontWeight: '800', color: '#fff' },
});
