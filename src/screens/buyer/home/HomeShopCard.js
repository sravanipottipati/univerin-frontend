// Part of the Home screen (split out of HomeScreen.js, no change in behaviour).
import { closedLabel } from '../../../utils/shopOpen';
import React from 'react';
import { View, TouchableOpacity, Image } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import { foodName } from '../../../i18n/foodNames';
import { TYPE_EMOJI, shopTags } from './data';
import { hs } from './styles';
import { thumb } from '../../../utils/imageSize';
import { pureVeg } from '../../../utils/vegMode';

// One shop in the Home list: picture, name, tags, rating, time, open or closed, distance.
export default function HomeShopCard({ shop, onPress }) {
  const { t, lang } = useLanguage();
  const mins = parseInt(shop.estimated_delivery_time, 10) || 30;
  const tags = shopTags(shop);
  const shut = shop.is_open === false;      // closed shops are shown in grey (founder, 25 Dec 2026)
  return (
    <TouchableOpacity style={[hs.shopCard, shut && { backgroundColor: '#F3F4F6' }]} activeOpacity={0.9} onPress={() => onPress(shop)}>
      <View style={hs.shopImgBox}>
        {shop.banner_image
          ? <Image source={{ uri: thumb(shop.banner_image, 900) }} style={hs.shopImg} resizeMode="cover" resizeMethod="resize" />
          : <Text style={{ fontSize: 56, opacity: shut ? 0.4 : 1 }}>{TYPE_EMOJI[shop.category] || '🏪'}</Text>}
        {shut && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(229,231,235,0.72)' }} />}
        {pureVeg(shop) && <View style={{ position: 'absolute', right: 12, top: 12, backgroundColor: '#fff', borderRadius: 9, borderWidth: 1.5, borderColor: '#86EFAC', paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 12, fontWeight: '800', color: '#15803D' }}>{t('veg.pure')}</Text></View>}
        <View style={[hs.openPill, shut && { backgroundColor: '#374151' }]}>
          <Text style={[hs.openText, shut && { color: '#fff' }]}>{shop.is_open ? t('home.openNow') : closedLabel(shop, t)}</Text>
        </View>
      </View>
      <View style={hs.shopBody}>
        <View style={hs.shopTop}>
          <Text style={[hs.shopName, shut && { color: '#6B7280' }]} numberOfLines={2}>{shop.shop_name}</Text>
          <View style={hs.rateChip}>
            <Ionicons name="star" size={12} color="#fff" />
            <Text style={hs.rateText}>
              {shop.rating > 0 ? parseFloat(shop.rating).toFixed(1) : t('home.new')}
              {shop.total_reviews > 0 ? ` (${shop.total_reviews})` : ''}
            </Text>
          </View>
        </View>
        <Text style={hs.shopTags} numberOfLines={1}>{tags.map(x => foodName(x, lang)).join('  •  ')}</Text>
        <View style={hs.metaRow}>
          <Ionicons name="time-outline" size={15} color="#42506F" />
          <Text style={hs.metaText}>{mins}–{mins + 10} {t('common.mins')}</Text>
          <Text style={hs.metaSep}>|</Text>
          <Ionicons name="location-outline" size={15} color="#42506F" />
          <Text style={hs.distance}>{(shop.distance === 0 || shop.distance == null) ? '0.1' : shop.distance} {t('common.km')}</Text>
        </View>
        <View style={[hs.orderBtn, shut && { backgroundColor: '#9CA3AF' }]}>
          <Text style={hs.orderBtnText}>{shut ? t('home.seeMenu') : t('home.orderNow')}</Text>
          <Ionicons name="arrow-forward" size={15} color="#fff" />
        </View>
      </View>
    </TouchableOpacity>
  );
}
