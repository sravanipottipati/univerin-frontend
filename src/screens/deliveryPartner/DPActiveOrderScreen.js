import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Platform, StatusBar, Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { comboOf, comboLine } from '../../utils/combo';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SwipeButton from '../../components/SwipeButton';
import RouteStrip, { useKm } from '../../components/RouteStrip';
import { shortOrderNo } from '../../utils/orderNo';
const STEPS = [
  { key: 'accepted',         label: 'Heading to Shop',   next: 'arrived_at_shop',  buttonLabel: 'Arrived at Shop' },
  { key: 'arrived_at_shop',  label: 'At the Shop',       next: 'picked_up',        buttonLabel: 'Order Picked Up' },
  { key: 'picked_up',        label: 'Heading to Buyer',  next: 'arrived_at_buyer', buttonLabel: 'Arrived at Buyer' },
  { key: 'arrived_at_buyer', label: 'At Buyer Location', next: null,               buttonLabel: 'Enter Delivery OTP' },
];

export default function DPActiveOrderScreen({ route, navigation }) {
  const { t } = useLanguage();
  const km = useKm();
  const insets = useSafeAreaInsets();
  const { orderId } = route.params;
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const fetchOrder = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const res = await client.get('/dp/orders/active/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data) {
        setOrder(res.data);
      } else {
        navigation.replace('DPHome');
      }
    } catch (e) {
      Alert.alert(t('dpact.error'), t('dpact.failed_to_load_order_details'));
    } finally {
      setLoading(false);
    }
  };

  // Also after coming back from the pickup scan.
  useFocusEffect(useCallback(() => {
    fetchOrder();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));

  // If the customer cancels, take the partner home instead of leaving an old order open.
  const activeId = order?.id;
  useFocusEffect(useCallback(() => {
    if (!activeId) return undefined;
    let live = true;
    const timer = setInterval(async () => {
      try {
        const res = await client.get('/dp/orders/active/');
        if (!live) return;
        if (res.data) {
          // Still running: keep the distances and the food-ready time fresh while riding.
          const { to_shop_km, to_customer_km, shop_to_buyer_km, ready_in_minutes } = res.data;
          setOrder((o) => (o?.id === res.data.id ? { ...o, to_shop_km, to_customer_km, shop_to_buyer_km, ready_in_minutes } : o));
          return;
        }
        live = false;
        clearInterval(timer);
        Alert.alert(t('cancel.dpTitle'), t('cancel.dpMsg'));
        navigation.replace('DPHome');
      } catch { /* try again next time */ }
    }, 15000);
    return () => { live = false; clearInterval(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]));

  const currentStepIndex = order ? STEPS.findIndex((s) => s.key === order.dp_status) : -1;
  const currentStep = currentStepIndex >= 0 ? STEPS[currentStepIndex] : null;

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
      Alert.alert(t('dpact.location_unavailable'), t('dpact.no_navigation_location_is_available'));
      return;
    }

    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

    try {
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(t('dpact.navigation_error'), t('dpact.unable_to_open_google_maps'));
    }
  };

  const handleAdvance = async () => {
    if (!currentStep) return;

    if (currentStep.next === null) {
      navigation.navigate('DPDeliveryOtp', { orderId: order.id });
      return;
    }

    if (currentStep.next === 'picked_up') {
      navigation.navigate('DPPickup', { orderId: order.id, number: shortOrderNo(order) });
      return;
    }

    setUpdating(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      await client.post(
        `/dp/orders/${order.id}/status/`,
        { dp_status: currentStep.next },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchOrder();
    } catch (e) {
      const msg = e.response?.data?.error || t('dpact.updateFailed');
      Alert.alert(t('dpact.error'), msg);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.brand600} />
      </View>
    );
  }

  if (!order) return null;

  // Before pickup the rider goes to the shop; after pickup, to the customer.
  const toShop = currentStepIndex <= 1;
  const cod = order.payment_mode === 'cod';
  const money = (v) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;
  const dest = toShop
    ? { icon: 'storefront', color: colors.brand600, label: t('dpoffer.pickupFrom'), title: order.shop_name, addr: order.shop_address,
        go: () => openNavigation(order.shop_latitude, order.shop_longitude, order.shop_address), goLabel: t('dpact.navigate_to_shop') }
    : { icon: 'home', color: colors.success700, label: t('dpoffer.dropAt'), title: order.customer_name && !order.is_receiver_phone ? order.customer_name : t('dpo.customer'),
        addr: order.delivery_address, go: () => openNavigation(order.delivery_latitude, order.delivery_longitude, order.delivery_address), goLabel: t('dpact.navigate_to_buyer') };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('DPHome')} accessibilityLabel={t('dpoffer.backA11y')}>
          <Ionicons name="arrow-back" size={22} color={colors.ink} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('dpact.order')}{shortOrderNo(order)}</Text>
          <Text style={styles.subtitle}>{currentStep ? t(`dpact.step.${currentStep.key}`) : ''}</Text>
        </View>
        {order.pay_total ? <View style={styles.earnPill}><Text style={styles.earnPillText}>{money(order.pay_total)}</Text></View> : null}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 120 + insets.bottom }}>
        {/* Progress */}
        <View style={styles.steps}>
          {STEPS.map((step, index) => {
            const done = index < currentStepIndex;
            const cur = index === currentStepIndex;
            return (
              <View key={step.key} style={styles.stepCol}>
                <View style={[styles.stepBar, (done || cur) && { backgroundColor: done ? colors.success700 : colors.brand600 }]} />
                <Text style={[styles.stepText, cur && styles.stepTextOn]} numberOfLines={2} maxFontSizeMultiplier={1.1}>{t(`dpact.short.${step.key}`)}</Text>
              </View>
            );
          })}
        </View>

        {/* Where to go now */}
        <View style={styles.card}>
          <View style={styles.destHead}>
            <View style={[styles.destIcon, { backgroundColor: dest.color }]}><Ionicons name={dest.icon} size={18} color="#fff" /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.destLabel}>{dest.label}</Text>
              <Text style={styles.destTitle} numberOfLines={1}>{dest.title}</Text>
            </View>
          </View>
          <Text style={styles.addr}>{dest.addr}</Text>
          {/* Only the part of the route that is still ahead (sir, 18 Dec 2026) */}
          <RouteStrip order={order} stage={order.dp_status} style={styles.route} />
          {order.dp_status === 'arrived_at_buyer' && <Text style={styles.stageNote}>{t('route.atCustomer')}</Text>}
          {toShop && order.ready_in_minutes != null && (
            <View style={styles.readyRow}>
              <Ionicons name="flame-outline" size={16} color={colors.warning700} />
              <Text style={[styles.readyText, { flexShrink: 1 }]}>{order.ready_in_minutes > 0 ? t('dpoffer.readyIn', { n: order.ready_in_minutes }) : t('prep.readyNow')}</Text>
            </View>
          )}
          <View style={styles.destActions}>
            {order.dp_status !== 'arrived_at_shop' && (
              <TouchableOpacity style={styles.navBtn} onPress={dest.go}>
                <Ionicons name="navigate" size={18} color="#fff" />
                <Text style={styles.navText}>{dest.goLabel}</Text>
              </TouchableOpacity>
            )}
            {!toShop && order.contact_phone ? (
              <TouchableOpacity style={styles.callBtn} accessibilityLabel={t('dpo.call')}
                onPress={() => Linking.openURL(`tel:${order.contact_phone}`).catch(() => Alert.alert(t('dpo.call'), t('dpo.callFailed')))}>
                <Ionicons name="call" size={18} color={colors.success700} />
                <Text style={styles.callText}>{t('dpo.call')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {!toShop && order.contact_phone ? (
            <Text style={styles.contact}>{order.is_receiver_phone ? t('dpo.receiver') : t('dpo.customer')}: +91 {order.contact_phone}</Text>
          ) : null}
        </View>

        {/* Payment */}
        <View style={[styles.payBar, cod ? styles.payCod : styles.payPaid]}>
          <Ionicons name={cod ? 'cash-outline' : 'checkmark-circle-outline'} size={20} color={cod ? colors.warning700 : colors.success700} />
          <Text style={[styles.payText, { color: cod ? colors.warning700 : colors.success700 }]}>
            {cod ? t('dpact.collectCod', { amount: order.total_amount }) : t('dpact.prepaid')}
          </Text>
        </View>

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.itemsTitle}>{t('dpact.order_items')}</Text>
          {Array.isArray(order.items) && order.items.length > 0 ? order.items.map((item, index) => (
            <View key={index}>
              <Text style={styles.itemName}>{item.quantity} × {item.product_name}{item.prep_minutes != null ? `  ·  ${item.prep_minutes === 0 ? t('prep.readily') : t('prep.min', { n: item.prep_minutes })}` : ''}</Text>
              {comboOf(item).map((c, ci) => <Text key={ci} style={styles.comboLine}>• {comboLine(c)}</Text>)}
            </View>
          )) : <Text style={styles.addr}>{t('dpact.item_details_unavailable')}</Text>}
        </View>

        {/* Where the food goes next. After pickup the shop is no longer needed, so nothing is shown. */}
        {toShop && (
          <View style={[styles.card, styles.otherStop]}>
            <Ionicons name="home-outline" size={18} color={colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.destLabel}>{t('dpoffer.dropAt')}{order.dp_status === 'accepted' && order.shop_to_buyer_km != null ? ` · ${t('route.fromShop', { km: km(order.shop_to_buyer_km) })}` : ''}</Text>
              <Text style={styles.otherText} numberOfLines={2}>{order.delivery_address}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Next step */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <SwipeButton key={order.dp_status} height={60} label={currentStep ? t(`dpact.btn.${currentStep.key}`) : ''}
          color={currentStep?.next === null ? colors.success700 : colors.brand600}
          disabled={!currentStep} busy={updating} onDone={handleAdvance} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  iconBtn: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  subtitle: { fontSize: 13, fontWeight: '600', color: colors.brand700, marginTop: 1 },
  earnPill: { paddingHorizontal: 12, height: 32, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.success50 },
  earnPillText: { fontSize: 14, fontWeight: '800', color: colors.success700 },

  steps: { flexDirection: 'row', gap: 6 },
  stepCol: { flex: 1, gap: 6 },
  stepBar: { height: 6, borderRadius: 3, backgroundColor: colors.line },
  stepText: { textAlign: 'center', fontSize: 12, lineHeight: 15, color: colors.muted },
  stepTextOn: { color: colors.ink, fontWeight: '700' },

  card: { marginTop: 12, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  destHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  destIcon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  destLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  destTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 1 },
  addr: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginTop: 10 },
  destActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  navBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, paddingHorizontal: 8, borderRadius: radius.md, backgroundColor: colors.brand600 },
  navText: { flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', color: '#fff' },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, borderColor: '#BBF7D0', backgroundColor: colors.success50 },
  callText: { fontSize: 15, fontWeight: '700', color: colors.success700 },
  contact: { fontSize: 12, color: colors.muted, marginTop: 8 },

  payBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 12, borderRadius: radius.md },
  payCod: { backgroundColor: colors.warning50, borderWidth: 1, borderColor: '#FED7AA' },
  payPaid: { backgroundColor: colors.success50 },
  payText: { flex: 1, fontSize: 15, fontWeight: '800' },

  itemsTitle: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 6 },
  itemName: { fontSize: 15, color: colors.ink, marginTop: 2 },
  comboLine: { fontSize: 13, color: colors.muted, marginLeft: 14 },
  route: { marginTop: 12 },
  stageNote: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.success700, marginTop: 10 },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  readyText: { fontSize: 14, fontWeight: '700', color: colors.warning700 },
  otherStop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  otherText: { fontSize: 13, lineHeight: 18, color: colors.ink2, marginTop: 2 },

  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
});
