import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Linking, Modal, KeyboardAvoidingView,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import client from '../../api/client';
import { API_BASE_URL } from '../../config';
import CustomisationLines from '../../components/CustomisationLines';
import { getAutoPrint, printOrderTicket, printState } from '../../utils/printOrder';
import { directPrint, printerErrorKey } from '../../utils/printer';
import { customisationRows } from '../../utils/customisation';

import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import { Button, StatusBadge } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortOrderNo } from '../../utils/orderNo';
import PickupQR from '../../components/PickupQR';
import SwipeButton from '../../components/SwipeButton';
import { PrepChips, ReadyIn } from '../../components/PrepTime';
import { DEFAULT_PREP } from '../../hooks/useOrderActions';
import { announce, canSpeak } from '../../utils/announceOrders';
const STATUS_INFO = {
  placed:     { label: 'New Order',        icon: 'receipt-outline',          color: '#B45309', bg: '#FFF7ED' },
  accepted:   { label: 'Accepted',         icon: 'checkmark-circle-outline', color: '#1257C7', bg: '#EAF1FE' },
  preparing:  { label: 'Preparing',        icon: 'restaurant-outline',       color: '#B45309', bg: '#FFF7ED' },
  dispatched: { label: 'Out for Delivery', icon: 'bicycle-outline',          color: '#1257C7', bg: '#EAF1FE' },
  delivered:  { label: 'Delivered',        icon: 'home-outline',             color: '#15803D', bg: '#F0FDF4' },
  cancelled:  { label: 'Cancelled',        icon: 'close-circle-outline',     color: '#DC2626', bg: '#FEF2F2' },
  rejected:   { label: 'Rejected',         icon: 'close-circle-outline',     color: '#DC2626', bg: '#FEF2F2' },
};

const DP_PROGRESS_INFO = {
  unassigned: {
    label: 'Awaiting Delivery Assignment',
    description: 'Find a Delivery Partner when the order is being prepared.',
  },
  offered: {
    label: 'Finding Delivery Partner',
    description: 'A delivery offer has been sent. Waiting for acceptance.',
  },
  accepted: {
    label: 'Delivery Partner Assigned',
    description: 'The Delivery Partner is on the way to the shop.',
  },
  arrived_at_shop: {
    label: 'Delivery Partner Arrived',
    description: 'The Delivery Partner has reached the shop for pickup.',
  },
  picked_up: {
    label: 'Order Picked Up',
    description: 'The Delivery Partner has collected the order.',
  },
  arrived_at_buyer: {
    label: 'Arrived at Buyer',
    description: 'The Delivery Partner has reached the buyer.',
  },
  delivered: {
    label: 'Delivery Completed',
    description: 'The order has been delivered successfully.',
  },
};

