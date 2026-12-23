// Seller "Products" page (Dec 2026 redesign): a menu-style list for food
// shops, with stock filters, menu-section chips, food type, offer prices,
// sizes and customisation at a glance.
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect, useMemo } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, RefreshControl, Switch, Image, 
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import client from '../../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useLanguage } from '../../i18n';
import { foodName } from '../../i18n/foodNames';
import { colors, radius } from '../../theme';
import SellerTabs from '../../components/SellerTabs';
import { READABLE } from '../../components/wide';
import useTablet from '../../hooks/useTablet';
const BLUE = colors.brand600;
const FOOD_DOT = {
  veg:     { color: '#15803D', label: 'Veg' },
  vegan:   { color: '#15803D', label: 'Vegan' },
  egg:     { color: '#D97706', label: 'Egg' },
  non_veg: { color: '#DC2626', label: 'Non-Veg' },
};
const TYPE_ICON = { restaurant: 'restaurant-outline', bakery: 'pizza-outline', cafe: 'cafe-outline', juice_shop: 'beer-outline' };

const rupees = (v) => {
  const n = parseFloat(v) || 0;
  return `₹${n % 1 ? n.toFixed(2) : n.toFixed(0)}`;
};

// Cheapest option the buyer can pick, with its regular price if on offer.
const priceOf = (p) => {
  const list = (p.variants && p.variants.length)
    ? p.variants.map(v => ({ price: parseFloat(v.price) || 0, mrp: parseFloat(v.mrp) || 0 }))
    : [{ price: parseFloat(p.price) || 0, mrp: parseFloat(p.mrp) || 0 }];
  const best = list.reduce((a, b) => (b.price < a.price ? b : a), list[0]);
  return { ...best, from: list.length > 1 };
};
const foodTypeOf = (p) => p.food_type || (p.is_veg === false ? 'non_veg' : 'veg');
const sectionOf = (p) => (p.category && !/^[a-z_]+$/.test(p.category) ? p.category : 'Other');

