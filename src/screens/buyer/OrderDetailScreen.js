import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import MapView, { Marker } from 'react-native-maps';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Image,
  useWindowDimensions, Platform, Share,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../i18n';
import CustomisationLines from '../../components/CustomisationLines';
import { colors, radius, type, lift } from '../../theme';
import CardHead from '../../components/CardHead';

const DEFAULT_PRODUCT_IMG = require('../../../assets/default_product.png');
import { Button } from '../../components/ui';
import { ServerBill } from './checkout/BillCard';
import CancelOtpSheet from '../../components/CancelOtpSheet';
import BottomSpace from '../../components/BottomSpace';

const STATUS_INFO = {
  placed:     { label: 'Order Placed',      icon: 'receipt-outline',          color: '#B45309', bg: '#FFF7ED', desc: 'Your order has been placed successfully!' },
  accepted:   { label: 'Order Accepted',    icon: 'checkmark-circle-outline', color: '#1257C7', bg: '#EAF1FE', desc: 'Shop has accepted your order!' },
  preparing:  { label: 'Preparing',         icon: 'restaurant-outline',       color: '#B45309', bg: '#FFF7ED', desc: 'Shop is preparing your order' },
  dispatched: { label: 'Out for Delivery',  icon: 'bicycle-outline',          color: '#1257C7', bg: '#EAF1FE', desc: 'Your order is on the way!' },
  delivered:  { label: 'Delivered',         icon: 'home-outline',             color: '#15803D', bg: '#F0FDF4', desc: 'Order delivered successfully!' },
  cancelled:  { label: 'Cancelled',         icon: 'close-circle-outline',     color: '#DC2626', bg: '#FEF2F2', desc: 'This order was cancelled' },
  rejected:   { label: 'Rejected by Shop',  icon: 'close-circle-outline',     color: '#DC2626', bg: '#FEF2F2', desc: 'Shop rejected this order' },
};

const STEPS = [
  { key: 'placed',     label: 'Order\nPlaced',    icon: 'receipt-outline',          activeIcon: 'receipt' },
  { key: 'accepted',   label: 'Accepted',         icon: 'checkmark-circle-outline', activeIcon: 'checkmark-circle' },
  { key: 'preparing',  label: 'Preparing',        icon: 'restaurant-outline',       activeIcon: 'restaurant' },
  { key: 'dispatched', label: 'Out for\nDelivery',icon: 'bicycle-outline',          activeIcon: 'bicycle' },
  { key: 'delivered',  label: 'Delivered',        icon: 'home-outline',             activeIcon: 'home' },
];

const STATUSES = ['placed', 'accepted', 'preparing', 'dispatched', 'delivered'];


const TRACKING_STAGES = [
  'accepted', 'arrived_at_shop', 'picked_up', 'arrived_at_buyer'
];

