import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, RefreshControl, Modal, KeyboardAvoidingView, Platform, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import client from '../../api/client';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../i18n';
import { colors, radius, lift, sunset } from '../../theme';
import { Button } from '../../components/ui';
import SellerTabs from '../../components/SellerTabs';
import { money, sellerShare, orderLabel } from './sellerShared';
import { READABLE } from '../../components/wide';
import useTablet from '../../hooks/useTablet';
import BottomSpace from '../../components/BottomSpace';
import { openStatement } from '../../utils/statement';

// Earnings (redesign, 13 Dec 2026): same look as Dashboard, Orders and Menu.
const PERIODS = [
  { key: 'today', days: 0, label: 'vwallet.pToday' },
  { key: 'week', days: 7, label: 'vwallet.pWeek' },
  { key: 'month', days: 30, label: 'vwallet.pMonth' },
];
export default function VendorWalletScreen({ navigation }) {
  const { railPad } = useTablet();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState('today');
  const [wallet, setWallet]         = useState(null);
  const [transactions, setTrans]    = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shop, setShop]               = useState(null);
  const [orders, setOrders]           = useState([]);
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankName, setBankName]           = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankConfirmNumber, setBankConfirmNumber] = useState('');
  const [bankIFSC, setBankIFSC]           = useState('');
  const [savingBank, setSavingBank]       = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const downloadTDS = async () => {
    try {
      setDownloading(true);
      const token = `Bearer ${await AsyncStorage.getItem('access_token')}`;
      const url = `${client.defaults.baseURL}/invoices/tcs/`;
      const fileUri = FileSystem.documentDirectory + `univerin_tcs_Q${Math.ceil(selectedMonth/3)}_${selectedYear}.pdf`;
      const downloadRes = await FileSystem.downloadAsync(url, fileUri, {
        headers: { Authorization: token }
      });
      // Check if response is error (small file = error JSON)
      const fileInfo = await FileSystem.getInfoAsync(downloadRes.uri);
      if (fileInfo.size < 1000) {
        Alert.alert(t('vwallet.not_available'), t('vwallet.tcs_certificate_is_only_available'));
        return;
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'TCS Certificate',
        });
      }
    } catch (e) {
      console.log('TCS download error:', e.message);
      Alert.alert(t('vwallet.error'), t('vwallet.download_failed_please_try_again'));
    } finally {
      setDownloading(false);
    }
  };

  const downloadSettlementPDF = async () => {
    try {
      setDownloading(true);
      const token = `Bearer ${await AsyncStorage.getItem('access_token')}`;
      const url = `${client.defaults.baseURL}/invoices/settlement/`;
      const fileUri = FileSystem.documentDirectory + `univerin_settlement_${selectedMonth}_${selectedYear}.pdf`;
      const downloadRes = await FileSystem.downloadAsync(url, fileUri, {
        headers: { Authorization: token }
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Settlement Statement',
        });
      }
    } catch (e) {
      console.log('Settlement PDF error:', e.message);
      Alert.alert(t('vwallet.error'), t('vwallet.download_failed_please_try_again'));
    } finally {
      setDownloading(false);
    }
  };

  const downloadExcel = async () => {
    try {
      setDownloading(true);
      const token = `Bearer ${await AsyncStorage.getItem('access_token')}`;
      const month = selectedMonth;
      const year = selectedYear;
      const url = `${client.defaults.baseURL}/invoices/export/seller/?month=${month}&year=${year}`;
      const fileUri = FileSystem.documentDirectory + `univerin_earnings_${month}_${year}.xlsx`;
      const downloadRes = await FileSystem.downloadAsync(url, fileUri, {
        headers: { Authorization: token }
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri, {
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          dialogTitle: 'Save Earnings Report',
        });
      }
    } catch (e) {
      console.log('Download error:', e.message);
      alert(t('vwallet.download_failed_please_try_again'));
    } finally {
      setDownloading(false);
    }
  };

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const fetchData = async () => {
    try {
      // Founder, 1 Jan 2027: each part loads on its own. Before, one slow or failed call (weak
      // internet) left the whole screen empty and wrongly said "Bank details missing".
      const [w, tr, sh, or] = await Promise.allSettled([
        client.get('/wallet/summary/'),
        client.get('/wallet/transactions/'),
        client.get('/vendors/myshop/'),
        client.get('/orders/vendor/'),
      ]);
      if (w.status === 'fulfilled') setWallet(w.value.data);
      if (tr.status === 'fulfilled') {
        const data = Array.isArray(tr.value.data) ? tr.value.data : tr.value.data.transactions || [];
        setTrans(data);
      }
      if (or.status === 'fulfilled') {
        const ordersData = Array.isArray(or.value.data) ? or.value.data : or.value.data.orders || [];
        setOrders(ordersData);
      }
      if (sh.status !== 'fulfilled') return;      // keep what is on screen; pull down to try again
      const shopData = sh.value.data;
      setShop(shopData);
      setBankName(shopData.bank_name || '');
      setBankAccountName(shopData.bank_account_name || '');
      setBankAccountNumber(shopData.bank_account_number || '');
      setBankConfirmNumber(shopData.bank_account_number || '');
      setBankIFSC(shopData.bank_ifsc_code || '');
    } catch (e) {
      console.log('Error:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const hasBankDetails = !shop || (shop.bank_account_number && shop.bank_ifsc_code);   // unknown until the shop loads

  const saveBankDetails = async () => {
    if (!bankAccountName.trim()) { Alert.alert(t('vwallet.error'), t('vwallet.please_enter_account_holder_name')); return; }
    if (!bankAccountNumber.trim()) { Alert.alert(t('vwallet.error'), t('vwallet.please_enter_account_number')); return; }
    if (bankAccountNumber !== bankConfirmNumber) { Alert.alert(t('vwallet.error'), t('vwallet.account_numbers_do_not_match')); return; }
    if (!bankIFSC.trim()) { Alert.alert(t('vwallet.error'), t('vwallet.please_enter_ifsc_code')); return; }
    setSavingBank(true);
    try {
      await client.patch('/vendors/myshop/', {
        bank_account_name:   bankAccountName,
        bank_account_number: bankAccountNumber,
        bank_ifsc_code:      bankIFSC.toUpperCase(),
        bank_name:           bankName,
      });
      setShowBankModal(false);
      fetchData();
      Alert.alert(t('vwallet.success'), t('vwallet.bank_details_saved_successfully'));
    } catch (e) {
      Alert.alert(t('vwallet.error'), t('vwallet.could_not_save_bank_details'));
    } finally {
      setSavingBank(false);
    }
  };

  const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  // Every amount comes from the server, worked out exactly like the settlement that is paid.
  const now = wallet?.periods?.[period] || {};
  const delivered = orders.filter((o) => o.status === 'delivered')
    .sort((a, b) => new Date(b.delivered_at || b.created_at) - new Date(a.delivered_at || a.created_at));
  const num = (v) => Number(v) || 0;

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.brand600} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingLeft: railPad }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.title}>{t('vwallet.earnings')}</Text>
        <TouchableOpacity style={styles.bell} onPress={() => navigation.navigate('VendorNotifications')}
          accessibilityLabel={t('vhome.notifications')}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand600} colors={[colors.brand600]} />}
        contentContainerStyle={{ ...READABLE, padding: 16, paddingBottom: 110 + insets.bottom }}>

        {/* Period */}
        <View style={styles.chips}>
          {PERIODS.map((p) => {
            const on = p.key === period;
            return (
              <TouchableOpacity key={p.key} style={[styles.chip, on && styles.chipOn]} onPress={() => setPeriod(p.key)}
                accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{t(p.label)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>{t('vwallet.youEarned')}</Text>
          <Text style={styles.heroValue}>{money(now.you_get)}</Text>
          <Text style={styles.heroSub}>{t('vwallet.fromOrders', { n: now.orders || 0 })}</Text>
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{money(now.food)}</Text>
              <Text style={styles.tileLabel}>{t('vwallet.foodSales')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>−{money(now.deductions)}</Text>
              <Text style={styles.tileLabel}>{t('vwallet.commissionFees')}</Text>
            </View>
          </View>
        </View>

        {/* Settlement */}
        <View style={styles.twoUp}>
          <View style={[styles.card, styles.stat]}>
            <View style={[styles.statIcon, { backgroundColor: colors.warning50 }]}><Ionicons name="time-outline" size={18} color={colors.warning700} /></View>
            <Text style={styles.statValue}>{money(num(wallet?.pending_settlement ?? wallet?.wallet_balance))}</Text>
            <Text style={styles.statLabel}>{t('vwallet.pending_settlement')}</Text>
          </View>
          <View style={[styles.card, styles.stat]}>
            <View style={[styles.statIcon, { backgroundColor: colors.success50 }]}><Ionicons name="checkmark-circle-outline" size={18} color={colors.success700} /></View>
            <Text style={styles.statValue}>{money(num(wallet?.settled_amount))}</Text>
            <Text style={styles.statLabel}>{t('vwallet.settled_amount')}</Text>
          </View>
        </View>
        <Text style={styles.lifetime}>{t('vwallet.lifetime', { amount: money(num(wallet?.total_earnings ?? wallet?.wallet_balance)) })}</Text>

        {/* Bank */}
        <Text style={styles.section}>{t('vwallet.bank_details')}</Text>
        {!hasBankDetails ? (
          <TouchableOpacity style={styles.warn} onPress={() => setShowBankModal(true)}>
            <Ionicons name="alert-circle-outline" size={20} color={colors.danger600} />
            <View style={{ flex: 1 }}>
              <Text style={styles.warnTitle}>{t('vwallet.bank_details_missing')}</Text>
              <Text style={styles.warnSub}>{t('vwallet.add_bank_details_to_receive')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.danger600} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.card, { padding: 14 }]}>
            <View style={styles.rowBetween}>
              <View style={styles.bankHead}>
                <View style={[styles.statIcon, { backgroundColor: colors.brand50, marginBottom: 0 }]}><Ionicons name="business-outline" size={18} color={colors.brand700} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.bankName} numberOfLines={1}>{shop?.bank_name || shop?.bank_account_name}</Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {shop?.bank_account_name} · ••••{String(shop?.bank_account_number || '').slice(-4)} · {shop?.bank_ifsc_code}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={styles.smallBtn} onPress={() => setShowBankModal(true)}>
                <Text style={styles.smallBtnText}>{t('vwallet.change')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Reports */}
        <Text style={styles.section}>{t('vwallet.monthly_earnings_report')}</Text>
        <View style={[styles.card, { padding: 14 }]}>
          <Text style={styles.meta}>{t('vwallet.download_excel_for_gst_filing')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
            {months.map((m, i) => {
              const on = selectedMonth === i + 1;
              return (
                <TouchableOpacity key={m} onPress={() => setSelectedMonth(i + 1)} style={[styles.month, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{m}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <Button onPress={downloadExcel} disabled={downloading} loading={downloading}>
            {t('vwallet.download')} {months[selectedMonth - 1]} {selectedYear} {t('vwallet.report')}
          </Button>
          <View style={styles.twoBtns}>
            <TouchableOpacity style={styles.outlineBtn} onPress={downloadSettlementPDF} disabled={downloading}>
              <Ionicons name="document-outline" size={16} color={colors.ink} />
              <Text style={styles.outlineText}>{t('vwallet.statementPdf')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.outlineBtn} onPress={downloadTDS} disabled={downloading}>
              <Ionicons name="receipt-outline" size={16} color={colors.ink} />
              <Text style={styles.outlineText}>{t('vwallet.tcsPdf')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Payouts */}
        <Text style={styles.section}>{t('vwallet.settlement_history')}</Text>
        <View style={styles.card}>
          {transactions.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="cash-outline" size={28} color={colors.muted} />
              <Text style={styles.emptyTitle}>{t('vwallet.no_transactions_yet')}</Text>
              <Text style={styles.meta}>{t('vwallet.your_settlements_will_appear_here')}</Text>
            </View>
          ) : transactions.map((txn, i) => {
            const paid = txn.status === 'settled' || txn.status === 'paid';
            const held = txn.status === 'on_hold';
            return (
              <View key={txn.id || i} style={[styles.line, i < transactions.length - 1 && styles.lineBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineTitle}>{txn.from === txn.to ? formatDate(txn.to) : `${formatDate(txn.from)} – ${formatDate(txn.to)}`}</Text>
                  <Text style={styles.meta}>{t('vwallet.fromOrders', { n: txn.orders })}</Text>
                  {paid && !!txn.reference && <Text style={styles.meta} selectable>{t('vwallet.bankRef', { ref: txn.reference })}</Text>}
                  <TouchableOpacity onPress={() => openStatement(`/wallet/statement/${txn.id}/`, `UNIVERIN statement ${txn.from}.pdf`, '/wallet/summary/')
                    .catch(() => Alert.alert(t('vwallet.statement'), t('vwallet.statementFailed')))}
                    accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, alignSelf: 'flex-start' }}>
                    <Ionicons name="document-text-outline" size={15} color={colors.brand700} />
                    <Text style={[styles.meta, { color: colors.brand700, fontWeight: '700' }]}>{t('vwallet.statement')}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.lineAmount}>{money(txn.amount)}</Text>
                  <View style={[styles.pill, { backgroundColor: paid ? colors.success50 : colors.warning50 }]}>
                    <Text style={[styles.pillText, { color: paid ? colors.success700 : colors.warning700 }]}>
                      {paid ? t('vwallet.paid') : held ? t('vwallet.onHold') : t('vhome.pending')}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* Per order */}
        <Text style={styles.section}>{t('vwallet.order_history')}</Text>
        <View style={styles.card}>
          {delivered.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="receipt-outline" size={28} color={colors.muted} />
              <Text style={styles.emptyTitle}>{t('vwallet.no_delivered_orders_yet')}</Text>
            </View>
          ) : delivered.slice(0, 20).map((o, i, arr) => (
            <TouchableOpacity key={o.id} style={[styles.line, i < arr.length - 1 && styles.lineBorder]}
              onPress={() => navigation.navigate('VendorOrderDetail', { order: o, orderId: o.id })}>
              <View style={{ flex: 1 }}>
                <Text style={styles.lineTitle}>{orderLabel(o)}</Text>
                <Text style={styles.meta}>{formatDate(o.delivered_at || o.created_at)} · {t('vwallet.salesShort', { amount: money(o.earning?.food ?? o.subtotal) })}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.lineAmount, { color: colors.success700 }]}>{money(sellerShare(o))}</Text>
                <Text style={styles.meta}>{o.earning?.state === 'paid' ? t('vwallet.paid') : t('vwallet.youGet')}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Bank details form */}
      <Modal visible={showBankModal} animationType="slide" transparent onRequestClose={() => setShowBankModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.overlay}>
            <View style={styles.sheet}>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.rowBetween}>
                  <Text style={[styles.sheetTitle, { flexShrink: 1 }]}>{t('vwallet.bank_details')}</Text>
                  <TouchableOpacity onPress={() => setShowBankModal(false)} style={styles.close}>
                    <Ionicons name="close" size={22} color={colors.muted} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.meta}>{t('vwallet.required_for_receiving_payments')}</Text>
                <Text style={styles.label}>{t('vwallet.bank_name')}</Text>
                <TextInput style={styles.input} placeholder={t('vwallet.e_g_state_bank_of')} placeholderTextColor={colors.muted} value={bankName} onChangeText={setBankName} />
                <Text style={styles.label}>{t('vwallet.account_holder_name')}</Text>
                <TextInput style={styles.input} placeholder={t('vwallet.as_per_bank_records')} placeholderTextColor={colors.muted} value={bankAccountName} onChangeText={setBankAccountName} />
                <Text style={styles.label}>{t('vwallet.account_number_2')}</Text>
                <TextInput style={styles.input} placeholder={t('vwallet.enter_account_number')} placeholderTextColor={colors.muted} value={bankAccountNumber} onChangeText={setBankAccountNumber} keyboardType="numeric" secureTextEntry />
                <Text style={styles.label}>{t('vwallet.confirm_account_number')}</Text>
                <TextInput style={styles.input} placeholder={t('vwallet.re_enter_account_number')} placeholderTextColor={colors.muted} value={bankConfirmNumber} onChangeText={setBankConfirmNumber} keyboardType="numeric" />
                <Text style={styles.label}>{t('vwallet.ifsc_code_2')}</Text>
                <TextInput style={styles.input} placeholder={t('vwallet.e_g_sbin0001234')} placeholderTextColor={colors.muted} value={bankIFSC} onChangeText={setBankIFSC} autoCapitalize="characters" />
                <Button onPress={saveBankDetails} disabled={savingBank} loading={savingBank} style={{ marginTop: 20 }}>
                  {t('vwallet.save_bank_details')}
                </Button>
              </ScrollView>
              <BottomSpace have={20} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <SellerTabs navigation={navigation} active="earnings" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0A2472', paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: '#fff'},
  bell: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },

  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 40, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  chipOn: { backgroundColor: colors.deep, borderColor: colors.deep },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.ink2 },
  chipTextOn: { color: '#fff' },

  hero: { marginTop: 12, ...sunset, borderRadius: radius.lg, padding: 16 },
  heroLabel: { fontSize: 12, fontWeight: '500', color: '#FFD9A6' },
  heroValue: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', marginTop: 2 },
  heroSub: { fontSize: 12, color: '#FFD9A6', marginTop: 2 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tile: { flex: 1, backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: radius.md, padding: 10 },
  tileValue: { fontSize: 18, fontWeight: '800', color: '#fff' },
  tileLabel: { fontSize: 12, color: '#FFD9A6', marginTop: 2 },

  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, overflow: 'hidden' },
  twoUp: { flexDirection: 'row', gap: 12, marginTop: 12 },
  stat: { flex: 1, padding: 14 },
  statIcon: { width: 32, height: 32, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.ink },
  statLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  lifetime: { fontSize: 12, color: colors.muted, marginTop: 8, marginLeft: 4 },

  section: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 20, marginBottom: 8, marginLeft: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { fontSize: 12, lineHeight: 16, color: colors.muted },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.danger50, borderWidth: 1, borderColor: '#FECACA' },
  warnTitle: { fontSize: 14, fontWeight: '700', color: colors.danger600 },
  warnSub: { fontSize: 12, color: colors.ink2, marginTop: 2 },
  bankHead: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  bankName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  smallBtn: { paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: colors.brand50, justifyContent: 'center' },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: colors.brand700 },

  month: { paddingHorizontal: 14, height: 36, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  twoBtns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  outlineBtn: { flex: 1, flexDirection: 'row', gap: 6, minHeight: 44, paddingVertical: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  outlineText: { fontSize: 13, fontWeight: '600', color: colors.ink, flexShrink: 1, textAlign: 'center' },

  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  lineBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  lineTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  lineAmount: { fontSize: 15, fontWeight: '800', color: colors.ink },
  pill: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', gap: 6, padding: 24 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },

  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,24,39,0.45)' },
  sheet: { maxHeight: '90%', backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink2, marginTop: 14, marginBottom: 6 },
  input: { height: 48, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, paddingHorizontal: 12, fontSize: 15, color: colors.ink },
});
