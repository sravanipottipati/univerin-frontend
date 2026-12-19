// Cart (buyer redesign, Dec 2026): one card per shop with its items, a
// free-delivery nudge and a bill summary that uses the same sums as Checkout.
import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity, StyleSheet, ScrollView, Image, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../i18n';
import CustomisationLines from '../../components/CustomisationLines';
import { colors, radius, type, lift, blend } from '../../theme';
import { Button, EmptyState } from '../../components/ui';
import BottomSpace from '../../components/BottomSpace';
import useMultiRecovery from '../../hooks/useMultiRecovery';
import { multiShopStatus } from '../../utils/multiShop';

const DEFAULT_PRODUCT_IMG = require('../../../assets/default_product.png');
// Same as Checkout: ₹10 platform fee plus 18% GST.
const PLATFORM_FEE_GST = parseFloat((10 * 1.18).toFixed(1));
const rupees = (v) => `₹${(Math.round(v * 10) / 10).toFixed(v % 1 === 0 ? 0 : 1)}`;

// New billing: prices without GST; the GST on food is its own line, like in Checkout.
const beforeGst = (p, qty, rate) => {
  const price = parseFloat(p.price) || 0;
  const unit = p.gst_pricing_mode === 'inclusive' ? Math.round((price * 10000) / (100 + rate)) / 100 : price;
  return Math.round(unit * qty * 100) / 100;
};

// Line total as Checkout works it out (GST added for GST shops when prices exclude it).
const lineTotal = (p, qty, hasGST) => {
  const base = Math.round((parseFloat(p.price) || 0) * qty * 100) / 100;
  const gst = parseFloat(p.gst_percentage) || 0;
  return hasGST && p.gst_pricing_mode !== 'inclusive' ? Math.round(base * (1 + gst / 100) * 100) / 100 : base;
};

const imageOf = (p) => (p.image
  ? (p.image.startsWith('http') ? p.image : `https://res.cloudinary.com/dxavm870k/image/upload/v1/${p.image}`)
  : null);

