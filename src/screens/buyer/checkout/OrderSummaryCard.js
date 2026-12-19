// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, } from 'react-native';
import { Text } from '../../../components/AppText';
import CustomisationLines from '../../../components/CustomisationLines';
import { useLanguage } from '../../../i18n';
import CardHead from '../../../components/CardHead';
import { styles } from './styles';

// The shop name and the list of items being ordered.
export default function OrderSummaryCard({ shop, cartItems }) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <CardHead icon="receipt-outline" title={t('checkout.summary')} subtitle={shop?.shop_name} />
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
                <Text style={styles.orderItemMrp}>MRP: <Text style={{ textDecorationLine: 'line-through' }}>₹{parseFloat(item.mrp).toFixed(0)}</Text> • <Text style={{ color: '#15803D' }}>{Math.round((1 - parseFloat(item.price) / parseFloat(item.mrp)) * 100)}% OFF</Text></Text>
              )}
            </View>
          </View>
          <Text style={styles.orderItemPrice}>₹{(parseFloat(item.price) * item.qty).toFixed(0)}</Text>
        </View>
      ))}
    </View>
  );
}
