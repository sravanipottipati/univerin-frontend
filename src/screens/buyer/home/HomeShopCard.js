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

// One shop in the Home list: picture, name, tags, rating, time, open or closed, distance.
export default function HomeShopCard({ shop, onPress }) {
  const { t, lang } = useLanguage();
  const mins = parseInt(shop.estimated_delivery_time, 10) || 30;
  const tags = shopTags(shop);
  return (
    <TouchableOpacity style={hs.shopCard} activeOpacity={0.9} onPress={() => onPress(shop)}>
      <View style={hs.shopImgBox}>
        {shop.banner_image
          ? <Image source={{ uri: thumb(shop.banner_image, 900) }} style={hs.shopImg} resizeMode="cover" resizeMethod="resize" />
          : <Text style={{ fontSize: 56 }}>{TYPE_EMOJI[shop.category] || '🏪'}</Text>}
        <View style={[hs.openPill, !shop.is_open && hs.closedPill]}>
          <Text style={[hs.openText, !shop.is_open && { color: '#B91C1C' }]}>{shop.is_open ? t('home.openNow') : closedLabel(shop, t)}</Text>
        </View>
      </View>
      <View style={hs.shopBody}>
        <View style={hs.shopTop}>
          <Text style={hs.shopName} numberOfLines={2}>{shop.shop_name}</Text>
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
        <View style={hs.orderBtn}>
          <Text style={hs.orderBtnText}>{t('home.orderNow')}</Text>
          <Ionicons name="arrow-forward" size={15} color="#fff" />
        </View>
      </View>
    </TouchableOpacity>
  );
}
