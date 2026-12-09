// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomisationLines from '../../../components/CustomisationLines';
import { useLanguage } from '../../../i18n';
import { styles } from './styles';

// The shop name and the list of items being ordered.
export default function OrderSummaryCard({ shop, cartItems }) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('checkout.summary')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
        <Ionicons name="storefront-outline" size={16} color="#111" />
        <Text style={styles.shopName}>{shop?.shop_name}</Text>
      </View>
      <View style={styles.divider} />
      {cartItems.map(item => (
        <View key={item.id} style={styles.orderItem}>
          <View style={styles.orderItemLeft}>
            <View style={styles.qtyBadge}>
              <Text style={styles.qtyBadgeText}>{item.qty}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderItemName}>{item.name}</Text>
              <CustomisationLines lines={item.customisation} />
              {item.mrp && parseFloat(item.mrp) > parseFloat(item.price) && (
                <Text style={styles.orderItemMrp}>MRP: <Text style={{ textDecorationLine: 'line-through' }}>Rs.{parseFloat(item.mrp).toFixed(0)}</Text> • <Text style={{ color: '#15803D' }}>{Math.round((1 - parseFloat(item.price) / parseFloat(item.mrp)) * 100)}% OFF</Text></Text>
              )}
            </View>
          </View>
          <Text style={styles.orderItemPrice}>Rs.{(parseFloat(item.price) * item.qty).toFixed(0)}</Text>
        </View>
      ))}
    </View>
  );
}
