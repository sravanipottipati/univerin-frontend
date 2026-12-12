import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView, Switch,
} from 'react-native';
import { getAutoPrint, setAutoPrint } from '../../utils/printOrder';
import { canSpeak, getAnnounce, setAnnounce } from '../../utils/announceOrders';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import SellerTabs from '../../components/SellerTabs';
export default function VendorProfileScreen({ navigation }) {
  const { t } = useLanguage();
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

  return (
    <View style={styles.container}>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('vprof.profile')}</Text>
        <TouchableOpacity
          style={styles.bellBtn}
          onPress={() => navigation.navigate('VendorNotifications')}
        >
          <Ionicons name="notifications-outline" size={24} color="#444" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <TouchableOpacity
            style={styles.editIconBtn}
            onPress={() => navigation.navigate('VendorEditShop', { shop })}
          >
            <Ionicons name="create-outline" size={16} color="#1669ef" />
          </TouchableOpacity>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.userName}>{user?.full_name || t('vprof.defaultName')}</Text>
          <Text style={styles.shopName}>{shop?.shop_name || t('vmap.your_shop')}</Text>
          <View style={styles.locationRow}>
            <Text style={styles.locationIcon}>📍</Text>
            <Text style={styles.locationText}>{shop?.town || t('vhome.yourTown')}</Text>
          </View>
        </View>

        {/* Earnings Card */}
        <TouchableOpacity
          style={styles.earningsCard}
          onPress={() => navigation.navigate('VendorWallet')}
        >
          <View>
            <Text style={styles.earningsLabel}>{t('vprof.total_earnings')}</Text>
            <Text style={styles.earningsValue}>
              ₹{wallet?.total_earnings?.toFixed(0) || wallet?.wallet_balance?.toFixed(0) || '0'}
            </Text>
            <Text style={styles.viewEarnings}>{t('vprof.view_earnings')}{' '}{'>'}</Text>
          </View>
          <View style={styles.earningsIconBox}>
            <Text style={styles.earningsIcon}>₹</Text>
          </View>
        </TouchableOpacity>

        {/* GPS Warning Banner */}
        {shop && !shop.latitude && (
          <TouchableOpacity
            style={styles.gpsWarning}
            onPress={() => navigation.navigate('VendorEditShop', { shop })}
          >
            <Ionicons name="location-outline" size={20} color="#92400e" />
            <View style={{ flex: 1 }}>
              <Text style={styles.gpsWarningTitle}>{t('vprof.set_shop_location')}</Text>
              <Text style={styles.gpsWarningText}>{t('vprof.customers_can_t_find_your')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>
        )}
        {/* Account Menu */}
        <Text style={styles.sectionTitle}>{t('vprof.account')}</Text>
        <View style={styles.menuCard}>

          <TouchableOpacity
            style={[styles.menuItem, styles.menuItemBorder]}
            onPress={() => navigation.navigate('VendorEditShop', { shop })}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#eff6ff' }]}>
                <Text style={styles.menuIcon}>👤</Text>
              </View>
              <Text style={styles.menuLabel}>{t('vprof.edit_profile')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, styles.menuItemBorder]}
            onPress={() => navigation.navigate('VendorProducts')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#FFF7ED' }]}>
                <Ionicons name="cube-outline" size={20} color="#EA580C" />
              </View>
              <Text style={styles.menuLabel}>{t('vprof.my_products')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.menuItem, styles.menuItemBorder]}
            onPress={() => navigation.navigate('VendorWallet')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#DCFCE7' }]}>
                <Ionicons name="wallet-outline" size={20} color="#16A34A" />
              </View>
              <Text style={styles.menuLabel}>{t('vprof.earnings_settlements')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuItem, styles.menuItemBorder]} onPress={() => navigation.navigate('VendorInsights')}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="stats-chart-outline" size={20} color="#1669ef" />
              </View>
              <Text style={styles.menuLabel}>{t('vins.title')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuItem, styles.menuItemBorder]} onPress={() => navigation.navigate('VendorAgreement')}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#F5F3FF' }]}>
                <Ionicons name="document-text-outline" size={20} color="#6D28D9" />
              </View>
              <Text style={styles.menuLabel}>{t('vagr.title')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuItem, styles.menuItemBorder]} onPress={() => navigation.navigate('VendorCoupons')}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#FFFBEB' }]}>
                <Ionicons name="pricetags-outline" size={20} color="#B45309" />
              </View>
              <Text style={styles.menuLabel}>{t('vcoup.title')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          {canSpeak() && (
            <View style={[styles.menuItem, styles.menuItemBorder]}>
              <View style={[styles.menuLeft, { flex: 1 }]}>
                <View style={[styles.menuIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="volume-high-outline" size={20} color="#B45309" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuLabel}>{t('vprof.announce')}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{t('vprof.announceHint')}</Text>
                </View>
              </View>
              <Switch value={announceOn} onValueChange={(v) => { setAnnounceOn(v); setAnnounce(v); }} />
            </View>
          )}

          <View style={[styles.menuItem, styles.menuItemBorder]}>
            <View style={[styles.menuLeft, { flex: 1 }]}>
              <View style={[styles.menuIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="print-outline" size={20} color="#1669ef" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>{t('vprof.autoPrint')}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{t('vprof.autoPrintHint')}</Text>
              </View>
            </View>
            <Switch value={autoPrint} onValueChange={(v) => { setAutoPrintState(v); setAutoPrint(v); }} />
          </View>

          <TouchableOpacity
            style={[styles.menuItem, styles.menuItemBorder]}
            onPress={() => navigation.navigate('VendorHelp')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#FFF7ED' }]}>
                <Ionicons name="help-circle-outline" size={20} color="#EA580C" />
              </View>
              <Text style={styles.menuLabel}>{t('vprof.help_support')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('PrivacyPolicy')}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#F3F4F6' }]}>
                <Ionicons name="document-text-outline" size={20} color="#6B7280" />
              </View>
              <Text style={styles.menuLabel}>{t('vprof.privacy_policy')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('TermsAndConditions')}>
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#F3F4F6' }]}>
                <Ionicons name="shield-checkmark-outline" size={20} color="#6B7280" />
              </View>
              <Text style={styles.menuLabel}>{t('vprof.terms_conditions')}</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

        </View>

        {/* Shop Details */}
        <Text style={styles.sectionTitle}>{t('vprof.shop_details')}</Text>
        <View style={styles.menuCard}>
          <View style={[styles.infoRow, styles.menuItemBorder]}>
            <Text style={styles.infoLabel}>{t('vprof.shop_name')}</Text>
            <Text style={styles.infoValue}>{shop?.shop_name || '—'}</Text>
          </View>
          <View style={[styles.infoRow, styles.menuItemBorder]}>
            <Text style={styles.infoLabel}>{t('vprof.category')}</Text>
            <Text style={styles.infoValue}>{shop?.category || '—'}</Text>
          </View>
          <View style={[styles.infoRow, styles.menuItemBorder]}>
            <Text style={styles.infoLabel}>{t('vprof.delivery_type')}</Text>
            <Text style={styles.infoValue}>{shop?.delivery_type || '—'}</Text>
          </View>
          <View style={[styles.infoRow, styles.menuItemBorder]}>
            <Text style={styles.infoLabel}>{t('vprof.est_delivery_time')}</Text>
            <Text style={styles.infoValue}>{shop?.estimated_delivery_time || 30}{' '}{t('vprof.mins')}</Text>
          </View>
          <View style={styles.infoRow}>
            <View>
              <Text style={styles.infoLabel}>{t('vprof.minimum_order_value')}</Text>
              <Text style={[styles.infoLabel, { fontSize: 12, color: '#1669ef' }]}>{t('vprof.set_by_platform')}</Text>
            </View>
            <Text style={[styles.infoValue, { color: '#15803D', fontWeight: '700' }]}>₹{minOrderValue}</Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#1669ef" />
          <Text style={styles.logoutText}>{t('vprof.logout')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.logoutBtn, { borderColor: '#ef4444', marginTop: 8 }]} onPress={handleDeleteAccount}>
          <Ionicons name="trash-outline" size={20} color="#ef4444" />
          <Text style={[styles.logoutText, { color: '#ef4444' }]}>{t('vprof.delete_account')}</Text>
        </TouchableOpacity>
        <Text style={styles.version}>{t('vprof.univerin_seller_v1_0_0')}</Text>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Tab */}
      <SellerTabs navigation={navigation} active="profile" />

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F6F7F9' },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  bellBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  bellIcon: { fontSize: 22 },

  profileCard: {
    backgroundColor: '#fff', margin: 16, borderRadius: radius.lg,
    padding: 20, alignItems: 'center',
  },
  editIconBtn: {
    alignSelf: 'flex-end', width: 32, height: 32, borderRadius: radius.lg,
    backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center',
    marginBottom: 8,
  },
  editIcon: { fontSize: 14 },
  avatar: {
    width: 72, height: 72, borderRadius: radius.pill,
    backgroundColor: '#1669ef', justifyContent: 'center',
    alignItems: 'center', marginBottom: 12,
  },
  avatarText: { color: '#fff', fontSize: 26, fontWeight: 'bold' },
  userName: { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 4 },
  shopName: { fontSize: 14, color: '#4B5563', marginBottom: 6 },
  gpsWarning: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef3c7', borderRadius: radius.md, padding: 14, marginBottom: 16, gap: 10, borderWidth: 1, borderColor: '#fcd34d' },
  gpsWarningTitle: { fontSize: 13, fontWeight: '700', color: '#92400e', marginBottom: 2 },
  gpsWarningText: { fontSize: 12, color: '#92400e' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationIcon: { fontSize: 14 },
  locationText: { fontSize: 13, color: '#6B7280' },

  earningsCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#1669ef', marginHorizontal: 16, marginBottom: 16,
    borderRadius: radius.lg, padding: 20,
  },
  earningsLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginBottom: 6 },
  earningsValue: { fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  viewEarnings: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  earningsIconBox: {
    width: 48, height: 48, borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  earningsIcon: { fontSize: 24 },

  sectionTitle: {
    fontSize: 14, fontWeight: '600', color: '#6B7280',
    marginHorizontal: 16, marginBottom: 8, marginTop: 4,
  },
  menuCard: {
    backgroundColor: '#fff', marginHorizontal: 16,
    borderRadius: radius.lg, marginBottom: 16, overflow: 'hidden',
  },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  menuItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIconBox: { width: 36, height: 36, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  menuIcon: { fontSize: 18 },
  menuLabel: { fontSize: 14, color: '#111', fontWeight: '500' },
  menuArrow: { fontSize: 20, color: '#6B7280' },

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  infoLabel: { fontSize: 13, color: '#6B7280' },
  infoValue: { fontSize: 13, fontWeight: '600', color: '#111' },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderColor: '#1669ef',
    backgroundColor: '#fff', marginHorizontal: 16, borderRadius: radius.lg,
    padding: 16, alignItems: 'center', marginBottom: 12,
  },
  logoutText: { fontSize: 15, color: '#1669ef', fontWeight: '700' },
  version: { textAlign: 'center', fontSize: 12, color: '#6B7280', marginBottom: 8 },

  bottomTab: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#F0F0F0',
    paddingBottom: 24, paddingTop: 10,
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabIcon: { fontSize: 22, marginBottom: 2, color: '#6B7280' },
  tabLabel: { fontSize: 12, color: '#6B7280' },
  tabLabelActive: { fontSize: 12, color: '#1669ef', fontWeight: 'bold' },
});