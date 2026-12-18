// One order, everything the kitchen needs without opening it (founder, 15 Dec 2026).
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Linking, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';
import { StatusBadge } from './ui';
import { PrepChips, ReadyIn, FindingPartner } from './PrepTime';
import { comboOf, comboLine } from '../utils/combo';
import { customisationRows } from '../utils/customisation';
import { announce, canSpeak } from '../utils/announceOrders';
import { printOrderTicket, printState } from '../utils/printOrder';
import { directPrint, printerErrorKey } from '../utils/printer';
import PickupQR from './PickupQR';
import { money, sellerShare, acceptTimer, minutesAgo, orderLabel } from '../screens/vendor/sellerShared';

function IconBtn({ icon, label, onPress, busy, color = colors.ink }) {
  return (
    <TouchableOpacity style={s.icon} onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label}>
      {busy ? <ActivityIndicator size="small" color={colors.brand700} /> : <Ionicons name={icon} size={19} color={color} />}
    </TouchableOpacity>
  );
}

// The server keeps the English reason; the seller sees it in their language.
const REASONS = [
  ['Item out of stock', 'card.reason.stock'],
  ['Kitchen is too busy', 'card.reason.busy'],
  ['Shop is closed', 'card.reason.closed'],
  ['Cannot deliver to this area', 'card.reason.area'],
];

