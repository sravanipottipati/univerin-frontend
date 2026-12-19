// Notifications (buyer redesign, Dec 2026): filter chips, "Unread" and
// "Earlier" sections, icon tiles per type.
import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, type } from '../../theme';
import SellerTabs from '../../components/SellerTabs';

const TYPE_STYLE = {
  order_placed:     { icon: 'receipt-outline',          tint: colors.brand50,   color: colors.brand700 },
  order_accepted:   { icon: 'checkmark-circle-outline', tint: colors.success50, color: colors.success700 },
  order_preparing:  { icon: 'restaurant-outline',       tint: colors.warning50, color: colors.warning700 },
  order_dispatched: { icon: 'bicycle-outline',          tint: colors.brand50,   color: colors.brand700 },
  order_delivered:  { icon: 'checkmark-done-outline',   tint: colors.success50, color: colors.success700 },
  order_rejected:   { icon: 'close-circle-outline',     tint: colors.danger50,  color: colors.danger600 },
  order_cancelled:  { icon: 'close-circle-outline',     tint: colors.danger50,  color: colors.danger600 },
  new_order:        { icon: 'bag-handle-outline',       tint: colors.brand50,   color: colors.brand700 },
  delivery_offer:   { icon: 'bicycle-outline',          tint: colors.brand50,   color: colors.brand700 },
  settlement:       { icon: 'cash-outline',             tint: colors.success50, color: colors.success700 },
  refund:           { icon: 'wallet-outline',           tint: colors.success50, color: colors.success700 },
  welcome:          { icon: 'megaphone-outline',        tint: '#F5F3FF',        color: '#6D28D9' },
};
const FALLBACK = { icon: 'notifications-outline', tint: '#EEF2F9', color: colors.ink2 };

const groupOf = (n) => {
  if (/^(order_|new_order|delivery_offer|refund)/.test(n.type)) return 'orders';
  if (/^(offer|promo|coupon|reward)/.test(n.type)) return 'offers';
  return 'updates';
};
const FILTERS = [
  { id: 'all', icon: null },
  { id: 'orders', icon: 'receipt-outline' },
  { id: 'offers', icon: 'pricetag-outline' },
  { id: 'updates', icon: 'notifications-outline' },
];

