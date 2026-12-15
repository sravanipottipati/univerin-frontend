// Seller orders (redesign, Dec 2026): tabs by what the kitchen has to do,
// with the next step as a button on every order.
import { getAutoPrint, printOrderTicket } from '../../utils/printOrder';
import { directPrint, printerErrorKey } from '../../utils/printer';
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  RefreshControl, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { StatusBadge } from '../../components/ui';
import SellerTabs from '../../components/SellerTabs';
import { money, sellerShare, acceptTimer, minutesAgo, orderLabel } from './sellerShared';
import { PrepChips, ReadyIn, FindingPartner } from '../../components/PrepTime';
import { comboOf, comboLine } from '../../utils/combo';

const TABS = [
  { key: 'new',     statuses: ['placed'],                 label: 'vorders.tabNew' },
  { key: 'kitchen', statuses: ['accepted', 'preparing'],  label: 'vorders.tabKitchen' },
  { key: 'onway',   statuses: ['dispatched'],             label: 'vorders.tabOnWay' },
  { key: 'done',    statuses: ['delivered'],              label: 'vorders.tabDone' },
  { key: 'closed',  statuses: ['cancelled', 'rejected'],  label: 'vorders.tabCancelled' },
];

export default function VendorOrdersScreen({ navigation, route }) {
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState([]);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState(route?.params?.tab || 'new');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [now, setNow] = useState(Date.now());
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);


  const fetchOrders = async () => {
    try {
      const [res, shopRes] = await Promise.all([
        client.get('/orders/vendor/'),
        client.get('/vendors/myshop/'),
      ]);
      if (!mounted.current) return;
      const list = Array.isArray(res.data) ? res.data : res.data.orders || [];
      // New orders are read aloud by OrderAnnouncer, on every seller screen.
      setOrders(list);
      setShop(shopRes.data);
    } catch (e) {
      // keep what is on screen
    } finally {
      if (mounted.current) { setLoading(false); setRefreshing(false); }
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
      const poll = setInterval(fetchOrders, 20000);
      const tick = setInterval(() => setNow(Date.now()), 1000);
      return () => { clearInterval(poll); clearInterval(tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Prep time chosen per new order (default 10 min).
  const [prep, setPrep] = useState({});
  const setStatus = async (o, status) => {
    setBusyId(o.id);
    try {
      await client.post(`/orders/${o.id}/status/`, status === 'accepted' ? { status, prep_minutes: prep[o.id] || 10 } : { status });
      await fetchOrders();
      if (status === 'accepted' && (await getAutoPrint())) {
        // The order is already accepted; a printer problem is only reported.
        printOrderTicket(o, undefined, { auto: true })
          .catch((e) => { if (directPrint && e?.code) Alert.alert(t('prn.title'), t(printerErrorKey(e))); });
      }
    } catch (e) {
      Alert.alert(t('vorder.error'), e.response?.data?.error || t('vorder.updateFailed'));
    } finally { setBusyId(null); }
  };

  const findPartner = async (o) => {
    setBusyId(o.id);
    try {
      const res = await client.post(`/orders/${o.id}/request-delivery/`);
      await fetchOrders();
      Alert.alert(t('vorder.delivery_partner'), res.data?.message || t('vorder.deliveryRequested'));
    } catch (e) {
      Alert.alert(t('vorder.delivery_request_failed'), e.response?.data?.error || t('vorder.noPartner'));
    } finally { setBusyId(null); }
  };

  const q = search.trim().toLowerCase();
  const matches = (o) => !q
    || (o.order_number || o.id || '').toLowerCase().includes(q)
    || (o.buyer_name || '').toLowerCase().includes(q);
  const inTab = (key) => {
    const def = TABS.find(x => x.key === key);
    return orders.filter(o => def.statuses.includes(o.status));
  };
  const list = inTab(tab).filter(matches).sort((a, b) =>
    tab === 'new' || tab === 'kitchen'
      ? new Date(a.created_at) - new Date(b.created_at)   // oldest first: most urgent on top
      : new Date(b.created_at) - new Date(a.created_at));
  const newCount = inTab('new').length;
  const todayStr = new Date().toDateString();
  const todayCount = orders.filter(o => new Date(o.created_at).toDateString() === todayStr).length;

  const open = (o) => navigation.navigate('VendorOrderDetail', { orderId: o.id });

  const renderOrder = (o) => {
    const busy = busyId === o.id;
    const paid = o.payment_mode === 'online';
    const header = (
      <>
        <View style={styles.rowBetween}>
          <Text style={styles.orderNo} numberOfLines={1}>{orderLabel(o)}</Text>
          <Text style={styles.amount}>{money(o.subtotal)}</Text>
        </View>
        <View style={[styles.rowBetween, { marginTop: 2 }]}>
          <Text style={styles.meta} numberOfLines={1}>{[o.buyer_name, minutesAgo(o, now, t)].filter(Boolean).join('  ·  ')}</Text>
          <Text style={[styles.pay, { color: paid ? colors.success700 : colors.warning700 }]}>
            {paid ? t('vhome.paidOnline') : t('vhome.cashOnDelivery')}
          </Text>
        </View>
        {(o.items || []).length > 0 && (
          <View style={styles.itemList}>
            {(o.items || []).map((i, idx) => (
              <View key={i.id || idx}>
                <Text style={styles.itemLine}>{i.quantity} × {i.product_name || i.name}</Text>
                {comboOf(i).map((c, ci) => <Text key={ci} style={styles.comboLine}>• {comboLine(c)}</Text>)}
              </View>
            ))}
          </View>
        )}
        {!!o.instructions && (
          <View style={styles.note}>
            <Ionicons name="chatbox-ellipses-outline" size={14} color={colors.warning700} />
            <Text style={styles.noteText} numberOfLines={2}>{o.instructions}</Text>
          </View>
        )}
      </>
    );

    if (o.status === 'placed') {
      const timer = acceptTimer(o, now, t);
      const hot = timer.late || timer.urgent;
      return (
        <View key={o.id} style={[styles.card, hot && { borderColor: '#FCA5A5' }]}>
          <View style={[styles.timerBar, { backgroundColor: hot ? colors.danger50 : colors.brand50 }]}>
            <Ionicons name="timer-outline" size={16} color={hot ? colors.danger600 : colors.brand700} />
            <Text style={[styles.timerText, { color: hot ? colors.danger600 : colors.brand700 }]}>
              {timer.late ? t('vorders.lateAccept') : t('vorders.acceptWithin', { time: timer.text })}
            </Text>
          </View>
          <TouchableOpacity activeOpacity={0.85} onPress={() => open(o)}>{header}</TouchableOpacity>
          <PrepChips value={prep[o.id] || 10} onChange={(m) => setPrep((p) => ({ ...p, [o.id]: m }))} />
          <View style={styles.actions}>
            <TouchableOpacity style={styles.rejectBtn} onPress={() => open(o)}>
              <Text style={styles.rejectText}>{t('vhome.reject')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtn} disabled={busy} onPress={() => setStatus(o, 'accepted')}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{t('vhome.accept')}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    if (o.status === 'accepted' || o.status === 'preparing') {
      const hasPartner = !!(o.delivery_partner || o.delivery_partner_id);
      // Partners are offered the order automatically on accept: sellers never search for one.
      const next = o.status === 'accepted'
        ? { label: t('vhome.startPreparing'), run: () => setStatus(o, 'preparing') }
        : null;
      return (
        <View key={o.id} style={styles.card}>
          <View style={[styles.rowBetween, { marginBottom: 8 }]}>
            <StatusBadge status={o.status} label={t(`vorder.status.${o.status}`)} />
            {hasPartner && <Text style={styles.partner}>{t('vhome.partnerComing')}</Text>}
          </View>
          <TouchableOpacity activeOpacity={0.85} onPress={() => open(o)}>{header}</TouchableOpacity>
          <ReadyIn order={o} now={now} onChanged={fetchOrders} />
          {!hasPartner && <FindingPartner />}
          {next && (
            <TouchableOpacity style={styles.secondaryBtn} disabled={busy} onPress={next.run}>
              {busy ? <ActivityIndicator color={colors.brand700} /> : <Text style={styles.secondaryText}>{next.label}</Text>}
            </TouchableOpacity>
          )}
        </View>
      );
    }

    // On the way, done, cancelled
    return (
      <TouchableOpacity key={o.id} style={styles.card} activeOpacity={0.85} onPress={() => open(o)}>
        <View style={[styles.rowBetween, { marginBottom: 8 }]}>
          <StatusBadge status={o.status} label={t(`vorder.status.${o.status}`)} />
          {o.status === 'delivered' && (
            <Text style={styles.earned}>{t('vorders.youEarned', { amount: money(sellerShare(o)) })}</Text>
          )}
        </View>
        {header}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>{t('vorders.orders')}</Text>
          <View style={[styles.todayPill, { backgroundColor: shop?.is_open === false ? colors.danger50 : colors.success50 }]}>
            <Text style={[styles.todayText, { color: shop?.is_open === false ? colors.danger600 : colors.success700 }]}>
              {t('vorders.todayCount', { n: todayCount })}
            </Text>
          </View>
        </View>
        <View style={styles.search}>
          <Ionicons name="search-outline" size={18} color={colors.muted} />
          <TextInput style={styles.searchInput} value={search} onChangeText={setSearch}
            placeholder={t('vhome.search_orders_by_id_or')} placeholderTextColor={colors.muted} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map(x => {
            const on = x.key === tab;
            const n = inTab(x.key).length;
            return (
              <TouchableOpacity key={x.key} style={[styles.tab, on && styles.tabOn]} onPress={() => setTab(x.key)}
                accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{t(x.label)}</Text>
                {n > 0 && (
                  <View style={[styles.count, on && styles.countOn, x.key === 'new' && !on && styles.countNew]}>
                    <Text style={[styles.countText, on && styles.countTextOn, x.key === 'new' && !on && { color: '#fff' }]}>{n}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {shop?.status === 'pending' && (
        <View style={[styles.notice, { backgroundColor: colors.warning50 }]}>
          <Ionicons name="time-outline" size={20} color={colors.warning700} />
          <Text style={[styles.noticeText, { color: colors.warning700 }]}>{t('vorders.you_cannot_accept_orders_until')}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.loading}><ActivityIndicator size="large" color={colors.brand600} /></View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchOrders(); }} tintColor={colors.brand600} colors={[colors.brand600]} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}>
          {list.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="receipt-outline" size={34} color={colors.muted} />
              <Text style={styles.emptyTitle}>{t('vorders.emptyTab', { tab: t(TABS.find(x => x.key === tab).label) })}</Text>
              <Text style={styles.emptySub}>{t('vorders.orders_will_appear_here')}</Text>
            </View>
          ) : list.map(renderOrder)}
        </ScrollView>
      )}

      <SellerTabs navigation={navigation} active="orders" newCount={newCount} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { backgroundColor: colors.surface, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: colors.ink },
  todayPill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  todayText: { fontSize: 12, fontWeight: '600' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, paddingHorizontal: 12, marginTop: 12 },
  searchInput: { flex: 1, fontSize: 14, color: colors.ink, paddingVertical: 0 },
  tabs: { gap: 8, paddingTop: 12 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.ink2 },
  tabTextOn: { color: '#fff' },
  count: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  countOn: { backgroundColor: '#fff' },
  countNew: { backgroundColor: '#DC2626' },
  countText: { fontSize: 11, lineHeight: 13, fontWeight: '800', color: colors.ink2, includeFontPadding: false },
  countTextOn: { color: colors.ink },

  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: radius.md },
  noticeText: { flex: 1, fontSize: 13, fontWeight: '600' },

  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  timerBar: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 10 },
  timerText: { fontSize: 13, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  orderNo: { fontSize: 15, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  amount: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, flexShrink: 1 },
  pay: { fontSize: 12, fontWeight: '600' },
  items: { fontSize: 13, lineHeight: 20, color: colors.ink2, marginTop: 8 },
  itemList: { marginTop: 8, gap: 2 },
  itemLine: { fontSize: 14, lineHeight: 20, color: colors.ink, fontWeight: '500' },
  comboLine: { fontSize: 12, lineHeight: 17, color: colors.muted, marginLeft: 14 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 8, backgroundColor: colors.warning50, borderRadius: radius.sm, padding: 8 },
  noteText: { flex: 1, fontSize: 13, color: colors.warning700 },
  partner: { fontSize: 12, fontWeight: '600', color: colors.brand700, flexShrink: 1, textAlign: 'right' },
  earned: { fontSize: 13, fontWeight: '700', color: colors.success700 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  rejectBtn: { flex: 1, height: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  rejectText: { fontSize: 14, fontWeight: '600', color: colors.danger600 },
  primaryBtn: { flex: 2, height: 46, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  secondaryBtn: { marginTop: 12, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand600, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 14, fontWeight: '700', color: colors.brand700 },

  empty: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, alignItems: 'center', padding: 28, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptySub: { fontSize: 13, color: colors.muted, textAlign: 'center' },
});
