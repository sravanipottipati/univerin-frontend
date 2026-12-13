import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';
import { Button } from '../../components/ui';
export default function DPDeliveryOtpScreen({ route, navigation }) {
  const { t } = useLanguage();
  const { orderId } = route.params;
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const otpRefs = useRef([]);

  const handleOtpChange = (val, index) => {
    const digitsOnly = val.replace(/[^0-9]/g, '');
    if (digitsOnly.length > 1) {
      const newOtp = [...otp];
      for (let i = 0; i < 6; i++) newOtp[i] = digitsOnly[i] || '';
      setOtp(newOtp);
      otpRefs.current[Math.min(digitsOnly.length - 1, 5)]?.focus();
      return;
    }
    const newOtp = [...otp];
    newOtp[index] = digitsOnly;
    setOtp(newOtp);
    if (digitsOnly && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0)
      otpRefs.current[index - 1]?.focus();
  };

  const handleVerify = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) return Alert.alert(t('dpotp.error'), t('dpotp.please_enter_the_complete_6'));
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      await client.post(
        `/dp/orders/${orderId}/verify-delivery-otp/`,
        { otp: otpCode },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      Alert.alert(t('dpotp.delivered'), t('dpotp.order_marked_as_delivered_successfully'), [
        { text: t('dpotp.ok'), onPress: () => navigation.replace('DPHome') },
      ]);
    } catch (e) {
      const msg = e.response?.data?.error || t('dpotp.incorrect');
      Alert.alert(t('dpotp.error'), msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScreenHeader title={t('dpotp.confirm_delivery')} onBack={() => navigation.goBack()} />
      <View style={styles.inner}>
        <View style={styles.icon}><Ionicons name="keypad" size={30} color={colors.success700} /></View>
        <Text style={styles.title}>{t('dpotp.confirm_delivery')}</Text>
        <Text style={styles.subtitle}>{t('dpotp.ask_the_customer_for_their')}</Text>

        <View style={styles.otpRow}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={(ref) => (otpRefs.current[index] = ref)}
              style={styles.otpBox}
              keyboardType="number-pad"
              maxLength={1}
              value={digit}
              onChangeText={(val) => handleOtpChange(val, index)}
              onKeyPress={(e) => handleOtpKeyPress(e, index)}
            />
          ))}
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
    textAlign: 'center', fontSize: 24, fontWeight: '800', color: colors.ink,
  },
  primaryBtn: { width: '100%' },
});
