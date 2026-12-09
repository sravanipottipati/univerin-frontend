import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Modal, Image, Dimensions, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import client from '../../api/client';
import { useLanguage } from '../../i18n';
import { foodName, categoryEmoji } from '../../i18n/foodNames';
import { useCart } from '../../context/CartContext';
import ProductDetailModal from '../../components/ProductDetailModal';
import { radius } from '../../theme';
import { CARD_WIDTH, getCatLabel } from './shopDetail/data';
import { styles } from './shopDetail/styles';
import ProductCard from './shopDetail/ShopProductCard';

// ─── MAIN SCREEN ──────────────────────────────────────────────────────────────
export default function ShopDetailScreen({ navigation, route }) {
  const { t, lang } = useLanguage();
  const { vendorId, shopName, distance } = route.params;
  const [shop, setShop]                     = useState(null);
  const [products, setProducts]             = useState([]);
  const [loading, setLoading]               = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeSubcategory, setActiveSubcategory] = useState('all');
  const [wishlistedIds, setWishlistedIds] = useState([]);
  const [showReviews, setShowReviews] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const fetchReviews = async () => {
    setReviewsLoading(true);
    try {
      const res = await client.get(`/vendors/${vendorId}/reviews/`);
      setReviews(res.data.reviews || []);
    } catch (e) {
      console.log('Reviews fetch error:', e.message);
    } finally {
      setReviewsLoading(false);
    }
  };

  useEffect(() => {
    client.get('/vendors/wishlist/').then(res => {
      const ids = (res.data.wishlist || []).map(i => i.product_id);
      setWishlistedIds(ids);
    }).catch(() => {});
  }, []);

  const handleWishlist = (product) => {
    const isWishlisted = wishlistedIds.includes(product.id);
    // Update UI instantly (optimistic update)
    if (isWishlisted) {
      setWishlistedIds(prev => prev.filter(id => id !== product.id));
    } else {
      setWishlistedIds(prev => [...prev, product.id]);
    }
    // Sync with backend in background
    client.post('/vendors/wishlist/', { product_id: product.id }).catch((e) => {
      console.log('Wishlist error:', e.message);
      // Revert UI on failure
      if (isWishlisted) {
        setWishlistedIds(prev => [...prev, product.id]);
      } else {
        setWishlistedIds(prev => prev.filter(id => id !== product.id));
      }
    });
  };
  const { carts, addToCart, removeFromCart, cartCount } = useCart();

  const cart          = carts[vendorId]?.items || {};
  const shopCartCount = Object.values(cart).reduce((a, b) => a + b, 0);
  // Design system: every shop page uses UNIVERIN blue.
  const shopColor     = '#1669EF';

  const fetchShopData = async () => {
    try {
      const [shopRes, productsRes] = await Promise.all([
        client.get(`/vendors/${vendorId}/`),
        client.get(`/vendors/${vendorId}/products/`),
      ]);
      setShop(shopRes.data);
      if (Array.isArray(productsRes.data)) setProducts(productsRes.data);
      else if (productsRes.data.products) setProducts(productsRes.data.products);
      else setProducts([]);
    } catch (e) { console.log('Error:', e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchShopData(); }, []);

  const handleAddToCart = (product, variant = null) => {
    if (shop?.is_open === false) {
      Alert.alert(t('shop.closedTitle'), t('shop.closedMsg'));
      return;
    }
    const productToAdd = variant
      ? { ...product, id: `${product.id}_${variant.id}`, price: variant.price, mrp: variant.mrp, name: `${product.name} (${variant.name})`, variant_id: variant.id, base_product_id: product.id }
      : product;
    addToCart(productToAdd, shop);
  };

  const productCategories = ['all', ...new Set(products.map(p => p.category))];
  const visibleProducts   = products.filter(p => p.is_available !== false).sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
  const categoryProducts  = activeCategory === 'all'
    ? visibleProducts
    : visibleProducts.filter(p => p.category === activeCategory);
  const subcategories = [...new Set(categoryProducts.map(p => p.subcategory).filter(s => s && s.trim()))];
  const filteredProducts  = activeSubcategory === 'all'
    ? categoryProducts
    : categoryProducts.filter(p => p.subcategory === activeSubcategory);

  // Build 2-column grid rows
  const gridRows = [];
  for (let i = 0; i < filteredProducts.length; i += 2) {
    gridRows.push(filteredProducts.slice(i, i + 2));
  }

  if (loading) return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#1669ef" />
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Shop Banner */}
      <View style={[styles.shopBanner, { backgroundColor: shopColor }]}>
        {shop?.banner_image ? (
          <Image source={{ uri: shop.banner_image }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" />
        ) : null}
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>

        <View style={styles.shopLogoCircle}>
          {shop?.banner_image ? (
            <Image source={{ uri: shop.banner_image }} style={{ width: 80, height: 80, borderRadius: radius.pill }} resizeMode="cover" />
          ) : (
            <Ionicons name="storefront-outline" size={40} color="#fff" />
          )}
        </View>
      </View>

      {/* Shop Info Card */}
      <View style={styles.shopInfoCard}>
        <View style={styles.shopInfoTop}>
          <View style={styles.shopInfoLeft}>
            <Text style={styles.shopInfoName}>{shop?.shop_name || shopName}</Text>
            <Text style={styles.shopInfoCategory}>
              {({'restaurant':'Restaurant','supermarket':'Supermarket','bakery':'Bakery','veg_fruits':'Veg & Fruits'}[shop?.category] || shop?.category)} • {shop?.town}
            </Text>
            {shop?.fssai_number ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, backgroundColor: '#F0FDF4', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, borderWidth: 1, borderColor: '#BBF7D0' }}>
                <Ionicons name="shield-checkmark" size={12} color="#16A34A" />
                <Text style={{ fontSize: 12, color: '#15803D', fontWeight: '600' }}>FSSAI: {shop.fssai_number}</Text>
              </View>
            ) : null}
            {shop?.description ? (
              <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 6, lineHeight: 18 }}>{shop.description}</Text>
            ) : null}
          </View>
          <View style={[styles.shopOpenBadge, { backgroundColor: shop?.is_open ? '#DCFCE7' : '#F3F4F6' }]}>
            <View style={[styles.shopOpenDot, { backgroundColor: shop?.is_open ? '#16A34A' : '#9CA3AF' }]} />
            <Text style={[styles.shopOpenText, { color: shop?.is_open ? '#16A34A' : '#9CA3AF' }]}>
              {shop?.is_open ? t('search.open') : t('home.closed')}
            </Text>
          </View>
        </View>
        <View style={styles.shopMeta}>
          {shop?.rating > 0 ? (
            <TouchableOpacity style={styles.ratingBox} onPress={() => { setShowReviews(true); fetchReviews(); }}>
              <Text style={styles.ratingStars}>★</Text>
              <Text style={styles.ratingText}>{parseFloat(shop.rating).toFixed(1)}</Text>
              {shop?.total_reviews > 0 && <Text style={styles.reviewCount}>({shop.total_reviews})</Text>}
            </TouchableOpacity>
          ) : (
            <View style={styles.ratingBox}>
              <Text style={styles.ratingStars}>★</Text>
              <Text style={styles.ratingNew}>{t('home.new')}</Text>
            </View>
          )}
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.shopMetaText}>⏱ {shop?.estimated_delivery_time || 30} {t('common.mins')}</Text>
          <Text style={styles.metaDot}>•</Text>
          {(distance !== null && distance !== undefined) && (
            <Text style={styles.shopDistance}>📍 {distance === 0 ? '0.1' : distance} {t('common.km')}</Text>
          )}
        </View>
      </View>

      {/* Category Tabs */}
      {productCategories.length > 1 && (
        <View style={styles.categoryTabsWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={styles.categoryTabs} contentContainerStyle={{ paddingHorizontal: 16 }}>
            {productCategories.map(cat => {
              const { label, emoji } = getCatLabel(cat, lang, t);
              const isActive = activeCategory === cat;
              return (
                <TouchableOpacity key={cat}
                  style={[styles.categoryTab, isActive && { borderBottomColor: shopColor, borderBottomWidth: 2 }]}
                  onPress={() => { setActiveCategory(cat); setActiveSubcategory('all'); }}>
                  <Text style={styles.categoryTabEmoji}>{emoji}</Text>
                  <Text style={[styles.categoryTabText, isActive && { color: shopColor, fontWeight: '700' }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {subcategories.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={{ maxHeight: 50, marginTop: 4, marginBottom: 4 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}>
          <TouchableOpacity
            style={[styles.subcatChip, activeSubcategory === 'all' && { backgroundColor: shopColor, borderColor: shopColor }]}
            onPress={() => setActiveSubcategory('all')}>
            <Text style={[styles.subcatChipText, activeSubcategory === 'all' && { color: '#fff' }]}>{t('shop.all')}</Text>
          </TouchableOpacity>
          {subcategories.map(sub => (
            <TouchableOpacity key={sub}
              style={[styles.subcatChip, activeSubcategory === sub && { backgroundColor: shopColor, borderColor: shopColor }]}
              onPress={() => setActiveSubcategory(sub)}>
              <Text style={[styles.subcatChipText, activeSubcategory === sub && { color: '#fff' }]}>
                {/[A-Z ]/.test(sub) ? foodName(sub, lang) : sub.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Products Grid */}
      <ScrollView style={styles.productsList} showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Text style={styles.itemsCount}>
          {filteredProducts.length === 1 ? t('common.item') : t('common.items', { count: filteredProducts.length })}
        </Text>
        {filteredProducts.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="cube-outline" size={40} color="#9CA3AF" />
            </View>
            <Text style={styles.emptyTitle}>{t('shop.noProducts')}</Text>
            <Text style={styles.emptySubtitle}>{t('shop.noProductsSub')}</Text>
          </View>
        ) : (
          gridRows.map((row, rowIdx) => (
            <View key={rowIdx} style={styles.gridRow}>
              {row.map(product => (
                <ProductCard key={product.id} product={product}
                  cart={cart}
                  onAdd={handleAddToCart} onRemove={removeFromCart} shopColor={shopColor} wishlistedIds={wishlistedIds} handleWishlist={handleWishlist}
                  onViewDetail={(p) => {
                    setDetailProduct({ ...p, vendor_id: vendorId, shop_name: shop?.shop_name, fssai_number: shop?.fssai_number });
                    setShowDetailModal(true);
                  }} />
              ))}
              {row.length === 1 && <View style={{ width: CARD_WIDTH }} />}
            </View>
          ))
        )}
        <View style={{ height: 160 }} />
      </ScrollView>

      {/* Cart Footer */}
      {shopCartCount > 0 && (
        <TouchableOpacity style={[styles.cartFooter, { backgroundColor: shopColor }]}
          onPress={() => navigation.navigate('BuyerTabs', { screen: 'Cart' })}>
          <View style={styles.cartFooterLeft}>
            <View style={styles.cartCountBadge}>
              <Text style={styles.cartCountText}>{shopCartCount}</Text>
            </View>
            <Text style={styles.cartFooterLabel}>{shopCartCount > 1 ? t('common.items', { count: shopCartCount }) : t('common.item')}</Text>
          </View>
          <Text style={styles.cartFooterShop}>{t('shop.viewCart')}</Text>
          <Text style={styles.cartFooterTotal}>
            ₹{(carts[vendorId]?.products || []).reduce((sum, p) => sum + (cart[p.id] || 0) * parseFloat(p.price), 0).toFixed(0)} →
          </Text>
        </TouchableOpacity>
      )}

      {/* Bottom Tab */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}>
          <Ionicons name="home-outline" size={22} color="#9CA3AF" />
          <Text style={styles.tabLabel}>{t('tabs.home')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Cart' })}>
          <View style={{ position: 'relative' }}>
            <Ionicons name={cartCount > 0 ? 'cart' : 'cart-outline'} size={22} color={cartCount > 0 ? '#1669ef' : '#9CA3AF'} />
            {cartCount > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.tabLabel, cartCount > 0 && { color: '#1669ef' }]}>{t('tabs.cart')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'MyOrders' })}>
          <Ionicons name="receipt-outline" size={22} color="#9CA3AF" />
          <Text style={styles.tabLabel}>{t('tabs.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })}>
          <Ionicons name="person-outline" size={22} color="#9CA3AF" />
          <Text style={styles.tabLabel}>{t('tabs.profile')}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Reviews Modal ── */}
      <Modal visible={showReviews} animationType="slide" transparent onRequestClose={() => setShowReviews(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '75%', paddingTop: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#111' }}>
                {t('shop.reviews')} {shop?.total_reviews > 0 ? `(${shop.total_reviews})` : ''}
              </Text>
              <TouchableOpacity onPress={() => setShowReviews(false)}>
                <Ionicons name="close" size={26} color="#111" />
              </TouchableOpacity>
            </View>
            {reviewsLoading ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#1669ef" />
              </View>
            ) : reviews.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color="#D1D5DB" />
                <Text style={{ marginTop: 12, color: '#6B7280', fontSize: 14 }}>{t('shop.noReviews')}</Text>
              </View>
            ) : (
              <ScrollView style={{ paddingHorizontal: 20 }}>
                {reviews.map(r => (
                  <View key={r.id} style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#111' }}>{r.buyer_name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Text style={{ color: '#F59E0B', fontSize: 13 }}>★</Text>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#111' }}>{r.rating}</Text>
                      </View>
                    </View>
                    {r.comment ? <Text style={{ fontSize: 13, color: '#4B5563', lineHeight: 19 }}>{r.comment}</Text> : null}
                    <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
                      {new Date(r.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                ))}
                <View style={{ height: 30 }} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <ProductDetailModal
        product={detailProduct}
        visible={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        navigation={navigation}
      />
    </View>
  );
}

