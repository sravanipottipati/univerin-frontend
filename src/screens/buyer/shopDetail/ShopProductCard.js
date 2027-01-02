// Part of ShopDetailScreen (split out of ShopDetailScreen.js, no change in behaviour).
// One product in a shop: picture, veg mark, name, price, discount and the add or quantity control.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, TouchableOpacity, ScrollView, Modal, Image } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import { DEFAULT_PRODUCT_IMG, getDiscount, formatPrice } from './data';
import { styles } from './styles';
import { colors } from '../../../theme';
import { thumb } from '../../../utils/imageSize';
import { comboOf, comboLine } from '../../../utils/combo';
import BottomSpace from '../../../components/BottomSpace';

// ─── GRID PRODUCT CARD ────────────────────────────────────────────────────────
export default function ShopProductCard({ product, cart, onAdd, onRemove, shopColor, wishlistedIds, handleWishlist, onViewDetail }) {
  const { t } = useLanguage();
  const [showVariants, setShowVariants] = useState(false);
  const hasVariants = product.variants && product.variants.length > 0;
  const lowestVariant = hasVariants
    ? [...product.variants].filter(v => v.stock_quantity > 0).sort((a,b) => parseFloat(a.price) - parseFloat(b.price))[0] || product.variants[0]
    : null;
  const [selectedVariant, setSelectedVariant] = useState(
    hasVariants && product.variants.length === 1 ? product.variants[0] : null
  );
  const productOutOfStock     = !hasVariants && product.stock_quantity === 0;
  const allVariantsOutOfStock = hasVariants && product.variants.every(v => v.stock_quantity === 0);
  const switchedOff           = product.is_available === false;   // shown in grey, like the website (2 Jan 2027)
  const isOutOfStock          = switchedOff || productOutOfStock || allVariantsOutOfStock;
  const handleAddPress = () => {
    if (isOutOfStock) return;
    if (hasVariants && !selectedVariant) {
      setShowVariants(true);
      return;
    }
    onAdd(product, selectedVariant);
  };
  const handleVariantSelect = (variant) => {
    if (variant.stock_quantity === 0) return;
    setSelectedVariant(variant);
    setShowVariants(false);
    onAdd(product, variant);
  };
  const activePrice = selectedVariant ? selectedVariant.price : product.price;
  const activeMrp   = selectedVariant ? selectedVariant.mrp   : product.mrp;
  const discount    = getDiscount(activePrice, activeMrp);
  const variantCartKey = selectedVariant ? `${product.id}_${selectedVariant.id}` : product.id;
  const variantQty = (cart && (cart[variantCartKey] || cart[product.id])) || 0;

  // A small bounce when the number changes, so the buyer feels the tap.
  const pop = useRef(new Animated.Value(1)).current;
  const shownQty = useRef(variantQty);
  useEffect(() => {
    if (shownQty.current === variantQty) return;
    shownQty.current = variantQty;
    pop.setValue(0.86);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [variantQty]);

  return (
    <View style={[styles.gridCard, isOutOfStock && { opacity: switchedOff ? 0.55 : 0.85 }]}>

      <View style={styles.gridImageCol}>
      {/* ── Large Image ── */}
      <TouchableOpacity activeOpacity={0.85} onPress={() => onViewDetail && onViewDetail({
        ...product,
        price: selectedVariant ? selectedVariant.price : product.price,
        mrp: selectedVariant ? selectedVariant.mrp : product.mrp,
        name: selectedVariant ? `${product.name} (${selectedVariant.name})` : product.name,
      })} style={styles.gridImageBox}>
        {product.image_url ? (
          <Image source={{ uri: thumb(product.image_url, 400) }} onError={(e) => console.log('Image error:', e.nativeEvent.error)}
            style={[styles.gridImage, isOutOfStock && { opacity: 0.4 }]}
            resizeMode="cover" />
        ) : (
          <Image source={DEFAULT_PRODUCT_IMG}
            style={[styles.gridImage, { opacity: isOutOfStock ? 0.4 : 0.65 }]}
            resizeMode="cover" />
        )}
        {/* Discount badge — top left */}
        {!isOutOfStock && discount && (
          <View style={styles.gridDiscountBadge}>
            <Text style={styles.gridDiscountText}>{t('shop.off', { pct: discount })}</Text>
          </View>
        )}
        {/* OOS overlay */}
        {isOutOfStock && (
          <View style={styles.gridOOSOverlay}>
            <Text style={styles.gridOOSOverlayText}>{t('shop.outOfStock')}</Text>
          </View>
        )}
        {/* Heart/Wishlist button */}
        <TouchableOpacity
          style={styles.gridHeartBtn}
          onPress={() => handleWishlist(product)}
        >
          <Ionicons
            name={wishlistedIds.includes(product.id) ? 'heart' : 'heart-outline'}
            size={16}
            color={wishlistedIds.includes(product.id) ? '#EF4444' : '#111'}
          />
        </TouchableOpacity>
      </TouchableOpacity>

        {/* Add button, or − 1 +, over the bottom of the photo */}
        <Animated.View style={[styles.gridControl, { transform: [{ scale: pop }] }]}>
          {isOutOfStock ? (
            <View style={styles.gridOOSBtn}>
              <Text style={styles.gridOOSBtnText}>{t(switchedOff ? 'shop.notAvailable' : 'shop.outOfStockLower')}</Text>
            </View>
          ) : variantQty === 0 ? (
            <TouchableOpacity style={styles.gridAddBtn} onPress={handleAddPress} accessibilityLabel={t('shop.add')}>
              <Text style={styles.gridAddBtnText}>{t('shop.add')}</Text>
              <Ionicons name={hasVariants && !selectedVariant ? 'chevron-down' : 'add'} size={14} color={colors.brand600} />
            </TouchableOpacity>
          ) : (
            <View style={styles.gridQtyControl}>
              <TouchableOpacity style={styles.gridQtyBtn} onPress={() => onRemove(selectedVariant ? {...product, id: `${product.id}_${selectedVariant.id}`, variant_id: selectedVariant.id, base_product_id: product.id} : product)}>
                <Ionicons name="remove" size={16} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.gridQtyText}>{variantQty}</Text>
              <TouchableOpacity style={styles.gridQtyBtn} onPress={handleAddPress}>
                <Ionicons name="add" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>
      </View>

      {/* ── Info ── */}
      <View style={styles.gridInfo}>
        <View style={styles.gridNameRow}>
          <View style={[styles.gridVegDot, product.is_veg === false && styles.gridNonVegDot]}>
            <View style={[styles.gridVegInner, product.is_veg === false && styles.gridNonVegInner]} />
          </View>
          <Text style={[styles.gridName, isOutOfStock && { color: '#5B6785' }]} numberOfLines={2}>
            {product.name}
          </Text>
        </View>
        {comboOf(product).length > 0 ? (
          <View style={{ marginTop: 4 }}>
            <Text style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: '800', color: colors.brand700, backgroundColor: colors.brand50, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, overflow: 'hidden', marginBottom: 2 }}>{t('combo.label')}</Text>
            {comboOf(product).slice(0, 4).map((c, i) => (
              <Text key={i} style={styles.gridDesc} numberOfLines={1}>{comboLine(c)}</Text>
            ))}
            {comboOf(product).length > 4 && <Text style={styles.gridDesc}>+{comboOf(product).length - 4}</Text>}
          </View>
        ) : product.description ? (
          <Text style={styles.gridDesc} numberOfLines={1}>{product.description}</Text>
        ) : null}

        {/* Variant pills */}
        {hasVariants && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, marginBottom: 6 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
            {product.variants.map(v => {
              const isActive = selectedVariant?.id === v.id;
              const isVarOOS = v.stock_quantity === 0;
              return (
                <TouchableOpacity key={v.id}
                  style={[
                    styles.gridVariantPill,
                    isActive && styles.gridVariantPillActive,
                    isVarOOS && { opacity: 0.5 },
                  ]}
                  onPress={() => {
                    if (isVarOOS) return;
                    setSelectedVariant(v);
                  }}
                  disabled={isVarOOS}>
                  <Text style={[
                    styles.gridVariantText,
                    isActive && styles.gridVariantTextActive,
                    isVarOOS && { textDecorationLine: 'line-through', color: '#5B6785' },
                  ]}>
                    {v.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Price */}
        <View style={styles.gridBottomRow}>
          <View style={{ flex: 1 }}>
            {hasVariants && !isOutOfStock ? <Text style={styles.gridFrom}>{t('shop.startsAt')}</Text> : null}
            <Text style={[styles.gridPrice, isOutOfStock && { color: '#5B6785' }]}>{formatPrice(activePrice)}</Text>
            {!isOutOfStock && activeMrp && parseFloat(activeMrp) > parseFloat(activePrice) ? (
              <Text style={styles.gridMrp}>{formatPrice(activeMrp)}</Text>
            ) : null}
          </View>
        </View>
      </View>

      {/* ── Variant Modal ── */}
      <Modal visible={showVariants} animationType="slide" transparent onRequestClose={() => setShowVariants(false)}>
        <TouchableOpacity style={styles.variantOverlay} activeOpacity={1} onPress={() => setShowVariants(false)} />
        <View style={styles.variantModal}>
          <View style={styles.variantModalHeader}>
            <Text style={styles.variantModalTitle}>{product.name}</Text>
            <TouchableOpacity onPress={() => setShowVariants(false)}>
              <Text style={styles.variantModalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.variantModalSub}>{t('shop.selectSize')}</Text>
          {product.variants.map(v => {
            const vDiscount = getDiscount(v.price, v.mrp);
            const isVarOOS  = v.stock_quantity === 0;
            return (
              <TouchableOpacity key={v.id}
                style={[styles.variantOption, selectedVariant?.id === v.id && styles.variantOptionActive, isVarOOS && { opacity: 0.6 }]}
                onPress={() => !isVarOOS && handleVariantSelect(v)} disabled={isVarOOS}>
                <View style={styles.variantOptionLeft}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.variantOptionName, isVarOOS && { color: '#5B6785' }]}>{v.name}</Text>
                    {isVarOOS ? (
                      <View style={styles.modalOOSBadge}><Text style={styles.modalOOSText}>{t('shop.outOfStockLower')}</Text></View>
                    ) : vDiscount ? (
                      <View style={styles.modalDiscountBadge}><Text style={styles.modalDiscountText}>{t('shop.off', { pct: vDiscount })}</Text></View>
                    ) : null}
                  </View>
                  {!isVarOOS && v.stock_quantity > 0 && <Text style={styles.variantOptionDesc}>{t('shop.inStock')}</Text>}
                </View>
                <View style={styles.variantOptionRight}>
                  <Text style={[styles.variantOptionPrice, { color: isVarOOS ? '#9CA3AF' : shopColor }]}>{formatPrice(v.price)}</Text>
                  {!isVarOOS && v.mrp && parseFloat(v.mrp) > parseFloat(v.price) && (
                    <Text style={styles.variantOptionMrp}>{formatPrice(v.mrp)}</Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
          <BottomSpace h={20} have={20} />
        </View>
      </Modal>

    </View>
  );
}
