// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useLanguage } from '../../../i18n';
import { styles } from './styles';

// Choose cash on delivery or online payment (Razorpay).
export default function PaymentMethodCard({ payment, setPayment }) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('checkout.paymentMethod')}</Text>
      <TouchableOpacity style={[styles.paymentOption, payment === 'cod' && styles.paymentOptionActive]} onPress={() => setPayment('cod')}>
        <View style={styles.paymentLeft}>
          <Text style={styles.paymentEmoji}>💵</Text>
          <View>
            <Text style={styles.paymentName}>{t('checkout.cod')}</Text>
            <Text style={styles.paymentDesc}>{t('checkout.codSub')}</Text>
          </View>
        </View>
        <View style={[styles.radio, payment === 'cod' && styles.radioActive]}>
          {payment === 'cod' && <View style={styles.radioDot} />}
        </View>
      </TouchableOpacity>
      <View style={{ height: 10 }} />
      <TouchableOpacity style={[styles.paymentOption, payment === 'online' && styles.paymentOptionOnline]} onPress={() => setPayment('online')}>
        <View style={styles.paymentLeft}>
          <Text style={styles.paymentEmoji}>💳</Text>
          <View>
            <Text style={styles.paymentName}>{t('checkout.online')}</Text>
            <Text style={styles.paymentDesc}>{t('checkout.onlineSub')}</Text>
          </View>
        </View>
        <View style={[styles.radio, payment === 'online' && styles.radioActiveOnline]}>
          {payment === 'online' && <View style={styles.radioDotOnline} />}
        </View>
      </TouchableOpacity>
      {payment === 'online' && (
        <View style={styles.onlineBadge}>
          <Text style={styles.onlineBadgeText}>{t('checkout.razorpay')}</Text>
        </View>
      )}
    </View>
  );
}