function BuyerLiveTrackingMap({ orderId }) {
  const { t } = useLanguage();
  const [location, setLocation] = useState(null);
  const [message, setMessage] = useState('Finding your delivery partner...');
  const [updatedAt, setUpdatedAt] = useState(null);

  // The partner glides to each new GPS place instead of jumping, and the map follows.
  const map = useRef(null);
  const pin = useRef(null);
  const first = useRef(null);
  if (location && !first.current) first.current = location;
  if (!location) first.current = null;
  useEffect(() => {
    if (!location || location === first.current) return;
    map.current?.animateToRegion({ ...location, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 1500);
    if (Platform.OS === 'android') pin.current?.animateMarkerToCoordinate?.(location, 1500);
  }, [location]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let fetching = false;

      const refresh = async () => {
        if (!active || fetching) return;
        fetching = true;

        try {
          const res = await client.get(`/orders/${orderId}/tracking/`);
          if (!active) return;

          const data = res.data;
          if (
            data.tracking_available &&
            Number.isFinite(Number(data.latitude)) &&
            Number.isFinite(Number(data.longitude)) &&
            data.latitude !== null &&
            data.longitude !== null
          ) {
            setLocation({
              latitude: Number(data.latitude),
              longitude: Number(data.longitude),
            });
            setUpdatedAt(data.updated_at);
            setMessage('');
          } else {
            setLocation(null);
            setUpdatedAt(null);
            setMessage(t('order.waitingGps'));
          }
        } catch (error) {
          if (!active) return;
          setLocation(null);
          setUpdatedAt(null);
          setMessage(t('order.liveUnavailable'));
          console.log('Buyer tracking error:', error?.response?.status || error.message);
        } finally {
          fetching = false;
        }
      };

      refresh();
      const timer = setInterval(refresh, 15000);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [orderId])
  );

  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Ionicons name="navigate-circle-outline" size={23} color="#1669ef" />
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#0B1F4D', flexShrink: 1 }}>
          {t('order.trackTitle')}
        </Text>
      </View>

      {location ? (
        <>
          <MapView
            style={{ width: '100%', height: 290, borderRadius: radius.md }}
            initialRegion={{ ...first.current, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
            ref={map}
            scrollEnabled
            zoomEnabled
          >
            <Marker
              ref={pin}
              coordinate={Platform.OS === 'android' ? first.current : location}
              anchor={{ x: 0.5, y: 0.5 }}
              title={t('order.partnerMarker')}
              description="Latest available GPS location"
            >
              <View style={styles.pin}><Ionicons name="bicycle" size={24} color="#fff" /></View>
            </Marker>
          </MapView>
          <Text style={{ color: '#64748B', fontSize: 12, marginTop: 10 }}>
            {t('order.liveGps', { time: updatedAt ? new Date(updatedAt).toLocaleTimeString() : t('order.unavailable') })}
          </Text>
        </>
      ) : (
        <View style={{
          minHeight: 110, justifyContent: 'center', alignItems: 'center',
          backgroundColor: '#F1F5F9', borderRadius: radius.md, padding: 16
        }}>
          <Ionicons name="location-outline" size={27} color="#94A3B8" />
          <Text style={{ color: '#64748B', textAlign: 'center', marginTop: 8 }}>
            {message}
          </Text>
        </View>
      )}

      <Text style={{ color: '#64748B', fontSize: 12, marginTop: 10 }}>
        {t('order.refreshNote')}
      </Text>
    </View>
  );
}

export default function OrderDetailScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { orderId }         = route.params;
  const { width }           = useWindowDimensions();
  const [order, setOrder]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);

  const fetchOrder = async () => {
    try {
      const res = await client.get(`/orders/${orderId}/`);
      setOrder(res.data);
    } catch (e) {
      console.log('Error:', e.message);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const refreshOrder = async () => {
        try {
          const res = await client.get(`/orders/${orderId}/`);
          if (active) setOrder(res.data);
        } catch (error) {
          console.log('Order status refresh:', error.message);
        } finally {
          if (active) setLoading(false);
        }
      };

      refreshOrder();
      const timer = setInterval(refreshOrder, 15000);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [orderId])
  );

  const handleCancelOrder = () => {
    const online = order.payment_mode === 'online';
    Alert.alert(t('order.cancelTitle'), t(order.multi_checkout ? 'multi.cancelAsk' : online ? 'cancel.askRefund' : 'order.cancelConfirm'), [
      { text: t('order.no'), style: 'cancel' },
      {
        text: t('order.yesCancel'), style: 'destructive',
        onPress: async () => {
          if (order.cancel_mode === 'otp') { setOtpOpen(true); return; }
          setCancelling(true);
          try {
            await client.post(`/orders/${orderId}/status/`, { status: 'cancelled' });
            await fetchOrder();
            Alert.alert(t('order.cancelled'), t('order.cancelledMsg'));
          } catch (e) {
            await fetchOrder();
            // The restaurant accepted while the buyer was deciding.
            if (e.response?.data?.otp_required) { setOtpOpen(true); return; }
            Alert.alert(t('common.error'), e.response?.data?.error || t('order.cancelFailed'));
          } finally {
            setCancelling(false);
          }
        }
      }
    ]);
  };

  if (loading) return (
    <View style={styles.center}><ActivityIndicator size="large" color="#1669ef" /></View>
  );

  if (!order) return (
    <View style={styles.center}><Text style={styles.errorText}>{t('order.notFound')}</Text></View>
  );

  const statusInfo    = STATUS_INFO[order.status] || STATUS_INFO.placed;
  const isCancelled   = ['cancelled', 'rejected'].includes(order.status);
  const isDelivered   = order.status === 'delivered';

  const generateInvoice = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const url = `${API_BASE_URL}/invoices/buyer/${orderId}/`;
      const fileUri = FileSystem.documentDirectory + `invoice_${orderId}.pdf`;
      const res = await FileSystem.downloadAsync(url, fileUri, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(res.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Invoice ${order.order_number}`,
        });
      }
    } catch (e) {
      Alert.alert(t('common.error'), t('order.invoiceFailed'));
    }
  };
  const hasReview     = order.has_review || false;
  const hasReturn     = order.has_return || false;
  const canCancel     = order.cancel_mode ? ['free', 'otp'].includes(order.cancel_mode) : order.status === 'placed';
  const currentIndex  = STATUSES.indexOf(order.status);
  const shopHasGST    = !!(order.vendor_gstin && order.vendor_gstin.trim());
  const subtotal      = parseFloat(order.subtotal ?? 0);
  const deliveryFee   = parseFloat(order.delivery_fee || 0) + parseFloat(order.gst_on_delivery || 0);
  const platformFee   = parseFloat(order.platform_fee ?? 0) * 1.18;
  const gstOnPlatform = parseFloat(order.gst_on_platform || 0);
  const total         = parseFloat(order.total_amount ?? 0);
  const totalSavings  = order.items?.reduce((sum, i) => {
    const mrp = parseFloat(i.product_mrp || 0);
    const price = parseFloat(i.price || 0);
    return sum + (mrp > price ? (mrp - price) * i.quantity : 0);
  }, 0) || 0;
  const created       = new Date(order.created_at);
  const date          = created.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  const dateOnly      = created.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const timeOnly      = created.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const money         = (v) => `₹${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}`;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('order.detailsTitle')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

        {/* First what the buyer wants to know: where, when, and the OTP */}
        <View style={{ height: 16 }} />
        {order.delivery_partner &&
          !['cancelled', 'rejected', 'delivered'].includes(order.status) &&
          TRACKING_STAGES.includes(order.dp_status) && (
            <BuyerLiveTrackingMap orderId={orderId} />
          )}

        {/* Estimated delivery (founder, 13 Dec 2026): prep time + partner to shop + shop to you */}
        {!isCancelled && !isDelivered && order?.eta?.eta_minutes != null && (
          <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, }]}>
            <Ionicons name="time-outline" size={32} color={colors.success700} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colors.ink2 }}>{t('order.etaLabel')}</Text>
              <Text style={{ fontSize: 30, lineHeight: 40, fontWeight: '800', color: colors.ink }}>
                {t('order.etaMin', { n: Math.max(1, order.eta.eta_minutes) })}
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink2 }}>
                  {'  ·  '}{new Date(order.eta.eta_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                </Text>
              </Text>
              {order.eta.stops_before > 0 && <Text style={{ fontSize: 13, lineHeight: 18, color: colors.ink2, marginTop: 2 }}>{t('many.buyerNote', { count: order.eta.stops_before })}</Text>}
            </View>
          </View>
        )}

        {order.delivery_otp && ['picked_up', 'arrived_at_buyer'].includes(order.dp_status) && (
          <View style={styles.deliveryOtpCard}>
            <Ionicons name="shield-checkmark-outline" size={26} color="#0A2472" />
            <Text style={styles.deliveryOtpTitle}>{t('order.deliveryOtp')}</Text>
            <Text style={styles.deliveryOtpCode}>{order.delivery_otp}</Text>
            <Text style={styles.deliveryOtpHint}>
              {t('order.otpHint')}
            </Text>
          </View>
        )}

        <View style={[styles.statusBanner, { backgroundColor: statusInfo.bg, borderColor: statusInfo.color + '30' }]}>
          <View style={[styles.statusIconBox, { backgroundColor: statusInfo.color }]}>
            <Ionicons name={statusInfo.icon} size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusLabel, { color: statusInfo.color }]}>{STATUS_INFO[order.status] ? t(`status.${order.status}`) : statusInfo.label}</Text>
            <Text style={styles.statusDesc}>{STATUS_INFO[order.status] ? t(`statusDesc.${order.status}`) : statusInfo.desc}</Text>
          </View>
          <Text style={styles.statusAmount}>₹{total % 1 === 0 ? total.toFixed(0) : total.toFixed(1)}</Text>
        </View>

        {isDelivered && (
          <View style={{ paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center' }}>
            <Text style={{ fontSize: 13, color: '#15803D', fontWeight: '600' }}>{t('order.thanks')}</Text>
          </View>
        )}

        {!isCancelled && (
          <View style={styles.card}>
            <CardHead icon="bicycle-outline" title={t('order.progress')} />
            <View style={styles.stepperContainer}>
              <View style={styles.stepperLine} />
              <View style={[styles.stepperLineFill, { width: `${Math.min((currentIndex / (STEPS.length - 1)) * 100, 100)}%` }]} />
              <View style={styles.stepperRow}>
                {STEPS.map((step) => {
                  const stepIndex = STATUSES.indexOf(step.key);
                  const isDone    = stepIndex <= currentIndex;
                  const isCurrent = stepIndex === currentIndex;
                  return (
                    <View key={step.key} style={styles.stepCol}>
                      <View style={[
                        styles.stepCircle,
                        isDone && { backgroundColor: '#1669ef', borderColor: '#1669ef' },
                        !isDone && { backgroundColor: '#fff', borderColor: '#CBD3E3' },
                        isCurrent && { shadowColor: '#1669ef', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.4, shadowRadius: 4, elevation: 4 },
                      ]}>
                        <Ionicons
                          name={isDone ? step.activeIcon : step.icon}
                          size={16}
                          color={isDone ? '#fff' : '#CBD3E3'}
                        />
                      </View>
                      <Text maxFontSizeMultiplier={1} style={[
                        styles.stepLabel, width < 350 && { fontSize: 10 },
                        isDone ? { color: '#1669ef', fontWeight: '700' } : { color: '#5B6785' },
                      ]}>
                        {t(`step.${step.key}`)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Shop, order number and date */}
        <View style={[styles.card, styles.shopRow]}>
          <View style={styles.shopIcon}><Ionicons name="storefront-outline" size={22} color={colors.brand600} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.shopName} numberOfLines={2}>{order.vendor_name || order.shop_name || t('order.shop')}</Text>
            <Text style={styles.orderId}>{t('order.id')}: #{order.order_number}</Text>
            {order.can_share && !['delivered', 'cancelled', 'rejected'].includes(order.status) ? (
              <TouchableOpacity style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#16A34A', borderRadius: 12, minHeight: 46 }}
                accessibilityRole="button" onPress={async () => {
                  try {
                    const { data } = await client.post(`/orders/${order.id}/share/`);
                    const who = order.receiver_name ? `${order.receiver_name}, ` : '';
                    await Share.share({ message: t('family.shareText', { who, shop: order.shop_name, url: data.url }) });
                  } catch (e) { if (e?.response) Alert.alert(t('common.error'), e.response.data?.error || t('family.shareFailed')); }
                }}>
                <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                <Text style={{ color: '#fff', fontWeight: '800' }}>{order.receiver_name ? t('family.sendTo', { name: order.receiver_name }) : t('family.share')}</Text>
              </TouchableOpacity>
            ) : null}
            {order.delay && t(`why.${order.delay.reason}${order.delay.minutes != null ? '' : '0'}`) ? (
              <View style={{ marginTop: 8, backgroundColor: '#FFF8EB', borderRadius: 10, padding: 10 }}>
                <Text style={{ fontWeight: '800', color: '#92400E' }}>{t('why.title')}</Text>
                <Text style={{ color: '#92400E', marginTop: 2 }}>{t(`why.${order.delay.reason}${order.delay.minutes != null ? '' : '0'}`, { n: order.delay.minutes ?? '' })}</Text>
              </View>
            ) : null}
            {order.schedule?.scheduled_for ? <Text style={[styles.orderId, { color: '#C2410C', fontWeight: '700' }]}>🕐 {t('sched.buyer', { day: order.schedule.day === 'today' ? t('sched.today') : order.schedule.day, time: order.schedule.time })}</Text> : null}
            <View style={styles.dateBox}>
              <View style={styles.dateRow}>
                <Ionicons name="calendar-outline" size={14} color={colors.muted} />
                <Text style={styles.dateText}>{dateOnly}</Text>
              </View>
              <View style={styles.dateRow}>
                <Ionicons name="time-outline" size={14} color={colors.muted} />
                <Text style={styles.dateText}>{timeOnly}</Text>
              </View>
            </View>
          </View>
        </View>
        {!!order.multi_checkout && (
          <TouchableOpacity style={[styles.card, styles.shopRow]} accessibilityRole="button"
            onPress={() => navigation.navigate('MultiOrder', { checkoutId: order.multi_checkout })}>
            <View style={styles.shopIcon}><Ionicons name="layers-outline" size={22} color={colors.brand600} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.shopName}>{t('multi.partOf')}</Text>
              <Text style={styles.orderId}>{t('multi.seeAll')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
        <View style={styles.card}>
          <CardHead icon="fast-food-outline" title={t('order.items', { count: order.items?.length || 0 })} />
          {order.items?.map((item, i) => (
            <View key={i} style={[styles.itemRow, i < order.items.length - 1 && styles.itemRowBorder]}>
              <View style={styles.itemImg}>
                {item.product_image
                  ? <Image source={{ uri: item.product_image }} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" />
                  : <Image source={DEFAULT_PRODUCT_IMG} style={styles.itemPlaceholder} resizeMode="contain" />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{item.product_name || item.name}{item.variant_name ? ` (${item.variant_name})` : ''}</Text>
                <CustomisationLines lines={item.customisation} />
                <Text style={styles.itemPrice}>₹{(item.quantity * parseFloat(item.price)).toFixed(0)}</Text>
              </View>
              <Text style={[styles.qtyChip, { flexShrink: 1 }]}>{t('order.qty', { count: item.quantity })}</Text>
            </View>
          ))}
        </View>

        {/* New billing: the bill exactly as it was paid, line by line */}
        {order.bill ? (
          <ServerBill quote={order.bill} style={styles.billCard} feeNote={order.multi_checkout ? t('multi.feeElsewhere') : ''}>
            {totalSavings > 0 && <Text style={styles.savings}>{t('checkout.saved', { amount: Math.round(totalSavings) })}</Text>}
          </ServerBill>
        ) : (
        <View style={styles.card}>
            <CardHead icon="document-text-outline" title={t('checkout.bill')} />
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { flexShrink: 1 }]}>{t('checkout.itemsTotal')}{shopHasGST ? t('checkout.inclGst') : ''}</Text>
              <Text style={styles.billValue}>{money(subtotal)}</Text>
            </View>
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { flexShrink: 1 }]}>{t('checkout.deliveryFee')}</Text>
              {deliveryFee === 0
                ? <Text style={[styles.billValue, { color: colors.success700, fontWeight: '700' }]}>{t('checkout.free')}</Text>
                : <Text style={styles.billValue}>{money(deliveryFee)}</Text>}
            </View>
            {order.multi_checkout ? <Text style={styles.orderId}>{t('multi.feeElsewhere')}</Text> : (
              <View style={styles.billRow}>
                <Text style={[styles.billLabel, { flexShrink: 1 }]}>{t('checkout.platformFee')}</Text>
                <Text style={styles.billValue}>{money(platformFee)}</Text>
              </View>
            )}
            <View style={styles.billTotal}>
              <Text style={[styles.billTotalLabel, { flexShrink: 1 }]}>{t('checkout.totalAmount')}</Text>
              <Text style={styles.billTotalValue}>{money(total)}</Text>
            </View>
            {totalSavings > 0 && (
              <Text style={styles.savings}>{t('checkout.saved', { amount: Math.round(totalSavings) })}</Text>
            )}
          </View>
        )}

        <View style={styles.card}>
          <CardHead icon="location-outline" title={t('order.deliveringTo')} />
          <Text style={styles.addressText}>{order.delivery_address}</Text>
          {order.receiver_phone ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <Ionicons name="call-outline" size={15} color={colors.muted} />
              <Text style={styles.addressText}>{t('order.receiverPhone', { phone: order.receiver_phone })}</Text>
            </View>
          ) : null}
          {order.instructions ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 }}>
              <Ionicons name="chatbubble-outline" size={18} color="#f59e0b" />
              <Text style={[styles.addressText, {color:'#f59e0b', fontStyle:'italic'}]}>
                {order.instructions}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.card, styles.payRow]}>
          <View style={styles.shopIcon}><Ionicons name="card-outline" size={22} color={colors.brand600} /></View>
          <Text style={[styles.shopName, { flexGrow: 1 }]}>{t('order.payment')}</Text>
          <Text style={[styles.payBadge, { flexShrink: 1 }]}>{order.payment_mode === 'online' ? t('order.online') : t('order.cod')}</Text>
        </View>

        {canCancel && (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelOrder} disabled={cancelling}>
            {cancelling
              ? <ActivityIndicator color="#DC2626" />
              : <>
                  <Ionicons name="close-circle-outline" size={18} color="#DC2626" />
                  <Text style={[styles.cancelBtnText, { flexShrink: 1 }]}>{t('order.cancelBtn')}</Text>
                </>
            }
          </TouchableOpacity>
        )}



        {order.cancel_mode === 'support' && (
          <View style={styles.cancelNote}>
            <Text style={styles.cancelNoteText}>{t('cancel.supportOnly')}</Text>
            <TouchableOpacity style={styles.cancelNoteBtn} onPress={() => navigation.navigate('HelpSupport')}>
              <Text style={styles.cancelNoteLink}>{t('cancel.contact')}</Text>
            </TouchableOpacity>
          </View>
        )}
        <CancelOtpSheet visible={otpOpen} orderId={orderId} onClose={() => { setOtpOpen(false); fetchOrder(); }}
          onCancelled={async () => { setOtpOpen(false); await fetchOrder(); Alert.alert(t('order.cancelled'), t('order.cancelledMsg')); }} />

        {order.refund && <RefundStatusCard refund={order.refund} t={t} />}

        <View style={styles.actionBtnsCard}>
          {isDelivered && (
            <Button
              onPress={generateInvoice}
              icon={<Ionicons name="document-text-outline" size={18} color="#fff" />}
              style={styles.invoiceBtn}
            >
              {t('order.invoice')}
            </Button>
          )}

          {isDelivered && !hasReview && (
            <TouchableOpacity style={styles.rateBtnFull} onPress={() => navigation.navigate('RateOrder', { order })}>
              <Text style={styles.rateBtnFullText}>{t('order.rate')}</Text>
            </TouchableOpacity>
          )}
          {isDelivered && !hasReturn && (
            <TouchableOpacity style={styles.returnBtnFull} onPress={() => navigation.navigate('ReturnOrder', { order })}>
              <Text style={styles.returnBtnFullText}>{t('order.return')}</Text>
            </TouchableOpacity>
          )}
        </View>
        <BottomSpace h={20} have={40} />
      </ScrollView>
    </View>
  );
}


// Refund status (Dec 2026): the buyer sees where their refund is; admins'
// internal reasons are never shown.
const REFUND_LOOK = {
  requested:    { icon: 'time-outline',             bg: colors.warning50, fg: colors.warning700 },
  approved:     { icon: 'checkmark-circle-outline', bg: colors.brand50,   fg: colors.brand700 },
  started:      { icon: 'sync-outline',             bg: colors.brand50,   fg: colors.brand700 },
  paid:         { icon: 'wallet-outline',           bg: colors.success50, fg: colors.success700 },
  completed:    { icon: 'wallet-outline',           bg: colors.success50, fg: colors.success700 },
  not_approved: { icon: 'close-circle-outline',     bg: colors.danger50,  fg: colors.danger600 },
};

function RefundStatusCard({ refund, t }) {
  const look = REFUND_LOOK[refund.stage] || REFUND_LOOK.requested;
  const amount = refund.amount ? `₹${Math.round(Number(refund.amount))}` : '';
  const sub = refund.stage === 'approved'
    ? t(refund.payment_mode === 'online' ? 'refund.approvedOnline' : 'refund.approvedCash')
    : t(`refund.${refund.stage}Sub`);
  return (
    <View style={[styles.refundCard, { backgroundColor: look.bg }]}>
      <Ionicons name={look.icon} size={22} color={look.fg} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.refundTitle, { color: look.fg }]}>{t(`refund.${refund.stage}`, { amount })}</Text>
        <Text style={styles.refundSub}>{sub}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 16, color: '#5B6785' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 16,
    backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  backBtn:     { width: 36, height: 36, justifyContent: 'center' },
  headerTitle: { ...type.title, color: '#fff', flex: 1, textAlign: 'center' },
  headerSub:   { fontSize: 12, color: '#5B6785', marginTop: 2 },
  deliveryOtpCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    backgroundColor: '#FFD9A6',
    borderRadius: radius.lg,
    alignItems: 'center',
  },
  deliveryOtpTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0A2472',
    marginTop: 8,
  },
  deliveryOtpCode: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0B1F4D',
    letterSpacing: 8,
    marginVertical: 8,
  },
  deliveryOtpHint: {
    fontSize: 12,
    color: '#0B1F4D',
    textAlign: 'center',
    lineHeight: 18,
  },
  pin: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand600, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  billCard: { marginTop: 0, marginBottom: 12 },
  statusBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginBottom: 12, borderRadius: radius.lg, padding: 16, borderWidth: 1,
  },
  statusIconBox: { width: 48, height: 48, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  statusLabel:   { fontSize: 16, fontWeight: '800', marginBottom: 2 },
  statusDesc:    { fontSize: 12, color: '#5B6785' },
  statusAmount:  { fontSize: 18, fontWeight: '900', color: '#111' },
  card:      { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, marginHorizontal: 16, marginBottom: 12, padding: 14 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 16 },
  divider:   { height: 1, backgroundColor: '#F5F7FC', marginVertical: 8 },
  stepperContainer: { position: 'relative', paddingVertical: 4 },
  stepperLine:      { position: 'absolute', top: 20, left: '10%', right: '10%', height: 3, backgroundColor: '#E6EAF2', borderRadius: radius.sm },
  stepperLineFill:  { position: 'absolute', top: 20, left: '10%', height: 3, backgroundColor: '#1669ef', borderRadius: radius.sm, maxWidth: '80%' },
  stepperRow:       { flexDirection: 'row', justifyContent: 'space-between' },
  stepCol:          { alignItems: 'center', flex: 1 },
  stepCircle: { width: 36, height: 36, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center', borderWidth: 2, marginBottom: 6 },
  stepLabel: { fontSize: 12, textAlign: 'center', lineHeight: 16 },
  itemRow:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  itemRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F7FC' },
  itemQtyBox:    { width: 32, height: 32, borderRadius: radius.sm, backgroundColor: '#EAF1FE', justifyContent: 'center', alignItems: 'center' },
  itemQtyText:   { fontSize: 13, fontWeight: 'bold', color: '#1669ef' },
  itemName:      { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 },
  itemUnit:      { fontSize: 12, color: '#5B6785' },
  itemPrice:     { fontSize: 14, fontWeight: 'bold', color: '#111' },
  billRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  billLabel:      { fontSize: 13, color: '#5B6785' },
  billValue:      { fontSize: 13, color: '#111' },
  billTotal:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.brand50, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, marginTop: 8 },
  billTotalLabel: { ...type.bodyBold, color: colors.ink },
  billTotalValue: { ...type.heading, color: colors.brand700 },
  addressText: { ...type.body, color: colors.ink2, flexShrink: 1 },
  infoRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  infoLabel: { fontSize: 13, color: '#5B6785' },
  infoValue: { fontSize: 13, color: '#111', fontWeight: '500' },
  actionBtnsCard:    { margin: 16, gap: 10 },
  invoiceBtn:      { marginBottom: 10 },
  reorderBtnFull:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  reorderBtnFullText:{ fontSize: 15, fontWeight: '700', color: '#1669ef' },
  rateBtnFull:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: radius.md, backgroundColor: '#FEF3C7' },
  rateBtnFullText:   { fontSize: 15, fontWeight: '700', color: '#92400e' },
  refundCard:        { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginHorizontal: 16, marginTop: 12, padding: 14, borderRadius: radius.md },
  refundTitle:       { ...type.bodyBold },
  refundSub:         { ...type.small, color: colors.ink2, marginTop: 2 },
  returnBtnFull:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: radius.md, backgroundColor: '#FEF2F2' },
  returnBtnFullText: { fontSize: 15, fontWeight: '700', color: '#DC2626' },
  cancelNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 12 },
  cancelNoteText: { flex: 1, ...type.small, color: colors.muted },
  cancelNoteBtn: { minHeight: 44, justifyContent: 'center' },
  cancelNoteLink: { ...type.small, fontWeight: '700', color: colors.brand700 },
  cancelBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginHorizontal: 16, marginBottom: 12,
    borderWidth: 1.5, borderColor: '#DC2626', borderRadius: radius.lg,
    padding: 14, backgroundColor: '#fff',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: '#DC2626' },
  deliveredCard: {
    backgroundColor: '#F0FDF4', borderRadius: radius.lg,
    marginHorizontal: 16, marginBottom: 12, padding: 20,
    alignItems: 'center', gap: 8,
  },
  deliveredText: { fontSize: 16, fontWeight: '700', color: '#15803D' },
  deliveredSub:  { fontSize: 13, color: '#5B6785' },

  // Buyer redesign (Dec 2026)
  shopRow:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopIcon:  { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  shopName:  { ...type.bodyBold, color: colors.ink },
  orderId:   { ...type.small, color: colors.muted, marginTop: 2 },
  dateBox:   { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 6 },
  dateRow:   { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dateText:  { ...type.caption, color: colors.ink2 },
  itemImg:   { width: 60, height: 60, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  itemPlaceholder: { width: 40, height: 40, opacity: 0.65 },
  qtyChip:   { ...type.caption, fontWeight: '700', color: colors.ink2, backgroundColor: colors.page, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  savings:   { ...type.small, fontWeight: '700', color: colors.success700, textAlign: 'center', backgroundColor: colors.success50, borderRadius: radius.sm, padding: 8, marginTop: 8, overflow: 'hidden' },
  payRow:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payBadge:  { ...type.caption, fontWeight: '700', color: colors.success700, backgroundColor: colors.success50, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
});