export default function VendorProductsScreen({ navigation }) {
  const { railPad } = useTablet();
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const [products, setProducts]     = useState([]);
  const [search, setSearch]         = useState('');
  const [stockFilter, setStockFilter] = useState('all'); // all | available | out
  const [section, setSection]       = useState('All');
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [shop, setShop] = useState(null);
  const [best, setBest] = useState(null);   // { name, count } best seller in the last 7 days
  const [newCount, setNewCount] = useState(0);

  const fetchProducts = async () => {
    try {
      const shopRes = await client.get('/vendors/myshop/');
      const shopData = shopRes.data;
      setShop(shopData);
      await AsyncStorage.setItem('shop_category', shopData.category || '');
      const [res, ordersRes] = await Promise.all([
        client.get(`/vendors/${shopData.id}/products/`),
        client.get('/orders/vendor/').catch(() => null),
      ]);
      const data = Array.isArray(res.data) ? res.data : res.data.products || [];
      setProducts(data);
      if (ordersRes) {
        const list = Array.isArray(ordersRes.data) ? ordersRes.data : ordersRes.data.orders || [];
        setNewCount(list.filter(o => o.status === 'placed').length);
        const since = Date.now() - 7 * 86400000;
        const tally = {};
        list.filter(o => o.status === 'delivered' && new Date(o.created_at).getTime() >= since)
          .forEach(o => (o.items || []).forEach(i => {
            const n = i.product_name || i.name;
            if (n) tally[n] = (tally[n] || 0) + (i.quantity || 1);
          }));
        const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
        setBest(top && top[1] >= 3 ? { name: top[0], count: top[1] } : null);
      }
    } catch (e) {
      console.log('Error:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchProducts(); }, []);
  const onRefresh = () => { setRefreshing(true); fetchProducts(); };

  const handlePublish = async (productId, productName) => {
    try {
      await client.patch(`/vendors/products/${productId}/`, { is_draft: false });
      Alert.alert(t('vprod.published'), t('vprod.publishedMsg', { name: productName }));
      fetchProducts();
    } catch (e) {
      Alert.alert(t('vprod.error'), t('vprod.failed_to_publish_product_please'));
    }
  };

  const handleToggleAvailable = async (product) => {
    setProducts(prev => prev.map(p => (p.id === product.id ? { ...p, is_available: !p.is_available } : p)));
    try {
      await client.patch(`/vendors/products/${product.id}/`, { is_available: !product.is_available });
    } catch (e) {
      setProducts(prev => prev.map(p => (p.id === product.id ? { ...p, is_available: product.is_available } : p)));
      Alert.alert(t('vprod.error'), t('vprod.could_not_update_product_status'));
    }
  };

  const handleDelete = (productId, productName) => {
    Alert.alert(t('vprod.delete_product'), t('vprod.deleteConfirm', { name: productName }), [
      { text: t('vprod.cancel'), style: 'cancel' },
      { text: t('vprod.delete'), style: 'destructive', onPress: async () => {
        try { await client.delete(`/vendors/products/${productId}/`); fetchProducts(); }
        catch (e) { Alert.alert(t('vprod.error'), t('vprod.could_not_delete_product')); }
      } },
    ]);
  };

  const openAdd  = () => navigation.navigate('VendorAddProduct', { onGoBack: fetchProducts, shopCategory: shop?.category });
  const openEdit = (product) => navigation.navigate('VendorEditProduct', { product, onGoBack: fetchProducts });

  const counts = useMemo(() => ({
    all: products.length,
    available: products.filter(p => p.is_available && !p.is_draft).length,
    out: products.filter(p => !p.is_available).length,
  }), [products]);
  const sections = useMemo(() => ['All', ...new Set(products.map(sectionOf))], [products]);

  const shown = products.filter(p => {
    if (stockFilter === 'available' && !(p.is_available && !p.is_draft)) return false;
    if (stockFilter === 'out' && p.is_available) return false;
    if (section !== 'All' && sectionOf(p) !== section) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${p.name} ${p.category || ''} ${p.subcategory || ''} ${p.cuisine || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const Card = ({ product }) => {
  const { t, lang } = useLanguage();
    const ft = FOOD_DOT[foodTypeOf(product)] || FOOD_DOT.veg;
    const price = priceOf(product);
    const off = price.mrp > price.price ? Math.round((1 - price.price / price.mrp) * 100) : 0;
    const variants = product.variants || [];
    const custom = (product.customisations || []).length;
    const where = [sectionOf(product) !== 'Other' ? product.category : null, product.subcategory].filter(Boolean).map(x => foodName(x, lang)).join(' › ');
    const dim = !product.is_available;
    return (
      <View style={[st.card, dim && { opacity: 0.75 }]}>
        <TouchableOpacity style={st.cardTop} activeOpacity={0.85} onPress={() => openEdit(product)}>
          <View style={st.thumb}>
            {product.image_url
              ? <Image source={{ uri: product.image_url }} style={st.thumbImg} resizeMode="cover" />
              : <View style={{ alignItems: 'center', gap: 4 }}>
                  <Ionicons name={TYPE_ICON[shop?.category] || 'restaurant-outline'} size={30} color={colors.brand600} />
                  <Text style={st.noPhoto}>{t('vprod.noPhoto')}</Text>
                </View>}
            {dim && <View style={st.soldOut}><Text style={st.soldOutText}>{t('vprod.out_of_stock')}</Text></View>}
          </View>
          <View style={{ flex: 1 }}>
            <View style={st.nameRow}>
              <View style={[st.dotBox, { borderColor: ft.color }]}><View style={[st.dot, { backgroundColor: ft.color }]} /></View>
              <Text style={st.name} numberOfLines={2}>{product.name}</Text>
            </View>
            {!!where && <Text style={st.where} numberOfLines={1}>{where}</Text>}
            <View style={st.priceRow}>
              <Text style={[st.price, { flexShrink: 1 }]}>{price.from ? t('shop.fromPrice', { price: rupees(price.price) }) : rupees(price.price)}</Text>
              {off > 0 && <Text style={st.mrp}>{rupees(price.mrp)}</Text>}
              {off > 0 && <Text style={st.off}>{off}{t('vprod.off')}</Text>}
            </View>
            <View style={st.badges}>
              {variants.length > 0 && (
                <Text style={st.badge} numberOfLines={1}>
                  {t('vprod.sizes', { n: variants.length })}: {variants.map(v => v.name).join(' · ')}
                </Text>
              )}
              <Text style={[st.badge, product.prep_minutes == null ? st.badgeCustom : st.badgePrep]} numberOfLines={1}>
                {product.prep_minutes == null ? t('vprod.prepNone') : product.prep_minutes === 0 ? t('vprod.prepReady') : t('vprod.prep', { n: product.prep_minutes })}
              </Text>
              {custom > 0 && <Text style={[st.badge, st.badgeCustom]}>{t('vprod.customisable')}</Text>}
              {!!product.cuisine && <Text style={st.badge}>{product.cuisine}</Text>}
              {product.is_draft && <Text style={[st.badge, st.badgeDraft]}>{t('vprod.draft')}</Text>}
            </View>
          </View>
        </TouchableOpacity>

        <View style={st.cardBottom}>
          <View style={st.stockRow}>
            <Switch value={!!product.is_available} onValueChange={() => handleToggleAvailable(product)}
              trackColor={{ false: '#CBD3E3', true: '#86EFAC' }} thumbColor={product.is_available ? '#16A34A' : '#F5F7FC'} />
            <Text style={[st.stockText, { color: product.is_available ? '#15803D' : '#B91C1C' }, { flexShrink: 1 }]}>
              {product.is_available ? t('vprod.inStock') : t('shop.outOfStock')}
            </Text>
          </View>
          {product.is_draft && (
            <TouchableOpacity style={st.publishBtn} onPress={() => handlePublish(product.id, product.name)}>
              <Text style={st.publishText}>{t('vprod.publish')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={st.actionBtn} onPress={() => openEdit(product)}>
            <Ionicons name="create-outline" size={19} color={BLUE} />
            <Text style={st.actionText}>{t('vprod.edit')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[st.actionBtn, st.deleteBtn]} onPress={() => handleDelete(product.id, product.name)}>
            <Ionicons name="trash-outline" size={18} color="#DC2626" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const Chip = ({ on, label, onPress, tone }) => (
    <TouchableOpacity onPress={onPress} style={[st.chip, on && (tone === 'red' ? st.chipRed : st.chipOn)]}>
      <Text style={[st.chipText, on && { color: tone === 'red' ? '#B91C1C' : '#1257C7' }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[st.container, { paddingLeft: railPad }]}>
      <View style={[st.header, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={st.headerTitle}>{t('vprod.my_menu')}</Text>
          <Text style={st.headerSub}>{counts.all}{' '}{t('vprod.items')}{' '}{counts.available}{' '}{t('vprod.available')}</Text>
        </View>
        {products.length > 0 && (
          <TouchableOpacity style={st.addBtn} onPress={openAdd} activeOpacity={0.9}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={st.addText}>{t('vprod.add_item')}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={st.toolbar}>
        <View style={st.searchBox}>
          <Ionicons name="search-outline" size={18} color="#5B6785" />
          <TextInput style={st.searchInput} placeholder={t('vprod.search_your_items')} placeholderTextColor="#5B6785"
            value={search} onChangeText={setSearch} />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color="#9CA3AF" /></TouchableOpacity>
          )}
        </View>
        <View style={st.chipRow}>
          <Chip on={stockFilter === 'all'} label={t('vprod.chipAll', { count: counts.all })} onPress={() => setStockFilter('all')} />
          <Chip on={stockFilter === 'available'} label={t('vprod.chipAvailable', { count: counts.available })} onPress={() => setStockFilter('available')} />
          <Chip on={stockFilter === 'out'} tone="red" label={t('vprod.chipOut', { count: counts.out })} onPress={() => setStockFilter('out')} />
        </View>
        {sections.length > 2 && (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }}>
            {sections.map(s => (
              <TouchableOpacity key={s} onPress={() => setSection(s)} style={[st.section, section === s && st.sectionOn]}>
                <Text style={[st.sectionText, section === s && { color: colors.deep }]}>{s === 'All' ? t('shop.all') : foodName(s, lang)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {loading ? (
        <View style={st.center}><ActivityIndicator size="large" color={BLUE} /></View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ ...READABLE, padding: 16, paddingBottom: 110 + insets.bottom }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BLUE]} />}>
          {best && products.length > 0 && (
            <View style={st.bestCard}>
              <Ionicons name="trending-up" size={20} color={colors.brand700} />
              <Text style={st.bestText}>{t('vprod.bestSeller', { name: best.name, n: best.count })}</Text>
            </View>
          )}
          {products.length === 0 ? (
            <View style={st.empty}>
              <Ionicons name={TYPE_ICON[shop?.category] || 'restaurant-outline'} size={48} color={colors.brand600} />
              <Text style={st.emptyTitle}>{t('vprod.your_menu_is_empty')}</Text>
              <Text style={st.emptySub}>{t('vprod.add_your_first_item_so')}</Text>
              <TouchableOpacity style={st.emptyBtn} onPress={openAdd}><Text style={st.emptyBtnText}>{t('vprod.add_first_item')}</Text></TouchableOpacity>
            </View>
          ) : shown.length === 0 ? (
            <View style={st.empty}>
              <Ionicons name="search-outline" size={40} color="#9CA3AF" />
              <Text style={st.emptyTitle}>{t('vprod.no_items_match')}</Text>
              <TouchableOpacity onPress={() => { setSearch(''); setStockFilter('all'); setSection('All'); }}>
                <Text style={[st.actionText, { marginTop: 8 }]}>{t('vprod.clear_filters')}</Text>
              </TouchableOpacity>
            </View>
          ) : shown.map(p => <Card key={p.id} product={p} />)}
        </ScrollView>
      )}

      <SellerTabs navigation={navigation} active="menu" newCount={newCount} />
    </View>
  );
}

const st = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.page },
  header:      { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: '#0A2472' },
  addBtn:      { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: BLUE },
  addText:     { color: '#fff', fontSize: 14, fontWeight: '700' },
  bestCard:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, borderRadius: radius.md, padding: 12, marginBottom: 12 },
  bestText:    { flex: 1, fontSize: 13, color: colors.brand700, fontWeight: '600' },
  noPhoto:     { fontSize: 11, fontWeight: '600', color: colors.warning700 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#fff'},
  headerSub:   { fontSize: 13, color: '#FFD9A6', marginTop: 2 },
  toolbar: { backgroundColor: colors.deep, paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  searchBox:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: radius.md, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15, color: '#0B1F4D' },
  chipRow:     { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  chip: { borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: 'rgba(255,255,255,0.14)' },
  chipOn: { backgroundColor: '#fff' },
  chipRed: { backgroundColor: '#FEF2F2' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#fff' },
  section: { borderRadius: radius.lg, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: 'rgba(255,255,255,0.14)' },
  sectionOn: { backgroundColor: colors.sun },
  sectionText: { fontSize: 14, fontWeight: '600', color: '#fff' },
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card:        { backgroundColor: '#fff', borderRadius: radius.lg, marginBottom: 12, borderWidth: 1, borderColor: '#E6EAF2', overflow: 'hidden' },
  cardTop:     { flexDirection: 'row', gap: 12, padding: 12 },
  thumb:       { width: 100, height: 100, borderRadius: radius.md, backgroundColor: '#EAF1FE', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbImg:    { width: '100%', height: '100%' },
  soldOut:     { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(17,24,39,0.72)', paddingVertical: 3 },
  soldOutText: { color: '#fff', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  nameRow:     { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  dotBox:      { width: 14, height: 14, borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  dot:         { width: 6, height: 6, borderRadius: radius.sm },
  name:        { flex: 1, fontSize: 16, fontWeight: '700', color: '#0B1F4D' },
  where:       { fontSize: 12, color: '#42506F', marginTop: 3 },
  priceRow:    { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  price:       { fontSize: 16, fontWeight: '800', color: '#0B1F4D' },
  mrp:         { fontSize: 13, color: '#5B6785', textDecorationLine: 'line-through' },
  off:         { fontSize: 12, fontWeight: '700', color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: radius.sm, paddingHorizontal: 5, paddingVertical: 1 },
  badges:      { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 },
  badge:       { fontSize: 12, color: '#1257C7', backgroundColor: '#EAF1FE', borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 2, maxWidth: '100%' },
  badgeCustom: { color: '#92400E', backgroundColor: '#FFFBEB' },
  badgePrep: { color: '#0F5132', backgroundColor: '#ECFDF3' },
  badgeDraft:  { color: '#42506F', backgroundColor: '#EEF2F9' },
  cardBottom:  { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: '#EEF2F9', paddingHorizontal: 12, paddingVertical: 6 },
  stockRow:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  stockText:   { fontSize: 14, fontWeight: '700' },
  publishBtn:  { backgroundColor: '#16A34A', borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 7 },
  publishText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  actionBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EAF1FE', borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 7 },
  actionText:  { color: BLUE, fontWeight: '700', fontSize: 14 },
  deleteBtn:   { backgroundColor: '#FEF2F2', paddingHorizontal: 10 },
  empty:       { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle:  { fontSize: 18, fontWeight: '700', color: '#0B1F4D', marginTop: 12 },
  emptySub:    { fontSize: 14, color: '#42506F', textAlign: 'center', marginTop: 6 },
  emptyBtn:    { backgroundColor: BLUE, borderRadius: radius.md, paddingHorizontal: 24, paddingVertical: 12, marginTop: 18 },
  emptyBtnText:{ color: '#fff', fontWeight: '700', fontSize: 15 },
});
