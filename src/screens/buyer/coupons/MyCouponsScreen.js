// My Coupons: ready, used and expired coupons; show the QR + code at the restaurant.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { radius } from '../../../theme';
import ScreenHeader from '../../../components/ScreenHeader';
import QRCode from '../../../components/QRCode';
import BottomSpace from '../../../components/BottomSpace';

export default function MyCouponsScreen({ navigation }) {
  const { t } = useLanguage();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => client.get('/offers/mine/').then((r) => setItems(r.data.coupons || [])).catch(() => setItems([])), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={s.container}>
      <ScreenHeader title={t('coupons.mine')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!items ? <ActivityIndicator style={{ marginTop: 40 }} color="#1669ef" /> : items.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="ticket-outline" size={40} color="#9CA3AF" />
            <Text style={s.emptyTitle}>{t('coupons.emptyTitle')}</Text>
            <Text style={s.emptySub}>{t('coupons.emptySub')}</Text>
          </View>
        ) : items.map((it) => {
          const c = it.coupon;
          const ready = it.state === 'ready';
          return (
            <TouchableOpacity key={it.id} style={[s.card, !ready && { opacity: 0.6 }]} onPress={() => ready && setOpen(it)} disabled={!ready}>
              <View style={{ flex: 1 }}>
                <Text style={s.shop}>{c.shop_name}</Text>
                <Text style={s.head}>{c.headline}</Text>
                <Text style={s.sub}>{c.name} · {c.lifetime ? t('coupons.noEnd') : t('coupons.till', { date: new Date(c.ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) })}</Text>
              </View>
              {ready ? (
                <View style={s.qrBtn}><Ionicons name="qr-code" size={22} color="#1669ef" /><Text style={s.qrText}>{t('coupons.show')}</Text></View>
              ) : (
                <Text style={s.state}>{t(`coupons.state.${it.state}`)}</Text>
              )}
            </TouchableOpacity>
          );
        })}
        <BottomSpace have={40} />
      </ScrollView>
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <View style={s.back}>
          <View style={s.sheet}>
            {open && <>
              <Text style={s.mShop}>{open.coupon.shop_name}</Text>
              <Text style={s.mHead}>{open.coupon.headline}</Text>
              <View style={{ alignItems: 'center', marginVertical: 16 }}><QRCode value={open.qr} size={230} /></View>
              <Text style={s.codeLabel}>{t('coupons.orCode')}</Text>
              <Text style={s.code}>{open.code.replace(/(.{4})/, '$1 ')}</Text>
              {!open.valid_now && <Text style={s.warn}>{t('coupons.notNow')}</Text>}
              <Text style={s.howTo}>{t('coupons.howTo')}</Text>
              {open.coupon.terms ? <Text style={s.terms}>{open.coupon.terms}</Text> : null}
              <TouchableOpacity style={s.close} onPress={() => setOpen(null)}><Text style={s.closeText}>{t('coupons.close')}</Text></TouchableOpacity>
            </>}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 10 },
  shop: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  head: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 2 },
  sub: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  qrBtn: { alignItems: 'center', gap: 2 },
  qrText: { fontSize: 11, color: '#1669ef', fontWeight: '700' },
  state: { fontSize: 12, fontWeight: '700', color: '#6B7280' },
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 20 },
  mShop: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  mHead: { fontSize: 18, fontWeight: '800', color: '#111827', textAlign: 'center', marginTop: 4 },
  codeLabel: { fontSize: 12, color: '#6B7280', textAlign: 'center' },
  code: { fontSize: 26, fontWeight: '800', letterSpacing: 4, textAlign: 'center', color: '#111827', marginTop: 4 },
  warn: { fontSize: 12, color: '#B45309', textAlign: 'center', marginTop: 8 },
  howTo: { fontSize: 12, color: '#4B5563', textAlign: 'center', marginTop: 10 },
  terms: { fontSize: 11, color: '#6B7280', marginTop: 10 },
  close: { marginTop: 16, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: '#F3F4F6' },
  closeText: { fontWeight: '700', color: '#111827' },
});
