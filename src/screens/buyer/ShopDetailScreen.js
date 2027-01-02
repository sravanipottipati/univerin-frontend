import React, { useState, useEffect, useRef } from 'react';
import { closedLabel } from '../../utils/shopOpen';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Modal, Image, Dimensions, Share,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import ShopHeader from './shopDetail/ShopHeader';
import ShopOffers from './coupons/ShopOffers';
import BottomSpace from '../../components/BottomSpace';
import VegSwitch from '../../components/VegSwitch';
import { isVegProduct, useVegMode } from '../../utils/vegMode';

const PLAY_STORE_LINK = 'https://play.google.com/store/apps/details?id=com.univerin.app';

// Shops kept on the phone (utils/shopCache.js), so opening one is instant, even offline.
import { getShop, loadSaved, putShop } from '../../utils/shopCache';

// ─── MAIN SCREEN ──────────────────────────────────────────────────────────────
const PAGE = 16;   // dishes shown at first, and added each time the buyer nears the end

export default function ShopDetailScreen({ navigation, route }) {
  const { t, lang } = useLanguage();
  const { vendorId, shopName, distance } = route.params;
  // A shop opened before shows straight away; fresh data replaces it.
  const cached = getShop(vendorId);
  const [shop, setShop]                     = useState(cached?.shop || null);
  const [products, setProducts]             = useState(cached?.products || []);
  const [loading, setLoading]               = useState(!cached);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeSubcategory, setActiveSubcategory] = useState('all');
  const [wishlistedIds, setWishlistedIds] = useState([]);
  const [showReviews, setShowReviews] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const insets = useSafeAreaInsets();
  // The category tabs stick to the top once the header has scrolled away;
  // only then do they need room for the phone's status bar.
  const [headerHeight, setHeaderHeight] = useState(0);
  const [tabsStuck, setTabsStuck] = useState(false);
  const [query, setQuery] = useState('');
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const scrollY = useRef(0);
  const onScroll = (e) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
    const { layoutMeasurement, contentSize } = e.nativeEvent;
    if (layoutMeasurement.height + scrollY.current >= contentSize.height - 900) setShown((n) => n + PAGE);
    const stuck = headerHeight > 0 && scrollY.current >= headerHeight - insets.top;
    if (stuck !== tabsStuck) setTabsStuck(stuck);
  };
  // After a filter, show the list from its first item (not wherever the buyer had scrolled to).
  const toListTop = () => {
    const top = headerHeight - insets.top;          // the tabs just under the phone's status bar
    if (headerHeight > 0 && scrollY.current > top) listRef.current?.scrollTo({ y: top, animated: false });
  };
  const pickCategory = (cat) => { setActiveCategory(cat); setActiveSubcategory('all'); toListTop(); };
  const pickSubcategory = (sub) => { setActiveSubcategory(sub); toListTop(); };
  const openSearch = () => { listRef.current?.scrollTo({ y: 0, animated: true }); setTimeout(() => searchRef.current?.focus(), 350); };
  const shareShop = () => {
    Share.share({ message: t('shop.shareMsg', { name: shop?.shop_name || shopName, link: PLAY_STORE_LINK }) }).catch(() => {});
  };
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
      // The shop endpoint already includes its products: one call, not two.
      const res = await client.get(`/vendors/${vendorId}/`);
      const items = Array.isArray(res.data.products) ? res.data.products : [];
      setShop(res.data);
      setProducts(items);
      putShop(vendorId, res.data, items);
    } catch (e) {
      console.log('Error:', e.message);
      // No internet: show the copy saved on the phone, if there is one.
      const saved = await loadSaved(vendorId);
      if (saved) { setShop((now) => now || saved.shop); setProducts((now) => (now.length ? now : saved.products || [])); }
    }
    finally { setLoading(false); }
  };

  useEffect(() => {
    // Instant app: right after a cold start the phone copy may still be loading; show it as soon as it is there.
    if (!cached) loadSaved(vendorId).then((saved) => { if (saved) { setShop((now) => now || saved.shop); setProducts((now) => (now.length ? now : saved.products || [])); setLoading(false); } });
    fetchShopData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddToCart = (product, variant = null) => {
    if (shop?.is_open === false) {
      Alert.alert(t('shop.closedTitle'), shop?.opens_at ? closedLabel(shop, t) : t('shop.closedMsg'));
      return;
    }
    const productToAdd = variant
      ? { ...product, id: `${product.id}_${variant.id}`, price: variant.price, mrp: variant.mrp, name: `${product.name} (${variant.name})`, variant_id: variant.id, base_product_id: product.id }
      : product;
    addToCart(productToAdd, shop);
  };

  const productCategories = ['all', ...new Set(products.map(p => p.category))];
  const vegMode = useVegMode();
  // Founder, 2 Jan 2027: dishes switched off show in grey ("Not available"), after the others, like the website.
  const visibleProducts   = products.filter(p => !vegMode || isVegProduct(p))
    .sort((a, b) => ((a.is_available === false) - (b.is_available === false)) || parseFloat(a.price) - parseFloat(b.price));
  const categoryProducts  = activeCategory === 'all'
    ? visibleProducts
    : visibleProducts.filter(p => p.category === activeCategory);
  const subcategories = [...new Set(categoryProducts.map(p => p.subcategory).filter(s => s && s.trim()))];
  // Search looks in every category, in English and in Telugu names.
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (p) => {
    const text = [p.name, p.description, p.category, p.subcategory, foodName(p.name, 'te'), foodName(p.category, 'te')]
      .filter(Boolean).join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  };
  const filteredProducts  = words.length ? visibleProducts.filter(matches)
    : activeSubcategory === 'all'
    ? categoryProducts
    : categoryProducts.filter(p => p.subcategory === activeSubcategory);

  // One dish per row, like a menu
  // Founder, 30 Dec 2026: the first dishes at once, more while scrolling (photos load only for dishes on screen).
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { setShown(PAGE); }, [query, activeCategory, activeSubcategory, vegMode]);
  const gridRows = [];
  for (let i = 0; i < Math.min(filteredProducts.length, shown); i += 1) {
    gridRows.push(filteredProducts.slice(i, i + 1));
  }
  const more = filteredProducts.length > shown;

  // The tabs are drawn twice: in the page, and fixed at the top once the page has scrolled past them.
  // A fixed copy outside the list is the only way taps on it reach it on every Android phone.
  const renderTabs = (stuck) => (
    <>
      {/* Category Tabs */}
      {!words.length && productCategories.length > 1 && (
        <View style={styles.categoryTabsWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={styles.categoryTabs} contentContainerStyle={{ paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
            {stuck && (
              <TouchableOpacity style={[styles.categoryTab, { paddingHorizontal: 12 }]} onPress={openSearch} accessibilityLabel={t('shop.search')}>
                <Ionicons name="search" size={18} color="#0B1F4D" />
              </TouchableOpacity>
            )}
            {productCategories.map(cat => {
              const { label } = getCatLabel(cat, lang, t);
              const isActive = activeCategory === cat;
              return (
                <TouchableOpacity key={cat}
                  style={[styles.categoryTab, isActive && styles.categoryTabOn]}
                  onPress={() => pickCategory(cat)}>
                  <Text style={[styles.categoryTabText, isActive && { color: '#fff' }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {!words.length && subcategories.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={{ maxHeight: 50, marginTop: 4, marginBottom: 4 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}>
          <TouchableOpacity
            style={[styles.subcatChip, activeSubcategory === 'all' && { backgroundColor: shopColor, borderColor: shopColor }]}
            onPress={() => pickSubcategory('all')}>
            <Text style={[styles.subcatChipText, activeSubcategory === 'all' && { color: '#fff' }]}>{t('shop.all')}</Text>
          </TouchableOpacity>
          {subcategories.map(sub => (
            <TouchableOpacity key={sub}
              style={[styles.subcatChip, activeSubcategory === sub && { backgroundColor: shopColor, borderColor: shopColor }]}
              onPress={() => pickSubcategory(sub)}>
              <Text style={[styles.subcatChipText, activeSubcategory === sub && { color: '#fff' }]}>
                {/[A-Z ]/.test(sub) ? foodName(sub, lang) : sub.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </>
  );

  if (loading) return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#1669ef" />
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView style={styles.productsList} showsVerticalScrollIndicator={false}
        ref={listRef} onScroll={onScroll} scrollEventThrottle={32} keyboardShouldPersistTaps="handled">
        <View>
          <ShopHeader
            shop={shop}
            shopName={shopName}
            distance={distance}
            onBack={() => navigation.goBack()}
            onShare={shareShop}
            onOpenReviews={() => { setShowReviews(true); fetchReviews(); }}
          />
          <ShopOffers vendorId={shop?.id} navigation={navigation} />
        </View>

        {/* Search in this shop */}
        <View style={styles.shopSearch}>
          <Ionicons name="search" size={18} color="#5B6785" />
          <TextInput ref={searchRef} style={styles.shopSearchInput} value={query} onChangeText={setQuery} placeholder={t('shop.searchPh')}
            placeholderTextColor="#8A94AD" returnKeyType="search" autoCorrect={false} />
          {!!query && <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel={t('common.cancel')}><Ionicons name="close-circle" size={18} color="#5B6785" /></TouchableOpacity>}
        </View>
        {/* Where the tabs are in the page; the fixed copy appears when they reach the top. */}
        <View style={styles.stickyTabs} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.y)}>
        {renderTabs(false)}
        </View>

        {/* Products Grid (grey when the shop is closed; veg mode hides non-veg) */}
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <VegSwitch style={{ borderWidth: 1.5, borderColor: '#E3E9F6', minHeight: 40 }} />
          {vegMode && <Text style={{ flex: 1, fontSize: 12.5, color: '#15803D', fontWeight: '600' }}>{t('veg.on')}</Text>}
        </View>
        {shop?.is_open === false && (
          <View style={{ backgroundColor: '#F3F4F6', borderRadius: 12, padding: 12, marginBottom: 10 }}>
            <Text style={{ fontWeight: '800', color: '#374151' }}>{closedLabel(shop, t)}</Text>
            <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>{t('st.closedMenu')}</Text>
          </View>
        )}
        <Text style={styles.itemsCount}>
          {words.length ? t('shop.searchCount', { count: filteredProducts.length, q: query.trim() })
            : filteredProducts.length === 1 ? t('common.item') : t('common.items', { count: filteredProducts.length })}
        </Text>
        {filteredProducts.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="cube-outline" size={40} color="#9CA3AF" />
            </View>
            <Text style={styles.emptyTitle}>{words.length ? t('shop.noMatch') : t('shop.noProducts')}</Text>
            <Text style={styles.emptySubtitle}>{words.length ? t('shop.noMatchSub') : t('shop.noProductsSub')}</Text>
          </View>
        ) : (
          <>{gridRows.map((row, rowIdx) => (
            <View key={rowIdx} style={[styles.gridRow, shop?.is_open === false && { opacity: 0.55 }]}>
              {row.map(product => (
                <ProductCard key={product.id} product={product}
                  cart={cart}
                  onAdd={handleAddToCart} onRemove={removeFromCart} shopColor={shopColor} wishlistedIds={wishlistedIds} handleWishlist={handleWishlist}
                  onViewDetail={(p) => {
                    setDetailProduct({ ...p, vendor_id: vendorId, shop_name: shop?.shop_name, fssai_number: shop?.fssai_number });
                    setShowDetailModal(true);
                  }} />
              ))}
            </View>
          ))}
          {more && <ActivityIndicator style={{ marginVertical: 16 }} color="#1669ef" />}</>
        )}
        <View style={{ height: 148 + Math.max(insets.bottom, 24) }} />
        </View>
      </ScrollView>

      {tabsStuck && !words.length && (productCategories.length > 1 || subcategories.length > 0) && (
        <View style={[styles.stuckTabs, { paddingTop: insets.top }]}>{renderTabs(true)}</View>
      )}

      {/* Cart Footer */}
      {shopCartCount > 0 && (
        <TouchableOpacity style={[styles.cartFooter, { backgroundColor: shopColor, bottom: 62 + Math.max(insets.bottom, 24) }]}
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
      <View style={[styles.bottomTab, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}>
          <Ionicons name="home-outline" size={22} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabel}>{t('tabs.home')}</Text>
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
          <Text maxFontSizeMultiplier={1.1} style={[styles.tabLabel, cartCount > 0 && { color: '#1669ef' }]}>{t('tabs.cart')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'MyOrders' })}>
          <Ionicons name="receipt-outline" size={22} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabel}>{t('tabs.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })}>
          <Ionicons name="person-outline" size={22} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={styles.tabLabel}>{t('tabs.profile')}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Reviews Modal ── */}
      <Modal visible={showReviews} animationType="slide" transparent onRequestClose={() => setShowReviews(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '75%', paddingTop: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E6EAF2' }}>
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
                <Ionicons name="chatbubble-ellipses-outline" size={40} color="#CBD3E3" />
                <Text style={{ marginTop: 12, color: '#5B6785', fontSize: 14 }}>{t('shop.noReviews')}</Text>
              </View>
            ) : (
              <ScrollView style={{ paddingHorizontal: 20 }}>
                {reviews.map(r => (
                  <View key={r.id} style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EEF2F9' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#111' }}>{r.buyer_name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Text style={{ color: '#F59E0B', fontSize: 13 }}>★</Text>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#111' }}>{r.rating}</Text>
                      </View>
                    </View>
                    {r.comment ? <Text style={{ fontSize: 13, color: '#42506F', lineHeight: 19 }}>{r.comment}</Text> : null}
                    <Text style={{ fontSize: 12, color: '#5B6785', marginTop: 4 }}>
                      {new Date(r.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                ))}
                <BottomSpace h={30} />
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
        wishlisted={!!detailProduct && wishlistedIds.includes(detailProduct.id)}
        onToggleWishlist={handleWishlist}
      />
    </View>
  );
}

