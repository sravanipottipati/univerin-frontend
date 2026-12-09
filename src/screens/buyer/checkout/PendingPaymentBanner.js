// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { radius } from '../../../theme';

// Shown when an earlier online payment may have gone through but the order was not confirmed.
export default function PendingPaymentBanner({ pendingPayment, loading, onConfirm, onRecover }) {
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
        Payment Confirmation Pending
      </Text>
      <Text style={{
        fontSize: 13,
        color: '#754C00',
        marginBottom: 12,
      }}>
        Your payment may have succeeded. Please confirm your existing payment instead of paying again.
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
            ? 'Checking Previous Payment...'
            : canConfirm
              ? 'Retry Order Confirmation'
              : 'Check Payment / Recover Order'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
