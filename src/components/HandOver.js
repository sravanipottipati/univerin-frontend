// Hand the order to another rider (founder, 24 Dec 2026): the rider gets a 6-digit code; the rider who takes
// over types it in their app, standing next to them, so the food goes hand to hand.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Alert from './AppAlert';
import { Text } from './AppText';
import client from '../api/client';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';

const REASONS = [['vehicle', 'construct-outline'], ['accident', 'medkit-outline'], ['health', 'thermometer-outline'], ['other', 'ellipsis-horizontal']];

export default function HandOver({ order, onDone }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(null);       // { code, expires_at }
  const timer = useRef(null);
  const url = `/dp/orders/${order.id}/transfer/`;

  // While the code is shown, check every few seconds whether the other rider has taken the order.
  useEffect(() => {
    if (!code) return undefined;
    timer.current = setInterval(async () => {
      try {
        const r = await client.get(url);
        if (r.data?.still_mine === false && r.data?.transfer?.status === 'done') {
          clearInterval(timer.current);
          setOpen(false); setCode(null);
          Alert.alert(t('handover.doneTitle'), t('handover.doneMsg', { name: r.data.transfer.to || '' }), [{ text: 'OK', onPress: onDone }]);
        }
      } catch { /* keep trying */ }
    }, 4000);
    return () => clearInterval(timer.current);
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (reason) => {
    setBusy(true);
    try { setCode((await client.post(url, { reason })).data.transfer); }
    catch (e) { Alert.alert(t('handover.title'), e.response?.data?.error || t('handover.failed')); }
    finally { setBusy(false); }
  };
  const cancel = async () => {
    setBusy(true);
    try { await client.delete(url); } catch { /* it expires by itself */ }
    setBusy(false); setCode(null); setOpen(false);
  };
  const close = () => (code ? Alert.alert(t('handover.title'), t('handover.keepAsk'), [
    { text: t('handover.keep'), style: 'cancel' }, { text: t('handover.stop'), style: 'destructive', onPress: cancel },
  ]) : setOpen(false));

  return (
    <>
      <TouchableOpacity style={s.button} onPress={() => setOpen(true)} accessibilityRole="button">
        <Ionicons name="swap-horizontal" size={18} color={colors.warning700} />
        <Text style={s.buttonText}>{t('handover.button')}</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={close} accessibilityLabel={t('help.close')} />
        <View style={s.sheet}>
          <Text style={s.title}>{t('handover.title')}</Text>
          {!code ? (
            <>
              <Text style={s.text}>{t('handover.why')}</Text>
              {REASONS.map(([key, icon]) => (
                <TouchableOpacity key={key} style={s.row} disabled={busy} onPress={() => start(key)} accessibilityRole="button">
                  <Ionicons name={icon} size={20} color={colors.ink2} />
                  <Text style={s.rowText}>{t(`handover.reason.${key}`)}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </TouchableOpacity>
              ))}
              {busy && <ActivityIndicator style={{ marginTop: 10 }} color={colors.brand600} />}
            </>
          ) : (
            <>
              <Text style={s.text}>{t('handover.show')}</Text>
              <Text style={s.code} selectable accessibilityLabel={code.code.split('').join(' ')}>{code.code.slice(0, 3)} {code.code.slice(3)}</Text>
              <Text style={s.small}>{t('handover.valid', { time: new Date(code.expires_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) })}</Text>
              <View style={s.waiting}><ActivityIndicator color={colors.brand600} /><Text style={s.small}>{t('handover.waiting')}</Text></View>
              <TouchableOpacity style={s.stop} onPress={cancel} disabled={busy} accessibilityRole="button">
                <Text style={s.stopText}>{t('handover.stop')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, borderColor: '#FCD34D', backgroundColor: '#FFFBEB' },
  buttonText: { fontSize: 14, fontWeight: '700', color: colors.warning700 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 34 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  text: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  code: { fontSize: 44, fontWeight: '800', letterSpacing: 6, textAlign: 'center', color: colors.ink, marginVertical: 8 },
  small: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  waiting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  stop: { marginTop: 18, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.page, alignItems: 'center' },
  stopText: { fontSize: 15, fontWeight: '700', color: colors.ink2 },
});
