// Checkout: online payment only (Razorpay). Cash on Delivery was removed on 18 Dec 2026.
import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import { colors } from '../../../theme';
import CardHead from '../../../components/CardHead';
import { styles } from './styles';

const OPTIONS = [
  { id: 'online', icon: 'card-outline', tint: colors.warning50, color: colors.warning700, title: 'checkout.online', sub: 'checkout.onlineSub' },
];

export default function PaymentMethodCard({ payment, setPayment }) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <CardHead icon="wallet-outline" title={t('checkout.paymentMethod')} subtitle={t('checkout.paymentSub')} />
      {OPTIONS.map(o => {
        const on = payment === o.id;
        return (
          <TouchableOpacity key={o.id} style={[styles.payOption, on && styles.payOptionOn]} onPress={() => setPayment(o.id)}
            accessibilityRole="radio" accessibilityState={{ checked: on }}>
            <View style={[styles.payIcon, { backgroundColor: o.tint }]}>
              <Ionicons name={o.icon} size={22} color={o.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.payTitle}>{t(o.title)}</Text>
              <Text style={styles.paySub}>{t(o.sub)}</Text>
            </View>
            <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
          </TouchableOpacity>
        );
      })}
      {payment === 'online' && (
        <View style={styles.secureNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.brand700} />
          <Text style={styles.secureText}>{t('checkout.razorpay')}</Text>
        </View>
      )}
    </View>
  );
}
