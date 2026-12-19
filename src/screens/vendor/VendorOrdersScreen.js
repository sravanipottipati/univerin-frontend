// Seller orders (redesign, Dec 2026): tabs by what the kitchen has to do,
// with the next step as a button on every order.
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  RefreshControl, 
} from 'react-native';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import CardGrid from '../../components/CardGrid';
import SellerOrderCard from '../../components/SellerOrderCard';
import useOrderActions from '../../hooks/useOrderActions';
import useTablet from '../../hooks/useTablet';
import SellerTabs from '../../components/SellerTabs';

const TABS = [
  { key: 'new',     statuses: ['placed'],                 label: 'vorders.tabNew' },
  { key: 'kitchen', statuses: ['accepted', 'preparing'],  label: 'vorders.tabKitchen' },
  { key: 'onway',   statuses: ['dispatched'],             label: 'vorders.tabOnWay' },
  { key: 'done',    statuses: ['delivered'],              label: 'vorders.tabDone' },
  { key: 'closed',  statuses: ['cancelled', 'rejected'],  label: 'vorders.tabCancelled' },
];

export default function VendorOrdersScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { railPad, columns } = useTablet();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState([]);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState(route?.params?.tab || 'new');
  const [search, setSearch] = useState('');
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

  const actions = useOrderActions(fetchOrders);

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

  return (
    <View style={[styles.container, { paddingLeft: railPad }]}>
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
          ) : (
            <CardGrid columns={columns} items={list}
              render={(o) => <SellerOrderCard key={o.id} order={o} now={now} actions={actions} onChanged={fetchOrders} />} />
          )}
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

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },

  empty: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, alignItems: 'center', padding: 28, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptySub: { fontSize: 13, color: colors.muted, textAlign: 'center' },
});
