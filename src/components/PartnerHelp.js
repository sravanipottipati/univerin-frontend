// Help for a delivery partner during a delivery (sir, 18 Dec 2026): ready messages to the
// customer, and a Problem button that does something about the problem.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import Alert from './AppAlert';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';

import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius, lift } from '../theme';
import BottomSpace from './BottomSpace';

const SUPPORT = 'tel:+919010056936';
const callSupport = () => Linking.openURL(SUPPORT).catch(() => {});
const WITH_FOOD = ['picked_up', 'arrived_at_buyer'];
const MESSAGES = { picked_up: ['five_min', 'little_late', 'at_gate'], arrived_at_buyer: ['at_gate', 'pick_call'] };

// "Customer not answering": a 10 minute clock, then support decides.
function Waiting({ since }) {
  const { t } = useLanguage();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const x = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(x); }, []);
  const left = Math.max(0, Math.ceil((new Date(since).getTime() + 600000 - now) / 1000));
  return (
    <View style={s.wait}>
      <Ionicons name="time-outline" size={24} color={colors.warning700} />
      <View style={s.flex}>
        <Text style={s.waitTitle}>{left ? t('help.waiting', { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }) : t('help.waitOver')}</Text>
        <Text style={s.waitText}>{t(left ? 'help.waitMsg' : 'help.waitOverMsg')}</Text>
      </View>
      <TouchableOpacity style={s.call} onPress={callSupport} accessibilityLabel={t('dphelp.call_support')}><Ionicons name="call" size={20} color="#fff" /></TouchableOpacity>
    </View>
  );
}