function RejectSheet({ visible, onClose, onPick }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} accessibilityLabel={t('vorder.cancel')} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={s.sheetTitle}>{t('vorder.reject_order')}</Text>
        <Text style={s.sheetSub}>{t('card.rejectHint')}</Text>
        {REASONS.map(([reason, key]) => (
          <TouchableOpacity key={key} style={s.reason} onPress={() => onPick(reason)}>
            <Text style={s.reasonText}>{t(key)}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={s.keep} onPress={onClose}><Text style={s.keepText}>{t('card.keepOrder')}</Text></TouchableOpacity>
      </View>
    </Modal>
  );
}

export default function SellerOrderCard({ order: o, now, actions, onChanged }) {
  const { t, lang } = useLanguage();
  const navigation = useNavigation();
  const [rejecting, setRejecting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const busy = actions.busyId === o.id;
  const online = o.payment_mode === 'online';
  const isNew = o.status === 'placed';
  const inKitchen = o.status === 'accepted' || o.status === 'preparing';
  const hasPartner = !!o.delivery_partner;
  const items = o.items || [];
  const count = items.reduce((n, i) => n + (Number(i.quantity) || 0), 0);
  const timer = isNew ? acceptTimer(o, now, t) : null;
  const hot = timer && (timer.late || timer.urgent);

  const open = () => navigation.navigate('VendorOrderDetail', { orderId: o.id });

  const runPrint = async () => {
    setPrinting(true);
    try { await printOrderTicket(o); } catch (e) {
      Alert.alert(t('vorder.error'), t(directPrint && e?.code ? printerErrorKey(e) : 'vorder.printFailed'), [
        ...(directPrint ? [{ text: t('prn.title'), onPress: () => navigation.navigate('VendorPrinter') }] : []),
        { text: t('prn.ok') },
      ]);
    } finally { setPrinting(false); }
  };
  const print = async () => {
    const before = await printState(o.id);
    if (!before) { runPrint(); return; }
    Alert.alert(t('prn.reprint'), t(before === 'unsure' ? 'prn.reprintUnsure' : 'prn.reprintAsk'), [
      { text: t('prn.cancel'), style: 'cancel' },
      { text: t('prn.reprint'), onPress: runPrint },
    ]);
  };
  const call = (phone) => Linking.openURL(`tel:${phone}`)
    .catch(() => Alert.alert(t('vorder.error'), t('vorder.could_not_open_phone')));

  return (
    <View style={[s.card, hot && s.cardHot]}>
      {timer ? (
        <View style={[s.timer, { backgroundColor: hot ? colors.danger50 : colors.brand50 }]}>
          <Ionicons name="timer-outline" size={16} color={hot ? colors.danger600 : colors.brand700} />
          <Text style={[s.timerText, { color: hot ? colors.danger600 : colors.brand700 }]}>
            {timer.late ? t('vorders.lateAccept') : t('vorders.acceptWithin', { time: timer.text })}
          </Text>
        </View>
      ) : <View style={s.badge}><StatusBadge status={o.status} label={t(`vorder.status.${o.status}`)} /></View>}

      <View style={s.row}>
        <TouchableOpacity style={s.flex} onPress={open} accessibilityRole="button" accessibilityLabel={t('card.open')}>
          <Text style={s.number} numberOfLines={1}>{orderLabel(o)}</Text>
          <Text style={s.meta} numberOfLines={1}>{[o.buyer_name, minutesAgo(o, now, t)].filter(Boolean).join('  ·  ')}</Text>
        </TouchableOpacity>
        <IconBtn icon="print-outline" label={t('vorder.print')} onPress={print} busy={printing} />
        {canSpeak() && <IconBtn icon="volume-high-outline" label={t('card.listen')} onPress={() => announce([o], lang)} />}
        {!!o.buyer_phone && (isNew || inKitchen) && (
          <IconBtn icon="call-outline" label={t('vorder.callCustomer')} onPress={() => call(o.buyer_phone)} color={colors.success700} />
        )}
      </View>

      <TouchableOpacity activeOpacity={0.85} onPress={open} style={s.items}>
        {items.map((i, idx) => (
          <View key={i.id || idx} style={s.item}>
            <Text style={s.qty}>{i.quantity} ×</Text>
            <View style={s.flex}>
              <Text style={s.itemName}>{i.product_name || i.name}</Text>
              {comboOf(i).map((c, n) => <Text key={`c${n}`} style={s.extra}>{comboLine(c)}</Text>)}
              {customisationRows(i.customisation).map((r) => <Text key={r} style={[s.extra, s.custom]}>{r}</Text>)}
            </View>
          </View>
        ))}
      </TouchableOpacity>

      {!!o.instructions && (
        <View style={s.note}>
          <Ionicons name="chatbox-ellipses-outline" size={15} color={colors.warning700} />
          <Text style={s.noteText}>{o.instructions}</Text>
        </View>
      )}

      <View style={[s.row, s.total]}>
        <Text style={s.totalLabel}>{t('card.total', { n: count })}</Text>
        <Text style={[s.pay, { color: online ? colors.success700 : colors.warning700 }]}>
          {online ? t('vhome.paidOnline') : t('vhome.cashOnDelivery')}
        </Text>
        <Text style={s.amount}>{money(o.subtotal)}</Text>
      </View>

      {o.status === 'delivered' && <Text style={s.earned}>{t('vorders.youEarned', { amount: money(sellerShare(o)) })}</Text>}

      {inKitchen && !!o.pickup_qr && (
        <TouchableOpacity style={s.qrBtn} onPress={() => setShowQr(true)} accessibilityRole="button">
          <Ionicons name="qr-code-outline" size={18} color={colors.brand700} />
          <Text style={s.qrText}>{t('pick.show')}</Text>
        </TouchableOpacity>
      )}
      {showQr && <PickupQR order={o} visible onClose={() => setShowQr(false)} />}
      {inKitchen && <ReadyIn order={o} now={now} onChanged={onChanged} />}
      {inKitchen && !hasPartner && <FindingPartner />}
      {hasPartner && (inKitchen || o.status === 'dispatched') && (
        <View style={s.partner}>
          <Ionicons name="bicycle-outline" size={18} color={colors.brand700} />
          <Text style={s.partnerText}>
            {t(o.status === 'dispatched' ? 'card.partnerOut' : 'card.partnerComing', { name: o.partner_name || t('vorder.delivery_partner') })}
          </Text>
          {!!o.partner_phone && <IconBtn icon="call" label={t('card.callPartner')} onPress={() => call(o.partner_phone)} color={colors.success700} />}
        </View>
      )}

      {isNew && (
        <>
          <PrepChips value={actions.prepFor(o)} onChange={(m) => actions.choosePrep(o, m)} />
          <View style={s.actions}>
            <TouchableOpacity style={s.reject} disabled={busy} onPress={() => setRejecting(true)}>
              <Text style={s.rejectText}>{t('vhome.reject')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.accept} disabled={busy} onPress={() => actions.accept(o)}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.acceptText}>{t('vhome.accept')}</Text>}
            </TouchableOpacity>
          </View>
          <RejectSheet visible={rejecting} onClose={() => setRejecting(false)}
            onPick={(reason) => { setRejecting(false); actions.reject(o, reason); }} />
        </>
      )}
      {o.status === 'accepted' && (
        <TouchableOpacity style={s.start} disabled={busy} onPress={() => actions.start(o)}>
          {busy ? <ActivityIndicator color={colors.brand700} /> : <Text style={s.startText}>{t('vhome.startPreparing')}</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  cardHot: { borderColor: '#FCA5A5' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 10 },
  timerText: { fontSize: 13, fontWeight: '700' },
  badge: { flexDirection: 'row', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  number: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  items: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line, gap: 8 },
  item: { flexDirection: 'row', gap: 8 },
  qty: { fontSize: 15, lineHeight: 21, fontWeight: '800', color: colors.ink, minWidth: 28 },
  itemName: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.ink },
  extra: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  custom: { color: colors.warning700 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 10, backgroundColor: colors.warning50, borderRadius: radius.sm, padding: 8 },
  noteText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '600', color: colors.warning700 },
  total: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  totalLabel: { flex: 1, fontSize: 13, color: colors.muted },
  pay: { fontSize: 13, fontWeight: '700' },
  amount: { fontSize: 17, fontWeight: '800', color: colors.ink },
  earned: { fontSize: 13, fontWeight: '700', color: colors.success700, marginTop: 6, textAlign: 'right' },
  qrBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginTop: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line },
  qrText: { fontSize: 14, fontWeight: '600', color: colors.brand700 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingLeft: 10, minHeight: 44, borderRadius: radius.sm, backgroundColor: colors.brand50 },
  partnerText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.brand700 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  reject: { flex: 1, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  rejectText: { fontSize: 15, fontWeight: '600', color: colors.danger600 },
  accept: { flex: 2, height: 48, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  start: { marginTop: 12, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand600, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  startText: { fontSize: 15, fontWeight: '700', color: colors.brand700 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, padding: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sheetSub: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: 8 },
  reason: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderTopWidth: 1, borderTopColor: colors.line },
  reasonText: { flex: 1, fontSize: 15, color: colors.ink },
  keep: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  keepText: { fontSize: 15, fontWeight: '600', color: colors.ink2 },
});
