import React, { useState, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, RefreshControl, Image,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import client from '../../api/client';
import { useCart } from '../../context/CartContext';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
export default function WishlistScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const [wishlist, setWishlist]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { addToCart } = useCart();

  const fetchWishlist = async () => {
    try {
      const res = await client.get('/vendors/wishlist/');
      setWishlist(res.data.wishlist || []);
    } catch (e) {
      console.log('Error:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchWishlist(); }, []);

  const onRefresh = () => { setRefreshing(true); fetchWishlist(); };

  const handleRemove = async (productId, name) => {
    Alert.alert(t('wish.remove'), t('wish.removeConfirm', { name }), [
      { text: t('wish.cancel'), style: 'cancel' },
      {
        text: t('wish.remove'), style: 'destructive',
        onPress: () => {
          // Remove from UI instantly
          setWishlist(prev => prev.filter(item => item.product_id !== productId));
          // Sync with backend in background
          client.post('/vendors/wishlist/', { product_id: productId }).catch((e) => {
            console.log('Wishlist remove error:', e.message);
          });
        },
      },
    ]);
  };

  const handleAddToCart = (item) => {
    if (!item.is_available) {
      Alert.alert(t('wish.out_of_stock'), t('wish.this_item_is_currently_not'));
      return;
    }
    const product = {
      id:        item.product_id,
      name:      item.name,
      price:     item.price,
      image_url: item.image_url || null,
      category:  item.category || 'other',
    };
    const shop = {
      id:        item.shop_id,
      shop_name: item.shop_name,
      town:      item.town,
    };
    addToCart(product, shop);
    Alert.alert(t('wish.added'), t('wish.addedMsg', { name: item.name }), [
      { text: t('wish.view_cart'), onPress: () => navigation.navigate('BuyerTabs', { screen: 'Cart' }) },
      { text: t('wish.ok'), style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('wish.my_wishlist')} subtitle={wishlist.length ? t('common.items', { count: wishlist.length }) : null} onBack={() => navigation.goBack()} />

      {loading ? (
        <ActivityIndicator size="large" color="#1669ef" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: 16 }}
        >
          {wishlist.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="heart-outline" size={56} color="#1669EF" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>{t('wish.your_wishlist_is_empty')}</Text>
              <Text style={styles.emptySubtitle}>
                {t('wish.save_products_you_love_by')}
              </Text>
              <Button
                onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}
                style={styles.shopBtn}
              >
                {t('wish.browse_shops')}
              </Button>
            </View>
          ) : (
            wishlist.map(item => (
              <View key={item.id} style={styles.productCard}>

                {/* Top row */}
                <TouchableOpacity
                  style={styles.productTop}
                  onPress={() => navigation.navigate('ShopDetail', { vendorId: item.shop_id })}
                >
                  {/* Image */}
                  <View style={styles.productImageBox}>
                    {item.image_url ? (
                      <Image
                        source={{ uri: item.image_url }}
                        style={styles.productImage}
                        resizeMode="cover"
                        onError={(e) => console.log('Image load error:', e.nativeEvent.error)}
                      />
                    ) : (
                      <View style={[styles.productImage, { backgroundColor: '#EEF2F9', justifyContent: 'center', alignItems: 'center' }]}>
                        <Ionicons name="fast-food-outline" size={28} color="#5B6785" />
                      </View>
                    )}
                  </View>

                  {/* Info */}
                  <View style={styles.productInfo}>
                    <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.shopName}><Ionicons name="storefront-outline" size={13} color="#5B6785" /> {item.shop_name}</Text>
                    <Text style={styles.townName}><Ionicons name="location-outline" size={13} color="#5B6785" /> {item.town}</Text>
                    <View style={[styles.availBadge, { backgroundColor: item.is_available ? '#DCFCE7' : '#EEF2F9' }]}>
                      <Text style={[styles.availText, { color: item.is_available ? '#16A34A' : '#9CA3AF' }]}>
                        {item.is_available ? t('wish.inStock') : t('wish.outOfStockDot')}
                      </Text>
                    </View>
                  </View>

                  {/* Price + Remove */}
                  <View style={styles.productRight}>
                    <Text style={styles.productPrice}>₹{item.price}</Text>
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => handleRemove(item.product_id, item.name)}
                    >
                      <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>

                {/* Add to Cart Button */}
                <TouchableOpacity
                  style={[
                    styles.addToCartBtn,
                    !item.is_available && styles.addToCartBtnDisabled,
                  ]}
                  onPress={() => handleAddToCart(item)}
                  disabled={!item.is_available}
                >
                  <Ionicons
                    name="cart-outline"
                    size={16}
                    color={item.is_available ? '#1669ef' : '#9CA3AF'}
                  />
                  <Text style={[
                    styles.addToCartBtnText,
                    !item.is_available && { color: '#5B6785' }, { flexShrink: 1 }]}>
                    {item.is_available ? t('pdm.add_to_cart') : t('shop.outOfStock')}
                  </Text>
                </TouchableOpacity>

              </View>
            ))
          )}
          <View style={{ height: 60 + Math.max(insets.bottom, 20) }} />
        </ScrollView>
      )}
      {/* Bottom Tab */}
      <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)', paddingBottom: Math.max(insets.bottom, 20), paddingTop: 10, position: 'absolute', bottom: 0, left: 0, right: 0 }}>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}>
          <Ionicons name="home-outline" size={25} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 12, color: '#5B6785' }}>{t('wish.home')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Cart' })}>
          <Ionicons name="cart-outline" size={25} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 12, color: '#5B6785' }}>{t('wish.cart')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'MyOrders' })}>
          <Ionicons name="receipt-outline" size={25} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 12, color: '#5B6785' }}>{t('wish.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })}>
          <Ionicons name="person-outline" size={25} color="#9CA3AF" />
          <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 12, color: '#5B6785' }}>{t('wish.profile')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.page },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2',
  },
  backBtn:     { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  countBadge:  { backgroundColor: '#EAF1FE', borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 4 },
  countText:   { fontSize: 13, color: '#1669ef', fontWeight: 'bold' },

  emptyState:    { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyEmoji:    { fontSize: 52, marginBottom: 12 },
  emptyTitle:    { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 6 },
  emptySubtitle: { fontSize: 14, color: '#5B6785', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  shopBtn:       { },

  productCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  productTop:      { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  productImageBox: {
    width: 60, height: 60, borderRadius: radius.md,
    backgroundColor: '#EAF1FE', justifyContent: 'center',
    alignItems: 'center', overflow: 'hidden',
  },
  productImage:  { width: 60, height: 60 },
  productInfo:   { flex: 1 },
  productName:   { fontSize: 14, fontWeight: 'bold', color: '#111', marginBottom: 3 },
  shopName:      { fontSize: 12, color: '#42506F', marginBottom: 2 },
  townName:      { fontSize: 12, color: '#5B6785', marginBottom: 6 },
  availBadge:    { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  availText:     { fontSize: 12, fontWeight: '600' },
  productRight:  { alignItems: 'flex-end', gap: 10 },
  productPrice:  { fontSize: 16, fontWeight: 'bold', color: '#1669ef' },
  removeBtn:     { width: 32, height: 32, borderRadius: radius.sm, backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center' },

  addToCartBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: '#E6EAF2',
    backgroundColor: '#F8FAFF',
  },
  addToCartBtnDisabled: { backgroundColor: '#F5F7FC' },
  addToCartBtnText:     { fontSize: 14, color: '#1669ef', fontWeight: '700' },
});