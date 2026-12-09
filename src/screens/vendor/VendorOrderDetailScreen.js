import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Linking, Alert, Modal, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import client from '../../api/client';
import { API_BASE_URL } from '../../config';
import CustomisationLines from '../../components/CustomisationLines';
import { customisationRows } from '../../utils/customisation';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
const STATUS_INFO = {
  placed:     { label: 'New Order',        icon: 'receipt-outline',          color: '#B45309', bg: '#FFF7ED' },
  accepted:   { label: 'Accepted',         icon: 'checkmark-circle-outline', color: '#1257C7', bg: '#EFF6FF' },
  preparing:  { label: 'Preparing',        icon: 'restaurant-outline',       color: '#B45309', bg: '#FFF7ED' },
  dispatched: { label: 'Out for Delivery', icon: 'bicycle-outline',          color: '#1257C7', bg: '#EFF6FF' },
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

const NEXT_ACTION = {
  placed:     { label: 'Accept Order',       next: 'accepted',   color: '#15803D', icon: 'checkmark-circle' },
  accepted:   { label: 'Start Preparing',    next: 'preparing',  color: '#1669ef', icon: 'restaurant' },
};

export default function VendorOrderDetailScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { orderId }             = route.params;
  const [order, setOrder]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [updating, setUpdating] = useState(false);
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
          dialogTitle: type === 'doc2' ? 'Doc 2 - Seller Invoice' : 'Doc 4 - Commission Invoice',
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
            console.log('SELLER ORDER DEBUG:', {
              status: res.data?.status,
              dp_status: res.data?.dp_status,
              delivery_partner: Boolean(res.data?.delivery_partner),
              delivery_partner_id: res.data?.delivery_partner_id,
            });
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

  const handleUpdateStatus = async (newStatus) => {
    Alert.alert(t('vorder.confirm'), `Mark order as "${STATUS_INFO[newStatus]?.label}"?`, [
      { text: t('vorder.cancel'), style: 'cancel' },
      { text: t('vorder.yes'), onPress: async () => {
        setUpdating(true);
        try {
          await client.post(`/orders/${orderId}/status/`, { status: newStatus });
          await fetchOrder();
        } catch (e) {
          console.log('Status update error:', JSON.stringify(e.response?.data), e.message);
          Alert.alert(t('vorder.error'), JSON.stringify(e.response?.data) || e.message || 'Could not update status');
        } finally { setUpdating(false); }
      }}
    ]);
  };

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
        response.data?.message || 'Delivery request completed.'
      );
    } catch (error) {
      Alert.alert(
        t('vorder.delivery_request_failed'),
        error.response?.data?.error ||
          'Unable to find a Delivery Partner. Please try again.'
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
      Alert.alert(t('vorder.error'), e.response?.data?.error || 'Could not reject order');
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
📞 Phone: ${order.buyer_phone || 'N/A'}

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

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color="#1669ef" /></View>;
  if (!order)  return <View style={styles.loadingContainer}><Text style={styles.errorText}>{t('vorder.order_not_found')}</Text></View>;

  const statusInfo  = STATUS_INFO[order.status] || STATUS_INFO.placed;
  const nextAction  = NEXT_ACTION[order.status];
  const isCancelled = ['cancelled', 'rejected'].includes(order.status);
  const isDelivered = order.status === 'delivered';
  const isNew       = order.status === 'placed';
  const subtotal        = parseFloat(order.subtotal ?? 0);
  const commissionRate  = parseFloat(order.commission_rate || 0);
  const platformFeeGST  = Math.round(parseFloat(order.platform_fee || 0) * 1.18);
  const rawSubtotal     = parseFloat(order.subtotal || order.items?.reduce((s,i) => s + parseFloat(i.price) * i.quantity, 0) || 0);
  const commissionBase  = parseFloat(order.commission_amount || (rawSubtotal * commissionRate / 100));
  const commissionAmt   = parseFloat((commissionBase * 1.18).toFixed(2)); // incl. 18% GST
  const tdsAmt          = parseFloat((rawSubtotal * 1 / 100).toFixed(2));
  const gstTcsAmt       = parseFloat((rawSubtotal * 0.5 / 100).toFixed(2));
  const tcsAmt          = tdsAmt;
  const netSettlement   = subtotal - commissionAmt - tdsAmt - gstTcsAmt;
  const deliveryFee = parseFloat(order.delivery_fee || 0);
  const total       = parseFloat(order.total_amount || 0);
  const date        = new Date(order.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#111" />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>#{order.order_number || order.id?.slice(0, 8).toUpperCase()}</Text>
          <Text style={styles.headerSub}>{date}</Text>
        </View>
        <TouchableOpacity style={styles.callBtn} onPress={handleCallBuyer}>
          <Ionicons name="call-outline" size={20} color="#1669ef" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 160 }}>
        <View style={[styles.statusBanner, { backgroundColor: statusInfo.bg, borderColor: statusInfo.color + '40' }]}>
          <View style={[styles.statusIconBox, { backgroundColor: statusInfo.color }]}>
            <Ionicons name={statusInfo.icon} size={24} color="#fff" />
          </View>
          <View style={styles.statusInfo}>
            <Text style={[styles.statusLabel, { color: statusInfo.color }]}>{statusInfo.label}</Text>
            <Text style={styles.statusSub}>
              {isNew ? 'Respond within 10 minutes' : isDelivered ? 'Order completed successfully' : isCancelled ? 'This order was cancelled' : 'Update status as you progress'}
            </Text>
          </View>
          <Text style={styles.statusAmount}>{t('vorder.rs')}{rawSubtotal.toFixed(0)}</Text>
        </View>

        {isNew && (
          <View style={styles.actionCard}>
            <Text style={styles.actionTitle}>{t('vorder.action_required')}</Text>
            <Text style={styles.actionSub}>{t('vorder.accept_or_reject_this_order')}</Text>
            <View style={styles.actionBtns}>
              <TouchableOpacity style={styles.rejectBtn} onPress={() => setShowReject(true)} disabled={updating}>
                <Ionicons name="close-circle-outline" size={18} color="#DC2626" />
                <Text style={styles.rejectBtnText}>{t('vorder.reject')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.acceptBtn} onPress={() => handleUpdateStatus('accepted')} disabled={updating}>
                {updating ? <ActivityIndicator color="#fff" size="small" /> : (
                  <><Ionicons name="checkmark-circle" size={18} color="#fff" /><Text style={styles.acceptBtnText}>{t('vorder.accept_order')}</Text></>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!isNew && !isCancelled && !isDelivered && nextAction && (
          <View style={styles.progressCard}>
            <Text style={styles.progressTitle}>{t('vorder.update_order_status')}</Text>
            <TouchableOpacity style={[styles.progressBtn, { backgroundColor: nextAction.color }]} onPress={() => handleUpdateStatus(nextAction.next)} disabled={updating}>
              {updating ? <ActivityIndicator color="#fff" /> : (
                <><Ionicons name={nextAction.icon} size={20} color="#fff" /><Text style={styles.progressBtnText}>{nextAction.label}</Text></>
              )}
            </TouchableOpacity>
          </View>
        )}

        {order.status === 'preparing' &&
          !order.delivery_partner &&
          !order.delivery_partner_id &&
          ['unassigned', 'offered'].includes(order.dp_status) && (
          <View style={styles.progressCard}>
            <Text style={styles.progressTitle}>{t('vorder.delivery_assignment')}</Text>
            <TouchableOpacity
              style={[styles.progressBtn, { backgroundColor: '#16A34A' }]}
              onPress={handleRequestDelivery}
              disabled={updating}
            >
              {updating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="bicycle-outline" size={20} color="#fff" />
                  <Text style={styles.progressBtnText}>{t('vorder.find_delivery_partner')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {!isNew &&
          !isCancelled &&
          order.dp_status &&
          DP_PROGRESS_INFO[order.dp_status] && (
          <View style={styles.progressCard}>
            <Text style={styles.progressTitle}>
              {t('vorder.delivery_partner_progress')}
            </Text>

            <Text style={{
              fontSize: 16,
              fontWeight: '700',
              color: '#1669ef',
              marginTop: 10,
            }}>
              {DP_PROGRESS_INFO[order.dp_status].label}
            </Text>

            <Text style={{
              fontSize: 13,
              color: '#64748b',
              marginTop: 6,
              lineHeight: 19,
            }}>
              {DP_PROGRESS_INFO[order.dp_status].description}
            </Text>
          </View>
        )}

        {isDelivered && (
          <View style={[styles.progressCard, { backgroundColor: '#F0FDF4' }]}>
            <View style={styles.deliveredRow}>
              <Ionicons name="checkmark-circle" size={28} color="#16A34A" />
              <View>
                <Text style={[styles.progressTitle, { color: '#15803D' }]}>{t('vorder.order_delivered')}</Text>
                <Text style={styles.progressSub}>{t('vorder.order_items_value_rs')}{subtotal.toFixed(2)}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity style={styles.invoiceBtn} onPress={() => downloadInvoice('doc2')}>
                <Ionicons name="document-text-outline" size={16} color="#1669ef" />
                <Text style={styles.invoiceBtnText}>{t('vorder.seller_invoice')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.invoiceBtn} onPress={() => downloadInvoice('doc4')}>
                <Ionicons name="receipt-outline" size={16} color="#8B5CF6" />
                <Text style={[styles.invoiceBtnText, { color: '#8B5CF6' }]}>{t('vorder.commission_invoice')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isDelivered && (
          <View style={[styles.card, { borderWidth: 1, borderColor: '#16A34A' }]}>
            <Text style={[styles.cardTitle, { color: '#15803D' }]}>{t('vorder.settlement_breakdown')}</Text>
            <View style={styles.billRow}><Text style={styles.billLabel}>{order.vendor_gstin?.trim() ? 'Items Total (incl. GST)' : 'Items Total'}</Text><Text style={styles.billValue}>{t('vorder.rs')}{subtotal.toFixed(2)}</Text></View>
            <View style={styles.billRow}><Text style={styles.billLabel}>{t('vorder.commission')}{commissionRate}%)</Text><Text style={[styles.billValue, { color: '#DC2626' }]}>{t('vorder.rs_2')}{commissionAmt.toFixed(2)}</Text></View>
            <View style={styles.billRow}><Text style={styles.billLabel}>{t('vorder.gst_tcs_0_5')}</Text><Text style={[styles.billValue, { color: '#DC2626' }]}>{t('vorder.rs_2')}{gstTcsAmt.toFixed(2)}</Text></View>
            <View style={styles.billRow}><Text style={styles.billLabel}>{t('vorder.tds_194_o_1')}</Text><Text style={[styles.billValue, { color: '#DC2626' }]}>{t('vorder.rs_2')}{tdsAmt.toFixed(2)}</Text></View>
            <View style={styles.divider} />
            <View style={styles.billRow}>
              <Text style={styles.billTotalLabel}>{t('vorder.net_settlement')}</Text>
              <Text style={[styles.billTotalValue, { color: '#15803D' }]}>{t('vorder.rs')}{netSettlement.toFixed(2)}</Text>
            </View>
          </View>
        )}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('vorder.items')}{order.items?.length || 0})</Text>
          {order.items?.map((item, i) => (
            <View key={i} style={[styles.itemRow, i < order.items.length - 1 && styles.itemRowBorder]}>
              <View style={styles.itemQtyBox}><Text style={styles.itemQtyText}>{item.quantity}</Text></View>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.product_name || item.name}</Text>
                <CustomisationLines lines={item.customisation} highlight />
                <Text style={styles.itemUnit}>{t('vorder.rs')}{parseFloat(item.price).toFixed(0)}{' '}{t('vorder.each')}</Text>
              </View>
              <Text style={styles.itemPrice}>{t('vorder.rs')}{(item.quantity * parseFloat(item.price)).toFixed(0)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.billRow}><Text style={styles.billTotalLabel}>{order.vendor_gstin?.trim() ? 'Items Total (incl. GST)' : 'Items Total'}</Text><Text style={styles.billTotalValue}>{t('vorder.rs')}{subtotal.toFixed(2)}</Text></View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}></Text>
          </View>

        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('vorder.delivery_address')}</Text>
          {order.buyer_name && <View style={styles.buyerRow}><Ionicons name="person-outline" size={16} color="#888" /><Text style={styles.buyerName}>{order.buyer_name}</Text></View>}
          <Text style={styles.addressText}>{order.delivery_address}</Text>
          {order.instructions ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, backgroundColor: '#FFFBEB', padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: '#FDE68A' }}>
              <Ionicons name="chatbox-ellipses-outline" size={16} color="#D97706" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#D97706', marginBottom: 2 }}>{t('vorder.special_instructions')}</Text>
                <Text style={{ fontSize: 13, color: '#92400E' }}>{order.instructions}</Text>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.infoRow}><Text style={styles.infoLabel}>{t('vorder.order_id')}</Text><Text style={styles.infoValue}>#{order.order_number || order.id?.slice(0, 8).toUpperCase()}</Text></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}><Text style={styles.infoLabel}>{t('vorder.date_time')}</Text><Text style={styles.infoValue}>{date}</Text></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('vorder.payment_mode')}</Text>
            <Text style={[styles.infoValue, { color: '#15803D' }]}>
              {order.payment_mode === 'online' ? 'Online Payment' : 'Cash on Delivery'}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('vorder.payment_status')}</Text>
            <Text style={[styles.infoValue, { color: order.payment_status === 'paid' ? '#16A34A' : '#EA580C', fontWeight: '700' }]}>
              {order.payment_status === 'paid' ? '✅ Paid' : order.payment_mode === 'cod' ? '⏳ Pending (COD)' : '⏳ Pending'}
            </Text>
          </View>
          {order.notes ? <><View style={styles.divider} /><View style={styles.infoRow}><Text style={styles.infoLabel}>{t('vorder.note')}</Text><Text style={[styles.infoValue, { color: '#EA580C' }]}>{order.notes}</Text></View></> : null}
        </View>
      </ScrollView>

      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('VendorHome')}>
          <Ionicons name="grid-outline" size={22} color="#9CA3AF" /><Text style={styles.tabLabel}>{t('vorder.dashboard')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('VendorOrders')}>
          <Ionicons name="receipt" size={22} color="#1669ef" /><Text style={styles.tabLabelActive}>{t('vorder.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('VendorProducts')}>
          <Ionicons name="cube-outline" size={22} color="#9CA3AF" /><Text style={styles.tabLabel}>{t('vorder.products')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('VendorProfile')}>
          <Ionicons name="person-outline" size={22} color="#9CA3AF" /><Text style={styles.tabLabel}>{t('vorder.profile')}</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={showReject} transparent animationType="slide" onRequestClose={() => setShowReject(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowReject(false)} />
        <View style={styles.modalCard}>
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
          <TextInput style={styles.reasonInput} placeholder={t('vorder.or_type_a_reason')} placeholderTextColor="#6B7280" value={rejectReason} onChangeText={setRejectReason} />
          <TouchableOpacity style={styles.confirmRejectBtn} onPress={handleReject} disabled={updating}>
            {updating ? <ActivityIndicator color="#fff" /> : <Text style={styles.confirmRejectBtnText}>{t('vorder.confirm_reject')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowReject(false)}>
            <Text style={styles.cancelBtnText}>{t('vorder.cancel')}</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#F0F2F5' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText:        { fontSize: 16, color: '#6B7280' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  backBtn:     { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  headerSub:   { fontSize: 12, color: '#6B7280', marginTop: 2 },
  callBtn:     { width: 38, height: 38, borderRadius: radius.pill, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center' },
  statusBanner:  { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 16, borderRadius: radius.lg, padding: 16, borderWidth: 1 },
  statusIconBox: { width: 48, height: 48, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  statusInfo:    { flex: 1 },
  statusLabel:   { fontSize: 16, fontWeight: '800', marginBottom: 2 },
  statusSub:     { fontSize: 12, color: '#6B7280' },
  statusAmount:  { fontSize: 18, fontWeight: '900', color: '#111' },
  actionCard:    { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 12, padding: 16, borderWidth: 1.5, borderColor: '#FED7AA' },
  actionTitle:   { fontSize: 15, fontWeight: '800', color: '#EA580C', marginBottom: 4 },
  actionSub:     { fontSize: 12, color: '#6B7280', marginBottom: 16 },
  actionBtns:    { flexDirection: 'row', gap: 12 },
  rejectBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: '#DC2626', borderRadius: radius.md, paddingVertical: 12 },
  rejectBtnText: { fontSize: 14, fontWeight: '700', color: '#DC2626' },
  acceptBtn:     { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#16A34A', borderRadius: radius.md, paddingVertical: 12 },
  acceptBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  progressCard:    { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 12, padding: 16 },
  progressTitle:   { fontSize: 14, fontWeight: '700', color: '#111', marginBottom: 12 },
  progressSub:     { fontSize: 12, color: '#6B7280' },
  progressBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.md, paddingVertical: 14 },
  progressBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  deliveredRow:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card:      { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 12, padding: 16 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 12 },
  divider:   { height: 1, backgroundColor: '#F6F7F9', marginVertical: 8 },
  itemRow:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  itemRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  itemQtyBox:    { width: 40, height: 40, borderRadius: radius.md, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center' },
  itemQtyText:   { fontSize: 16, fontWeight: 'bold', color: '#1669ef' },
  itemInfo:      { flex: 1 },
  itemName:      { fontSize: 17, fontWeight: '800', color: '#111', marginBottom: 3 },
  itemUnit:      { fontSize: 14, color: '#4B5563', fontWeight: '500' },
  itemPrice:     { fontSize: 17, fontWeight: '800', color: '#111' },
  billRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  billLabel:      { fontSize: 13, color: '#6B7280' },
  billValue:      { fontSize: 13, color: '#111' },
  billTotal:      { borderTopWidth: 1, borderTopColor: '#F5F5F5', marginTop: 8, paddingTop: 10 },
  billTotalLabel: { fontSize: 15, fontWeight: '800', color: '#111' },
  billTotalValue: { fontSize: 16, fontWeight: '900', color: '#1669ef' },
  buyerRow:         { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  buyerName:        { fontSize: 14, fontWeight: '600', color: '#111' },
  addressText:      { fontSize: 14, color: '#4B5563', lineHeight: 20, marginBottom: 12 },
  addressBtns:      { flexDirection: 'row', gap: 10 },
  mapsBtn:          { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#eff6ff', borderRadius: radius.md, padding: 10 },
  mapsBtnText:      { fontSize: 13, color: '#1669ef', fontWeight: '600' },
  callBtnSmall:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#F0FDF4', borderRadius: radius.md, padding: 10 },
  callBtnSmallText: { fontSize: 13, color: '#15803D', fontWeight: '600' },
  infoRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  infoLabel: { fontSize: 13, color: '#6B7280' },
  infoValue: { fontSize: 13, color: '#111', fontWeight: '500' },
  invoiceBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: '#1669ef', backgroundColor: '#eff6ff' },
  invoiceBtnText: { fontSize: 12, fontWeight: '600', color: '#1669ef' },
  bottomTab:      { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingBottom: 24, paddingTop: 10, position: 'absolute', bottom: 0, left: 0, right: 0 },
  tabItem:        { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel:       { fontSize: 12, color: '#6B7280' },
  tabLabelActive: { fontSize: 12, color: '#1669ef', fontWeight: 'bold' },
  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalCard:    { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 24, paddingBottom: 40 },
  modalHandle:  { width: 40, height: 4, borderRadius: radius.sm, backgroundColor: '#E5E7EB', alignSelf: 'center', marginBottom: 16 },
  modalTitle:   { fontSize: 18, fontWeight: '800', color: '#111', marginBottom: 4 },
  modalSub:     { fontSize: 13, color: '#6B7280', marginBottom: 16 },
  reasonBtns:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  reasonBtn:         { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  reasonBtnActive:   { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  reasonBtnText:     { fontSize: 13, color: '#4B5563' },
  reasonBtnTextActive: { color: '#DC2626', fontWeight: '700' },
  reasonInput:         { borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: radius.md, padding: 12, fontSize: 14, color: '#111', backgroundColor: '#F9FAFB', marginBottom: 16 },
  confirmRejectBtn:    { backgroundColor: '#DC2626', borderRadius: radius.md, padding: 14, alignItems: 'center', marginBottom: 10 },
  confirmRejectBtnText:{ color: '#fff', fontSize: 15, fontWeight: '700' },
  cancelBtn:     { alignItems: 'center', padding: 12 },
  cancelBtnText: { fontSize: 14, color: '#6B7280' },
});
