// Seller home (redesign, Dec 2026): what a busy kitchen needs first.
// New orders with a 10-minute countdown and one-tap Accept, today's earnings,
// orders in the kitchen with their next step, and the open/closed switch.
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  RefreshControl, Switch, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { StatusBadge } from '../../components/ui';

const ACCEPT_MINUTES = 10;   // sellers must respond within 10 minutes (founder rule)
const CHART_HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// What the seller earns from one order before the new billing: food total
// minus commission. With new billing the server sends `restaurant_settlement`.
const sellerShare = (o) => {
  if (o.restaurant_settlement != null) return parseFloat(o.restaurant_settlement) || 0;
  return (parseFloat(o.subtotal) || 0) - (parseFloat(o.commission_amount) || 0);
};

export default function VendorHomeScreen({ navigation }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [shop, setShop] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isConnected, setIsConnected] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [now, setNow] = useState(Date.now());
  const mounted = useRef(true);

  const fetchData = async () => {
    try {
      const [shopRes, ordersRes, notifRes] = await Promise.all([
        client.get('/vendors/myshop/'),
        client.get('/orders/vendor/'),
        client.get('/orders/notifications/'),
      ]);
      if (!mounted.current) return;
      setShop(shopRes.data);
      setIsOpen(shopRes.data.is_open);
      await AsyncStorage.setItem('shop_category', shopRes.data.category || '');
      setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : ordersRes.data.orders || []);
      const notifs = notifRes.data.notifications || [];
      setUnreadCount(notifs.filter(n => !n.is_read).length);
    } catch (e) {
      if (e.response?.status === 404) {
        navigation.replace('VendorRegister');
        return;
      }
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    mounted.current = true;
    const unsubscribe = NetInfo.addEventListener(s => setIsConnected(s.isConnected));
    return () => { mounted.current = false; unsubscribe(); };
  }, []);

  // Refresh when the screen is shown and every 20 seconds while it stays open,
  // so new orders appear without pulling down. The clock ticks every second.
  useFocusEffect(
    useCallback(() => {
      fetchData();
      const poll = setInterval(fetchData, 20000);
      const tick = setInterval(() => setNow(Date.now()), 1000);
      return () => { clearInterval(poll); clearInterval(tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const handleToggleShop = async () => {
    setToggling(true);
    try {
      const res = await client.post('/vendors/toggle/');
      setIsOpen(res.data.is_open);
    } catch (e) {
      Alert.alert(t('vorder.error'), t('vhome.toggleFailed'));
    } finally {
      setToggling(false);
    }
  };

  const setStatus = async (order, status) => {
    setBusyId(order.id);
    try {
      await client.post(`/orders/${order.id}/status/`, { status });
      await fetchData();
    } catch (e) {
      Alert.alert(t('vorder.error'), e.response?.data?.error || t('vorder.updateFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const findPartner = async (order) => {
    setBusyId(order.id);
    try {
      const res = await client.post(`/orders/${order.id}/request-delivery/`);
      await fetchData();
      Alert.alert(t('vorder.delivery_partner'), res.data?.message || t('vorder.deliveryRequested'));
    } catch (e) {
      Alert.alert(t('vorder.delivery_request_failed'), e.response?.data?.error || t('vorder.noPartner'));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.brand600} />
      </View>
    );
  }

  // ── Today's numbers ──
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const today = orders.filter(o => new Date(o.created_at) >= todayStart);
  const newOrders = orders
    .filter(o => o.status === 'placed')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const kitchen = orders.filter(o => ['accepted', 'preparing'].includes(o.status));
  const deliveredToday = today.filter(o => o.status === 'delivered');
  const earnedToday = deliveredToday.reduce((s, o) => s + sellerShare(o), 0);
  const counts = CHART_HOURS.map(h => today.filter(o => new Date(o.created_at).getHours() === h).length);
  const maxCount = Math.max(1, ...counts);
  const hourNow = new Date(now).getHours();

  const timeLeft = (o) => {
    const ms = new Date(o.created_at).getTime() + ACCEPT_MINUTES * 60000 - now;
    if (ms <= 0) return { late: true, text: t('vhome.late'), frac: 0 };
    const s = Math.floor(ms / 1000);
    return { late: false, text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, frac: ms / (ACCEPT_MINUTES * 60000) };
  };
  const ago = (o) => {
    const m = Math.floor((now - new Date(o.created_at).getTime()) / 60000);
    return m < 1 ? t('vhome.justNow') : t('vhome.minsAgo', { n: m });
  };
  const itemsLine = (o) => (o.items || []).slice(0, 3)
    .map(i => `${i.quantity} × ${i.product_name || i.name}`).join('  ·  ');

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>{(shop?.shop_name || 'U').trim().charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.shopName} numberOfLines={1}>{shop?.shop_name || user?.full_name}</Text>
          <Text style={styles.shopMeta} numberOfLines={1}>{shop?.town || t('vhome.yourTown')}</Text>
        </View>
        <TouchableOpacity style={styles.bell} onPress={() => navigation.navigate('VendorNotifications')}
          accessibilityLabel={t('vhome.notifications')}>
          <Ionicons name="notifications-outline" size={22} color={colors.ink} />
          {unreadCount > 0 && (
            <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand600} colors={[colors.brand600]} />}>

        {!isConnected && (
          <View style={styles.offline}>
            <Ionicons name="wifi-outline" size={18} color="#fff" />
            <Text style={styles.offlineText}>{t('vhome.no_internet_connection')}</Text>
          </View>
        )}
        {shop?.status === 'pending' && (
          <View style={[styles.notice, { backgroundColor: colors.warning50 }]}>
            <Ionicons name="time-outline" size={22} color={colors.warning700} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.noticeTitle, { color: colors.warning700 }]}>{t('vhome.shop_pending_approval')}</Text>
              <Text style={styles.noticeSub}>{t('vhome.your_shop_is_under_review')}</Text>
            </View>
          </View>
        )}
        {shop?.status === 'rejected' && (
          <View style={[styles.notice, { backgroundColor: colors.danger50 }]}>
            <Ionicons name="close-circle-outline" size={22} color={colors.danger600} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.noticeTitle, { color: colors.danger600 }]}>{t('vhome.shop_rejected')}</Text>
              <Text style={styles.noticeSub}>{t('vhome.your_shop_registration_was_rejected')}</Text>
            </View>
          </View>
        )}

        {/* Open / closed */}
        <View style={[styles.openCard, !isOpen && styles.closedCard]}>
          <View style={[styles.dot, { backgroundColor: isOpen ? colors.success700 : colors.danger600 }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.openTitle, { color: isOpen ? colors.success700 : colors.danger600 }]}>
              {isOpen ? t('vhome.shopOpen') : t('vhome.shopClosed')}
            </Text>
            <Text style={styles.openSub}>{isOpen ? t('vhome.accepting') : t('vhome.notAccepting')}</Text>
          </View>
          <Switch value={isOpen} onValueChange={handleToggleShop} disabled={toggling}
            trackColor={{ false: '#D1D5DB', true: colors.success700 }} thumbColor="#fff" />
        </View>

        {/* Today hero */}
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>{t('vhome.earnedToday')}</Text>
          <Text style={styles.heroValue}>{money(earnedToday)}</Text>
          <Text style={styles.heroSub}>{t('vhome.afterCommission')}</Text>
          <View style={styles.chart} accessibilityLabel={t('vhome.ordersByHour')}>
            {counts.map((c, i) => (
              <View key={CHART_HOURS[i]} style={[styles.bar, {
                height: `${Math.max(6, (c / maxCount) * 100)}%`,
                backgroundColor: CHART_HOURS[i] === hourNow ? colors.brand600 : '#374151',
              }]} />
            ))}
          </View>
          <View style={styles.chartAxis}>
            <Text style={styles.axisText}>10 AM</Text><Text style={styles.axisText}>1 PM</Text>
            <Text style={styles.axisText}>4 PM</Text><Text style={styles.axisText}>7 PM</Text><Text style={styles.axisText}>9 PM</Text>
          </View>
          <View style={styles.tiles}>
            <TouchableOpacity style={styles.tile} onPress={() => navigation.navigate('VendorOrders')}>
              <Text style={styles.tileValue}>{today.length}</Text>
              <Text style={styles.tileLabel}>{t('vhome.ordersToday')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.tile} onPress={() => navigation.navigate('VendorOrders')}>
              <Text style={styles.tileValue}>{kitchen.length}</Text>
              <Text style={styles.tileLabel}>{t('vhome.inKitchen')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.tile} onPress={() => navigation.navigate('VendorWallet')}>
              <Text style={styles.tileValue}>{deliveredToday.length}</Text>
              <Text style={styles.tileLabel}>{t('vhome.delivered')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* New orders */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>
            {t('vhome.newOrders')}{newOrders.length > 0 ? <Text style={{ color: colors.warning700 }}>{`  ·  ${newOrders.length}`}</Text> : null}
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate('VendorOrders')} style={styles.seeAll}>
            <Text style={styles.seeAllText}>{t('vhome.view_all')}</Text>
          </TouchableOpacity>
        </View>

        {newOrders.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="checkmark-done-circle-outline" size={32} color={colors.muted} />
            <Text style={styles.emptyTitle}>{t('vhome.noNewOrders')}</Text>
            <Text style={styles.emptySub}>{t('vhome.new_orders_will_appear_here')}</Text>
          </View>
        ) : newOrders.slice(0, 3).map(o => {
          const left = timeLeft(o);
          const ring = left.late ? colors.danger600 : colors.brand600;
          return (
            <View key={o.id} style={[styles.newCard, { borderColor: ring }]}>
              <TouchableOpacity style={styles.newTop} onPress={() => navigation.navigate('VendorOrderDetail', { orderId: o.id })}>
                <View style={[styles.timer, { borderColor: ring, backgroundColor: left.late ? colors.danger50 : colors.brand50 }]}>
                  <Text style={[styles.timerText, { color: left.late ? colors.danger600 : colors.brand700 }]}>{left.text}</Text>
                  {!left.late && <Text style={styles.timerSub}>{t('vhome.left')}</Text>}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.orderNo} numberOfLines={1}>#{o.order_number || o.id?.slice(0, 8).toUpperCase()}</Text>
                    <Text style={styles.amount}>{money(parseFloat(o.subtotal) || 0)}</Text>
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>{[o.buyer_name, ago(o)].filter(Boolean).join('  ·  ')}</Text>
                  <View style={[styles.payPill, { backgroundColor: o.payment_mode === 'online' ? colors.success50 : colors.warning50 }]}>
                    <Text style={[styles.payText, { color: o.payment_mode === 'online' ? colors.success700 : colors.warning700 }]}>
                      {o.payment_mode === 'online' ? t('vhome.paidOnline') : t('vhome.cashOnDelivery')}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
              {!!itemsLine(o) && <Text style={styles.items} numberOfLines={2}>{itemsLine(o)}</Text>}
              <View style={styles.actions}>
                <TouchableOpacity style={styles.rejectBtn} onPress={() => navigation.navigate('VendorOrderDetail', { orderId: o.id })}>
                  <Text style={styles.rejectText}>{t('vhome.reject')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.acceptBtn} disabled={busyId === o.id} onPress={() => setStatus(o, 'accepted')}>
                  {busyId === o.id ? <ActivityIndicator color="#fff" /> : <Text style={styles.acceptText}>{t('vhome.accept')}</Text>}
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        {/* In the kitchen */}
        {kitchen.length > 0 && (
          <>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>{t('vhome.inKitchen')}<Text style={{ color: colors.muted }}>{`  ·  ${kitchen.length}`}</Text></Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
              {kitchen.map(o => {
                const hasPartner = !!(o.delivery_partner || o.delivery_partner_id);
                const action = o.status === 'accepted'
                  ? { label: t('vhome.startPreparing'), run: () => setStatus(o, 'preparing') }
                  : !hasPartner && ['unassigned', 'offered', undefined, null].includes(o.dp_status)
                    ? { label: t('vhome.findPartner'), run: () => findPartner(o) }
                    : null;
                return (
                  <TouchableOpacity key={o.id} style={styles.kCard} activeOpacity={0.9}
                    onPress={() => navigation.navigate('VendorOrderDetail', { orderId: o.id })}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.kNo} numberOfLines={1}>#{(o.order_number || '').slice(-6) || o.id?.slice(0, 6)}</Text>
                      <StatusBadge status={o.status} label={t(`vorder.status.${o.status}`)} />
                    </View>
                    <Text style={styles.kItems} numberOfLines={2}>{itemsLine(o)}</Text>
                    <Text style={styles.kMeta}>{hasPartner ? t('vhome.partnerComing') : ago(o)}</Text>
                    {action ? (
                      <TouchableOpacity style={styles.kBtn} disabled={busyId === o.id} onPress={action.run}>
                        {busyId === o.id ? <ActivityIndicator color={colors.brand700} /> : <Text style={styles.kBtnText}>{action.label}</Text>}
                      </TouchableOpacity>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Bottom tabs */}
      <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {[
          { icon: 'home', label: t('vhome.dashboard'), active: true },
          { icon: 'receipt-outline', label: t('vhome.orders'), go: 'VendorOrders', badge: newOrders.length },
          { icon: 'restaurant-outline', label: t('vhome.menu'), go: 'VendorProducts' },
          { icon: 'wallet-outline', label: t('vhome.earnings'), go: 'VendorWallet' },
          { icon: 'person-outline', label: t('vhome.profile'), go: 'VendorProfile' },
        ].map(tab => (
          <TouchableOpacity key={tab.icon} style={styles.tab} onPress={() => tab.go && navigation.navigate(tab.go)}
            accessibilityRole="tab" accessibilityState={{ selected: !!tab.active }}>
            <View>
              <Ionicons name={tab.icon} size={22} color={tab.active ? colors.brand600 : colors.muted} />
              {tab.badge > 0 && <View style={styles.tabBadge}><Text style={styles.badgeText}>{tab.badge}</Text></View>}
            </View>
            <Text style={[styles.tabLabel, tab.active && { color: colors.brand600, fontWeight: '700' }]} numberOfLines={1}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const card = { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line };

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.page },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  logo: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 20, fontWeight: '800', color: colors.brand700 },
  shopName: { fontSize: 17, fontWeight: '700', color: colors.ink },
  shopMeta: { fontSize: 12, fontWeight: '500', color: colors.muted, marginTop: 1 },
  bell: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626', borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, lineHeight: 13, fontWeight: '800', textAlign: 'center', includeFontPadding: false },

  offline: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.ink, borderRadius: radius.md, padding: 12, marginHorizontal: 16, marginTop: 12 },
  offlineText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, padding: 14, marginHorizontal: 16, marginTop: 12 },
  noticeTitle: { fontSize: 14, fontWeight: '700' },
  noticeSub: { fontSize: 12, color: colors.ink2, marginTop: 2 },

  openCard: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 14, padding: 12, borderRadius: radius.md, backgroundColor: colors.success50, borderWidth: 1, borderColor: '#BBF7D0' },
  closedCard: { backgroundColor: colors.danger50, borderColor: '#FECACA' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  openTitle: { fontSize: 14, fontWeight: '700' },
  openSub: { fontSize: 12, color: colors.ink2 },

  hero: { marginHorizontal: 16, marginTop: 14, backgroundColor: colors.ink, borderRadius: radius.lg, padding: 16 },
  heroLabel: { fontSize: 12, fontWeight: '500', color: '#D1D5DB' },
  heroValue: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', marginTop: 2 },
  heroSub: { fontSize: 12, color: '#D1D5DB', marginTop: 2 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 56, marginTop: 16 },
  bar: { flex: 1, borderRadius: 4 },
  chartAxis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { fontSize: 11, color: '#9CA3AF' },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tile: { flex: 1, backgroundColor: '#1F2937', borderRadius: radius.md, padding: 10 },
  tileValue: { fontSize: 20, fontWeight: '800', color: '#fff' },
  tileLabel: { fontSize: 12, color: '#D1D5DB', marginTop: 2 },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 22, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  seeAll: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  seeAllText: { fontSize: 14, fontWeight: '600', color: colors.brand600 },

  empty: { ...card, marginHorizontal: 16, alignItems: 'center', padding: 22, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  emptySub: { fontSize: 13, color: colors.muted, textAlign: 'center' },

  newCard: { ...card, borderWidth: 2, marginHorizontal: 16, marginBottom: 12, padding: 14 },
  newTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timer: { width: 60, height: 60, borderRadius: 30, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  timerText: { fontSize: 15, fontWeight: '800' },
  timerSub: { fontSize: 11, color: colors.muted, marginTop: -2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  orderNo: { fontSize: 15, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  amount: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  payPill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, marginTop: 6 },
  payText: { fontSize: 12, fontWeight: '600' },
  items: { marginTop: 12, padding: 10, backgroundColor: colors.page, borderRadius: radius.md, fontSize: 13, lineHeight: 20, color: colors.ink2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  rejectBtn: { flex: 1, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  rejectText: { fontSize: 15, fontWeight: '600', color: colors.danger600 },
  acceptBtn: { flex: 2, height: 48, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  kCard: { ...card, width: 220, padding: 12 },
  kNo: { fontSize: 14, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  kItems: { fontSize: 13, color: colors.ink2, marginTop: 8, minHeight: 36 },
  kMeta: { fontSize: 12, color: colors.muted, marginTop: 4 },
  kBtn: { marginTop: 10, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand600, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  kBtnText: { fontSize: 14, fontWeight: '700', color: colors.brand700 },

  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48 },
  tabLabel: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  tabBadge: { position: 'absolute', top: -6, right: -12, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626', borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