export default function PartnerHelp({ order, onChanged, style }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(null);      // 'shop_late' | 'breakdown' inside the sheet
  const [busy, setBusy] = useState(null);
  const [sent, setSent] = useState(null);
  const withFood = WITH_FOOD.includes(order.dp_status);
  const close = () => { setOpen(false); setStep(null); };

  const send = async (key) => {
    if (busy) return;
    setBusy(key);
    try { await client.post(`/dp/orders/${order.id}/message/`, { key }); setSent(key); setTimeout(() => setSent((x) => (x === key ? null : x)), 4000); }
    catch (e) { Alert.alert(t('dpact.error'), e.response?.data?.error || t('help.failed')); }
    finally { setBusy(null); }
  };

  const report = async (kind, body = {}) => {
    if (busy) return;
    setBusy(kind);
    try {
      const { data } = await client.post(`/dp/orders/${order.id}/problem/`, { kind, ...body });
      close();
      if (kind === 'breakdown') {
        Alert.alert(t('help.breakdownDone'), [
          data.moved?.length ? t('help.moved', { orders: data.moved.map((x) => `#${x}`).join(', ') }) : '',
          data.kept?.length ? t('help.kept', { orders: data.kept.map((x) => `#${x}`).join(', ') }) : '', t('help.nowOffline')].filter(Boolean).join('\n\n'),
        [{ text: t('dphelp.call_support'), onPress: callSupport }, { text: t('dpotp.ok') }]);
      } else if (kind === 'other') callSupport();
      else Alert.alert(t('help.done'), t(`help.${kind}Done`));
      onChanged?.(kind, data);
    } catch (e) { Alert.alert(t('dpact.error'), e.response?.data?.error || t('help.failed')); }
    finally { setBusy(null); }
  };

  const rows = [
    !withFood && ['shop_late', 'hourglass-outline', () => setStep('shop_late')],
    order.dp_status === 'arrived_at_buyer' && ['customer_no_answer', 'call-outline', () => report('customer_no_answer')],
    ['breakdown', 'construct-outline', () => setStep('breakdown')],
    ['other', 'help-buoy-outline', () => report('other')],
  ].filter(Boolean);

  return (
    <View style={style}>
      {!!order.customer_waiting_since && order.dp_status === 'arrived_at_buyer' && <Waiting since={order.customer_waiting_since} />}
      {withFood && (
        <View style={s.card}>
          <Text style={s.title}>{t('help.messages')}</Text>
          <View style={s.chips}>
            {MESSAGES[order.dp_status].map((key) => (
              <TouchableOpacity key={key} style={[s.chip, sent === key && s.chipSent]} onPress={() => send(key)} disabled={!!busy} accessibilityRole="button">
                {busy === key ? <ActivityIndicator size="small" color={colors.brand600} />
                  : <Ionicons name={sent === key ? 'checkmark-circle' : 'chatbubble-ellipses-outline'} size={16} color={sent === key ? colors.success700 : colors.brand700} />}
                <Text style={[s.chipText, sent === key && { color: colors.success700 }]}>{sent === key ? t('help.sent') : t(`help.msg.${key}`)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
      <TouchableOpacity style={s.problem} onPress={() => setOpen(true)} accessibilityRole="button">
        <Ionicons name="warning-outline" size={20} color={colors.danger600} />
        <Text style={s.problemText}>{t('help.problem')}</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={close} accessibilityLabel={t('help.close')} />
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>{t(step ? `help.${step}` : 'help.what')}</Text>
          {step === 'shop_late' ? (
            <>
              <Text style={s.sheetText}>{t('help.howLong')}</Text>
              <View style={s.minutes}>
                {[5, 10, 15].map((n) => (
                  <TouchableOpacity key={n} style={s.minute} onPress={() => report('shop_late', { minutes: n })} disabled={!!busy}>
                    <Text style={s.minuteText}>{t('prep.min', { n })}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : step === 'breakdown' ? (
            <>
              <Text style={s.sheetText}>{t('help.breakdownAsk')}</Text>
              <TouchableOpacity style={s.yes} onPress={() => report('breakdown')} disabled={!!busy}><Text style={s.yesText}>{t('help.breakdownYes')}</Text></TouchableOpacity>
            </>
          ) : rows.map(([key, icon, press]) => (
            <TouchableOpacity key={key} style={s.row} onPress={press} disabled={!!busy} accessibilityRole="button">
              <View style={s.rowIcon}><Ionicons name={icon} size={20} color={colors.ink} /></View>
              <View style={s.flex}>
                <Text style={s.rowTitle}>{t(`help.${key}`)}</Text>
                <Text style={s.rowText}>{t(`help.${key}Sub`)}</Text>
              </View>
              {busy === key && <ActivityIndicator size="small" color={colors.brand600} />}
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={s.close} onPress={step ? () => setStep(null) : close}><Text style={s.closeText}>{t(step ? 'pick.back' : 'help.close')}</Text></TouchableOpacity>
          <BottomSpace have={8} />
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { marginTop: 12, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 14 },
  title: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100 },
  chipSent: { backgroundColor: colors.success50, borderColor: '#BBF7D0' },
  chipText: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: colors.brand700 },
  problem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, paddingHorizontal: 12, marginTop: 12, borderRadius: radius.md, borderWidth: 1, borderColor: '#FECACA', backgroundColor: colors.surface },
  problemText: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: colors.danger600 },
  wait: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.warning50, borderWidth: 1, borderColor: '#FED7AA' },
  waitTitle: { fontSize: 16, fontWeight: '800', color: colors.warning700 },
  waitText: { fontSize: 13, lineHeight: 18, color: colors.ink2, marginTop: 2 },
  call: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.success700, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  sheetText: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rowText: { fontSize: 13, lineHeight: 18, color: colors.ink2, marginTop: 1 },
  minutes: { flexDirection: 'row', gap: 10 },
  minute: { flex: 1, minHeight: 56, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  minuteText: { fontSize: 16, fontWeight: '800', color: colors.brand700, textAlign: 'center' },
  yes: { minHeight: 52, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.danger600, alignItems: 'center', justifyContent: 'center' },
  yesText: { fontSize: 16, fontWeight: '800', color: '#fff', textAlign: 'center' },
  close: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  closeText: { fontSize: 15, fontWeight: '700', color: colors.ink2 },
});
