// Shop page header (buyer redesign, Dec 2026): photo banner with back and
// share buttons, and a shop card that overlaps it.
import { closedLabel } from '../../../utils/shopOpen';
import React from 'react';
import { View, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../../i18n';
import { colors, radius, type } from '../../../theme';
import { thumb } from '../../../utils/imageSize';

const TYPE_EMOJI = { restaurant: '🍛', bakery: '🍰', cafe: '☕', juice_shop: '🥤' };
const FOOD_TYPES = ['restaurant', 'bakery', 'cafe', 'juice_shop'];

export default function ShopHeader({ shop, shopName, distance, onBack, onShare, onOpenReviews }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const name = shop?.shop_name || shopName || '';
  const isOpen = shop?.is_open !== false;
  const typeLabel = FOOD_TYPES.includes(shop?.category) ? t(`vreg.cat.${shop.category}`) : (shop?.category || '');
  const mins = parseInt(shop?.estimated_delivery_time, 10) || 30;
  const hasRating = shop?.rating > 0;
  const km = distance === 0 || distance == null ? null : distance;

  return (
    <View>
      {/* Photo banner */}
      <View style={s.banner}>
        {shop?.banner_image ? (
          <Image source={{ uri: thumb(shop.banner_image, 1000) }} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" />
        ) : (
          <Text style={s.bannerEmoji}>{TYPE_EMOJI[shop?.category] || '🏪'}</Text>
        )}
        <View style={[s.topRow, { top: insets.top + 8 }]}>
          <TouchableOpacity onPress={onBack} style={s.roundBtn} accessibilityLabel={t('shop.back')}>
            <Ionicons name="arrow-back" size={22} color={colors.ink} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onShare} style={s.roundBtn} accessibilityLabel={t('shop.share')}>
            <Ionicons name="share-social-outline" size={20} color={colors.ink} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Shop card */}
      <View style={s.card}>
        <View style={s.cardTop}>
          <View style={s.logo}>
            <Text style={s.logoText}>{name.trim().charAt(0).toUpperCase() || '🏪'}</Text>
          </View>
          <View style={s.titleBox}>
            <Text style={s.name} numberOfLines={2}>{name}</Text>
            <View style={s.placeRow}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <Text style={s.place} numberOfLines={1}>{[typeLabel, shop?.town].filter(Boolean).join(' • ')}</Text>
            </View>
          </View>
          <View style={[s.openBadge, !isOpen && s.closedBadge]}>
            <View style={[s.openDot, { backgroundColor: isOpen ? colors.success700 : colors.muted }]} />
            <Text style={[s.openText, !isOpen && { color: colors.ink2 }]}>{isOpen ? t('search.open') : closedLabel(shop, t)}</Text>
          </View>
        </View>

        <View style={s.metaRow}>
          <TouchableOpacity style={s.metaItem} onPress={hasRating ? onOpenReviews : undefined} disabled={!hasRating}>
            <Ionicons name="star" size={15} color="#F59E0B" />
            {hasRating ? (
              <Text style={[s.metaStrong, { flexShrink: 1 }]}>
                {parseFloat(shop.rating).toFixed(1)}
                {shop?.total_reviews > 0 ? <Text style={s.metaSoft}> {t('shop.ratingsCount', { count: shop.total_reviews })}</Text> : null}
              </Text>
            ) : (
              <Text style={s.metaStrong}>{t('home.new')}</Text>
            )}
          </TouchableOpacity>
          <View style={s.metaDivider} />
          <View style={s.metaItem}>
            <Ionicons name="time-outline" size={15} color={colors.ink2} />
            <Text style={s.metaText}>{mins} {t('common.mins')}</Text>
          </View>
          {km !== null && (
            <>
              <View style={s.metaDivider} />
              <View style={s.metaItem}>
                <Ionicons name="location" size={15} color={colors.danger600} />
                <Text style={s.metaKm}>{km} {t('common.km')}</Text>
              </View>
            </>
          )}
        </View>

        {shop?.fssai_number ? (
          <View style={s.fssai}>
            <Ionicons name="shield-checkmark" size={13} color={colors.success700} />
            <Text style={s.fssaiText}>FSSAI {shop.fssai_number}</Text>
          </View>
        ) : null}
        {shop?.description ? <Text style={s.desc}>{shop.description}</Text> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  banner:      { height: 210, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bannerEmoji: { fontSize: 72 },
  topRow:      { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  roundBtn:    { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
                 shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },

  card:        { marginHorizontal: 16, marginTop: -36, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14,
                 borderWidth: 1, borderColor: colors.line, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10,
                 shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  cardTop:     { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  logo:        { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100,
                 alignItems: 'center', justifyContent: 'center' },
  logoText:    { fontSize: 28, fontWeight: '800', color: colors.brand700 },
  titleBox:    { flex: 1 },
  name:        { ...type.heading, color: colors.ink },
  placeRow:    { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  place:       { ...type.small, color: colors.muted, flexShrink: 1 },
  openBadge:   { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.success50, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  closedBadge: { backgroundColor: '#EEF2F9' },
  openDot:     { width: 8, height: 8, borderRadius: radius.pill },
  openText:    { ...type.caption, fontWeight: '700', color: colors.success700 },

  metaRow:     { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, rowGap: 6 },
  metaItem:    { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28 },
  metaDivider: { width: 1, height: 16, backgroundColor: colors.lineStrong, marginHorizontal: 12 },
  metaStrong:  { ...type.small, fontWeight: '700', color: colors.ink },
  metaSoft:    { ...type.small, fontWeight: '400', color: colors.muted },
  metaText:    { ...type.small, color: colors.ink2 },
  metaKm:      { ...type.small, fontWeight: '700', color: colors.brand600 },

  fssai:       { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, alignSelf: 'flex-start', backgroundColor: colors.success50,
                 borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  fssaiText:   { ...type.caption, fontWeight: '600', color: colors.success700 },
  desc:        { ...type.small, color: colors.ink2, marginTop: 8 },
});
