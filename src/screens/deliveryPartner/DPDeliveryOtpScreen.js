import React, { useState, useRef, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { loadPartnerOrders } from '../../utils/partnerOrders';
import ScreenHeader from '../../components/ScreenHeader';
import { Button } from '../../components/ui';
export default function DPDeliveryOtpScreen({ route, navigation }) {
  const { t } = useLanguage();
  const { orderId } = route.params;
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  // One real input over the six boxes. With six inputs, moving to the next one
  // closed the keyboard after every digit on some phones.
  const inputRef = useRef(null);
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, []);

  const handleVerify = async () => {
    if (otp.length !== 6) return Alert.alert(t('dpotp.error'), t('dpotp.please_enter_the_complete_6'));
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      await client.post(
        `/dp/orders/${orderId}/verify-delivery-otp/`,
        { otp },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // Carrying another order too: go on with it.
      const { orders } = await loadPartnerOrders().catch(() => ({ orders: [] }));
      const next = orders.find((o) => o.id !== orderId);
      const routes = [{ name: 'DPHome' }, ...(next ? [{ name: 'DPActiveOrder', params: { orderId: next.id } }] : [])];
      Alert.alert(t('dpotp.delivered'), t('dpotp.order_marked_as_delivered_successfully'), [
        { text: t('dpotp.ok'), onPress: () => navigation.reset({ index: routes.length - 1, routes }) },
      ], { cancelable: false });
    } catch (e) {
      const msg = e.response?.data?.error || t('dpotp.incorrect');
      Alert.alert(t('dpotp.error'), msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <ScreenHeader title={t('dpotp.confirm_delivery')} onBack={() => navigation.goBack()} />
      <View style={styles.inner}>
        <View style={styles.icon}><Ionicons name="keypad" size={30} color={colors.success700} /></View>
        <Text style={styles.title}>{t('dpotp.confirm_delivery')}</Text>
        <Text style={styles.subtitle}>{t('dpotp.ask_the_customer_for_their')}</Text>

        <View style={styles.otpRow}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={[styles.otpBox, focused && i === Math.min(otp.length, 5) && styles.otpBoxActive]}>
              <Text style={styles.otpDigit}>{otp[i] || ''}</Text>
            </View>
          ))}
          <TextInput
            ref={inputRef}
            style={styles.otpInput}
            value={otp}
            onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, '').slice(0, 6))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            keyboardType="number-pad"
            autoComplete="off"
            maxLength={6}
            caretHidden
            accessibilityLabel={t('dpotp.ask_the_customer_for_their')}
          />
        </View>

        <Button
          onPress={handleVerify}
          disabled={loading}
          loading={loading}
          style={styles.primaryBtn}
        >
          {t('dpotp.confirm_delivery')}
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  inner: { flex: 1, justifyContent: 'center', padding: 24, alignItems: 'center' },
  icon: { width: 72, height: 72, borderRadius: radius.pill, backgroundColor: colors.success50, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  subtitle: { fontSize: 15, lineHeight: 21, color: colors.ink2, marginBottom: 28, textAlign: 'center' },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 28, gap: 8 },
  otpBox: {
    flex: 1, height: 60, borderWidth: 1.5, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  otpBoxActive: { borderColor: colors.brand600 },
  otpDigit: { fontSize: 24, fontWeight: '800', color: colors.ink },
  otpInput: { ...StyleSheet.absoluteFillObject, opacity: 0.01, color: 'transparent' },
  primaryBtn: { width: '100%' },
});
