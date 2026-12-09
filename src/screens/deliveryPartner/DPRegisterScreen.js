import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Image,
} from 'react-native';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
export default function DPRegisterScreen({ navigation }) {
  const { t } = useLanguage();
  const [fullName, setFullName]           = useState('');
  const [phone, setPhone]                 = useState('');
  const [otp, setOtp]                     = useState(['', '', '', '', '', '']);
  const [step, setStep]                   = useState(1);
  const [loading, setLoading]             = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [resendTimer, setResendTimer]     = useState(30);
  const [canResend, setCanResend]         = useState(false);
  const canSendOTP =
    fullName.trim().length > 0 &&
    /^[0-9]{10}$/.test(phone) &&
    agreedToTerms &&
    !loading;

  const otpInputRef = useRef(null);
  const { loginWithTokens } = useAuth();

  const startTimer = () => {
    setResendTimer(30);
    setCanResend(false);
    const interval = setInterval(() => {
      setResendTimer(prev => {
        if (prev <= 1) { clearInterval(interval); setCanResend(true); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSendOTP = async () => {
    if (!fullName.trim()) return Alert.alert(t('dpreg.error'), t('dpreg.please_enter_your_full_name'));
    if (phone.length !== 10) return Alert.alert(t('dpreg.error'), t('dpreg.enter_a_valid_10_digit'));
    if (!agreedToTerms) return Alert.alert(t('dpreg.error'), t('dpreg.please_agree_to_terms_conditions'));
    setLoading(true);
    try {
      await client.post('/users/send-register-otp/', {
        phone_number: phone,
        full_name: fullName,
        user_type: 'delivery_partner',
      });
      setStep(2);
      startTimer();
      setTimeout(() => otpInputRef.current?.focus(), 300);
    } catch (e) {
      const msg = e.response?.data?.error || 'Failed to send OTP. Please try again.';
      Alert.alert(t('dpreg.error'), msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (value) => {
    const digits = value.replace(/[^0-9]/g, '').slice(0, 6);
    setOtp(Array.from({ length: 6 }, (_, index) => digits[index] || ''));
  };

  const handleVerifyAndRegister = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) return Alert.alert(t('dpreg.error'), t('dpreg.please_enter_the_complete_otp'));
    setLoading(true);
    try {
      const res = await client.post('/users/verify-register-otp/', {
        phone_number: phone,
        otp: otpCode,
        full_name: fullName,
        user_type: 'delivery_partner',
      });
      await loginWithTokens(res.data.tokens, res.data.user);
      navigation.replace('DPVehicleDetails');
    } catch (e) {
      const msg = e.response?.data?.error || 'Incorrect OTP. Please try again.';
      Alert.alert(t('dpreg.error'), msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    setLoading(true);
    try {
      await client.post('/users/send-register-otp/', {
        phone_number: phone,
        full_name: fullName,
        user_type: 'delivery_partner',
      });
      setOtp(['', '', '', '', '', '']);
      startTimer();
      setTimeout(() => otpInputRef.current?.focus(), 300);
    } catch (e) {
      Alert.alert(t('dpreg.error'), t('dpreg.failed_to_resend_otp_please'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.inner} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.logoSection}>
          <Image source={require('../../../assets/app-logo-full.png')} style={styles.logoImage} resizeMode="contain" />
        </View>

        <View style={styles.card}>
          {step === 1 ? (
            <>
              <Text style={styles.title}>{t('dpreg.become_a_delivery_partner')}</Text>
              <Text style={styles.subtitle}>{t('dpreg.deliver_orders_and_earn_with')}</Text>

              <Text style={styles.label}>{t('dpreg.full_name')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('dpreg.enter_your_full_name')}
                value={fullName}
                onChangeText={setFullName}
              />

              <Text style={styles.label}>{t('dpreg.mobile_number')}</Text>
              <View style={styles.phoneRow}>
                <Text style={styles.phonePrefix}>+91</Text>
                <TextInput
                  style={styles.phoneInput}
                  placeholder={t('dpreg.10_digit_mobile_number')}
                  keyboardType="number-pad"
                  maxLength={10}
                  value={phone}
                  onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, ''))}
                />
              </View>

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setAgreedToTerms(!agreedToTerms)}
              >
                <Ionicons
                  name={agreedToTerms ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={agreedToTerms ? '#1669ef' : '#9CA3AF'}
                />
                <Text style={styles.checkboxText}>
                  {t('dpreg.i_agree_to_the_terms')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, !canSendOTP && styles.btnDisabled]}
                onPress={handleSendOTP}
                disabled={!canSendOTP}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{t('dpreg.send_otp')}</Text>}
              </TouchableOpacity>

              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>{t('dpreg.already_have_an_account_login')}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.title}>{t('dpreg.verify_otp')}</Text>
              <Text style={styles.subtitle}>{t('dpreg.enter_the_6_digit_code')}{' '}{phone}</Text>

              <View style={styles.otpRow}>
                {otp.map((digit, index) => (
                  <View
                    key={index}
                    style={[styles.otpBox, {
                      alignItems: 'center',
                      justifyContent: 'center'
                    }]}
                  >
                    <Text style={{
                      fontSize: 22,
                      color: '#111827',
                      fontWeight: '600'
                    }}>
                      {digit}
                    </Text>
                  </View>
                ))}
                <TextInput
                  ref={otpInputRef}
                  style={styles.otpHiddenInput}
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  value={otp.join('')}
                  onChangeText={handleOtpChange}
                  caretHidden
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleVerifyAndRegister}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{t('dpreg.verify_continue')}</Text>}
              </TouchableOpacity>

              <TouchableOpacity onPress={handleResend} disabled={!canResend}>
                <Text style={styles.resendText}>
                  {canResend ? 'Resend OTP' : `Resend OTP in ${resendTimer}s`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setStep(1)}>
                <Text style={styles.backLink}>{t('dpreg.wrong_number_go_back')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  otpHiddenInput: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.01,
    color: 'transparent',
  },
  container: { flex: 1, backgroundColor: '#eff6ff' },
  keyboardContainer: { flex: 1 },
  inner: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24, justifyContent: 'flex-start' },
  logoSection: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginBottom: 22,
    borderWidth: 1.5,
    borderColor: '#dbeafe',
    shadowColor: '#1669ef',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  logoImage: { width: 260, height: 76, maxWidth: '100%' },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: 24,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#6B7280', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 5, marginTop: 10 },
  input: {
    backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111827',
  },
  phoneRow: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1,
    backgroundColor: '#F9FAFB', borderColor: '#E5E7EB', borderRadius: radius.md, paddingHorizontal: 14,
  },
  phonePrefix: { fontSize: 15, color: '#6B7280', marginRight: 8 },
  phoneInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827' },
  checkboxRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12 },
  checkboxText: { flex: 1, fontSize: 13, color: '#374151', lineHeight: 18 },
  primaryBtn: {
    backgroundColor: '#1669ef', borderRadius: radius.md, paddingVertical: 14,
    alignItems: 'center', marginTop: 16,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  loginLink: { textAlign: 'center', color: '#1669ef', fontSize: 13, marginTop: 12, fontWeight: '600' },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  otpBox: {
    width: 44, height: 52, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.md,
    textAlign: 'center', fontSize: 20, fontWeight: '700', color: '#111827',
  },
  resendText: { textAlign: 'center', color: '#1669ef', fontSize: 13, marginTop: 16, fontWeight: '600' },
  backLink: { textAlign: 'center', color: '#6B7280', fontSize: 13, marginTop: 12 },
});