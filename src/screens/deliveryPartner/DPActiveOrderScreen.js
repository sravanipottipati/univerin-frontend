import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Platform, StatusBar, Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
const STEPS = [
  { key: 'accepted',         label: 'Heading to Shop',   next: 'arrived_at_shop',  buttonLabel: 'Arrived at Shop' },
  { key: 'arrived_at_shop',  label: 'At the Shop',       next: 'picked_up',        buttonLabel: 'Order Picked Up' },
  { key: 'picked_up',        label: 'Heading to Buyer',  next: 'arrived_at_buyer', buttonLabel: 'Arrived at Buyer' },
  { key: 'arrived_at_buyer', label: 'At Buyer Location', next: null,               buttonLabel: 'Enter Delivery OTP' },
];

export default function DPActiveOrderScreen({ route, navigation }) {
  const { t } = useLanguage();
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

  useEffect(() => {
    fetchOrder();
  }, []);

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
        <ActivityIndicator size="large" color="#1669ef" />
      </View>
    );
  }

  if (!order) return null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingBottom: 20,
        paddingTop: Platform.OS === 'ios' ? 70 : (StatusBar.currentHeight || 24) + 20,
      }}
    >
      <Text style={styles.orderNumber}>{t('dpact.order')}{order.order_number}</Text>

      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Ionicons name="storefront-outline" size={18} color="#6B7280" />
          <Text style={styles.infoText}>{order.shop_name}</Text>
        </View>
        <Text style={styles.addressText}>{order.shop_address}</Text>
        <TouchableOpacity
          style={styles.navigateButton}
          onPress={() => openNavigation(
            order.shop_latitude, order.shop_longitude, order.shop_address
          )}
        >
          <Ionicons name="navigate-outline" size={17} color="#1669ef" />
          <Text style={styles.navigateText}>{t('dpact.navigate_to_shop')}</Text>
        </TouchableOpacity>
        <View style={styles.divider} />
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={18} color="#6B7280" />
          <Text style={styles.infoText}>{t('dpact.delivery_address')}</Text>
        </View>
        <Text style={styles.addressText}>{order.delivery_address}</Text>
        <TouchableOpacity
          style={styles.navigateButton}
          onPress={() => openNavigation(
            order.delivery_latitude, order.delivery_longitude, order.delivery_address
          )}
        >
          <Ionicons name="navigate-outline" size={17} color="#1669ef" />
          <Text style={styles.navigateText}>{t('dpact.navigate_to_buyer')}</Text>
        </TouchableOpacity>
        {order.contact_phone ? (
          <>
            <View style={styles.divider} />
            <View style={styles.contactRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactLabel}>{order.is_receiver_phone ? t('dpo.receiver') : t('dpo.customer')}</Text>
                {order.customer_name && !order.is_receiver_phone ? <Text style={styles.contactName}>{order.customer_name}</Text> : null}
                <Text style={styles.contactPhone}>+91 {order.contact_phone}</Text>
              </View>
              <TouchableOpacity
                style={styles.callBtn}
                accessibilityLabel={t('dpo.call')}
                onPress={() => Linking.openURL(`tel:${order.contact_phone}`).catch(() => Alert.alert(t('dpo.call'), t('dpo.callFailed')))}
              >
                <Ionicons name="call" size={16} color="#fff" />
                <Text style={styles.callText}>{t('dpo.call')}</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.itemsCard}>
        <Text style={styles.itemsTitle}>{t('dpact.order_items')}</Text>
        {Array.isArray(order.items) && order.items.length > 0 ? (
          order.items.map((item, index) => (
            <View key={index} style={styles.itemRow}>
              <Text style={styles.itemName}>
                {item.product_name} × {item.quantity}
              </Text>
              <Text style={styles.itemPrice}>₹{item.price}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.addressText}>{t('dpact.item_details_unavailable')}</Text>
        )}
      </View>

      <View style={styles.stepperCard}>
        {STEPS.map((step, index) => {
          const isDone = index < currentStepIndex;
          const isCurrent = index === currentStepIndex;
          return (
            <View key={step.key} style={styles.stepRow}>
              <View style={[
                styles.stepDot,
                isDone && styles.stepDotDone,
                isCurrent && styles.stepDotCurrent,
              ]}>
                {isDone && <Ionicons name="checkmark" size={12} color="#fff" />}
              </View>
              <Text style={[styles.stepLabel, isCurrent && styles.stepLabelCurrent]}>
                {t(`dpact.step.${step.key}`)}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.paymentCard}>
        <Text style={styles.paymentLabel}>
          {order.payment_mode === 'cod' ? t('dpact.collectCod', { amount: order.total_amount }) : t('dpact.prepaid')}
        </Text>
      </View>

      <Button
        onPress={handleAdvance}
        disabled={updating}
        loading={updating}
        style={styles.actionBtn}
      >
        {currentStep ? t(`dpact.btn.${currentStep.key}`) : null}
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  orderNumber: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 16 },
  infoCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.lg, padding: 16, marginBottom: 16,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  infoText: { fontSize: 14, fontWeight: '600', color: '#111827' },
  contactRow:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  contactLabel: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  contactName:  { fontSize: 15, color: '#111827', fontWeight: '700', marginTop: 2 },
  contactPhone: { fontSize: 14, color: '#374151', marginTop: 2 },
  callBtn:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#16A34A', borderRadius: radius.pill, paddingHorizontal: 16, minHeight: 44 },
  callText:     { color: '#fff', fontSize: 14, fontWeight: '800' },
  addressText: { fontSize: 13, color: '#6B7280', marginLeft: 26, marginBottom: 8 },
  divider: { height: 1, backgroundColor: '#F0EFEA', marginVertical: 8 },
  navigateButton: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, marginLeft: 26, paddingVertical: 8,
  },
  navigateText: {
    color: '#1669ef', fontSize: 13, fontWeight: '700',
  },
  itemsCard: {
    borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: radius.lg, padding: 16, marginBottom: 16,
  },
  itemsTitle: {
    fontSize: 15, fontWeight: '700',
    color: '#111827', marginBottom: 12,
  },
  itemRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', gap: 12, marginBottom: 8,
  },
  itemName: {
    flex: 1, fontSize: 13, color: '#374151',
  },
  itemPrice: {
    fontSize: 13, fontWeight: '600', color: '#111827',
  },
  stepperCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.lg, padding: 16, marginBottom: 16,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  stepDot: {
    width: 22, height: 22, borderRadius: radius.md, borderWidth: 2, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  stepDotCurrent: { borderColor: '#1669ef', borderWidth: 3 },
  stepLabel: { fontSize: 14, color: '#6B7280' },
  stepLabelCurrent: { color: '#111827', fontWeight: '700' },
  paymentCard: {
    backgroundColor: '#FFFBEB', borderRadius: radius.md, padding: 12, marginBottom: 20,
  },
  paymentLabel: { fontSize: 13, color: '#92400E', fontWeight: '600', textAlign: 'center' },
  actionBtn: { },
});