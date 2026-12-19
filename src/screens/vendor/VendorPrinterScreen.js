// Printer settings: find, pair, save and test a Bluetooth receipt printer (founder, 15 Dec 2026).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView, Switch, ActivityIndicator, Linking } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import { Button, Badge } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import {
  checkPrinter, directPrint, findPrinters, getPrinter, pairPrinter, printerErrorKey, printLines, savePrinter,
} from '../../utils/printer';
import { testLines } from '../../utils/receipt';
import BottomSpace from '../../components/BottomSpace';

const TONE = { connected: 'success', disconnected: 'danger', checking: 'brand', none: 'warning' };

export default function VendorPrinterScreen({ navigation }) {
  const { t } = useLanguage();
  const [printer, setPrinter] = useState(null);
  const [state, setState] = useState('none');   // none | checking | connected | disconnected
  const [problem, setProblem] = useState(null);
  const [devices, setDevices] = useState(null);  // null = not searched yet
  const [busy, setBusy] = useState(null);        // 'scan' | 'test' | a device address
  const open = useRef(true);
  useEffect(() => () => { open.current = false; }, []);

  const showError = useCallback((e) => {
    const buttons = [{ text: t('prn.ok') }];
    if (e?.code === 'E_BT_OFF') {
      buttons.push({ text: t('prn.openBluetooth'), onPress: () => Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => {}) });
    }
    if (e?.code === 'E_PERMISSION') buttons.push({ text: t('prn.openSettings'), onPress: () => Linking.openSettings() });
    Alert.alert(t('prn.title'), t(printerErrorKey(e)), buttons);
  }, [t]);

  const check = useCallback(async (p) => {
    setState('checking'); setProblem(null);
    try {
      await checkPrinter(p.address);
      if (open.current) setState('connected');
    } catch (e) {
      if (open.current) { setState('disconnected'); setProblem(printerErrorKey(e)); }
    }
  }, []);

  useEffect(() => {
    if (!directPrint) return;
    getPrinter().then((p) => { if (p && open.current) { setPrinter(p); check(p); } });
  }, [check]);

  const search = async () => {
    setBusy('scan');
    try {
      const list = await findPrinters();
      if (open.current) setDevices(list);
    } catch (e) { if (open.current) showError(e); } finally { if (open.current) setBusy(null); }
  };

  const choose = async (d) => {
    setBusy(d.address);
    try {
      await pairPrinter(d.address);
      const p = { name: d.name || d.address, address: d.address, cut: false };
      await savePrinter(p);
      if (!open.current) return;
      setPrinter(p); setDevices(null);
      await check(p);
    } catch (e) { if (open.current) showError(e); } finally { if (open.current) setBusy(null); }
  };

  const test = async () => {
    setBusy('test');
    try {
      await printLines(testLines(printer.name));
      if (!open.current) return;
      setState('connected'); setProblem(null);
      Alert.alert(t('prn.title'), t('prn.testSent'));
    } catch (e) {
      if (!open.current) return;
      setState('disconnected'); setProblem(printerErrorKey(e));
      showError(e);
    } finally { if (open.current) setBusy(null); }
  };

  const setCut = async (cut) => {
    const p = { ...printer, cut };
    setPrinter(p);
    await savePrinter(p);
  };

  const forget = () => Alert.alert(t('prn.remove'), t('prn.removeAsk'), [
    { text: t('prn.cancel'), style: 'cancel' },
    { text: t('prn.remove'), style: 'destructive', onPress: async () => { await savePrinter(null); setPrinter(null); setState('none'); setProblem(null); } },
  ]);

  const working = busy !== null || state === 'checking';

  return (
    <View style={s.page}>
      <ScreenHeader title={t('prn.title')} onBack={() => navigation.goBack()} />
      {!directPrint ? <Text style={s.empty}>{t('prn.updateApp')}</Text> : (
        <ScrollView contentContainerStyle={s.body}>
          <View style={s.card}>
            <View style={s.line}>
              <Ionicons name="print-outline" size={24} color={colors.brand700} />
              <Text style={s.name} numberOfLines={1}>{printer ? printer.name : t('prn.noPrinter')}</Text>
              <Badge label={t(`prn.state.${state}`)} tone={TONE[state]} />
            </View>
            {problem ? <Text style={s.problem}>{t(problem)}</Text> : null}
            {printer ? (
              <>
                <Button onPress={test} loading={busy === 'test'} disabled={working} style={s.gap}>{t('prn.test')}</Button>
                <Button variant="secondary" onPress={() => check(printer)} disabled={working} style={s.gapSmall}>{t('prn.checkAgain')}</Button>
                <View style={[s.line, s.gap]}>
                  <View style={s.flex}>
                    <Text style={s.label}>{t('prn.cut')}</Text>
                    <Text style={s.hint}>{t('prn.cutHint')}</Text>
                  </View>
                  <Switch value={!!printer.cut} onValueChange={setCut}
                    trackColor={{ false: colors.lineStrong, true: colors.brand600 }} thumbColor="#fff" />
                </View>
                <TouchableOpacity onPress={forget} disabled={working} style={s.remove}>
                  <Text style={s.removeText}>{t('prn.remove')}</Text>
                </TouchableOpacity>
              </>
            ) : <Text style={s.hint}>{t('prn.howTo')}</Text>}
          </View>

          <Button variant={printer ? 'tonal' : 'primary'} onPress={search} disabled={working} loading={busy === 'scan'} style={s.gap}>
            {printer ? t('prn.change') : t('prn.find')}
          </Button>
          {busy === 'scan' && <Text style={[s.hint, s.center]}>{t('prn.searching')}</Text>}

          {devices && busy !== 'scan' && (
            <View style={[s.card, s.gap]}>
              <Text style={s.label}>{devices.length ? t('prn.choose') : t('prn.noneFound')}</Text>
              {devices.map((d) => (
                <TouchableOpacity key={d.address} style={s.device} disabled={working} onPress={() => choose(d)}>
                  <Ionicons name={d.printer ? 'print-outline' : 'bluetooth-outline'} size={20} color={colors.ink2} />
                  <View style={s.flex}>
                    <Text style={s.deviceName} numberOfLines={1}>{d.name || d.address}</Text>
                    <Text style={s.hint}>{d.paired ? t('prn.paired') : t('prn.notPaired')}</Text>
                  </View>
                  {busy === d.address ? <ActivityIndicator color={colors.brand600} />
                    : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
                </TouchableOpacity>
              ))}
            </View>
          )}
          <BottomSpace have={40} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page:   { flex: 1, backgroundColor: colors.page },
  body:   { padding: 16, paddingBottom: 40 },
  card:   { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 16 },
  line:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex:   { flex: 1 },
  gap:    { marginTop: 16 },
  gapSmall: { marginTop: 8 },
  center: { textAlign: 'center' },
  name:   { flex: 1, fontSize: 17, fontWeight: '700', color: colors.ink },
  label:  { fontSize: 15, fontWeight: '600', color: colors.ink },
  hint:   { fontSize: 13, color: colors.muted, marginTop: 4 },
  problem: { fontSize: 13, color: colors.danger600, marginTop: 8 },
  empty:  { fontSize: 15, color: colors.ink2, padding: 24, textAlign: 'center' },
  device: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 8, paddingTop: 8 },
  deviceName: { fontSize: 15, color: colors.ink },
  remove: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 8 },
  removeText: { fontSize: 14, fontWeight: '600', color: colors.danger600 },
});