// `seller`: the same screen for the seller app (opens seller orders, seller tabs).
export default function NotificationsScreen({ navigation, seller = false }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [refreshing, setRefreshing]       = useState(false);
  const [filter, setFilter]               = useState('all');

  const timeAgo = (dateStr) => {
    const mins = Math.floor((new Date() - new Date(dateStr)) / 60000);
    if (mins < 1) return t('notif.justNow');
    if (mins < 60) return t('notif.minsAgo', { n: mins });
    if (mins < 1440) return t('notif.hrsAgo', { n: Math.floor(mins / 60) });
    return t('notif.daysAgo', { n: Math.floor(mins / 1440) });
  };

  const fetchNotifications = async () => {
    try {
      const res = await client.get('/orders/notifications/');
      setNotifications(res.data.notifications || []);
    } catch (e) {
      console.log('Error:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchNotifications(); }, []);
  const onRefresh = () => { setRefreshing(true); fetchNotifications(); };

  const clearAll = () => Alert.alert(t('notif.clearTitle'), t('notif.clearMsg'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('notif.clear'), style: 'destructive', onPress: async () => {
      try {
        await client.delete('/orders/notifications/clear/');
        setNotifications([]);
      } catch (e) { console.log('Error:', e.message); }
    } },
  ]);

  const markAllRead = async () => {
    try {
      await client.post('/orders/notifications/read/');
      fetchNotifications();
    } catch (e) { console.log('Error:', e.message); }
  };

  const open = async (item) => {
    try {
      if (!item.is_read) {
        await client.post(`/orders/notifications/${item.id}/read/`);
        setNotifications(prev => prev.map(n => (n.id === item.id ? { ...n, is_read: true } : n)));
      }
      if (item.order_id) navigation.navigate(seller ? 'VendorOrderDetail' : 'OrderDetail', { orderId: item.order_id.toString() });
    } catch (e) { console.log('Error:', e.message); }
  };

  const shown = notifications.filter(n => filter === 'all' || groupOf(n) === filter);
  const unread = shown.filter(n => !n.is_read);
  const earlier = shown.filter(n => n.is_read);
  const anyUnread = notifications.some(n => !n.is_read);

  const Card = ({ item }) => {
    const st = TYPE_STYLE[item.type] || FALLBACK;
    return (
      <TouchableOpacity style={[s.card, !item.is_read && s.cardUnread]} onPress={() => open(item)} activeOpacity={0.85}>
        <View style={[s.iconBox, { backgroundColor: st.tint }]}>
          <Ionicons name={st.icon} size={22} color={st.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, !item.is_read && s.titleUnread]}>{item.title}</Text>
          {item.message ? <Text style={s.message}>{item.message}</Text> : null}
          <Text style={s.time}>{timeAgo(item.created_at)}</Text>
        </View>
        {!item.is_read
          ? <View style={s.dot} />
          : item.order_id ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.headerBtn} accessibilityLabel={t('shop.back')}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('notif.notifications')}</Text>
        {anyUnread && (
          <TouchableOpacity onPress={markAllRead} style={s.markAll}>
            <Ionicons name="checkmark" size={18} color="#fff" />
            <Text style={[s.markAllText, { flexShrink: 1 }]}>{t('notif.markAllRead')}</Text>
          </TouchableOpacity>
        )}
        {notifications.length > 0 && (
          <TouchableOpacity onPress={clearAll} style={s.headerBtn} accessibilityLabel={t('notif.clearTitle')}>
            <Ionicons name="trash-outline" size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter chips */}
      <View style={s.chipsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {FILTERS.filter(f => !(seller && f.id === 'offers')).map(f => {
            const on = filter === f.id;
            return (
              <TouchableOpacity key={f.id} style={[s.chip, on && s.chipOn]} onPress={() => setFilter(f.id)}>
                {f.icon && <Ionicons name={f.icon} size={15} color={on ? '#fff' : colors.brand700} />}
                <Text style={[s.chipText, on && s.chipTextOn]}>{t(`notif.filter.${f.id}`)}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.brand600} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        >
          {shown.length === 0 ? (
            <View style={s.empty}>
              <View style={s.emptyIcon}><Ionicons name={filter === 'offers' ? 'pricetag-outline' : 'notifications-outline'} size={40} color={colors.brand600} /></View>
              <Text style={s.emptyTitle}>{filter === 'offers' ? t('notif.noOffers') : t('notif.no_notifications_yet')}</Text>
              <Text style={s.emptySub}>{filter === 'offers' ? t('notif.noOffersSub') : t('notif.order_updates_will_appear_here')}</Text>
            </View>
          ) : (
            <>
              {unread.length > 0 && <Text style={s.section}>{t('notif.unreadCount', { count: unread.length })}</Text>}
              {unread.map(item => <Card key={item.id} item={item} />)}
              {earlier.length > 0 && <Text style={s.section}>{t('notif.earlier')}</Text>}
              {earlier.map(item => <Card key={item.id} item={item} />)}
            </>
          )}
        </ScrollView>
      )}

      {/* Bottom tabs (this screen sits outside the tab bar) */}
      {seller ? <SellerTabs navigation={navigation} active="" /> : (
      <View style={[s.tabs, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {[
          ['Home', 'home-outline', 'notif.home'],
          ['Cart', 'cart-outline', 'notif.cart'],
          ['MyOrders', 'receipt-outline', 'notif.orders'],
          ['Profile', 'person-outline', 'notif.profile'],
        ].map(([screen, icon, label]) => (
          <TouchableOpacity key={screen} style={s.tab} onPress={() => navigation.navigate('BuyerTabs', { screen })}>
            <Ionicons name={icon} size={24} color={colors.muted} />
            <Text maxFontSizeMultiplier={1.1} style={s.tabLabel}>{t(label)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.page },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerBtn:   { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...type.title, color: '#fff', flex: 1, marginLeft: 4 },
  markAll:     { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 6 },
  markAllText: { ...type.small, fontWeight: '700', color: '#fff'},

  chipsWrap:   { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  chips:       { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  chip:        { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: radius.pill,
                 backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100 },
  chipOn:      { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  chipText:    { ...type.small, fontWeight: '700', color: colors.brand700 },
  chipTextOn:  { color: '#fff' },

  section:     { ...type.bodyBold, color: colors.ink, marginTop: 16, marginBottom: 8 },
  card:        { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg,
                 borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 10 },
  cardUnread:  { backgroundColor: colors.brand50, borderColor: colors.brand100 },
  iconBox:     { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  title:       { ...type.bodyBold, color: colors.ink },
  titleUnread: { fontWeight: '800' },
  message:     { ...type.small, color: colors.ink2, marginTop: 2 },
  time:        { ...type.caption, color: colors.muted, marginTop: 4 },
  dot:         { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.brand600 },

  empty:       { alignItems: 'center', paddingTop: 64, paddingHorizontal: 24 },
  emptyIcon:   { width: 84, height: 84, borderRadius: radius.pill, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  emptyTitle:  { ...type.title, color: colors.ink, marginTop: 14, textAlign: 'center' },
  emptySub:    { ...type.small, color: colors.muted, marginTop: 6, textAlign: 'center' },

  tabs:        { flexDirection: 'row', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)', paddingTop: 8,
                 position: 'absolute', bottom: 0, left: 0, right: 0 },
  tab:         { flex: 1, alignItems: 'center', minHeight: 44 },
  tabLabel:    { ...type.caption, color: colors.muted },
});
