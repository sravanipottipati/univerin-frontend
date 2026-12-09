import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView, Image, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import client from '../api/client';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../i18n';
import { radius } from '../theme';
const TEAL = '#1669ef';
const DEFAULT_PRODUCT_IMG = require('../../assets/default_product.png');
export default function ProductDetailModal({ product, visible, onClose, navigation }) {
  const { t } = useLanguage();
  const [moreProducts, setMoreProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const { carts, addToCart, removeFromCart } = useCart();
  const allItems = Object.values(carts).reduce((acc, sc) => ({ ...acc, ...sc.items }), {});
  const qty = product ? (allItems[product.id] || 0) : 0;
  const shopData = product ? { id: product.vendor_id || product.shop_id, shop_name: product.shop_name } : null;
  useEffect(() => { if (visible && product) fetchMore(); }, [visible, product]);
  const fetchMore = async () => {
    setLoading(true);
    try {
      const vid = product.vendor_id || product.shop_id;
      const res = await client.get(`/vendors/${vid}/products/`);
      const all = Array.isArray(res.data) ? res.data : res.data.products || [];
      setMoreProducts(all.filter(p => p.id !== product.id).slice(0, 6));
    } catch (e) { console.log(e.message); } finally { setLoading(false); }
  };
  const getImg = (p) => p && (p.image_url || (p.image ? (p.image.startsWith('http') ? p.image : 'https://res.cloudinary.com/dxavm870k/image/upload/v1/' + p.image) : null));
  if (!product) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.imgBox}>
            {getImg(product) ? <Image source={{ uri: getImg(product) }} style={styles.img} resizeMode="contain" /> : <Image source={DEFAULT_PRODUCT_IMG} style={[styles.img, { opacity: 0.65 }]} resizeMode="contain" />}
          </View>
          <View style={styles.infoBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.vegDot, product.is_veg === false && styles.nonVegDot]}>
                <View style={[styles.vegDotInner, product.is_veg === false && styles.nonVegDotInner]} />
              </View>
              <Text style={styles.productName}>{product.name}</Text>
            </View>
            {product.description ? <Text style={styles.productDesc}>{product.description}</Text> : null}
            <View style={styles.priceRow}>
              <Text style={styles.price}>{t('pdm.rs')}{parseFloat(product.price).toFixed(0)}</Text>
              {product.mrp && parseFloat(product.mrp) > parseFloat(product.price) && (
                <Text style={{ fontSize: 14, color: '#6B7280', textDecorationLine: 'line-through', marginLeft: 8 }}>
                  {t('pdm.rs')}{parseFloat(product.mrp).toFixed(0)}
                </Text>
              )}
              <View style={styles.shopTag}>
                <Ionicons name="storefront-outline" size={12} color={TEAL} />
                <Text style={styles.shopTagText}>{product.shop_name}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {product.gst_percentage > 0 && (
                <View style={{ backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm }}>
                  <Text style={{ fontSize: 12, color: '#1669ef', fontWeight: '600' }}>{t('pdm.gst')}{' '}{product.gst_percentage}%</Text>
                </View>
              )}
            </View>
          </View>
            {(product.brand || product.manufacturer || product.ingredients || product.allergen_info || product.expiry_date || product.net_weight || product.nutritional_info) && (
              <View style={styles.detailsBox}>
                <Text style={styles.detailsTitle}>{t('pdm.product_details')}</Text>
                {product.brand ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('pdm.brand')}</Text>
                    <Text style={styles.detailValue}>{product.brand}</Text>
                  </View>
                ) : null}
                {product.manufacturer ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('pdm.manufacturer')}</Text>
                    <Text style={styles.detailValue}>{product.manufacturer}</Text>
                  </View>
                ) : null}
                {product.net_weight ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('pdm.net_weight')}</Text>
                    <Text style={styles.detailValue}>{product.net_weight}</Text>
                  </View>
                ) : null}
                {product.expiry_date ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('pdm.expiry_date')}</Text>
                    <Text style={styles.detailValue}>{product.expiry_date}</Text>
                  </View>
                ) : null}
                {product.ingredients ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('pdm.ingredients')}</Text>
                    <Text style={styles.detailValue}>{product.ingredients}</Text>
                  </View>
                ) : null}
                {product.allergen_info ? (
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: '#DC2626' }]}>{t('pdm.allergen_info')}</Text>
                    <Text style={[styles.detailValue, { color: '#DC2626' }]}>{product.allergen_info}</Text>
                  </View>
                ) : null}
                {product.nutritional_info ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('pdm.nutritional_info')}</Text>
                    <Text style={styles.detailValue}>{product.nutritional_info}</Text>
                  </View>
                ) : null}
              </View>
            )}
          <View style={styles.cartSection}>
            {qty === 0 ? (
              <TouchableOpacity style={styles.addBtn} onPress={() => addToCart({ id: product.id, name: product.name, price: product.price, image: getImg(product) }, shopData)}>
                <Ionicons name="cart-outline" size={20} color="#fff" />
                <Text style={styles.addBtnText}>{t('pdm.add_to_cart')}</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.qtyRow}>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => removeFromCart({ id: product.id }, shopData && shopData.id)}><Text style={styles.qtyBtnText}>-</Text></TouchableOpacity>
                <Text style={styles.qtyNum}>{qty}</Text>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => addToCart({ id: product.id, name: product.name, price: product.price, image: getImg(product) }, shopData)}><Text style={styles.qtyBtnText}>+</Text></TouchableOpacity>
              </View>
            )}
          </View>
          <View style={styles.divider} />
          <View style={styles.moreSection}>
            <View style={styles.moreHeader}>
              <Text style={styles.moreTitle}>{t('pdm.more_from')}{' '}{product.shop_name}</Text>
              <TouchableOpacity onPress={() => { onClose(); navigation.navigate('ShopDetail', { vendorId: product.vendor_id || product.shop_id, shopName: product.shop_name }); }}>
                <Text style={styles.viewShopText}>{t('pdm.view_shop')}</Text>
              </TouchableOpacity>
            </View>
            {loading ? <ActivityIndicator color={TEAL} style={{ marginTop: 16 }} /> : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {moreProducts.map(p => {
                  const pQty = allItems[p.id] || 0;
                  return (
                    <View key={p.id} style={styles.moreCard}>
                      <View style={styles.moreImgBox}>
                        {getImg(p) ? <Image source={{ uri: getImg(p) }} style={styles.moreImg} resizeMode="contain" /> : <Image source={DEFAULT_PRODUCT_IMG} style={[styles.moreImg, { opacity: 0.65 }]} resizeMode="contain" />}
                      </View>
                      <Text style={styles.moreName} numberOfLines={2}>{p.name}</Text>
                      <Text style={styles.morePrice}>{t('pdm.rs')}{parseFloat(p.price).toFixed(0)}</Text>
                      {pQty === 0 ? (
                        <TouchableOpacity style={styles.moreAddBtn} onPress={() => addToCart({ id: p.id, name: p.name, price: p.price, image: getImg(p) }, shopData)}>
                          <Text style={styles.moreAddBtnText}>{t('pdm.add')}</Text>
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.moreQtyControl}>
                          <TouchableOpacity onPress={() => removeFromCart({ id: p.id }, shopData && shopData.id)}><Text style={styles.moreQtyBtn}>-</Text></TouchableOpacity>
                          <Text style={styles.moreQtyNum}>{pQty}</Text>
                          <TouchableOpacity onPress={() => addToCart({ id: p.id, name: p.name, price: p.price, image: getImg(p) }, shopData)}><Text style={styles.moreQtyBtn}>+</Text></TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
          <TouchableOpacity style={styles.viewShopBtn} onPress={() => { onClose(); navigation.navigate('ShopDetail', { vendorId: product.vendor_id || product.shop_id, shopName: product.shop_name }); }}>
            <Ionicons name="storefront-outline" size={18} color={TEAL} />
            <Text style={styles.viewShopBtnText}>{t('pdm.view_all_products_from')}{' '}{product.shop_name}</Text>
            <Ionicons name="chevron-forward" size={16} color={TEAL} />
          </TouchableOpacity>
          <View style={{ height: 30 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '90%', paddingBottom: 20 },
  handle: { width: 40, height: 4, borderRadius: radius.sm, backgroundColor: '#E5E7EB', alignSelf: 'center', marginVertical: 12 },
  imgBox: { height: 200, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F6F7F9', marginHorizontal: 16, borderRadius: radius.lg, marginBottom: 16 },
  img: { width: 160, height: 160 },
  infoBox: { paddingHorizontal: 16, marginBottom: 16 },
  productName: { fontSize: 18, fontWeight: '800', color: '#111' },
  vegDot:      { width: 18, height: 18, borderRadius: 3, borderWidth: 1.5, borderColor: '#16A34A', backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  nonVegDot:   { borderColor: '#dc2626' },
  vegDotInner: { width: 10, height: 10, borderRadius: radius.sm, backgroundColor: '#16A34A' },
  nonVegDotInner: { backgroundColor: '#dc2626' },
  productDesc: { fontSize: 13, color: '#6B7280', lineHeight: 20, marginBottom: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  price: { fontSize: 22, fontWeight: '900', color: '#111' },
  shopTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#eff6ff', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  shopTagText: { fontSize: 12, color: TEAL, fontWeight: '600' },
  detailsBox: { marginHorizontal: 16, marginBottom: 16, backgroundColor: '#F9FAFB', borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14 },
  detailsTitle: { fontSize: 13, fontWeight: '800', color: '#111', marginBottom: 8 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  detailLabel: { fontSize: 12, color: '#6B7280', fontWeight: '600', flex: 1 },
  detailValue: { fontSize: 12, color: '#333', flex: 1.5, textAlign: 'right' },
  cartSection: { paddingHorizontal: 16, marginBottom: 16 },
  addBtn: { backgroundColor: TEAL, borderRadius: radius.lg, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: TEAL, borderRadius: radius.lg, overflow: 'hidden' },
  qtyBtn: { paddingHorizontal: 28, paddingVertical: 14, backgroundColor: '#fff' },
  qtyBtnText: { fontSize: 22, fontWeight: 'bold', color: TEAL },
  qtyNum: { fontSize: 18, fontWeight: '900', color: '#111', minWidth: 50, textAlign: 'center' },
  divider: { height: 8, backgroundColor: '#F3F4F6', marginBottom: 16 },
  moreSection: { paddingHorizontal: 16, marginBottom: 16 },
  moreHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  moreTitle: { fontSize: 15, fontWeight: '800', color: '#111' },
  viewShopText: { fontSize: 13, color: TEAL, fontWeight: '600' },
  moreCard: { width: 120, backgroundColor: '#F6F7F9', borderRadius: radius.md, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  moreImgBox: { width: 70, height: 70, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  moreImg: { width: 65, height: 65 },
  moreName: { fontSize: 12, fontWeight: '600', color: '#111', textAlign: 'center', marginBottom: 4, lineHeight: 15 },
  morePrice: { fontSize: 13, fontWeight: '800', color: '#111', marginBottom: 8 },
  moreAddBtn: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: TEAL, borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 5 },
  moreAddBtnText: { color: TEAL, fontSize: 12, fontWeight: '800' },
  moreQtyControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: TEAL, borderRadius: radius.sm, overflow: 'hidden' },
  moreQtyBtn: { color: '#fff', fontSize: 16, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 4 },
  moreQtyNum: { color: '#fff', fontSize: 13, fontWeight: '800', minWidth: 20, textAlign: 'center' },
  viewShopBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: 16, padding: 14, backgroundColor: '#eff6ff', borderRadius: radius.lg, borderWidth: 1, borderColor: '#bfdbfe' },
  viewShopBtnText: { color: TEAL, fontSize: 14, fontWeight: '700', flex: 1, textAlign: 'center' },
});
