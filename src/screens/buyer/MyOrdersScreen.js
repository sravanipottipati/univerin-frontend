import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, RefreshControl, Image,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import client from '../../api/client';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../i18n';
import { selectionFromLines } from '../../utils/customisation';
import { findLatePayments } from '../../utils/unpaidPayments';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, type, statusColors, lift } from '../../theme';
import { Button, StatusBadge } from '../../components/ui';
import useMultiRecovery from '../../hooks/useMultiRecovery';

const STATUS_LABELS = {
  placed:     'Order Placed',
  accepted:   'Accepted',
  preparing:  'Preparing',
  dispatched: 'On the Way',
  delivered:  'Delivered',
  cancelled:  'Cancelled',
  rejected:   'Rejected',
};

const STATUS_ICON = {
  placed:     'receipt-outline',
  accepted:   'checkmark-circle-outline',
  preparing:  'restaurant-outline',
  dispatched: 'bicycle-outline',
  delivered:  'home-outline',
  cancelled:  'close-circle-outline',
  rejected:   'close-circle-outline',
};

// Mini progress bar on active order cards.
const STEPS = ['placed', 'accepted', 'preparing', 'dispatched', 'delivered'];
const DEFAULT_PRODUCT_IMG = require('../../../assets/default_product.png');

export default function MyOrdersScreen({ navigation }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  useMultiRecovery(navigation);
  const [orders, setOrders]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab]               = useState('active');

  const { addToCart, clearCart, cart, shop: cartShop } = useCart();

  const fetchOrders = async () => {
    try {
      const res = await client.get('/orders/mine/');
      if (Array.isArray(res.data)) {
        setOrders(res.data);
      } else if (res.data.orders) {
        setOrders(res.data.orders);
      } else {
        setOrders([]);
      }
    } catch (e) {
      console.log('Error:', e.message);
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const { user } = useAuth();
  useEffect(() => {
    fetchOrders();
    // A payment that arrived after the buyer closed Razorpay becomes an order here.
    findLatePayments(user?.id).then((late) => { if (late.length) fetchOrders(); }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onRefresh = () => { setRefreshing(true); fetchOrders(); };

  const activeStatuses = ['placed', 'accepted', 'preparing', 'dispatched'];
  const pastStatuses   = ['delivered', 'cancelled', 'rejected'];
  const activeOrders   = orders.filter(o => activeStatuses.includes(o.status));
  const pastOrders     = orders.filter(o => pastStatuses.includes(o.status));
  const displayOrders  = tab === 'active' ? activeOrders : pastOrders;

  const handleReorder = async (order) => {
    try {
      // Check if cart has items from different shop
      if (cartShop && cartShop.id !== order.vendor_id && Object.keys(cart).length > 0) {
        Alert.alert(
          t('orders.clearCartTitle'),
          t('orders.clearCartMsg', { shop: cartShop.shop_name }),
          [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('orders.reorder'),
              style: 'destructive',
              onPress: () => doReorder(order),
            },
          ]
        );
        return;
      }
      doReorder(order);
    } catch (e) {
      Alert.alert(t('common.error'), t('orders.reorderFailed'));
    }
  };

  const doReorder = async (order) => {
    await clearCart();
    // Fetch shop details and add items to cart
    const shopData = {
      id:        order.vendor_id,
      shop_name: order.shop_name || order.vendor_name || 'Shop',
      town:      order.vendor_town || '',
      platform_fee: order.platform_fee || 5,
    };
    console.log('ORDER ITEMS:', JSON.stringify(order.items));
    console.log('ORDER VENDOR:', order.vendor_id, order.vendor, order.shop_name);
    for (const item of (order.items || [])) {
      const product = {
        id:    item.product || item.product_id || item.id,
        name:  item.product_name || item.name,
        price: item.price,
        ...(item.customisation?.length ? { selection: selectionFromLines(item.customisation) } : {}),
      };
      await addToCart(product, shopData);
    }
    Alert.alert(
      t('orders.cartReady'),
      t('orders.cartReadyMsg', { count: order.items?.length, shop: order.shop_name || order.vendor_name }),
      [
        {
          text: t('orders.viewCart'),
          onPress: () => setTimeout(() => navigation.navigate('Cart'), 1500),
        },
        { text: t('common.ok'), style: 'cancel' },
      ]
    );
  };

  const OrderCard = ({ order }) => {
    const statusColor = statusColors[order.status] || statusColors.placed;
    const statusLabel = STATUS_LABELS[order.status] ? t(`status.${order.status}`) : order.status;
    const isPast      = pastStatuses.includes(order.status);
    const created     = new Date(order.created_at);
    const when        = `${created.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${created.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
    const shopName    = order.shop_name || order.vendor_name || t('order.shop');
    const first       = order.items?.[0];
    const more        = (order.items?.length || 0) - 1;
    const stepIndex   = STEPS.indexOf(order.status);
    const total       = parseFloat(order.total_amount || 0);
    const open        = () => navigation.navigate('OrderDetail', { orderId: order.id });

    return (
      <TouchableOpacity style={styles.orderCard} onPress={open} activeOpacity={0.9}>
        {/* Shop and status */}
        <View style={styles.orderTop}>
          <View style={styles.logo}><Text style={styles.logoText}>{shopName.trim().charAt(0).toUpperCase()}</Text></View>
          <View style={styles.orderInfo}>
            <Text style={styles.shopName} numberOfLines={1}>{shopName}</Text>
            <Text style={styles.orderDate}>{when}</Text>
            <Text style={styles.orderDate}>{t('order.id')}: #{order.order_number}</Text>
            {!!order.multi_checkout && (
              <TouchableOpacity style={styles.detailBtn} onPress={() => navigation.navigate('MultiOrder', { checkoutId: order.multi_checkout })}>
                <Text style={styles.detailBtnText}>{t('multi.seeAll')}</Text>
                <Ionicons name="chevron-forward" size={15} color={colors.brand600} />
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.topRight}>
            <StatusBadge status={order.status} label={statusLabel}
              icon={<Ionicons name={STATUS_ICON[order.status] || 'receipt-outline'} size={13} color={statusColor.text} />} />
            <TouchableOpacity style={styles.detailBtn} onPress={open}>
              <Text style={styles.detailBtnText}>{t('orders.details')}</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.brand600} />
            </TouchableOpacity>
          </View>
        </View>

        {/* First item */}
        {first ? (
          <View style={styles.itemRow}>
            <View style={styles.itemImg}>
              {first.product_image
                ? <Image source={{ uri: first.product_image }} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" />
                : <Image source={DEFAULT_PRODUCT_IMG} style={styles.itemPlaceholder} resizeMode="contain" />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName} numberOfLines={1}>{first.product_name || first.name}</Text>
              <Text style={styles.itemQty}>
                {t('order.qty', { count: first.quantity })}
                {more > 0 ? `  ·  ${t('orders.moreItems', { count: more })}` : ''}
              </Text>
            </View>
            <Text style={styles.totalText}>₹{total % 1 === 0 ? total.toFixed(0) : total.toFixed(2)}</Text>
          </View>
        ) : null}

        {/* Progress with a name under each step (active orders) */}
        {!isPast && stepIndex >= 0 ? (
          <View style={styles.stepsRow}>
            {STEPS.map((st, i) => {
              const done = i <= stepIndex;
              return (
                <View key={st} style={styles.stepCol}>
                  <View style={styles.stepDotRow}>
                    <View style={[styles.miniLine, i === 0 && styles.lineHidden, i <= stepIndex && styles.miniLineDone]} />
                    <View style={[styles.miniDot, done && styles.miniDotDone, i === stepIndex && styles.miniDotNow]}>
                      {done && <Ionicons name="checkmark" size={11} color="#fff" />}
                    </View>
                    <View style={[styles.miniLine, i === STEPS.length - 1 && styles.lineHidden, i < stepIndex && styles.miniLineDone]} />
                  </View>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone, i === stepIndex && styles.stepLabelNow]} numberOfLines={2}>
                    {t(`status.${st}`)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('orders.title')}</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'active' && styles.tabActive]}
          onPress={() => setTab('active')}
        >
          <Text style={[styles.tabText, tab === 'active' && styles.tabTextActive]}>
            {t('orders.active')} {activeOrders.length > 0 && `(${activeOrders.length})`}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'past' && styles.tabActive]}
          onPress={() => setTab('past')}
        >
          <Text style={[styles.tabText, tab === 'past' && styles.tabTextActive]}>
            {t('orders.past')} {pastOrders.length > 0 && `(${pastOrders.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1669ef" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: 16 }}
        >
          {displayOrders.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>
                {tab === 'active' ? '🛵' : '📦'}
              </Text>
              <Text style={styles.emptyTitle}>
                {tab === 'active' ? t('orders.noActive') : t('orders.noPast')}
              </Text>
              <Text style={styles.emptySubtitle}>
                {tab === 'active'
                  ? t('orders.noActiveSub')
                  : t('orders.noPastSub')
                }
              </Text>
              {tab === 'active' && (
                <Button onPress={() => navigation.navigate('Cart')} style={styles.shopNowBtn}>{t('cart.browse')}</Button>
              )}
            </View>
          ) : (
            displayOrders.map(order => (
              <OrderCard key={order.id} order={order} />
            ))
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      )}

      {/* Bottom Tab */}


    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 16,
    backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  backBtn:     { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  backText:    { fontSize: 24, color: '#111' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#fff', flex: 1, textAlign: 'center' },

  tabs: { flexDirection: 'row', backgroundColor: colors.surface, margin: 16, marginBottom: 0, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.brand600 },
  tabText: { ...type.small, fontWeight: '600', color: colors.ink2 },
  tabTextActive: { color: '#fff', fontWeight: '700' },

  orderCard: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14, marginBottom: 12 },
  orderTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  shopIconBox: {
    width: 48, height: 48, borderRadius: radius.pill,
    backgroundColor: '#1669ef', justifyContent: 'center',
    alignItems: 'center', marginRight: 12,
  },
  shopIconText: { fontSize: 22 },
  orderInfo:    { flex: 1 },
  shopName: { ...type.bodyBold, color: colors.ink },
  orderDate: { ...type.caption, color: colors.muted, marginTop: 2 },

  divider: { height: 1, backgroundColor: '#F5F7FC', marginBottom: 10 },

  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 10, backgroundColor: colors.page, borderRadius: radius.md },
  itemDot:  { width: 6, height: 6, borderRadius: radius.sm, backgroundColor: '#CBD3E3' },
  itemText: { flex: 1, fontSize: 13, color: '#42506F' },
  itemPrice:{ fontSize: 13, color: '#111', fontWeight: '500' },
  moreItems:{ fontSize: 12, color: '#5B6785', marginBottom: 6 },

  orderBottom: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  totalText: { ...type.title, color: colors.ink },
  itemCount: { fontSize: 12, color: '#5B6785', marginTop: 2 },

  actionBtns:  { flexDirection: 'row', gap: 8, alignItems: 'center' },
  reorderBtn: {
    backgroundColor: '#EAF1FE', borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1.5, borderColor: '#1669ef',
  },
  reorderBtnText: { fontSize: 13, color: '#1669ef', fontWeight: '700' },
  detailBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.brand600 },
  detailBtnText: { ...type.small, fontWeight: '700', color: colors.brand600 },

  emptyState:   { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyEmoji:   { fontSize: 60, marginBottom: 16 },
  emptyTitle:   { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 8 },
  emptySubtitle:{ fontSize: 13, color: '#5B6785', marginBottom: 24, textAlign: 'center' },
  shopNowBtn: { },

  bottomTab: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)',
    paddingBottom: 24, paddingTop: 10,
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  tabItem:       { flex: 1, alignItems: 'center' },
  tabIcon:       { fontSize: 22, marginBottom: 2, color: '#5B6785' },
  tabLabel:      { fontSize: 12, color: '#5B6785' },
  tabLabelActive:{ fontSize: 12, color: '#1669ef', fontWeight: 'bold' },

  // Buyer redesign (Dec 2026)
  logo:      { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, alignItems: 'center', justifyContent: 'center' },
  logoText:  { fontSize: 22, fontWeight: '800', color: colors.brand700 },
  itemImg:   { width: 52, height: 52, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  itemPlaceholder: { width: 34, height: 34, opacity: 0.65 },
  itemName:  { ...type.bodyBold, color: colors.ink },
  itemQty:   { ...type.caption, color: colors.muted, marginTop: 2 },
  miniSteps: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  miniDot:   { width: 18, height: 18, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  miniDotDone: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  miniDotNow:  { width: 22, height: 22 },
  miniLine:  { flex: 1, height: 2, backgroundColor: colors.lineStrong },
  miniLineDone: { backgroundColor: colors.brand600 },
  topRight:   { alignItems: 'flex-end', gap: 10 },
  stepsRow:   { flexDirection: 'row', marginTop: 14 },
  stepCol:    { flex: 1, alignItems: 'center' },
  stepDotRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', height: 24 },
  lineHidden: { backgroundColor: 'transparent' },
  stepLabel:  { fontSize: 12, lineHeight: 15, color: colors.muted, textAlign: 'center', marginTop: 6, paddingHorizontal: 2 },
  stepLabelDone: { color: colors.ink2, fontWeight: '600' },
  stepLabelNow:  { color: colors.brand700, fontWeight: '800' },
});
