// Print and "read aloud" buttons for one order. The same on every seller screen.
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import Alert from './AppAlert';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { useLanguage } from '../i18n';
import { colors } from '../theme';
import { announce, canSpeak } from '../utils/announceOrders';
import { printOrderTicket, printState } from '../utils/printOrder';
import { directPrint, printerErrorKey } from '../utils/printer';

export function IconBtn({ icon, label, onPress, busy, color = colors.ink }) {
  return (
    <TouchableOpacity style={s.icon} onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label}>
      {busy ? <ActivityIndicator size="small" color={colors.brand700} /> : <Ionicons name={icon} size={19} color={color} />}
    </TouchableOpacity>
  );
}

export default function OrderTools({ order }) {
  const { t, lang } = useLanguage();
  const navigation = useNavigation();
  const [printing, setPrinting] = useState(false);

  const runPrint = async () => {
    setPrinting(true);
    try { await printOrderTicket(order); } catch (e) {
      Alert.alert(t('vorder.error'), t(directPrint && e?.code ? printerErrorKey(e) : 'vorder.printFailed'), [
        ...(directPrint ? [{ text: t('prn.title'), onPress: () => navigation.navigate('VendorPrinter') }] : []),
        { text: t('prn.ok') },
      ]);
    } finally { setPrinting(false); }
  };
  const print = async () => {
    const before = await printState(order.id);
    if (!before) { runPrint(); return; }
    Alert.alert(t('prn.reprint'), t(before === 'unsure' ? 'prn.reprintUnsure' : 'prn.reprintAsk'), [
      { text: t('prn.cancel'), style: 'cancel' },
      { text: t('prn.reprint'), onPress: runPrint },
    ]);
  };

  return (
    <>
      <IconBtn icon="print-outline" label={t('vorder.print')} onPress={print} busy={printing} />
      {canSpeak() && <IconBtn icon="volume-high-outline" label={t('card.listen')} onPress={() => announce([order], lang)} />}
    </>
  );
}

const s = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
});
