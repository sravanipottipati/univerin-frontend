import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, TouchableOpacity, StyleSheet, ScrollView, Switch,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { getAutoPrint, setAutoPrint } from '../../utils/printOrder';
import { directPrint } from '../../utils/printer';
import { canSpeak, getAnnounce, setAnnounce, testAnnounce } from '../../utils/announceOrders';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius, lift, sunset } from '../../theme';
import Constants from 'expo-constants';
import SellerTabs from '../../components/SellerTabs';
import { READABLE } from '../../components/wide';
import useTablet from '../../hooks/useTablet';
export default function VendorProfileScreen({ navigation }) {
  const { railPad } = useTablet();
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [shop, setShop]   = useState(null);
  const [wallet, setWallet] = useState(null);
  const [autoPrint, setAutoPrintState] = useState(false);
  useEffect(() => { getAutoPrint().then(setAutoPrintState); }, []);
  const [announceOn, setAnnounceOn] = useState(true);
  useEffect(() => { getAnnounce().then(setAnnounceOn); }, []);

  useFocusEffect(useCallback(() => {
    const fetchData = async () => {
      try {
        const [shopRes, walletRes] = await Promise.all([
          client.get('/vendors/myshop/'),
          client.get('/wallet/summary/'),
        ]);
        setShop(shopRes.data);
        setWallet(walletRes.data);
      } catch (e) {
        console.log('Error:', e.message);
      }
    };
    fetchData();
  }));

  const handleDeleteAccount = () => {
    Alert.alert(
      t('vprof.delete_account'),
      t('vprof.are_you_sure_you_want'),
      [
        { text: t('vprof.cancel'), style: 'cancel' },
        {
          text: t('vprof.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await client.post('/users/delete-account-request/');

              if (response.data?.created === false) {
                Alert.alert(
                  t('vprof.deletion_request_already_pending'),
                  t('vprof.you_already_have_an_active')
                );
                return;
              }
              Alert.alert(t('vprof.request_submitted'), t('vprof.your_account_deletion_request_has'));
            } catch (e) {
              Alert.alert(t('vprof.error'), t('vprof.failed_to_submit_request_please'));
            }
          }
        }
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      t('vprof.logout'),
      t('vprof.are_you_sure_you_want_2'),
      [
        { text: t('vprof.cancel'), style: 'cancel' },
        {
          text: t('vprof.logout'),
          style: 'destructive',
          onPress: async () => {
            await logout();
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          },
        },
      ]
    );
  };

  const initials = user?.full_name
    ? user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'V';

  const getMinOrderValue = (category) => {
    if (!category) return 199;
    const cat = category.toLowerCase();
    const mov = { 'restaurant': 499, 'bakery': 399 };
    return mov[cat] || 199;
  };
  const storedMOV = parseFloat(shop?.min_order || shop?.min_order_value || 0);
  const minOrderValue = storedMOV > 100 ? storedMOV : getMinOrderValue(shop?.category);

  const version = Constants.expoConfig?.version || '';

  // One tappable row; `right` replaces the arrow (e.g. a switch).
  const Row = ({ icon, tint = colors.brand600, bg = colors.brand50, label, sub, onPress, right, last }) => {
    const Wrap = onPress ? TouchableOpacity : View;
    return (
      <Wrap style={[styles.row, !last && styles.rowBorder]} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined}>
        <View style={[styles.rowIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={20} color={tint} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.rowLabel}>{label}</Text>
          {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
        </View>
        {right !== undefined ? right : <Ionicons name="chevron-forward" size={18} color={colors.disabled} />}
      </Wrap>
    );
  };

  const Info = ({ label, value, hint, last, strong }) => (
    <View style={[styles.info, !last && styles.rowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        {hint ? <Text style={styles.infoHint}>{hint}</Text> : null}
      </View>
      <Text style={[styles.infoValue, strong && { color: colors.success700 }]}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingLeft: railPad }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.title}>{t('vprof.profile')}</Text>
        <TouchableOpacity style={styles.bell} onPress={() => navigation.navigate('VendorNotifications')}
          accessibilityLabel={t('vhome.notifications')}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...READABLE, padding: 16, paddingBottom: 110 + insets.bottom }}>
        {/* Who */}
        <View style={styles.card}>
          <View style={styles.who}>
            <View style={styles.logo}><Text style={styles.logoText}>{initials}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.shopName} numberOfLines={1}>{shop?.shop_name || t('vmap.your_shop')}</Text>
              <Text style={styles.ownerName} numberOfLines={1}>{user?.full_name || t('vprof.defaultName')}</Text>
              <View style={styles.townRow}>
                <Ionicons name="location-outline" size={14} color={colors.muted} />
                <Text style={styles.townText} numberOfLines={1}>{shop?.town || t('vhome.yourTown')}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate('VendorEditShop', { shop })}>
              <Ionicons name="create-outline" size={16} color={colors.brand700} />
              <Text style={[styles.editText, { flexShrink: 1 }]}>{t('vprof.edit_profile')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Earnings */}
        <TouchableOpacity style={styles.hero} onPress={() => navigation.navigate('VendorWallet')} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>{t('vprof.total_earnings')}</Text>
            <Text style={styles.heroValue}>₹{Math.round(wallet?.total_earnings ?? wallet?.wallet_balance ?? 0).toLocaleString('en-IN')}</Text>
            <Text style={styles.heroLink}>{t('vprof.view_earnings')} ›</Text>
          </View>
          <View style={styles.heroIcon}><Ionicons name="wallet-outline" size={24} color="#fff" /></View>
        </TouchableOpacity>

        {shop && !shop.latitude && (
          <TouchableOpacity style={styles.notice} onPress={() => navigation.navigate('VendorEditShop', { shop })}>
            <Ionicons name="location-outline" size={20} color={colors.warning700} />
            <View style={{ flex: 1 }}>
              <Text style={styles.noticeTitle}>{t('vprof.set_shop_location')}</Text>
              <Text style={styles.noticeSub}>{t('vprof.customers_can_t_find_your')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.warning700} />
          </TouchableOpacity>
        )}

        <Text style={styles.section}>{t('vprof.secShop')}</Text>
        <View style={styles.card}>
          <Row icon="storefront-outline" label={t('vprof.edit_profile')} onPress={() => navigation.navigate('VendorEditShop', { shop })} />
          <Row icon="call-outline" tint={colors.success700} bg={colors.success50} label={t('loginNo.title')} onPress={() => navigation.navigate('VendorLoginNumber')} />
          <Row icon="restaurant-outline" tint={colors.warning700} bg={colors.warning50} label={t('vprof.my_products')} onPress={() => navigation.navigate('VendorProducts')} />
          <Row icon="pricetags-outline" tint={colors.accent700} bg={colors.accent50} label={t('vcoup.title')} onPress={() => navigation.navigate('VendorCoupons')} />
          <Row icon="stats-chart-outline" label={t('vins.title')} onPress={() => navigation.navigate('VendorInsights')} last />
        </View>

        <Text style={styles.section}>{t('vprof.secMoney')}</Text>
        <View style={styles.card}>
          <Row icon="wallet-outline" tint={colors.success700} bg={colors.success50} label={t('vprof.earnings_settlements')} onPress={() => navigation.navigate('VendorWallet')} />
          <Row icon="document-text-outline" tint="#6D28D9" bg="#F5F3FF" label={t('vagr.title')} onPress={() => navigation.navigate('VendorAgreement')} last />
        </View>

        <Text style={styles.section}>{t('vprof.secOrders')}</Text>
        <View style={styles.card}>
          {canSpeak() && (
            <Row icon="volume-high-outline" tint={colors.warning700} bg={colors.warning50} label={t('vprof.announce')} sub={t('vprof.announceHint')}
              right={(
                <View style={styles.rowRight}>
                  <TouchableOpacity onPress={() => testAnnounce(lang)} style={styles.testBtn}>
                    <Text style={styles.testText}>{t('vprof.announceTest')}</Text>
                  </TouchableOpacity>
                  <Switch value={announceOn} onValueChange={(v) => { setAnnounceOn(v); setAnnounce(v); }}
                    trackColor={{ false: colors.lineStrong, true: colors.brand600 }} thumbColor="#fff" />
                </View>
              )} />
          )}
          {directPrint && (
            <Row icon="print-outline" label={t('prn.title')} sub={t('prn.profileHint')} onPress={() => navigation.navigate('VendorPrinter')} />
          )}
          <Row icon="print-outline" label={t('vprof.autoPrint')} sub={t(directPrint ? 'prn.autoHint' : 'vprof.autoPrintHint')} last
            right={<Switch value={autoPrint} onValueChange={(v) => { setAutoPrintState(v); setAutoPrint(v); }}
              trackColor={{ false: colors.lineStrong, true: colors.brand600 }} thumbColor="#fff" />} />
        </View>

        <Text style={styles.section}>{t('vprof.shop_details')}</Text>
        <View style={styles.card}>
          <Info label={t('vprof.category')} value={shop?.category || '—'} />
          <Info label={t('vprof.delivery_type')} value={shop?.delivery_type || '—'} />
          <Info label={t('vprof.est_delivery_time')} value={`${shop?.estimated_delivery_time || 30} ${t('vprof.mins')}`} />
          <Info label={t('vprof.minimum_order_value')} hint={t('vprof.set_by_platform')} value={`₹${minOrderValue}`} strong last />
        </View>

        <Text style={styles.section}>{t('vprof.secHelp')}</Text>
        <View style={styles.card}>
          <Row icon="help-circle-outline" label={t('vprof.help_support')} onPress={() => navigation.navigate('VendorHelp')} />
          <Row icon="chatbubble-ellipses-outline" tint={colors.warning700} bg={colors.warning50} label={t('fb.title')} sub={t('fb.sub')} onPress={() => navigation.navigate('Feedback')} />
          <Row icon="document-text-outline" tint={colors.muted} bg={colors.page} label={t('vprof.privacy_policy')} onPress={() => navigation.navigate('PrivacyPolicy')} />
          <Row icon="shield-checkmark-outline" tint={colors.muted} bg={colors.page} label={t('vprof.terms_conditions')} onPress={() => navigation.navigate('TermsAndConditions')} last />
        </View>

        <TouchableOpacity style={styles.logout} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={colors.ink} />
          <Text style={styles.logoutText}>{t('vprof.logout')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.delete} onPress={handleDeleteAccount}>
          <Text style={styles.deleteText}>{t('vprof.delete_account')}</Text>
        </TouchableOpacity>
        <Text style={styles.version}>{t('vprof.versionLine', { v: version })}</Text>
      </ScrollView>

      <SellerTabs navigation={navigation} active="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0A2472', paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: '#fff'},
  bell: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },

  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, overflow: 'hidden' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  logo: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 20, fontWeight: '800', color: colors.brand700 },
  shopName: { fontSize: 17, fontWeight: '700', color: colors.ink },
  ownerName: { fontSize: 13, color: colors.ink2, marginTop: 1 },
  townRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  townText: { fontSize: 12, color: colors.muted, flexShrink: 1 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 34, borderRadius: radius.pill, backgroundColor: colors.brand50 },
  editText: { fontSize: 12, fontWeight: '700', color: colors.brand700 },

  hero: { flexDirection: 'row', alignItems: 'center', marginTop: 12, ...sunset, borderRadius: radius.lg, padding: 16 },
  heroLabel: { fontSize: 12, fontWeight: '500', color: '#FFD9A6' },
  heroValue: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: '#fff', marginTop: 2 },
  heroLink: { fontSize: 13, fontWeight: '600', color: '#CBD3E3', marginTop: 4 },
  heroIcon: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.13)', alignItems: 'center', justifyContent: 'center' },

  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.warning50, borderWidth: 1, borderColor: '#FED7AA' },
  noticeTitle: { fontSize: 14, fontWeight: '700', color: colors.warning700 },
  noticeSub: { fontSize: 12, color: colors.ink2, marginTop: 2 },

  section: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 20, marginBottom: 8, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: 2 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  testBtn: { paddingHorizontal: 10, height: 30, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.warning50, borderWidth: 1, borderColor: '#FED7AA' },
  testText: { fontSize: 12, fontWeight: '700', color: colors.warning700 },

  info: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  infoLabel: { fontSize: 14, color: colors.ink2 },
  infoHint: { fontSize: 12, color: colors.brand700, marginTop: 1 },
  infoValue: { fontSize: 14, fontWeight: '700', color: colors.ink, textTransform: 'capitalize' },

  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, marginTop: 24, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  logoutText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  delete: { alignItems: 'center', justifyContent: 'center', height: 44, marginTop: 8 },
  deleteText: { fontSize: 14, fontWeight: '600', color: colors.danger600 },
  version: { textAlign: 'center', fontSize: 12, color: colors.muted, marginTop: 8 },
});
