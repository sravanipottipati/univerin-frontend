// Product details sheet (buyer redesign, Dec 2026).
import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Modal, ScrollView, Image, ActivityIndicator } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import client from '../api/client';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../i18n';
import { comboOf, comboLine } from '../utils/combo';
import { colors, radius, type } from '../theme';
import { Button } from './ui';
import BottomSpace from './BottomSpace';

const DEFAULT_PRODUCT_IMG = require('../../assets/default_product.png');
const rupees = (v) => `₹${parseFloat(v || 0).toFixed(0)}`;

export default function ProductDetailModal({ product, visible, onClose, navigation, wishlisted, onToggleWishlist }) {
  const { t } = useLanguage();
  const [moreProducts, setMoreProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const { carts, addToCart, removeFromCart } = useCart();
  const allItems = Object.values(carts).reduce((acc, sc) => ({ ...acc, ...sc.items }), {});
  const qty = product ? (allItems[product.id] || 0) : 0;
  const vendorId = product ? (product.vendor_id || product.shop_id) : null;
  const shopData = product ? { id: vendorId, shop_name: product.shop_name } : null;
  const shopCount = vendorId ? Object.values(carts[vendorId]?.items || {}).reduce((a, b) => a + b, 0) : 0;

  useEffect(() => { if (visible && product) fetchMore(); }, [visible, product]);
  const fetchMore = async () => {
    setLoading(true);
    try {
      const res = await client.get(`/vendors/${vendorId}/products/`);
      const all = Array.isArray(res.data) ? res.data : res.data.products || [];
      setMoreProducts(all.filter(p => p.id !== product.id && p.is_available !== false).slice(0, 6));
    } catch (e) { console.log(e.message); } finally { setLoading(false); }
  };
  const getImg = (p) => p && (p.image_url || (p.image ? (p.image.startsWith('http') ? p.image : 'https://res.cloudinary.com/dxavm870k/image/upload/v1/' + p.image) : null));
  const add = (p) => addToCart({ id: p.id, name: p.name, price: p.price, image: getImg(p) }, shopData);
  const remove = (p) => removeFromCart({ id: p.id }, shopData && shopData.id);
  const openShop = () => { onClose(); navigation.navigate('ShopDetail', { vendorId, shopName: product.shop_name }); };
  const openCart = () => { onClose(); navigation.navigate('BuyerTabs', { screen: 'Cart' }); };

  if (!product) return null;
  const price = parseFloat(product.price);
  const mrp = parseFloat(product.mrp);
  const offPct = mrp > price ? Math.round((1 - price / mrp) * 100) : 0;
  const isNonVeg = product.is_veg === false || product.food_type === 'non_veg';
  const details = [
    ['pdm.brand', product.brand], ['pdm.manufacturer', product.manufacturer], ['pdm.net_weight', product.net_weight],
    ['pdm.expiry_date', product.expiry_date], ['pdm.ingredients', product.ingredients],
    ['pdm.nutritional_info', product.nutritional_info], ['pdm.allergen_info', product.allergen_info, true],
  ].filter(([, v]) => v);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} accessibilityLabel={t('common.close')} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Photo */}
          <View style={s.imgBox}>
            {getImg(product)
              ? <Image source={{ uri: getImg(product) }} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" />
              : <Image source={DEFAULT_PRODUCT_IMG} style={s.placeholderImg} resizeMode="contain" />}
            {offPct > 0 && <Text style={s.offTag}>{t('pdm.off', { pct: offPct })}</Text>}
            {onToggleWishlist && (
              <TouchableOpacity style={s.heartBtn} onPress={() => onToggleWishlist(product)} accessibilityLabel={t('pdm.wishlist')}>
                <Ionicons name={wishlisted ? 'heart' : 'heart-outline'} size={22} color={wishlisted ? colors.danger600 : colors.ink} />
              </TouchableOpacity>
            )}
          </View>

          {/* Name, shop, price */}
          <View style={s.info}>
            <View style={s.nameRow}>
              <View style={[s.vegMark, isNonVeg && s.nonVegMark]}>
                <View style={[s.vegDot, isNonVeg && s.nonVegDot]} />
              </View>
              <Text style={s.name}>{product.name}</Text>
            </View>
            {comboOf(product).length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={[s.desc, { fontWeight: '700', color: colors.ink }]}>{t('combo.inside')}</Text>
                {comboOf(product).map((c, i) => <Text key={i} style={[s.desc, { marginTop: 2 }]}>• {comboLine(c)}</Text>)}
              </View>
            )}
            {product.description ? <Text style={s.desc}>{product.description}</Text> : null}
            {product.shop_name ? (
              <TouchableOpacity style={s.shopChip} onPress={openShop}>
                <Ionicons name="storefront-outline" size={14} color={colors.brand700} />
                <Text style={s.shopChipText} numberOfLines={1}>{product.shop_name}</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.brand700} />
              </TouchableOpacity>
            ) : null}

            <View style={s.priceRow}>
              <View style={s.priceLeft}>
                <Text style={s.price}>{rupees(price)}</Text>
                {offPct > 0 && <Text style={s.mrp}>{rupees(mrp)}</Text>}
                {offPct > 0 && <Text style={s.offPill}>{t('pdm.off', { pct: offPct })}</Text>}
              </View>
              {qty > 0 ? (
                <View style={s.stepper}>
                  <TouchableOpacity style={s.stepBtn} onPress={() => remove(product)} accessibilityLabel={t('pdm.less')}>
                    <Ionicons name="remove" size={20} color={colors.brand600} />
                  </TouchableOpacity>
                  <Text style={s.stepNum}>{qty}</Text>
                  <TouchableOpacity style={s.stepBtn} onPress={() => add(product)} accessibilityLabel={t('pdm.more')}>
                    <Ionicons name="add" size={20} color={colors.brand600} />
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
            {product.gst_percentage > 0 && <Text style={s.gst}>{t('pdm.gst')} {product.gst_percentage}%</Text>}

            {qty === 0 ? (
              <Button onPress={() => add(product)} icon={<Ionicons name="cart-outline" size={20} color="#fff" />} style={s.mainBtn}>
                {t('pdm.add_to_cart')}
              </Button>
            ) : (
              <Button variant="tonal" onPress={openCart} icon={<Ionicons name="cart-outline" size={20} color={colors.brand700} />} style={s.mainBtn}>
                {t('pdm.viewInCart', { count: shopCount || qty })}
              </Button>
            )}
          </View>

          {/* Product details */}
          {details.length > 0 && (
            <View style={s.detailsBox}>
              <Text style={s.sectionTitle}>{t('pdm.product_details')}</Text>
              {details.map(([key, value, warn], i) => (
                <View key={key} style={[s.detailRow, i === details.length - 1 && { borderBottomWidth: 0 }]}>
                  <Text style={[s.detailLabel, warn && { color: colors.danger600 }]}>{t(key)}</Text>
                  <Text style={[s.detailValue, warn && { color: colors.danger600 }]}>{value}</Text>
                </View>
              ))}
            </View>
          )}

          {/* More from this shop */}
          <View style={s.divider} />
          <View style={s.moreSection}>
            <View style={s.moreHeader}>
              <Text style={s.sectionTitle} numberOfLines={1}>{t('pdm.more_from')} {product.shop_name}</Text>
              <TouchableOpacity onPress={openShop} style={s.viewShop}>
                <Text style={s.viewShopText}>{t('pdm.view_shop')}</Text>
                <Ionicons name="arrow-forward" size={15} color={colors.brand600} />
              </TouchableOpacity>
            </View>
            {loading ? <ActivityIndicator color={colors.brand600} style={{ marginVertical: 16 }} /> : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {moreProducts.map(p => {
                  const pQty = allItems[p.id] || 0;
                  return (
                    <View key={p.id} style={s.moreCard}>
                      <View style={s.moreImgBox}>
                        {getImg(p)
                          ? <Image source={{ uri: getImg(p) }} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" />
                          : <Image source={DEFAULT_PRODUCT_IMG} style={s.morePlaceholder} resizeMode="contain" />}
                      </View>
                      <Text style={s.moreName} numberOfLines={2}>{p.name}</Text>
                      <View style={s.moreBottom}>
                        <Text style={s.morePrice}>{rupees(p.price)}</Text>
                        {pQty === 0 ? (
                          <TouchableOpacity style={s.moreAdd} onPress={() => add(p)}>
                            <Text style={s.moreAddText}>{t('pdm.add')}</Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={s.moreQty}>
                            <TouchableOpacity onPress={() => remove(p)} style={s.moreQtyBtn}><Ionicons name="remove" size={14} color="#fff" /></TouchableOpacity>
                            <Text style={s.moreQtyNum}>{pQty}</Text>
                            <TouchableOpacity onPress={() => add(p)} style={s.moreQtyBtn}><Ionicons name="add" size={14} color="#fff" /></TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
            <TouchableOpacity style={s.allBtn} onPress={openShop}>
              <Ionicons name="storefront-outline" size={18} color={colors.brand700} />
              <Text style={s.allBtnText} numberOfLines={1}>{t('pdm.view_all_products_from')} {product.shop_name}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.brand700} />
            </TouchableOpacity>
          </View>
          <BottomSpace h={24} have={16} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay:      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet:        { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, borderTopLeftRadius: 30, borderTopRightRadius: 30, maxHeight: '92%', paddingBottom: 16 },
  handle:       { width: 44, height: 5, borderRadius: radius.pill, backgroundColor: colors.lineStrong, alignSelf: 'center', marginVertical: 10 },

  imgBox:       { height: 290, marginHorizontal: 0, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  placeholderImg: { width: 140, height: 140, opacity: 0.65 },
  offTag:       { position: 'absolute', top: 12, left: 12, backgroundColor: colors.danger600, color: '#fff', ...type.caption, fontWeight: '700',
                  borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  heartBtn:     { position: 'absolute', top: 10, right: 10, width: 44, height: 44, borderRadius: radius.pill, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
                  shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },

  info:         { paddingHorizontal: 16, paddingTop: 14 },
  nameRow:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vegMark:      { width: 18, height: 18, borderRadius: 3, borderWidth: 1.5, borderColor: colors.success700, alignItems: 'center', justifyContent: 'center' },
  nonVegMark:   { borderColor: colors.danger600 },
  vegDot:       { width: 9, height: 9, borderRadius: radius.pill, backgroundColor: colors.success700 },
  nonVegDot:    { backgroundColor: colors.danger600 },
  name:         { fontSize: 26, lineHeight: 34, fontWeight: '800', color: colors.ink, flex: 1 },
  desc:         { ...type.small, color: colors.ink2, marginTop: 6 },
  shopChip:     { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 10, backgroundColor: colors.brand50,
                  borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, maxWidth: '100%' },
  shopChipText: { ...type.caption, fontWeight: '700', color: colors.brand700, flexShrink: 1 },

  priceRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 12 },
  priceLeft:    { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 },
  price:        { fontSize: 28, lineHeight: 36, fontWeight: '800', color: colors.ink },
  mrp:          { ...type.body, color: colors.muted, textDecorationLine: 'line-through' },
  offPill:      { ...type.caption, fontWeight: '700', color: colors.success700, backgroundColor: colors.success50, borderRadius: radius.pill,
                  paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden' },
  gst:          { ...type.caption, color: colors.muted, marginTop: 4 },
  stepper:      { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.brand600, borderRadius: radius.pill },
  stepBtn:      { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepNum:      { ...type.title, color: colors.ink, minWidth: 28, textAlign: 'center' },
  mainBtn:      { marginTop: 14 },

  detailsBox:   { marginHorizontal: 16, marginTop: 16, backgroundColor: colors.page, borderRadius: radius.md, padding: 14 },
  sectionTitle: { ...type.title, color: colors.ink, flexShrink: 1 },
  detailRow:    { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  detailLabel:  { ...type.small, fontWeight: '600', color: colors.ink2, flex: 1 },
  detailValue:  { ...type.small, color: colors.ink, flex: 1.5, textAlign: 'right' },

  divider:      { height: 8, backgroundColor: colors.page, marginTop: 16 },
  moreSection:  { paddingHorizontal: 16, paddingTop: 16 },
  moreHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 },
  viewShop:     { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  viewShopText: { ...type.small, fontWeight: '700', color: colors.brand600 },
  moreCard:     { width: 132, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 8 },
  moreImgBox:   { height: 90, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  morePlaceholder: { width: 60, height: 60, opacity: 0.65 },
  moreName:     { ...type.caption, fontWeight: '600', color: colors.ink, marginTop: 8, minHeight: 32 },
  moreBottom:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  morePrice:    { ...type.small, fontWeight: '800', color: colors.ink },
  moreAdd:      { borderWidth: 1.5, borderColor: colors.brand600, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 5 },
  moreAddText:  { ...type.caption, fontWeight: '800', color: colors.brand600 },
  moreQty:      { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brand600, borderRadius: radius.sm },
  moreQtyBtn:   { paddingHorizontal: 6, paddingVertical: 5 },
  moreQtyNum:   { ...type.caption, fontWeight: '800', color: '#fff', minWidth: 16, textAlign: 'center' },
  allBtn:       { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, minHeight: 48, paddingHorizontal: 14, backgroundColor: colors.brand50, borderRadius: radius.md },
  allBtnText:   { ...type.small, fontWeight: '700', color: colors.brand700, flex: 1, textAlign: 'center' },
});
