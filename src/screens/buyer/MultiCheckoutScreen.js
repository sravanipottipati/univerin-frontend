// Checkout for many shops (founder, 17 Dec 2026): one address, one bill, one online payment.
// Every rupee comes from the server (/billing/multi-quote/); the app only shows it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import * as Crypto from 'expo-crypto';

import client from '../../api/client';
import BottomSpace from '../../components/BottomSpace';
import CardHead from '../../components/CardHead';
import CustomisationLines from '../../components/CustomisationLines';
import ScreenHeader from '../../components/ScreenHeader';
import { Button, EmptyState } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../i18n';
import { colors, radius, type, lift } from '../../theme';
import { cartLines, checkLastPayment, checkSingleShopPayment, confirmPayment, requestItems, savePending, startPayment } from '../../utils/multiShop';
import DeliveryAddressCard from './checkout/DeliveryAddressCard';
import { buildRazorpayHtml } from './checkout/razorpayHtml';
import useDeliveryAddress from './checkout/useDeliveryAddress';

const rupees = (v) => `₹${Number(v).toFixed(2)}`;
const some = (v) => Number(v) > 0;
// The name goes into the payment page's script, so keep only plain characters.
const plain = (v) => String(v || '').replace(/[^\p{L}\p{M}\p{N} .]/gu, '');