export default function VendorOrderDetailScreen({ navigation, route }) {
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const [showQr, setShowQr] = useState(false);
  const { orderId }             = route.params;
  const [order, setOrder]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [updating, setUpdating] = useState(false);
  const [chosenPrep, setChosenPrep] = useState(null);
  const prepMinutes = chosenPrep ?? order?.suggested_prep_minutes ?? DEFAULT_PREP;
  const [showReject, setShowReject]     = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const downloadInvoice = async (type) => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const endpoint = type === 'doc2' 
        ? `/invoices/seller/${orderId}/`
        : `/invoices/commission/${orderId}/`;
      const url = `${API_BASE_URL}${endpoint}`;
      const fileUri = FileSystem.documentDirectory + `${type}_${orderId}.pdf`;
      const res = await FileSystem.downloadAsync(url, fileUri, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(res.uri, {
          mimeType: 'application/pdf',
          dialogTitle: type === 'doc2' ? t('vorder.doc2Title') : t('vorder.doc4Title'),
        });
      }
    } catch (e) {
      Alert.alert(t('vorder.error'), t('vorder.could_not_download_invoice'));
    }
  };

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
      let refreshing = false;

      const refreshOrder = async () => {
        if (!active || refreshing) return;
        refreshing = true;

        try {
          const res = await client.get(`/orders/${orderId}/`);
          if (active) {
            setOrder(res.data);
            setLoading(false);
          }
        } catch (error) {
          console.log('Order refresh error:', error.message);
          if (active) setLoading(false);
        } finally {
          refreshing = false;
        }
      };

      refreshOrder();
      const interval = setInterval(refreshOrder, 10000);

      return () => {
        active = false;
        clearInterval(interval);
      };
    }, [orderId])
  );

  const [printed, setPrinted] = useState(null);   // null | 'ok' | 'unsure'
  const [printBusy, setPrintBusy] = useState(false);
  useEffect(() => { printState(orderId).then(setPrinted); }, [orderId]);

  const runPrint = async (options) => {
    setPrintBusy(true);
    try { await printOrderTicket(order, undefined, options); }
    catch (e) {
      Alert.alert(t('vorder.error'), t(directPrint && e?.code ? printerErrorKey(e) : 'vorder.printFailed'), [
        ...(directPrint ? [{ text: t('prn.title'), onPress: () => navigation.navigate('VendorPrinter') }] : []),
        { text: t('prn.ok') },
      ]);
    } finally {
      setPrintBusy(false);
      printState(orderId).then(setPrinted);
    }
  };
  // A second ticket is always the seller's own choice, and is marked REPRINT.
  const handlePrint = () => {
    if (!printed) { runPrint(); return; }
    Alert.alert(t('prn.reprint'), t(printed === 'unsure' ? 'prn.reprintUnsure' : 'prn.reprintAsk'), [
      { text: t('prn.cancel'), style: 'cancel' },
      { text: t('prn.reprint'), onPress: () => runPrint() },
    ]);
  };

  // Both steps are confirmed by sliding, so there is no "are you sure" box.
  const step = async (path, body) => {
    setUpdating(true);
    try {
      await client.post(`/orders/${orderId}/${path}/`, body);
      await fetchOrder();
      return true;
    } catch (e) {
      Alert.alert(t('vorder.error'), e.response?.data?.error || t('vorder.updateFailed'));
      return false;
    } finally { setUpdating(false); }
  };
  const handleAccept = async () => {
    const ok = await step('status', { status: 'accepted', prep_minutes: prepMinutes });
    if (ok && (await getAutoPrint())) runPrint({ auto: true });
  };
  const handleFoodReady = () => step('food-ready', {});

  const handleRequestDelivery = async () => {
    if (updating) return;

    setUpdating(true);
    try {
      const latest = await client.get(`/orders/${orderId}/`);
      const current = latest.data;
      setOrder(current);

      const canRequest =
        current.status === 'preparing' &&
        !current.delivery_partner &&
        !current.delivery_partner_id &&
        ['unassigned', 'offered'].includes(current.dp_status);

      if (!canRequest) {
        Alert.alert(
          t('vorder.delivery_status_updated'),
          t('vorder.this_order_is_no_longer')
        );
        return;
      }

      const response = await client.post(
        `/orders/${orderId}/request-delivery/`
      );

      await fetchOrder();

      Alert.alert(
        t('vorder.delivery_partner'),
        response.data?.message || t('vorder.deliveryRequested')
      );
    } catch (error) {
      Alert.alert(
        t('vorder.delivery_request_failed'),
        error.response?.data?.error ||
          t('vorder.noPartner')
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleReject = async () => {
    setUpdating(true);
    try {
      await client.post(`/orders/${orderId}/status/`, { status: 'rejected', reason: rejectReason || 'Rejected by vendor' });
      setShowReject(false);
      await fetchOrder();
    } catch (e) {
      Alert.alert(t('vorder.error'), e.response?.data?.error || t('vorder.rejectFailed'));
    } finally { setUpdating(false); }
  };

  const handleCallBuyer = () => {
    if (order?.buyer_phone) {
      Linking.openURL(`tel:${order.buyer_phone}`).catch(() => Alert.alert(t('vorder.error'), t('vorder.could_not_open_phone')));
    } else {
      Alert.alert(t('vorder.no_phone_number'), t('vorder.buyer_phone_number_not_available'));
    }
  };

  const handleOpenMaps = () => {
    const address = encodeURIComponent(order.delivery_address);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${address}`)
      .catch(() => Alert.alert(t('vorder.error'), t('vorder.could_not_open_maps')));
  };

  const handleShareOrder = async () => {
    const items = order.items?.map(i => `  • ${i.quantity}x ${i.product_name || i.name} — Rs.${(i.quantity * parseFloat(i.price)).toFixed(0)}`
      + customisationRows(i.customisation).map(r => `\n      ${r}`).join('')).join('\n') || '';
    const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`;
    const text = `🛵 *Delivery Details*
━━━━━━━━━━━━━━━
📦 Order ID: #${order.order_number || order.id?.slice(0, 8).toUpperCase()}
👤 Customer: ${order.buyer_name || 'Customer'}
📞 Phone: ${order.receiver_phone || order.buyer_phone || 'N/A'}${order.receiver_phone ? ' (receiver)' : ''}

🛍️ *Items:*
${items}

📍 *Delivery Address:*
${order.delivery_address}

🗺️ Map: ${mapsLink}
━━━━━━━━━━━━━━━
🛍️ Items Total: Rs.${parseFloat(order.subtotal).toFixed(0)}`;

    try {
      await Share.share({ message: text, title: `Order #${order.order_number}` });
    } catch (e) {
      Alert.alert(t('vorder.error'), t('vorder.could_not_share_order_details'));
    }
  };

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={colors.brand600} /></View>;
  if (!order)  return <View style={styles.loadingContainer}><Text style={styles.errorText}>{t('vorder.order_not_found')}</Text></View>;

  const isCancelled = ['cancelled', 'rejected'].includes(order.status);
  const isDelivered = order.status === 'delivered';
  const isNew       = order.status === 'placed';
  const earning     = order.earning;   // the server's own settlement figures
  const date        = new Date(order.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const hasPartner  = !!(order.delivery_partner || order.delivery_partner_id);
  const canFindPartner = order.status === 'preparing' && !hasPartner && ['unassigned', 'offered'].includes(order.dp_status);
  const rs = (n) => `₹${Number(n).toFixed(2)}`;

  const inKitchen = ['accepted', 'preparing'].includes(order.status);

  // Step tracker: New → Preparing → On the way → Delivered
  const STEPS = ['placed', 'preparing', 'dispatched', 'delivered'];
  const stepIndex = STEPS.indexOf(order.status === 'accepted' ? 'preparing' : order.status);

  // The one next step, shown in the bar at the bottom.
  let bottom = null;
  if (isNew) {
    bottom = (
      <>
        <TouchableOpacity style={styles.barSecondary} onPress={() => setShowReject(true)} disabled={updating}>
          <Text style={[styles.barSecondaryText, { color: colors.danger600 }]}>{t('vorder.reject')}</Text>
        </TouchableOpacity>
        <SwipeButton style={{ flex: 1 }} label={t('vhome.acceptPrepare')} color={colors.success700} busy={updating} onDone={handleAccept} />
      </>
    );
  } else if (inKitchen && !order.food_ready_at) {
    bottom = <SwipeButton style={{ flex: 1 }} label={t('vhome.foodReady')} busy={updating} onDone={handleFoodReady} />;
  } else if (canFindPartner) {
    bottom = (
      <>
        <TouchableOpacity style={styles.barSecondary} onPress={handleShareOrder}>
          <Text style={styles.barSecondaryText}>{t('vorder.shareShort')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.barPrimary} onPress={handleRequestDelivery} disabled={updating}>
          {updating ? <ActivityIndicator color="#fff" /> : <Text style={styles.barPrimaryText}>{t('vorder.find_delivery_partner')}</Text>}
        </TouchableOpacity>
      </>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel={t('shop.back')}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>#{shortOrderNo(order)}</Text>
          <Text style={styles.headerSub}>{order.order_number}  ·  {date}  ·  {order.payment_mode === 'online' ? t('vhome.paidOnline') : t('vhome.cashOnDelivery')}</Text>
        </View>
        <StatusBadge status={order.status} label={t(`vorder.status.${order.status}`)} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: (bottom ? 108 : 28) + Math.max(insets.bottom, 12) }}>

        {/* Progress */}
        {!isCancelled && (
          <View style={styles.card}>
            <View style={styles.steps}>
              {STEPS.map((s, i) => {
                const done = i <= stepIndex;
                const now = i === stepIndex;
                return (
                  <View key={s} style={styles.step}>
                    <View style={styles.stepLineRow}>
                      <View style={[styles.stepLine, i === 0 && styles.hidden, i <= stepIndex && styles.lineDone]} />
                      <View style={[styles.stepDot, done && styles.dotDone, now && styles.dotNow]}>
                        {done && !now ? <Ionicons name="checkmark" size={12} color="#fff" /> : null}
                      </View>
                      <View style={[styles.stepLine, i === STEPS.length - 1 && styles.hidden, i < stepIndex && styles.lineDone]} />
                    </View>
                    <Text style={[styles.stepLabel, done && { color: colors.ink2, fontWeight: '600' }, now && { color: colors.brand700, fontWeight: '800' }]} numberOfLines={2} maxFontSizeMultiplier={1.1}>
                      {t(`vorder.step.${s}`)}
                    </Text>
                  </View>
                );
              })}
            </View>
            {isNew && <Text style={styles.hint}>{t('vorder.respond10')}</Text>}
            {isNew && <PrepChips value={prepMinutes} onChange={setChosenPrep} />}
            {inKitchen && <ReadyIn order={order} now={Date.now()} onChanged={fetchOrder} />}
            {!isNew && order.dp_status && DP_PROGRESS_INFO[order.dp_status] && (
              <View style={styles.dpBox}>
                <Ionicons name="bicycle-outline" size={20} color={colors.brand700} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.dpTitle}>{t(`vorder.dp.${order.dp_status}`)}</Text>
                  <Text style={styles.dpSub}>{t(`vorder.dpDesc.${order.dp_status}`)}</Text>
                </View>
              </View>
            )}
          </View>
        )}
        {isCancelled && (
          <View style={[styles.card, { backgroundColor: colors.danger50, borderColor: '#FECACA' }]}>
            <Text style={[styles.cardTitle, { color: colors.danger600 }]}>{t(`vorder.status.${order.status}`)}</Text>
            <Text style={styles.hint}>{t('statusDesc.cancelled')}</Text>
          </View>
        )}

        {/* Items to prepare */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('vorder.toPrepare', { n: order.items?.length || 0 })}</Text>
          {order.items?.map((item, i) => (
            <View key={i} style={[styles.itemRow, i > 0 && styles.itemBorder]}>
              <View style={styles.qty}><Text style={styles.qtyText}>{item.quantity}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{item.product_name || item.name}</Text>
                <CustomisationLines lines={item.customisation} highlight />
                <Text style={styles.itemUnit}>₹{parseFloat(item.price).toFixed(0)} {t('vorder.each')}</Text>
              </View>
              <Text style={styles.itemPrice}>₹{(item.quantity * parseFloat(item.price)).toFixed(0)}</Text>
            </View>
          ))}
          {order.instructions ? (
            <View style={styles.note}>
              <Ionicons name="chatbox-ellipses-outline" size={16} color={colors.warning700} />
              <Text style={styles.noteText}><Text style={{ fontWeight: '700' }}>{t('vorder.special_instructions')}: </Text>{order.instructions}</Text>
            </View>
          ) : null}
        </View>

        {/* Customer */}
        <View style={styles.card}>
          <View style={styles.personRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(order.buyer_name || '?').trim().charAt(0).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.personName}>{order.buyer_name || t('vorder.customer')}</Text>
              <Text style={styles.personSub}>{t('vorder.customer')}</Text>
            </View>
            <TouchableOpacity style={styles.callBtn} onPress={handleCallBuyer} accessibilityLabel={t('vorder.callCustomer')}>
              <Ionicons name="call" size={18} color={colors.success700} />
            </TouchableOpacity>
          </View>
          {order.receiver_phone ? (
            <TouchableOpacity style={[styles.personRow, styles.itemBorder]} onPress={() => Linking.openURL(`tel:${order.receiver_phone}`).catch(() => {})}>
              <View style={[styles.avatar, { backgroundColor: colors.success50 }]}><Ionicons name="person-outline" size={18} color={colors.success700} /></View>
              <Text style={[styles.personName, { flex: 1, color: colors.success700 }]}>{t('order.receiverPhone', { phone: order.receiver_phone })}</Text>
              <Ionicons name="call-outline" size={18} color={colors.success700} />
            </TouchableOpacity>
          ) : null}
          <View style={[styles.addrRow, styles.itemBorder]}>
            <Ionicons name="location-outline" size={18} color={colors.muted} />
            <Text style={styles.addrText}>{order.delivery_address}</Text>
          </View>
          <View style={styles.linkRow}>
            <TouchableOpacity style={styles.linkBtn} onPress={handleOpenMaps}>
              <Ionicons name="map-outline" size={20} color={colors.brand700} />
              <Text style={styles.linkText}>{t('vorder.openMap')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.linkBtn} onPress={handlePrint} disabled={printBusy}>
              <Ionicons name="print-outline" size={20} color={colors.brand700} />
              <Text style={styles.linkText}>{printBusy ? t('prn.printing') : printed ? t('prn.reprint') : t('vorder.print')}</Text>
            </TouchableOpacity>
            {canSpeak() && (
              <TouchableOpacity style={styles.linkBtn} onPress={() => announce([order], lang)}>
                <Ionicons name="volume-high-outline" size={20} color={colors.brand700} />
                <Text style={styles.linkText}>{t('card.listen')}</Text>
              </TouchableOpacity>
            )}
            {inKitchen && !!order.pickup_qr && (
              <TouchableOpacity style={styles.linkBtn} onPress={() => setShowQr(true)}>
                <Ionicons name="qr-code-outline" size={20} color={colors.brand700} />
                <Text style={styles.linkText}>{t('pick.showShort')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.linkBtn} onPress={handleShareOrder}>
              <Ionicons name="share-social-outline" size={20} color={colors.brand700} />
              <Text style={styles.linkText}>{t('vorder.shareShort')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Earnings */}
        {!isCancelled && !!earning && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('vorder.yourEarnings')}</Text>
            <View style={styles.billRow}><Text style={styles.billLabel}>{t('vwallet.foodSales')}</Text><Text style={styles.billValue}>{rs(Number(earning.food))}</Text></View>
            {[['earn.commission', earning.commission], ['earn.commissionGst', earning.commission_gst],
              ['earn.deliveryShare', earning.delivery_share], ['earn.tax', earning.tax]].filter(([, v]) => Number(v) !== 0).map(([key, v]) => (
                <View key={key} style={styles.billRow}><Text style={styles.billLabel}>{t(key)}</Text><Text style={styles.billValue}>−{rs(Number(v))}</Text></View>
            ))}
            <View style={styles.receive}>
              <Text style={styles.receiveLabel}>{t('vorder.youReceive')}</Text>
              <Text style={styles.receiveValue}>{rs(Number(earning.you_get))}</Text>
            </View>
            <Text style={styles.hint}>{earning.state === 'paid' ? t('earn.paid') : earning.state === 'on_hold' ? t('earn.onHold') : t('vorder.paidAfterDelivery')}</Text>
            {isDelivered && (
              <View style={styles.linkRow}>
                <TouchableOpacity style={styles.linkBtn} onPress={() => downloadInvoice('doc2')}>
                  <Ionicons name="document-text-outline" size={20} color={colors.brand700} />
                  <Text style={styles.linkText}>{t('vorder.seller_invoice')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.linkBtn} onPress={() => downloadInvoice('doc4')}>
                  <Ionicons name="receipt-outline" size={20} color={colors.brand700} />
                  <Text style={styles.linkText}>{t('vorder.commission_invoice')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {showQr && <PickupQR order={order} visible onClose={() => setShowQr(false)} />}
      {bottom && <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>{bottom}</View>}

      <Modal visible={showReject} transparent animationType="slide" onRequestClose={() => setShowReject(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowReject(false)} />
        <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>{t('vorder.reject_order')}</Text>
          <Text style={styles.modalSub}>{t('vorder.please_give_a_reason_optional')}</Text>
          <View style={styles.reasonBtns}>
            {['Item out of stock', 'Shop is closed', 'Cannot deliver to this area', 'Other'].map(reason => (
              <TouchableOpacity key={reason} style={[styles.reasonBtn, rejectReason === reason && styles.reasonBtnActive]} onPress={() => setRejectReason(reason)}>
                <Text style={[styles.reasonBtnText, rejectReason === reason && styles.reasonBtnTextActive]}>{reason}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput style={styles.reasonInput} placeholder={t('vorder.or_type_a_reason')} placeholderTextColor={colors.muted} value={rejectReason} onChangeText={setRejectReason} />
          <Button variant="danger" onPress={handleReject} disabled={updating} loading={updating} style={{ marginTop: 12 }}>
            {t('vorder.confirm_reject')}
          </Button>
          <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowReject(false)}>
            <Text style={styles.cancelBtnText}>{t('vorder.cancel')}</Text>
          </TouchableOpacity>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.page },
  errorText: { fontSize: 16, color: colors.muted },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#fff'},
  headerSub: { fontSize: 12, color: '#FFD9A6', marginTop: 1 },

  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 8 },
  hidden: { opacity: 0 },

  steps: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center' },
  stepLineRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', height: 24 },
  stepLine: { flex: 1, height: 3, backgroundColor: colors.line },
  lineDone: { backgroundColor: colors.brand600 },
  stepDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  dotNow: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 4 },
  stepLabel: { fontSize: 12, lineHeight: 15, color: colors.muted, textAlign: 'center', marginTop: 6, paddingHorizontal: 2 },
  dpBox: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 12, backgroundColor: colors.brand50, borderRadius: radius.md, padding: 12 },
  dpTitle: { fontSize: 14, fontWeight: '700', color: colors.brand700 },
  dpSub: { fontSize: 12, color: colors.ink2, marginTop: 2 },

  itemRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 10 },
  itemBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  qty: { width: 30, height: 30, borderRadius: radius.sm, backgroundColor: colors.deep, alignItems: 'center', justifyContent: 'center' },
  qtyText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  itemName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  itemUnit: { fontSize: 12, color: colors.muted, marginTop: 2 },
  itemPrice: { fontSize: 14, fontWeight: '600', color: colors.ink },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.warning50, borderRadius: radius.sm, padding: 10, marginTop: 6 },
  noteText: { flex: 1, fontSize: 13, color: colors.warning700 },

  personRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.brand700 },
  personName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  personSub: { fontSize: 12, color: colors.muted },
  callBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: '#BBF7D0', backgroundColor: colors.success50, alignItems: 'center', justifyContent: 'center' },
  addrRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingTop: 10, marginTop: 6 },
  addrText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  // Picture on top, words under it, at most 3 in a line: fits every phone and text size (sir, 18 Dec 2026).
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  linkBtn: { flexGrow: 1, flexBasis: '30%', gap: 4, alignItems: 'center', justifyContent: 'center', minHeight: 64, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand100, backgroundColor: colors.brand50, paddingHorizontal: 4 },
  linkText: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: colors.brand700, textAlign: 'center' },

  billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 12 },
  billLabel: { fontSize: 14, color: colors.ink2, flexShrink: 1 },
  billValue: { fontSize: 14, color: colors.ink },
  receive: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, backgroundColor: colors.success50, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  receiveLabel: { fontSize: 14, fontWeight: '700', color: colors.success700 },
  receiveValue: { fontSize: 20, fontWeight: '800', color: colors.success700 },

  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  barPrimary: { flex: 2, minHeight: 52, paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  barPrimaryText: { fontSize: 16, fontWeight: '700', color: '#fff', textAlign: 'center' },
  barSecondary: { flex: 1, minHeight: 52, paddingVertical: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  barSecondaryText: { fontSize: 14, fontWeight: '600', color: colors.ink, textAlign: 'center' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalCard: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  modalSub: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: 14 },
  reasonBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reasonBtn: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong },
  reasonBtnActive: { backgroundColor: colors.danger50, borderColor: colors.danger600 },
  reasonBtnText: { fontSize: 13, color: colors.ink2, fontWeight: '600' },
  reasonBtnTextActive: { color: colors.danger600 },
  reasonInput: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, padding: 12, fontSize: 14, color: colors.ink, marginTop: 12 },
  cancelBtn: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 6 },
  cancelBtnText: { fontSize: 15, color: colors.muted, fontWeight: '600' },
});
