// Shop page header (buyer redesign, Dec 2026): photo banner with back and
// share buttons, with the shop's name and facts written on the photo (premium look).
import { closedLabel } from '../../../utils/shopOpen';
import React from 'react';
import { View, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../../i18n';
import { colors, radius, type, blend } from '../../../theme';
import { thumb } from '../../../utils/imageSize';

const TYPE_EMOJI = { restaurant: '🍛', bakery: '🍰', cafe: '☕', juice_shop: '🥤' };
const onPhoto = { textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } };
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
        <View style={s.shade} />
        <View style={[s.topRow, { top: insets.top + 8 }]}>
          <TouchableOpacity onPress={onBack} style={s.roundBtn} accessibilityLabel={t('shop.back')}>
            <Ionicons name="arrow-back" size={22} color={colors.ink} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onShare} style={s.roundBtn} accessibilityLabel={t('shop.share')}>
            <Ionicons name="share-social-outline" size={20} color={colors.ink} />
          </TouchableOpacity>
        </View>

        {/* Name and facts, on the photo */}
        <View style={s.info}>
          <Text style={s.name} numberOfLines={2}>{name}</Text>
          <Text style={s.place} numberOfLines={1}>{[typeLabel, shop?.town].filter(Boolean).join(' • ')}</Text>
          <View style={s.metaRow}>
            <TouchableOpacity style={s.rateChip} onPress={hasRating ? onOpenReviews : undefined} disabled={!hasRating} hitSlop={10}>
              <Ionicons name="star" size={12} color="#fff" />
              <Text style={s.rateText}>{hasRating ? parseFloat(shop.rating).toFixed(1) : t('home.new')}</Text>
            </TouchableOpacity>
            {hasRating && shop?.total_reviews > 0 ? (
              <TouchableOpacity onPress={onOpenReviews} hitSlop={10}><Text style={s.metaText}>{t('shop.ratingsCount', { count: shop.total_reviews })}</Text></TouchableOpacity>
            ) : null}
            <Text style={s.metaText}>{mins} {t('common.mins')}</Text>
            {km !== null && <Text style={s.metaText}>{km} {t('common.km')}</Text>}
            <View style={[s.openBadge, !isOpen && s.closedBadge]}>
              <View style={[s.openDot, { backgroundColor: isOpen ? colors.success700 : colors.muted }]} />
              <Text style={[s.openText, !isOpen && { color: colors.ink2 }]}>{isOpen ? t('search.open') : closedLabel(shop, t)}</Text>
            </View>
          </View>
        </View>
      </View>

      {(shop?.fssai_number || shop?.description) ? (
      <View style={s.about}>
        {shop?.fssai_number ? (
          <View style={s.fssai}>
            <Ionicons name="shield-checkmark" size={13} color={colors.success700} />
            <Text style={s.fssaiText}>FSSAI {shop.fssai_number}</Text>
          </View>
        ) : null}
        {shop?.description ? <Text style={s.desc}>{shop.description}</Text> : null}
      </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  banner:      { height: 310, backgroundColor: colors.deep, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bannerEmoji: { fontSize: 72, marginBottom: 60 },
  // Dark at the bottom, so white words are easy to read on any photo.
  shade:       { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...blend('linear-gradient(180deg, rgba(6,14,40,0.45) 0%, rgba(6,14,40,0.05) 34%, rgba(6,14,40,0.9) 88%)', 'rgba(6,14,40,0.18)') },
  topRow:      { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  roundBtn:    { width: 44, height: 44, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center' },

  info:        { position: 'absolute', left: 18, right: 18, bottom: 16 },
  name:        { fontSize: 28, lineHeight: 36, fontWeight: '800', color: '#fff', ...onPhoto },
  place:       { fontSize: 15, lineHeight: 21, color: colors.sand, ...onPhoto },
  metaRow:     { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 6, marginTop: 8 },
  rateChip:    { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.success700, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  rateText:    { fontSize: 13.5, fontWeight: '700', color: '#fff' },
  metaText:    { fontSize: 13.5, fontWeight: '600', color: '#fff', ...onPhoto },
  openBadge:   { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  closedBadge: { backgroundColor: '#EEF2F9' },
  openDot:     { width: 8, height: 8, borderRadius: radius.pill },
  openText:    { ...type.caption, fontWeight: '700', color: colors.success700 },

  about:       { backgroundColor: colors.surface, paddingHorizontal: 16, paddingBottom: 10 },
  fssai:       { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, alignSelf: 'flex-start', backgroundColor: colors.success50,
                 borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  fssaiText:   { ...type.caption, fontWeight: '600', color: colors.success700 },
  desc:        { ...type.small, color: colors.ink2, marginTop: 8 },
});
