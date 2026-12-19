import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { radius } from '../theme';
import { useLanguage } from '../i18n';

const categoryEmoji = {
  vegetables: '🥦',
  bakery: '🍞',
  restaurant: '🍽',
  supermarket: '🛒',
};

const categoryColor = {
  vegetables: '#E8F5E9',
  bakery: '#FFF8E1',
  restaurant: '#FCE4EC',
  supermarket: '#E3F2FD',
};

export default function ShopCard({ shop, onPress }) {
  const { t } = useLanguage();
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      {/* Top Row */}
      <View style={styles.topRow}>
        <View style={[styles.emojiBox, { backgroundColor: categoryColor[shop.category] || '#F5F7FC' }]}>
          <Text style={styles.emoji}>{categoryEmoji[shop.category] || '🏪'}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{shop.shop_name}</Text>
          <Text style={styles.category}>{shop.category}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>🕐 {shop.estimated_delivery_time} mins</Text>
            <Text style={styles.metaDot}>•</Text>
            <Text style={styles.meta}>🚚 {shop.delivery_type}</Text>
          </View>
        </View>
        <View style={styles.rightCol}>
          <Text style={styles.rating}>⭐ {shop.rating || '0.0'}</Text>
          <View style={[styles.badge, { backgroundColor: shop.is_open ? '#E8F5E9' : '#FFEBEE' }]}>
            <Text style={[styles.badgeText, { color: shop.is_open ? '#2E7D32' : '#C62828' }]}>
              {shop.is_open ? t('search.open') : t('home.closed')}
            </Text>
          </View>
        </View>
      </View>

      {/* Bottom Row */}
      <View style={styles.bottomRow}>
        <Text style={styles.town}>📍 {shop.town}</Text>
        <TouchableOpacity style={styles.orderBtn} onPress={onPress}>
          <Text style={styles.orderBtnText}>{t('shopcard.orderNow')}</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff', borderRadius: radius.lg, padding: 16,
    marginBottom: 12, elevation: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 6,
    borderWidth: 1, borderColor: '#E6EAF2',
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  emojiBox: {
    width: 56, height: 56, borderRadius: radius.lg,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  emoji: { fontSize: 28 },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: 'bold', color: '#111', marginBottom: 3 },
  category: { fontSize: 12, color: '#5B6785', textTransform: 'capitalize', marginBottom: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { fontSize: 12, color: '#42506F' },
  metaDot: { color: '#ccc', fontSize: 12 },
  rightCol: { alignItems: 'flex-end', gap: 6 },
  rating: { fontSize: 13, color: '#F57F17', fontWeight: '600' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontSize: 12, fontWeight: 'bold' },
  bottomRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', borderTopWidth: 1,
    borderTopColor: '#F5F7FC', paddingTop: 12,
  },
  town: { fontSize: 13, color: '#5B6785' },
  orderBtn: {
    backgroundColor: '#111', paddingHorizontal: 14,
    paddingVertical: 7, borderRadius: radius.pill,
  },
  orderBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
});