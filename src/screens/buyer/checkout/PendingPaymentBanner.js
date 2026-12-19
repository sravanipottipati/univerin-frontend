// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '../../../components/AppText';
import { radius } from '../../../theme';
import { useLanguage } from '../../../i18n';

// Shown when an earlier online payment may have gone through but the order was not confirmed.
export default function PendingPaymentBanner({ pendingPayment, loading, onConfirm, onRecover }) {
  const { t } = useLanguage();
  const canConfirm = !!(
    pendingPayment?.razorpay_payment_id &&
    pendingPayment?.razorpay_signature &&
    pendingPayment?.order_data
  );
  return (
    <View style={{
      padding: 16,
      margin: 12,
      backgroundColor: '#FFF4D6',
      borderRadius: radius.md,
    }}>
      <Text style={{
        fontSize: 15,
        fontWeight: '700',
        color: '#754C00',
        marginBottom: 8,
      }}>
        {t('checkout.confirmPending')}
      </Text>
      <Text style={{
        fontSize: 13,
        color: '#754C00',
        marginBottom: 12,
      }}>
        {t('checkout.pendingBannerMsg')}
      </Text>
      <TouchableOpacity
        onPress={() => (canConfirm ? onConfirm(pendingPayment) : onRecover(pendingPayment))}
        disabled={loading}
        style={{
          backgroundColor: '#1669ef',
          padding: 13,
          borderRadius: radius.md,
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
          {loading
            ? t('checkout.checkingPrev')
            : canConfirm
              ? t('checkout.retryConfirm')
              : t('checkout.checkRecover')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
