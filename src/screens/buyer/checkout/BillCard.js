// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import CardHead from '../../../components/CardHead';
import { styles } from './styles';

// Bill details: items, delivery fee, platform fee, savings and total.
export default function BillCard({
  shop, shopHasGST, subtotal, calcDistance, distance, deliveryInfo,
  deliveryFeeGST, platformFeeGST, totalSavings, total,
}) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <CardHead icon="document-text-outline" title={t('checkout.bill')} />
      {shopHasGST && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
          <Ionicons name="checkmark-circle" size={14} color="#16A34A" />
          <Text style={{ fontSize: 12, color: '#15803D', fontWeight: '600' }}>{t('checkout.gstShop', { gstin: shop.gstin })}</Text>
        </View>
      )}
      <View style={styles.billRow}>
        <Text style={styles.billLabel}>{t('checkout.itemsTotal')}{shopHasGST ? t('checkout.inclGst') : ''}</Text>
        <Text style={styles.billValue}>₹{subtotal % 1 === 0 ? subtotal.toFixed(0) : subtotal.toFixed(1)}</Text>
      </View>
      <View style={styles.billRow}>
        <View>
          <Text style={styles.billLabel}>{t('checkout.deliveryFee')}</Text>
          <Text style={styles.billLabelSub}>{calcDistance ? t('checkout.kmAway', { km: calcDistance }) : (distance ? t('checkout.kmAway', { km: distance }) : '')}</Text>
        </View>
        {deliveryInfo.isFree
          ? <Text style={styles.billValueFree}>{t('checkout.free')}</Text>
          : <Text style={styles.billValue}>₹{deliveryFeeGST}</Text>
        }
      </View>
      <View style={styles.billRow}>
        <Text style={styles.billLabel}>{t('checkout.platformFee')}</Text>
        <Text style={styles.billValue}>₹{platformFeeGST}</Text>
      </View>
      <View style={styles.divider} />
      {totalSavings > 0 && (
        <View style={styles.savingsBanner}>
          <Text style={styles.savingsText}>{t('checkout.saved', { amount: totalSavings })}</Text>
        </View>
      )}
      <View style={styles.billTotalRow}>
        <Text style={styles.billTotalLabel}>{t('checkout.totalAmount')}</Text>
        <Text style={styles.billTotalValue}>₹{total % 1 === 0 ? total.toFixed(0) : total.toFixed(1)}</Text>
      </View>
    </View>
  );
}
