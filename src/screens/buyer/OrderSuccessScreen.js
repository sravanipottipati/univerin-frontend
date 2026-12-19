import React, { useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, Animated,
} from 'react-native';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../i18n';
import { colors, radius, blend } from '../../theme';
import CardHead from '../../components/CardHead';
import { Button } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
export default function OrderSuccessScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { order, calculatedTotal } = route.params || {};
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1, tension: 50, friction: 5,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1, duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const date = order?.created_at
    ? new Date(order.created_at).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '';

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ── Success Top ── */}
        <View style={styles.successTop}>

          {/* Animated checkmark circle */}
          <Animated.View style={[styles.successCircle, { transform: [{ scale: scaleAnim }] }]}>
            <Ionicons name="checkmark" size={54} color="#0A2472" />
          </Animated.View>

          <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
            <Text style={styles.successTitle}>{t('succ.order_placed')}</Text>
            <Text style={styles.successSubtitle}>
              {t('succ.your_order_has_been_placed')}
            </Text>
          </Animated.View>

          {/* Order ID pill */}
          <View style={styles.orderIdPill}>
            <Ionicons name="receipt-outline" size={14} color="#1669ef" />
            <Text style={styles.orderIdText}>
              {t('succ.order')}{order?.order_number || order?.id?.slice(0, 8).toUpperCase() || '—'}
            </Text>
          </View>
          {/* Estimated Delivery Time */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, backgroundColor: '#EAF1FE', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill }}>
            <Ionicons name="time-outline" size={16} color="#1669ef" />
            <Text style={{ fontSize: 13, color: '#1669ef', fontWeight: '700', flexShrink: 1 }}>
              {t('succ.estimated_delivery')}{' '}{order?.estimated_delivery_time || 30}-{(order?.estimated_delivery_time || 30) + 15}{' '}{t('succ.mins')}
            </Text>
          </View>
        </View>

        {/* ── Order Details ── */}
        <View style={styles.card}>
          <CardHead icon="receipt-outline" title={t('succ.order_details')} />

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Ionicons name="cash-outline" size={16} color="#888" />
              <Text style={[styles.detailLabel, { flexShrink: 1 }]}>{t('succ.total_amount')}</Text>
            </View>
            <Text style={[styles.detailValue, { color: '#1669ef', fontWeight: '800', fontSize: 16 }]}>
              ₹{calculatedTotal ? calculatedTotal.toFixed(1) : order?.total_amount || '0'}
            </Text>
          </View>
          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Ionicons name="wallet-outline" size={16} color="#888" />
              <Text style={styles.detailLabel}>{t('succ.payment')}</Text>
            </View>
            <Text style={[styles.detailValue, { flexShrink: 1 }]}>{order?.payment_mode === 'online' ? t('order.online') : t('succ.cash_on_delivery')}</Text>
          </View>
          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Ionicons name="time-outline" size={16} color="#888" />
              <Text style={styles.detailLabel}>{t('succ.order_time')}</Text>
            </View>
            <Text style={styles.detailValue}>{date || '—'}</Text>
          </View>
          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Ionicons name="bicycle-outline" size={16} color="#888" />
              <Text style={[styles.detailLabel, { flexShrink: 1 }]}>{t('succ.est_delivery')}</Text>
            </View>
            <Text style={[styles.detailValue, { color: '#15803D', fontWeight: '700' }]}>
              {order?.estimated_delivery_time || 30}-{(order?.estimated_delivery_time || 30) + 15} {t('succ.mins')}
            </Text>
          </View>
        </View>



        {/* ── Delivery Address ── */}
        {order?.delivery_address && (
          <View style={styles.card}>
            <CardHead icon="location-outline" title={t('succ.delivering_to')} />
            <View style={styles.addressRow}>
              <Ionicons name="location-outline" size={18} color="#1669ef" />
              <Text style={styles.addressText}>{order.delivery_address}</Text>
            </View>
          </View>
        )}

        {/* ── What Happens Next ── */}
        <View style={styles.card}>
          <CardHead icon="list-outline" title={t('succ.what_happens_next')} />
          {[
            { icon: 'checkmark-circle', color: '#1669ef', text: t('succ.step1') },
            { icon: 'storefront-outline', color: '#F59E0B', text: t('statusDesc.preparing') },
            { icon: 'bicycle-outline', color: '#8B5CF6', text: t('succ.step3') },
            { icon: 'home-outline', color: '#15803D', text: t('succ.step4') },
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <Ionicons name={step.icon} size={20} color={step.color} />
              <Text style={[styles.stepText, i === 0 && { fontWeight: '700', color: '#111' }]}>
                {step.text}
              </Text>
            </View>
          ))}
        </View>

        {/* ── Buttons ── */}
        <Button
          onPress={() => navigation.navigate('OrderDetail', { orderId: order?.id })}
          icon={<Ionicons name="location-outline" size={18} color="#fff" />}
          style={styles.trackBtn}
        >
          {t('succ.track_order')}
        </Button>

        <TouchableOpacity
          style={styles.homeBtn}
          onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}
        >
          <Ionicons name="home-outline" size={18} color="#1669ef" />
          <Text style={[styles.homeBtnText, { flexShrink: 1 }]}>{t('succ.back_to_home')}</Text>
        </TouchableOpacity>

        <View style={{ height: 76 + Math.max(insets.bottom, 24) }} />
      </ScrollView>

      <View style={[styles.bottomTab, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}>
          <Ionicons name="home-outline" size={22} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabel}>{t('succ.home')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Cart' })}>
          <Ionicons name="cart-outline" size={22} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabel}>{t('succ.cart')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'MyOrders' })}>
          <Ionicons name="receipt" size={22} color="#1669ef" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabelActive}>{t('succ.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })}>
          <Ionicons name="person-outline" size={22} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabel}>{t('succ.profile')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },

  successTop: {
    alignItems: 'center', paddingTop: 60,
    paddingBottom: 34, paddingHorizontal: 24, marginBottom: 16,
    borderBottomLeftRadius: 64, borderBottomRightRadius: 64,
    ...blend('linear-gradient(180deg, #0A2472 42%, #33296F 78%, #7A2D63)', '#0A2472'),
  },
  successCircle: {
    width: 100, height: 100, borderRadius: radius.pill,
    backgroundColor: '#FFB648', justifyContent: 'center',
    alignItems: 'center', marginBottom: 34, marginTop: 12,
    boxShadow: '0px 0px 0px 12px rgba(255,182,72,0.2), 0px 0px 0px 26px rgba(255,182,72,0.1)',
  },
  successTitle: {
    fontSize: 30, lineHeight: 40, fontWeight: '800', color: '#fff',
    marginBottom: 10, textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 15, color: '#FFD9A6',
    textAlign: 'center', lineHeight: 22, marginBottom: 20,
  },
  orderIdPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#EAF1FE', borderRadius: radius.pill,
    paddingHorizontal: 16, paddingVertical: 8,
    borderWidth: 1, borderColor: '#D6E4FD',
  },
  orderIdText: { fontSize: 13, color: '#1669ef', fontWeight: '700' },

  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderWidth: 1, borderColor: colors.line },
  cardTitle: { fontSize: 15, fontWeight: 'bold', color: '#111', marginBottom: 14 },
  divider:   { height: 1, backgroundColor: '#F5F7FC', marginVertical: 4 },

  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 8,
  },
  detailLeft:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailLabel: { fontSize: 13, color: '#5B6785' },
  detailValue: { fontSize: 13, fontWeight: '600', color: '#111' },

  shopRow:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopAvatar: {
    width: 48, height: 48, borderRadius: radius.pill,
    backgroundColor: '#1669ef', justifyContent: 'center', alignItems: 'center',
  },
  shopAvatarText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  shopInfo:       { flex: 1 },
  shopName:       { fontSize: 15, fontWeight: 'bold', color: '#111', marginBottom: 2 },
  shopLocation:   { fontSize: 12, color: '#5B6785' },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#EAF1FE', borderRadius: radius.pill,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  statusDot: { width: 6, height: 6, borderRadius: radius.sm, backgroundColor: '#1669ef' },
  statusText: { fontSize: 12, color: '#1669ef', fontWeight: '600' },

  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  addressText: { fontSize: 14, color: '#42506F', lineHeight: 20, flex: 1 },

  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  stepText: { fontSize: 13, color: '#5B6785' },

  trackBtn: { marginHorizontal: 16, marginBottom: 12 },

  homeBtn: {
    backgroundColor: '#fff', borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: '#D6E4FD',
    marginHorizontal: 16, marginBottom: 12,
    padding: 16, alignItems: 'center',
    flexDirection: 'row', justifyContent: 'center', gap: 8,
  },
  homeBtnText: { color: '#1669ef', fontSize: 16, fontWeight: '600' },
  bottomTab: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)',
    paddingBottom: 24, paddingTop: 10,
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  tabItem:        { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel:       { fontSize: 12, color: '#5B6785' },
  tabLabelActive: { fontSize: 12, color: '#1669ef', fontWeight: 'bold' },
});