export default function CartScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { carts, addToCart, removeFromCart, cartCount, fetchCartFromDb, clearShopCart } = useCart();
  const { t } = useLanguage();

  useFocusEffect(useCallback(() => { fetchCartFromDb(); }, []));

  useMultiRecovery(navigation);

  const shopIds = Object.keys(carts);

  // Multi-shop cart (founder, 17 Dec 2026). Off at the server = this screen stays exactly as before.
  const [multi, setMulti] = useState({ enabled: false, max: 3 });
  const [picked, setPicked] = useState(null);       // null = the buyer has not chosen: the first shops
  const manyShops = shopIds.length > 1;
  useFocusEffect(useCallback(() => {
    if (!manyShops) return undefined;
    let live = true;
    multiShopStatus().then((m) => { if (live) setMulti(m); });
    return () => { live = false; };
  }, [manyShops]));
  const together = multi.enabled && manyShops;
  const selected = together ? (picked ? shopIds.filter(id => picked.includes(id)) : shopIds.slice(0, multi.max)) : [];
  const togglePick = (id) => {
    if (selected.includes(id)) { setPicked(selected.filter(x => x !== id)); return; }
    if (selected.length >= multi.max) { Alert.alert(t('multi.title'), t('multi.max', { max: multi.max })); return; }
    setPicked([...selected, id]);
  };

  const Header = (
    <View style={[s.header, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={s.headerBtn} accessibilityLabel={t('shop.back')}>
        <Ionicons name="arrow-back" size={22} color="#fff" />
      </TouchableOpacity>
      <Text style={s.headerTitle}>{cartCount > 0 ? `${t('cart.title')} (${cartCount})` : t('cart.title')}</Text>
      <View style={s.headerBtn} />
    </View>
  );

  if (cartCount === 0) {
    return (
      <View style={s.container}>
        {Header}
        <EmptyState
          emoji="🛒"
          title={t('cart.empty')}
          subtitle={t('cart.emptySub')}
          action={(
            <Button onPress={() => navigation.navigate('Home')} icon={<Ionicons name="storefront-outline" size={18} color="#fff" />} style={{ marginTop: 20 }}>
              {t('cart.browse')}
            </Button>
          )}
        />
      </View>
    );
  }

  const confirmClear = (vid, shopName) => Alert.alert(
    t('cart.clearTitle'),
    t('cart.clearMsg', { shop: shopName }),
    [{ text: t('common.cancel'), style: 'cancel' }, { text: t('common.clear'), style: 'destructive', onPress: () => clearShopCart(vid) }],
  );

  return (
    <View style={s.container}>
      {Header}
      {shopIds.length > 1 && (
        <View style={s.notice}>
          <Ionicons name="information-circle-outline" size={18} color={colors.warning700} />
          <Text style={s.noticeText}>{together ? t('multi.cartNotice', { max: multi.max }) : t('cart.multiShop', { count: shopIds.length })}</Text>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }}>
        {shopIds.map(vid => {
          const { shop, items, products } = carts[vid];
          const bill = shop?.billing || null;
          const hasGST = !bill && !!shop?.gstin?.trim();
          const foodGstRate = bill ? Number(bill.food_gst) || 0 : 0;
          const lines = products.filter(p => (items[p.id] || 0) > 0);
          const itemCount = lines.reduce((n, p) => n + items[p.id], 0);
          const subtotal = lines.reduce((sum, p) => sum + (bill ? beforeGst(p, items[p.id], foodGstRate) : lineTotal(p, items[p.id], hasGST)), 0);
          const foodGst = Math.round(subtotal * foodGstRate) / 100;
          const platformFee = bill ? Number(bill.platform_fee) : PLATFORM_FEE_GST;
          const mrpTotal = lines.reduce((sum, p) => {
            const price = parseFloat(p.price) || 0;
            const mrp = parseFloat(p.mrp) || 0;
            return sum + (mrp > price ? mrp : price) * items[p.id];
          }, 0);
          const discount = Math.max(0, Math.round(mrpTotal - lines.reduce((sum, p) => sum + (parseFloat(p.price) || 0) * items[p.id], 0)));
          const mov = parseFloat(shop?.min_order_value || 0);
          const freeDelivery = mov > 0 && subtotal >= mov;
          const amountLeft = mov > 0 ? Math.max(0, Math.ceil(mov - subtotal)) : 0;
          const toPay = subtotal + foodGst + platformFee;
          const name = shop?.shop_name || '';

          return (
            <View key={vid} style={s.card}>
              {/* Shop */}
              <View style={s.shopRow}>
                {together && (
                  <TouchableOpacity style={s.pick} onPress={() => togglePick(vid)} accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected.includes(vid) }} accessibilityLabel={name}>
                    <Ionicons name={selected.includes(vid) ? 'checkbox' : 'square-outline'} size={26} color={selected.includes(vid) ? colors.brand600 : colors.muted} />
                  </TouchableOpacity>
                )}
                <View style={s.logo}><Text style={s.logoText}>{name.trim().charAt(0).toUpperCase() || '🏪'}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.shopName} numberOfLines={1}>{name}</Text>
                  <Text style={s.shopSub}>{itemCount === 1 ? t('common.item') : t('common.items', { count: itemCount })}</Text>
                </View>
                <TouchableOpacity onPress={() => confirmClear(vid, name)} style={s.iconBtn} accessibilityLabel={t('cart.clearTitle')}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger600} />
                </TouchableOpacity>
              </View>

              {/* Items */}
              {lines.map(p => {
                const qty = items[p.id];
                const price = parseFloat(p.price) || 0;
                const mrp = parseFloat(p.mrp) || 0;
                const off = mrp > price ? Math.round((1 - price / mrp) * 100) : 0;
                const img = imageOf(p);
                return (
                  <View key={p.id} style={s.item}>
                    <View style={s.itemImg}>
                      {img
                        ? <Image source={{ uri: img }} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" />
                        : <Image source={DEFAULT_PRODUCT_IMG} style={s.itemPlaceholder} resizeMode="contain" />}
                      {off > 0 && <Text style={s.itemOffTag}>{t('pdm.off', { pct: off })}</Text>}
                    </View>
                    <View style={s.itemInfo}>
                      <Text style={s.itemName} numberOfLines={2}>{p.name}</Text>
                      <CustomisationLines lines={p.customisation} />
                      <View style={s.itemPriceRow}>
                        <Text style={s.itemPrice}>{rupees(price)}</Text>
                        {off > 0 && <Text style={s.itemMrp}>{rupees(mrp)}</Text>}
                      </View>
                    </View>
                    <View style={s.stepper}>
                      <TouchableOpacity style={s.stepBtn} onPress={() => removeFromCart(p, vid)} accessibilityLabel={t('pdm.less')}>
                        <Ionicons name={qty === 1 ? 'trash-outline' : 'remove'} size={18} color={colors.brand600} />
                      </TouchableOpacity>
                      <Text style={s.stepNum}>{qty}</Text>
                      <TouchableOpacity style={s.stepBtn} onPress={() => addToCart(p, shop)} accessibilityLabel={t('pdm.more')}>
                        <Ionicons name="add" size={18} color={colors.brand600} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}

              {/* Free delivery nudge */}
              {mov > 0 && (
                freeDelivery ? (
                  <View style={[s.nudge, s.nudgeDone]}>
                    <Ionicons name="bicycle" size={20} color={colors.success700} />
                    <Text style={[s.nudgeText, { color: colors.success700 }]}>{t('cart.freeDeliveryUnlocked')}</Text>
                  </View>
                ) : (
                  <TouchableOpacity style={s.nudge} onPress={() => navigation.navigate('ShopDetail', { vendorId: vid, shopName: name })}>
                    <View style={{ flex: 1 }}>
                      <View style={s.nudgeRow}>
                        <Ionicons name="bicycle" size={20} color={colors.rose} />
                        <Text style={s.nudgeText}>{t('cart.addMore', { amount: amountLeft })}</Text>
                        <Ionicons name="chevron-forward" size={18} color={colors.rose} />
                      </View>
                      <View style={s.barBack}><View style={[s.barFill, { width: `${Math.min(100, Math.round((subtotal / mov) * 100))}%` }]} /></View>
                    </View>
                  </TouchableOpacity>
                )
              )}

              {/* Bill summary */}
              <View style={s.bill}>
                <Text style={s.billTitle}>{t('cart.billSummary')}</Text>
                {discount > 0 && (
                  <>
                    <Row label={t('cart.itemTotal', { count: itemCount })} value={rupees(mrpTotal)} />
                    <Row label={t('cart.itemDiscount')} value={`− ${rupees(discount)}`} tone="success" />
                  </>
                )}
                <Row label={hasGST ? `${t('cart.subtotal')}${t('checkout.inclGst')}` : t('cart.subtotal')} value={rupees(subtotal)} />
                {foodGst > 0 && <Row label={`${t('checkout.foodGst')} (${bill.food_gst}%)`} value={rupees(foodGst)} />}
                {!together && <Row label={t('checkout.platformFee')} value={rupees(platformFee)} />}
                <Row label={t('cart.deliveryFee')} value={freeDelivery ? t('checkout.free') : t('cart.deliveryAtCheckout')} tone={freeDelivery ? 'success' : 'muted'} />
                {!together && (
                  <View style={s.totalRow}>
                    <Text style={s.totalLabel}>{freeDelivery ? t('cart.toPay') : t('cart.toPayPlusDelivery')}</Text>
                    <Text style={s.totalValue}>{rupees(toPay)}</Text>
                  </View>
                )}
              </View>

              <Button
                onPress={() => navigation.navigate('Checkout', { cart: items, products, shop, cartTotal: subtotal, distance: null })}
                variant={together ? 'secondary' : 'primary'}
                style={s.checkoutBtn}
              >
                {together ? t('multi.onlyThisShop') : `${t('cart.continueCheckout')}  →`}
              </Button>
            </View>
          );
        })}
      </ScrollView>

      {together && (
        <View style={s.footer}>
          <Text style={s.footerText}>{t(selected.length < 2 ? 'multi.pickTwo' : 'multi.onePayment')}</Text>
          <Button disabled={selected.length < 2} onPress={() => navigation.navigate('MultiCheckout', { vendorIds: selected })}>
            {t('multi.orderTogether', { count: selected.length })}
          </Button>
          <BottomSpace have={12} />
        </View>
      )}
    </View>
  );
}

