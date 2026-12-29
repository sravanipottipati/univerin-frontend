import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Image, Switch,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../context/AuthContext';
import { useLanguage, LANGUAGES } from '../../i18n';
import { useIsFocused } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import client from '../../api/client';
import { birthdayText } from './rewards/BirthdayCard';
import { colors, radius, type, lift } from '../../theme';
import Constants from 'expo-constants';

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, logout, setUser } = useAuth();
  const { t, lang, setLang, canChoose } = useLanguage();
  const isFocused = useIsFocused();
  const [uploading, setUploading] = useState(false);

  const initials = user?.full_name
    ? user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const handleDeleteAccount = () => {
    Alert.alert(
      t('profile.deleteAccount'),
      t('profile.deleteConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('vprod.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await client.post('/users/delete-account-request/');
              console.log('[ACCOUNT DELETE] API succeeded:', response.status);

              if (response.data?.created === false) {
                Alert.alert(
                  t('vprof.deletion_request_already_pending'),
                  t('profile.deletePendingMsg')
                );
                return;
              }

              Alert.alert(
                t('profile.deleteSubmittedTitle'),
                t('profile.deleteSubmittedMsg')
              );
            } catch (e) {
              console.error('[ACCOUNT DELETE] API failed:', {
                status: e.response?.status ?? null,
                error: e.response?.data?.error ?? null,
                code: e.code ?? null,
              });
              const status = e.response?.status;

              let message =
                t('profile.deleteFailedGeneric');

              if (status === 401) {
                message =
                  t('profile.sessionExpired');
              } else if (status === 403) {
                message =
                  t('profile.deleteUnavailable');
              } else if (status === 500) {
                message =
                  t('profile.serverError');
              } else if (!e.response) {
                message =
                  t('profile.noConnection');
              }

              Alert.alert(t('profile.deleteFailedTitle'), message);
              return;
            }

          }
        }
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      t('profile.logout'),
      t('profile.logoutConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.logout'),
          style: 'destructive',
          onPress: async () => {
            await logout();
            navigation.getParent()?.reset({
                index: 0,
                routes: [{ name: 'Login' }],
              });
          },
        },
      ]
    );
  };

  // ── Profile Photo Upload ───────────────────────────────────────────────────
  const handlePhotoUpload = async () => {
    Alert.alert(
      t('profile.photoTitle'),
      t('profile.chooseOption'),
      [
        { text: t('food.camera'),       onPress: () => pickImage('camera')  },
        { text: t('food.gallery'),      onPress: () => pickImage('gallery') },
        user?.photo_url
          ? { text: t('profile.removePhoto'), onPress: removePhoto, style: 'destructive' }
          : null,
        { text: t('common.cancel'), style: 'cancel' },
      ].filter(Boolean)
    );
  };

  const pickImage = async (source) => {
    try {
      // Request permission
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(t('food.permission_needed'), t('profile.cameraPermission'));
          return;
        }
      }

      // Launch picker
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect:        [1, 1],
            quality:       0.7,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes:    ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect:        [1, 1],
            quality:       0.7,
          });

      if (result.canceled) return;

      // Upload to backend
      await uploadPhoto(result.assets[0]);

    } catch (err) {
      console.log('pickImage error:', err.message);
      Alert.alert(t('common.error'), t('food.could_not_pick_image'));
    }
  };

  const uploadPhoto = async (imageAsset) => {
    try {
      setUploading(true);
      const token = await AsyncStorage.getItem('access_token'); // ← FIXED

      const formData = new FormData();
      formData.append('photo', {
        uri:  imageAsset.uri,
        name: 'profile_photo.jpg',
        type: 'image/jpeg',
      });

      const res = await client.post('/users/profile/photo/', formData, {
        headers: {
          Authorization:  `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      // Update user in context + AsyncStorage
      const updatedUser = { ...user, photo_url: res.data.photo_url };
      setUser(updatedUser);
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));

      Alert.alert(t('profile.success'), t('profile.photoUpdated'));

    } catch (err) {
      console.log('uploadPhoto error:', err?.response?.data || err.message);
      Alert.alert(t('common.error'), t('profile.uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    try {
      setUploading(true);
      const token = await AsyncStorage.getItem('access_token'); // ← FIXED
      await client.delete('/users/profile/photo/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const updatedUser = { ...user, photo_url: null };
      setUser(updatedUser);
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      Alert.alert(t('profile.done'), t('profile.photoRemoved'));
    } catch (err) {
      Alert.alert(t('common.error'), t('profile.removeFailed'));
    } finally {
      setUploading(false);
    }
  };

  // Buyer rewards: the row shows only when they are on for this buyer and town.
  const [hasRewards, setHasRewards] = useState(false);
  const [hasInvite, setHasInvite] = useState(false);   // founder, 29 Dec 2026: Invite a friend in Profile
  const [birthday, setBirthday] = useState(null);
  // Offer messages: the buyer's own yes or no. Order messages always come.
  const [offerMessages, setOfferMessages] = useState(undefined);       // undefined = not loaded
  const changeOfferMessages = async (yes) => {
    const before = offerMessages;
    setOfferMessages(yes);
    try { await client.post('/users/offer-messages/', { yes, place: 'profile' }); }
    catch (e) { setOfferMessages(before); Alert.alert(t('common.error'), t('offmsg.failed')); }
  };
  useFocusEffect(useCallback(() => {
    client.get('/users/offer-messages/').then((r) => setOfferMessages(!!r.data?.choice)).catch(() => {});
    client.get('/offers/rewards/', { params: { town: user?.town || '' } })
      .then((r) => { setHasRewards(!!r.data?.enabled); setHasInvite(!!r.data?.invite); setBirthday(r.data?.birthday || null); }).catch(() => {});
  }, [user?.town]));

  const isAdmin = !!(user && (user.user_type === 'admin' || user.is_staff));
  const chooseLanguage = () => Alert.alert(t('lang.title'), t('lang.choose'), [
    ...LANGUAGES.map(l => ({ text: l.native, onPress: () => setLang(l.id) })),
    { text: t('common.cancel'), style: 'cancel' },
  ]);

  // Grouped menu (buyer redesign, Dec 2026). Each row: icon tile, title, one-line description.
  const sections = [
    { title: t('profile.sec.account'), rows: [
      { icon: 'location-outline', tint: '#EAF1FE', color: '#1257C7', label: t('profile.addresses'), sub: t('profile.addressesSub'), screen: 'Address' },
      ...(birthday ? [{ icon: 'balloon-outline', tint: '#FDF0F3', color: '#B5305A', label: t('bday.row'), sub: birthday.day ? null : t('bday.rowSub'),
        value: birthday.day ? birthdayText(t, birthday) : null, screen: 'Rewards' }] : []),
    ] },
    { title: t('profile.sec.orders'), rows: [
      { icon: 'receipt-outline', tint: '#EAF1FE', color: '#1257C7', label: t('orders.title'), sub: t('profile.ordersSub'), screen: 'MyOrders' },
      { icon: 'heart-outline', tint: '#FEF2F2', color: '#DC2626', label: t('profile.wishlist'), sub: t('profile.wishlistSub'), screen: 'Wishlist' },
      { icon: 'ticket-outline', tint: '#FFFBEB', color: '#B45309', label: t('coupons.mine'), sub: t('coupons.mineSub'), screen: 'MyCoupons' },
      ...(hasRewards ? [{ icon: 'gift-outline', tint: '#FDF0F3', color: '#B5305A', label: t('rw.title'), sub: t('rw.profileSub'), screen: 'Rewards' }] : []),
    ] },
    { title: t('profile.sec.support'), rows: [
      { icon: 'headset-outline', tint: '#EAF1FE', color: '#1257C7', label: t('profile.help'), sub: t('profile.helpSub'), screen: 'HelpSupport' },
      { icon: 'chatbubble-ellipses-outline', tint: '#FFFBEB', color: '#B45309', label: t('fb.title'), sub: t('fb.sub'), screen: 'Feedback' },
      { icon: 'call-outline', tint: '#F0FDF4', color: '#15803D', label: t('profile.contact'), sub: t('profile.contactSub'), screen: 'ContactUs' },
      ...(offerMessages === undefined ? [] : [{ icon: 'megaphone-outline', tint: '#EAF1FE', color: '#1257C7', label: t('offmsg.title'), sub: t('offmsg.sub'),
        on: offerMessages, onPress: () => changeOfferMessages(!offerMessages) }]),
      ...(canChoose ? [{ icon: 'language-outline', tint: '#F5F3FF', color: '#6D28D9', label: t('lang.title'),
        value: lang === 'te' ? 'తెలుగు' : 'English', onPress: chooseLanguage }] : []),
    ] },
    { title: t('profile.sec.policies'), rows: [
      { icon: 'lock-closed-outline', tint: '#FFF7ED', color: '#B45309', label: t('profile.privacy'), screen: 'PrivacyPolicy' },
      { icon: 'document-text-outline', tint: '#F5F3FF', color: '#6D28D9', label: t('profile.terms'), screen: 'TermsAndConditions' },
      { icon: 'refresh-outline', tint: '#EAF1FE', color: '#1257C7', label: t('profile.refund'), screen: 'RefundPolicy' },
    ] },
    // Founder, 29 Dec 2026: Refer a friend as its own section at the end of Profile, always shown.
    { title: t('inv.section'), rows: [
      { icon: 'people-outline', tint: '#EEF4FF', color: '#1669EF', label: t('inv.title'), sub: t('inv.profileSub'), screen: 'Rewards' },
    ] },
    ...(isAdmin ? [{ title: t('menu.admin'), rows: [
      { icon: 'construct-outline', tint: '#EEF2F9', color: '#42506F', label: t('menu.admin'), screen: 'Admin' },
    ] }] : []),
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn} accessibilityLabel={t('shop.back')}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('profile.title')}</Text>
        <TouchableOpacity style={styles.logoutTop} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#fff" />
          <Text style={styles.logoutTopText}>{t('profile.logout')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Profile card */}
        <View style={styles.profileCard}>
          <TouchableOpacity onPress={handlePhotoUpload} disabled={uploading} accessibilityLabel={t('profile.tapPhoto')}>
            <View style={styles.avatarWrapper}>
              {user?.photo_url
                ? <Image source={{ uri: user.photo_url }} style={styles.avatarImage} />
                : <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>}
              {uploading && <View style={styles.uploadingOverlay}><ActivityIndicator color="#fff" /></View>}
              <View style={styles.cameraBadge}><Ionicons name="camera" size={13} color="#fff" /></View>
            </View>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName} numberOfLines={1}>{user?.full_name || t('profile.user')}</Text>
            <Text style={styles.userPhone}>+91 {user?.phone_number || ''}</Text>
            {user?.town ? (
              <View style={styles.townChip}>
                <Ionicons name="location" size={13} color="#DC2626" />
                <Text style={styles.townChipText} numberOfLines={1}>{user.town}</Text>
              </View>
            ) : null}
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate('EditProfile')}>
            <Ionicons name="create-outline" size={16} color="#1669EF" />
            <Text style={[styles.editBtnText, { flexShrink: 1 }]}>{t('profile.editShort')}</Text>
          </TouchableOpacity>
        </View>

        {/* Grouped menu */}
        {sections.map(sec => (
          <View key={sec.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{sec.title}</Text>
            {sec.rows.map((row, i) => (
              <TouchableOpacity key={row.label} style={[styles.row, i < sec.rows.length - 1 && styles.rowBorder]}
                onPress={() => (row.onPress ? row.onPress() : navigation.navigate(row.screen))}
                {...(row.on === undefined ? {} : { accessibilityRole: 'switch', accessibilityState: { checked: row.on } })}>
                <View style={[styles.rowIcon, { backgroundColor: row.tint }]}>
                  <Ionicons name={row.icon} size={20} color={row.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  {row.sub ? <Text style={styles.rowSub}>{row.sub}</Text> : null}
                </View>
                {row.value ? <Text style={styles.rowValue}>{row.value}</Text> : null}
                {row.on === undefined ? <Ionicons name="chevron-forward" size={18} color="#5B6785" />
                  : <Switch value={row.on} onValueChange={row.onPress} trackColor={{ false: '#CBD3E3', true: '#1669EF' }} thumbColor="#fff" />}
              </TouchableOpacity>
            ))}
          </View>
        ))}

        <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteAccount}>
          <Ionicons name="trash-outline" size={20} color="#DC2626" />
          <Text style={[styles.deleteText, { flexShrink: 1 }]}>{t('profile.deleteAccount')}</Text>
        </TouchableOpacity>
        <Text style={styles.version}>Univerin v{Constants.expoConfig?.version ?? ''}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerTitle: { ...type.title, color: '#fff', flex: 1, marginLeft: 4 },
  bellBtn:     { width: 30, height: 30, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  notifBadge:     { position: 'absolute', top: -4, right: -4, backgroundColor: '#EF4444', borderRadius: radius.md, minWidth: 16, height: 16, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#fff' },
  notifBadgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  bellIcon:    { fontSize: 22 },

  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.brand50, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.brand100, padding: 14 },
  avatarRow: {
    width: '100%', alignItems: 'center', marginBottom: 8, position: 'relative',
  },
  avatarWrapper: { position: 'relative' },
  avatar: { width: 72, height: 72, borderRadius: radius.pill, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: 72, height: 72, borderRadius: radius.pill },
  uploadingOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center', alignItems: 'center',
  },
  cameraIcon: {
    position: 'absolute', bottom: 0, right: 0,
    backgroundColor: '#fff', borderRadius: radius.md,
    width: 24, height: 24, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: '#E6EAF2',
  },
  cameraIconText: { fontSize: 12 },
  avatarText:     { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  editIconBtn: {
    position: 'absolute', right: 0, top: 0,
    width: 32, height: 32, borderRadius: radius.lg,
    backgroundColor: '#EEF2F9', justifyContent: 'center', alignItems: 'center',
  },
  editIcon:     { fontSize: 14 },
  tapPhotoHint: { fontSize: 12, color: '#5B6785', marginBottom: 8, textAlign: 'center' },
  userName: { ...type.title, color: colors.ink },
  userPhone: { ...type.small, color: colors.ink2, marginTop: 2 },
  userEmail:    { fontSize: 13, color: '#5B6785', marginBottom: 6, textAlign: 'center' },
  townBadge: {
    backgroundColor: '#EAF1FE', borderRadius: radius.pill,
    paddingHorizontal: 12, paddingVertical: 4, marginTop: 4,
  },
  townBadgeText: { fontSize: 12, color: '#1669ef', fontWeight: '500' },

  menuCard: {
    backgroundColor: '#fff', marginHorizontal: 16,
    borderRadius: radius.lg, marginBottom: 12, overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', padding: 16,
  },
  menuItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F7FC' },
  menuLeft:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIconBox: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: '#EEF2F9', justifyContent: 'center', alignItems: 'center',
  },
  menuIcon:  { fontSize: 18 },
  menuLabel: { fontSize: 14, color: '#111', fontWeight: '500' },
  menuArrow: { fontSize: 20, color: '#5B6785' },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#fff', marginHorizontal: 16, borderRadius: radius.lg,
    padding: 16, marginBottom: 12,
    borderWidth: 1.5, borderColor: '#1669ef',
  },
  logoutText: { fontSize: 15, color: '#1669ef', fontWeight: '700' },
  version: { ...type.caption, color: colors.muted, textAlign: 'center', marginTop: 12 },

  bottomTab: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)',
    paddingBottom: 24, paddingTop: 10,
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  tabItem:        { flex: 1, alignItems: 'center' },
  tabIcon:        { fontSize: 22, marginBottom: 2, color: '#5B6785' },
  tabLabel:       { fontSize: 12, color: '#5B6785' },
  tabLabelActive: { fontSize: 12, color: '#1669ef', fontWeight: 'bold' },

  // Buyer redesign (Dec 2026)
  headerBtn:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  logoutTop:     { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 6 },
  logoutTopText: { ...type.small, fontWeight: '700', color: '#fff'},
  cameraBadge:   { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: radius.pill, backgroundColor: colors.brand600,
                   borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  townChip:      { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 6, backgroundColor: colors.surface,
                   borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 3, maxWidth: '100%' },
  townChipText:  { ...type.caption, fontWeight: '700', color: colors.brand700, flexShrink: 1 },
  editBtn:       { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 12, borderRadius: radius.pill,
                   borderWidth: 1.5, borderColor: colors.brand600, backgroundColor: colors.surface },
  editBtnText:   { ...type.small, fontWeight: '700', color: colors.brand600 },
  section:       { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, paddingHorizontal: 14, paddingTop: 12, marginTop: 12 },
  sectionTitle:  { ...type.bodyBold, color: colors.ink, marginBottom: 4 },
  row:           { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  rowBorder:     { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowIcon:       { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  rowLabel:      { ...type.bodyBold, color: colors.ink },
  rowSub:        { ...type.caption, color: colors.muted, marginTop: 1 },
  rowValue:      { ...type.small, fontWeight: '700', color: colors.brand600 },
  deleteBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, marginTop: 20,
                   borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.danger600, backgroundColor: colors.surface },
  deleteText:    { ...type.bodyBold, fontWeight: '700', color: colors.danger600 },
});