export default function MultiCheckoutScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { carts, loading: cartLoading, clearShopCart } = useCart();
  const place = useDeliveryAddress();
  const [chosen, setChosen] = useState(route.params.vendorIds);
  const [offers, setOffers] = useState({});              // vendor id → '' when the buyer removed the offer
  const [notes, setNotes] = useState({});
  const [receiverPhone, setReceiverPhone] = useState('');
  const [quote, setQuote] = useState(null);              // { key, ...server answer } or { key, error }
  const [again, setAgain] = useState(0);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);         // an earlier payment is not settled
  const [razorpay, setRazorpay] = useState(null);
  const busyRef = useRef(false);
  const callbackRef = useRef(false);
  const attempt = useRef({ key: '', id: '' });

  const ids = chosen.filter((id) => cartLines(carts[id]).length > 0);
  const shopsBody = ids.map((id) => ({ vendor_id: id, items: requestItems(carts[id]), coupon_code: offers[id] ?? 'auto' }));
  const at = place.coords;
  const quoteKey = JSON.stringify([shopsBody, at, again]);
  const ready = quote?.key === quoteKey ? quote : null;

  // ── The bill ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (ids.length < 2 || !at) return undefined;
    let live = true;
    const body = { shops: shopsBody, delivery_latitude: at.lat, delivery_longitude: at.lng };
    const ask = () => client.post('/billing/multi-quote/', body);
    const timer = setTimeout(() => {
      ask().catch((e) => (e.response ? Promise.reject(e) : ask())).then((res) => {
        if (!live) return;
        if (!res.data?.enabled) setQuote({ key: quoteKey, error: t('multi.notAvailable') });
        else setQuote({ key: quoteKey, ...res.data });
      }).catch((e) => { if (live) setQuote({ key: quoteKey, error: e.response?.data?.error || t('multi.billFailed') }); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  // ── Payment ─────────────────────────────────────────────────────────────
  const paid = useCallback((result) => {
    (result.vendorIds || []).forEach((id) => clearShopCart(id));
    navigation.replace('MultiOrder', { checkoutId: result.checkout.checkout_id, fresh: true });
  }, [clearShopCart, navigation]);

  // Returns true when the buyer may pay now.
  const settle = async ({ tell = false } = {}) => {
    const last = await checkLastPayment(user?.id);
    if (last.state === 'paid') { paid(last); return false; }
    const open = last.state === 'pending' || last.state === 'unknown';
    setWaiting(open);
    if (tell) {
      Alert.alert(t(open ? 'checkout.confirmPending' : 'multi.notPaidTitle'), t(open ? 'multi.waitMsg' : 'multi.notPaidMsg'));
    }
    return !open;
  };
  useEffect(() => { settle().catch(() => {}); /* on open */ }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (work) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try { await work(); } finally { busyRef.current = false; setBusy(false); }
  };

  const pay = () => run(async () => {
    const receiver = receiverPhone.replace(/\D/g, '');
    if (!place.address.trim()) { Alert.alert(t('common.error'), t('checkout.enterAddress')); return; }
    if (receiver && !/^[6-9]\d{9}$/.test(receiver)) { Alert.alert(t('common.error'), t('checkout.receiverPhoneInvalid')); return; }
    if (!ready?.ok || !user?.id) return;
    try {
      if (!(await settle())) return;
      const single = await checkSingleShopPayment(user.id);
      if (single.state === 'paid') {
        if (single.vendorId) clearShopCart(single.vendorId);
        Alert.alert(t('multi.earlierPaidTitle'), t('multi.earlierPaidMsg', { shop: single.order?.shop_name || '' }));
        return;
      }
      if (single.state === 'wait') { Alert.alert(t('checkout.prevPaymentPending'), t('checkout.prevPaymentPendingMsg')); return; }

      const body = {
        expected_amount_paise: ready.amount_paise,
        shops: shopsBody.map((s) => ({ ...s, notes: (notes[s.vendor_id] || '').trim() })),
        delivery_address: place.address.trim(), delivery_latitude: at.lat, delivery_longitude: at.lng, receiver_phone: receiver,
      };
      // The same cart tried again uses the same payment, so it can never be paid twice.
      const key = JSON.stringify(body);
      if (attempt.current.key !== key) attempt.current = { key, id: Crypto.randomUUID() };
      const made = await startPayment({ ...body, client_request_id: attempt.current.id });
      if (made.already_paid) { paid({ checkout: made, vendorIds: ids }); return; }
      if (made.amount !== ready.amount_paise || !made.razorpay_order_id) {
        Alert.alert(t('checkout.amountUnavailable'), t('checkout.amountUnavailableMsg'));
        return;
      }
      try {
        await savePending(user.id, { razorpay_order_id: made.razorpay_order_id, vendor_ids: ids });
      } catch { Alert.alert(t('checkout.paymentUnavailable'), t('checkout.saveRecoveryNoRazorpayMsg')); return; }
      callbackRef.current = false;
      setRazorpay({ ...made, vendorIds: ids, shop_name: `${ids.length} shops`, prefill_name: plain(user.full_name), prefill_contact: plain(user.phone_number) });
    } catch (e) {
      const d = e.response?.data;
      if (d?.changed) {      // a price, an offer or a shop changed: show the new bill, the buyer decides
        setQuote({ key: quoteKey, enabled: true, ...d.quote });
        Alert.alert(t('checkout.totalChanged'), d.quote.ok ? t('multi.changedMsg', { total: Number(d.quote.total).toFixed(2) }) : t('multi.shopProblemMsg'));
      } else Alert.alert(t('common.error'), d?.error || t('checkout.orderFailed'));
    }
  });

  const closePayment = useCallback(() => {
    if (callbackRef.current) return;
    callbackRef.current = true;
    setRazorpay(null);
    run(() => settle({ tell: true }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The phone's Back button closes the payment, not the whole checkout.
  useEffect(() => {
    if (!razorpay) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closePayment(); return true; });
    return () => sub.remove();
  }, [razorpay, closePayment]);

  const onMessage = (event) => {
    let data;
    try { data = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (callbackRef.current) return;
    if (data.failed) return;      // Razorpay stays open, so the buyer can try another way to pay
    if (!data.razorpay_payment_id || data.razorpay_order_id !== razorpay.razorpay_order_id) { closePayment(); return; }
    callbackRef.current = true;
    const vendorIds = razorpay.vendorIds;
    setRazorpay(null);
    run(async () => {
      const result = await confirmPayment(user.id, data, vendorIds);
      if (result.state === 'paid') { paid(result); return; }
      setWaiting(true);
      Alert.alert(t('checkout.confirmPending'), t('multi.waitMsg'));
    });
  };

  const html = useMemo(() => (razorpay ? buildRazorpayHtml(razorpay) : ''), [razorpay]);
  if (razorpay) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title={t('checkout.pay', { amount: (razorpay.amount / 100).toFixed(2) })} onBack={closePayment} />
        <WebView source={{ html }} onMessage={onMessage} originWhitelist={['*']} javaScriptEnabled domStorageEnabled startInLoadingState
          mixedContentMode="always" allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
          userAgent="Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/91.0.4472.120 Mobile Safari/537.36"
          renderLoading={() => <View style={[StyleSheet.absoluteFill, s.center]}><ActivityIndicator size="large" color={colors.brand600} /><Text style={s.small}>{t('checkout.loadingPayment')}</Text></View>} />
      </View>
    );
  }

  // ── Screen ──────────────────────────────────────────────────────────────
  const remove = (id) => setChosen((all) => all.filter((x) => x !== id));
  const openSingle = (id) => {
    const c = carts[id];
    navigation.replace('Checkout', { cart: c.items, products: c.products, shop: c.shop, distance: null });
  };
  if (ids.length < 2) {
    return (
      <View style={s.page}>
        <ScreenHeader title={t('multi.title')} onBack={() => navigation.goBack()} />
        {busy || cartLoading ? <View style={[s.center, { flex: 1 }]}><ActivityIndicator size="large" color={colors.brand600} /></View> : (
          <EmptyState emoji="🛒" title={t(ids.length ? 'multi.oneLeft' : 'cart.empty')} subtitle={ids.length ? t('multi.oneLeftSub', { shop: carts[ids[0]].shop.shop_name }) : ''}
            action={<Button style={{ marginTop: 20 }} onPress={() => (ids.length ? openSingle(ids[0]) : navigation.goBack())}>{t(ids.length ? 'cart.continueCheckout' : 'shop.back')}</Button>} />
        )}
      </View>
    );
  }

  const parts = Object.fromEntries((ready?.shops || []).map((p) => [String(p.vendor_id).toLowerCase(), p]));
  const loadingBill = !!at && !ready;
  const canPay = !!ready?.ok && !busy && !waiting && !place.finding;
  return (
    <KeyboardAvoidingView behavior="padding" style={s.page}>
      <ScreenHeader title={t('multi.title')} subtitle={t('multi.shops', { count: ids.length })} onBack={() => navigation.goBack()} />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {waiting && (
          <View style={[s.note, s.warn]}>
            <Ionicons name="time-outline" size={20} color={colors.warning700} />
            <View style={{ flex: 1 }}>
              <Text style={[s.noteText, { color: colors.warning700 }]}>{t('multi.waitMsg')}</Text>
              <Button variant="secondary" style={{ marginTop: 10 }} loading={busy} onPress={() => run(() => settle({ tell: true }))}>{t('multi.checkAgain')}</Button>
            </View>
          </View>
        )}
        <View style={s.note}>
          <Ionicons name="bicycle-outline" size={20} color={colors.brand700} />
          <Text style={s.noteText}>{t('multi.separate')}</Text>
        </View>

        <DeliveryAddressCard navigation={navigation} addresses={place.addresses} selectedAddr={place.selectedAddr} address={place.address}
          locatingCurrent={place.locatingCurrent} onPickAddress={place.pickSaved} onUseCurrentLocation={place.useCurrent} onChangeAddress={place.type}
          receiverPhone={receiverPhone} onChangeReceiverPhone={(v) => setReceiverPhone(v.replace(/\D/g, '').slice(0, 10))} />
        {!at && !place.finding && !place.locatingCurrent && <Text style={s.hint}>{t(place.address.trim() ? 'multi.pickOnMap' : 'multi.addressFirst')}</Text>}

        {ids.map((id) => (
          <ShopCard key={id} t={t} cart={carts[id]} part={parts[id.toLowerCase()]} loading={loadingBill} removed={offers[id] === ''}
            onOffer={(on) => setOffers((o) => ({ ...o, [id]: on ? 'auto' : '' }))} onRemove={() => remove(id)}
            note={notes[id] || ''} onNote={(v) => setNotes((n) => ({ ...n, [id]: v }))} />
        ))}

        <View style={s.card}>
          <CardHead icon="document-text-outline" title={t('multi.payment')} />
          {ready?.ok ? (
            <>
              {ready.shops.map((p) => <Row key={p.vendor_id} label={p.shop_name} value={rupees(p.shop_total)} />)}
              <Row label={`${t('checkout.platformFeeV2')} (${t('multi.once')})`} value={rupees(ready.platform_fee)} />
              <Row label={t('checkout.platformGst')} value={rupees(ready.platform_gst)} />
              <View style={s.total}><Text style={s.totalLabel}>{t('checkout.totalAmount')}</Text><Text style={s.totalValue}>{rupees(ready.total)}</Text></View>
              <Text style={s.small}>{t('multi.refundNote')}</Text>
            </>
          ) : ready?.error ? (
            <View>
              <Text style={s.problemText}>{ready.error}</Text>
              <Button variant="secondary" style={{ marginTop: 10 }} onPress={() => setAgain((n) => n + 1)}>{t('multi.tryAgain')}</Button>
            </View>
          ) : ready ? <Text style={s.problemText}>{t('multi.shopProblemMsg')}</Text>
            : loadingBill ? <ActivityIndicator color={colors.brand600} /> : <Text style={s.small}>{t('multi.billAfterAddress')}</Text>}
        </View>
      </ScrollView>

      <View style={s.footer}>
        <Button onPress={pay} disabled={!canPay} loading={busy || (loadingBill && !waiting)} icon={<Ionicons name="card-outline" size={20} color="#fff" />}>
          {ready?.ok ? t('checkout.payBtn', { amount: Number(ready.total).toFixed(2) }) : t('multi.payOnline')}
        </Button>
        <BottomSpace have={12} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({ label, sub, value, tone }) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}><Text style={s.rowLabel}>{label}</Text>{!!sub && <Text style={s.small}>{sub}</Text>}</View>
      <Text style={[s.rowValue, tone === 'good' && { color: colors.success700, fontWeight: '700' }]}>{value}</Text>
    </View>
  );
}

// One shop: its items, its own bill, its offer and a note that only this shop sees.
function ShopCard({ t, cart, part, loading, removed, onOffer, onRemove, note, onNote }) {
  const b = part?.bill;
  const lines = cartLines(cart);
  const gst = (label, rate) => (rate ? `${label} (${rate}%)` : label);
  return (
    <View style={[s.card, part?.error && s.cardBad]}>
      <CardHead icon="storefront-outline" title={cart.shop.shop_name} subtitle={b ? t('checkout.kmAway', { km: Number(b.distance_km) }) : undefined}
        right={<TouchableOpacity style={s.x} onPress={onRemove} accessibilityRole="button" accessibilityLabel={t('multi.removeShop')}><Ionicons name="close" size={20} color={colors.muted} /></TouchableOpacity>} />
      {lines.map((p) => (
        <View key={p.id} style={s.item}>
          <Text style={s.qty}>{p.qty} ×</Text>
          <View style={{ flex: 1 }}><Text style={s.itemName}>{p.name}</Text><CustomisationLines lines={p.customisation} /></View>
        </View>
      ))}
      {!!part?.error && (
        <View style={s.problem}>
          <Text style={s.problemText}>{part.error}</Text>
          <Button variant="dangerOutline" style={{ marginTop: 10 }} onPress={onRemove}>{t('multi.removeShop')}</Button>
        </View>
      )}
      {b ? (
        <View style={s.bill}>
          <Row label={t('checkout.itemsTotal')} value={rupees(b.food_value)} />
          {some(b.restaurant_discount) && <Row label={t('checkout.discount')} value={`−${rupees(b.restaurant_discount)}`} tone="good" />}
          <Row label={gst(t('checkout.foodGst'), b.gst_rates?.food)} value={rupees(b.restaurant_gst)} />
          <Row label={t('checkout.deliveryFeeV2')} value={b.free_delivery ? t('checkout.free') : rupees(b.customer_delivery_fee)} tone={b.free_delivery ? 'good' : undefined} />
          {some(b.delivery_gst) && <Row label={gst(t('checkout.deliveryGst'), b.gst_rates?.delivery)} value={rupees(b.delivery_gst)} />}
          {some(b.univerin_discount) && <Row label={t('checkout.univerinOffer')} value={`−${rupees(b.univerin_discount)}`} tone="good" />}
          <View style={s.shopTotal}><Text style={s.totalLabel}>{t('multi.shopTotal')}</Text><Text style={s.totalLabel}>{rupees(part.shop_total)}</Text></View>
          {b.coupon ? (
            <View style={s.offer}>
              <Ionicons name="pricetag-outline" size={16} color={colors.success700} />
              <Text style={s.offerText}>{b.coupon.headline}</Text>
              <TouchableOpacity style={s.link} onPress={() => onOffer(false)}><Text style={s.linkText}>{t('checkout.removeCoupon')}</Text></TouchableOpacity>
            </View>
          ) : removed && <TouchableOpacity style={s.link} onPress={() => onOffer(true)}><Text style={s.linkText}>{t('multi.useOffer')}</Text></TouchableOpacity>}
          {!!part.coupon_error && <Text style={s.problemText}>{part.coupon_error}</Text>}
        </View>
      ) : loading && <ActivityIndicator style={{ marginTop: 12 }} color={colors.brand600} />}
      <TextInput style={s.input} placeholder={t('multi.notePlaceholder')} placeholderTextColor={colors.muted} value={note} onChangeText={onNote} maxLength={300} multiline />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.page },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, marginHorizontal: 16, marginTop: 12, padding: 14 },
  cardBad: { borderColor: '#FCA5A5' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.brand50 },
  warn: { backgroundColor: colors.warning50 },
  noteText: { ...type.small, color: colors.brand700, flex: 1 },
  hint: { ...type.small, color: colors.danger600, marginHorizontal: 20, marginTop: 8 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  qty: { ...type.bodyBold, color: colors.ink, minWidth: 28 },
  itemName: { ...type.body, color: colors.ink },
  problem: { backgroundColor: colors.danger50, borderRadius: radius.md, padding: 12, marginTop: 6 },
  problemText: { ...type.small, color: colors.danger600, fontWeight: '600' },
  bill: { marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  rowLabel: { ...type.small, color: colors.ink2 },
  rowValue: { ...type.small, color: colors.ink, fontWeight: '600' },
  shopTotal: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.brand50, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, marginVertical: 8 },
  totalLabel: { ...type.bodyBold, color: colors.ink },
  totalValue: { ...type.heading, color: colors.brand700 },
  small: { ...type.small, color: colors.muted },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingLeft: 10, backgroundColor: colors.success50, borderRadius: radius.sm },
  offerText: { ...type.small, color: colors.success700, fontWeight: '600', flex: 1 },
  link: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  linkText: { ...type.small, color: colors.brand700, fontWeight: '700' },
  input: { ...type.body, color: colors.ink, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, marginTop: 12, minHeight: 44 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
});