function Row({ label, value, tone }) {
  const c = tone === 'success' ? colors.success700 : tone === 'muted' ? colors.muted : colors.ink;
  return (
    <View style={s.row}>
      <Text style={[s.rowLabel, tone === 'success' && { color: c }]}>{label}</Text>
      <Text style={[s.rowValue, { color: c }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.page },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerBtn:   { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...type.title, color: '#fff', flex: 1, textAlign: 'center' },
  notice:      { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.warning50, paddingHorizontal: 16, paddingVertical: 10 },
  noticeText:  { ...type.small, color: colors.warning700, flex: 1 },

  card:        { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14 },
  shopRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  logo:        { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100,
                 alignItems: 'center', justifyContent: 'center' },
  logoText:    { fontSize: 22, fontWeight: '800', color: colors.brand700 },
  shopName:    { ...type.title, color: colors.ink },
  shopSub:     { ...type.small, color: colors.muted, marginTop: 2 },
  iconBtn:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  item:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  itemImg:     { width: 76, height: 76, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  itemPlaceholder: { width: 48, height: 48, opacity: 0.65 },
  itemOffTag:  { position: 'absolute', top: 4, left: 4, backgroundColor: colors.danger600, color: '#fff', ...type.caption, fontWeight: '700',
                 borderRadius: radius.sm, paddingHorizontal: 5, overflow: 'hidden' },
  itemInfo:    { flex: 1 },
  itemName:    { ...type.bodyBold, color: colors.ink },
  itemPriceRow:{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  itemPrice:   { ...type.title, color: colors.brand700 },
  itemMrp:     { ...type.small, color: colors.muted, textDecorationLine: 'line-through' },
  stepper:     { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.brand600, borderRadius: radius.pill },
  stepBtn:     { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepNum:     { ...type.bodyBold, color: colors.ink, minWidth: 20, textAlign: 'center' },

  nudge:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, backgroundColor: '#FFF3E0', borderRadius: radius.md,
                 paddingHorizontal: 14, paddingVertical: 12, minHeight: 48 },
  nudgeRow:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barBack:     { height: 8, borderRadius: 8, backgroundColor: colors.sand, marginTop: 10, overflow: 'hidden' },
  barFill:     { height: 8, borderRadius: 8, ...blend('linear-gradient(90deg, #FFB648, #B5305A)', '#FFB648') },
  nudgeDone:   { backgroundColor: colors.success50 },
  nudgeText:   { ...type.body, fontWeight: '700', color: colors.ink, flex: 1 },

  bill:        { marginTop: 12, backgroundColor: colors.page, borderRadius: radius.md, padding: 12 },
  billTitle:   { ...type.bodyBold, color: colors.ink, marginBottom: 6 },
  row:         { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  rowLabel:    { ...type.small, color: colors.ink2, flex: 1 },
  rowValue:    { ...type.small, fontWeight: '600' },
  totalRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 8, paddingTop: 10,
                 borderTopWidth: 1, borderTopColor: colors.lineStrong },
  totalLabel:  { ...type.bodyBold, color: colors.ink, flex: 1 },
  totalValue:  { ...type.heading, color: colors.brand700 },
  checkoutBtn: { marginTop: 14 },
  pick:        { width: 44, height: 48, marginLeft: -10, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  footer:      { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  footerText:  { ...type.small, color: colors.ink2, textAlign: 'center', marginBottom: 8 },
});
