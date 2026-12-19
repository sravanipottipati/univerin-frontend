// Cancelling an order the restaurant has already accepted: confirm with an SMS OTP (founder, 15 Dec 2026).
import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Modal, KeyboardAvoidingView } from 'react-native';
import { Text, TextInput } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';
import { Button } from './ui';

const WAIT = 30;

export default function CancelOtpSheet({ visible, orderId, onClose, onCancelled }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [otp, setOtp] = useState('');
  const [last4, setLast4] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  const send = async () => {
    setSending(true); setError('');
    try {
      const res = await client.post(`/orders/${orderId}/cancel/otp/`);
      setLast4(res.data?.phone_last4 || '');
      setOtp('');
      setWait(WAIT);
    } catch (e) {
      setError(e.response?.data?.error || t('cancel.sendFailed'));
      if (e.response?.status === 429) setWait(WAIT);
    } finally { setSending(false); }
  };

  useEffect(() => {
    if (visible) { setOtp(''); setLast4(''); send(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible || wait <= 0) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [visible, wait]);

  const confirm = async () => {
    setBusy(true); setError('');
    try {
      await client.post(`/orders/${orderId}/cancel/`, { otp });
      onCancelled();
    } catch (e) {
      setError(e.response?.data?.error || t('order.cancelFailed'));
    } finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} accessibilityLabel={t('cancel.keep')} />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Text style={s.title}>{t('order.cancelTitle')}</Text>
          <Text style={s.sub}>{last4 ? t('cancel.otpSent', { last4 }) : t('cancel.otpSending')}</Text>
          <TextInput style={s.input} value={otp} onChangeText={(x) => setOtp(x.replace(/\D/g, ''))} maxLength={6}
            keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" placeholder="······"
            placeholderTextColor={colors.disabled} accessibilityLabel={t('cancel.enterOtp')} />
          {!!error && <Text style={s.error}>{error}</Text>}
          <Button variant="danger" onPress={confirm} disabled={otp.length !== 6} loading={busy}>{t('cancel.confirm')}</Button>
          <TouchableOpacity style={s.link} onPress={send} disabled={sending || wait > 0}>
            <Text style={[s.linkText, (sending || wait > 0) && { color: colors.muted }]}>
              {wait > 0 ? t('cancel.resendIn', { n: wait }) : t('cancel.resend')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.link} onPress={onClose}><Text style={s.keep}>{t('cancel.keep')}</Text></TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, padding: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginTop: 4 },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, height: 56, fontSize: 24, letterSpacing: 8, textAlign: 'center', color: colors.ink, marginVertical: 14 },
  error: { fontSize: 13, color: colors.danger600, marginBottom: 10 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '700', color: colors.brand700 },
  keep: { fontSize: 14, fontWeight: '600', color: colors.ink2 },
});
