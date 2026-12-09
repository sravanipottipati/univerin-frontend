import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../context/AuthContext';
import { useLanguage, LANGUAGES } from '../../i18n';
import { useIsFocused } from '@react-navigation/native';
import client from '../../api/client';
import { radius } from '../../theme';
import Constants from 'expo-constants';

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, logout, setUser } = useAuth();
  const { t, lang, setLang, canChoose } = useLanguage();
  const isFocused = useIsFocused();
  const [uploading, setUploading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    if (isFocused) {
      client.get('/orders/notifications/').then(res => setUnreadCount(res.data.unread || 0)).catch(() => {});
    }
  }, [isFocused]);

  const initials = user?.full_name
    ? user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to request account deletion? Your request will be reviewed. Certain records may be retained where legally required.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await client.post('/users/delete-account-request/');
              console.log('[ACCOUNT DELETE] API succeeded:', response.status);

              if (response.data?.created === false) {
                Alert.alert(
                  'Deletion Request Already Pending',
                  'You already have an active account deletion request. Your account will remain accessible until the request is processed.'
                );
                return;
              }

              Alert.alert(
                'Deletion Request Submitted',
                'Your account deletion request has been received. You can continue using your account while the request is pending. Once deletion is completed, your account will be disabled.'
              );
            } catch (e) {
              console.error('[ACCOUNT DELETE] API failed:', {
                status: e.response?.status ?? null,
                error: e.response?.data?.error ?? null,
                code: e.code ?? null,
              });
              const status = e.response?.status;

              let message =
                'Unable to process your request. Please email contact@univerin.in.';

              if (status === 401) {
                message =
                  'Your session has expired. Please log in again and retry.';
              } else if (status === 403) {
                message =
                  'Account deletion is unavailable for this account. Please contact contact@univerin.in.';
              } else if (status === 500) {
                message =
                  'The server could not process your request. Please try again later.';
              } else if (!e.response) {
                message =
                  'Unable to connect to the server. Please check your internet connection.';
              }

              Alert.alert('Account Deletion Failed', message);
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
      'Profile Photo',
      'Choose an option',
      [
        { text: 'Camera',       onPress: () => pickImage('camera')  },
        { text: 'Gallery',      onPress: () => pickImage('gallery') },
        user?.photo_url
          ? { text: 'Remove Photo', onPress: removePhoto, style: 'destructive' }
          : null,
        { text: 'Cancel', style: 'cancel' },
      ].filter(Boolean)
    );
  };

  const pickImage = async (source) => {
    try {
      // Request permission
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Camera permission is required');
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
      Alert.alert('Error', 'Could not pick image');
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

      Alert.alert('✅ Success', 'Profile photo updated!');

    } catch (err) {
      console.log('uploadPhoto error:', err?.response?.data || err.message);
      Alert.alert('Error', 'Could not upload photo. Please try again.');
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
      Alert.alert('✅ Done', 'Profile photo removed');
    } catch (err) {
      Alert.alert('Error', 'Could not remove photo');
    } finally {
      setUploading(false);
    }
  };

  const menuItems = [
    { icon: '👤', label: t('profile.edit'),      screen: 'EditProfile' },
    { icon: '📍', label: t('profile.addresses'), screen: 'Address'     },
    { icon: '❤️',  label: t('profile.wishlist'),  screen: 'Wishlist'    },
    ...(canChoose ? [{ icon: '🌐', label: `${t('lang.title')} · ${lang === 'te' ? 'తెలుగు' : 'English'}`, onPress: () =>
      Alert.alert(t('lang.title'), t('lang.choose'), [
        ...LANGUAGES.map(l => ({ text: l.native, onPress: () => setLang(l.id) })),
        { text: t('common.cancel'), style: 'cancel' },
      ]) }] : []),
    { icon: '❓', label: t('profile.help'),      screen: 'HelpSupport' },
    { icon: '🔒', label: t('profile.privacy'),   screen: 'PrivacyPolicy' },
    { icon: '📋', label: t('profile.terms'),     screen: 'TermsAndConditions' },
    { icon: '↩️', label: t('profile.refund'),    screen: 'RefundPolicy' },
    { icon: '📞', label: t('profile.contact'),   screen: 'ContactUs' },
    ...(user && (user.user_type === 'admin' || user.is_staff) ? [{ icon: '🛠️', label: t('menu.admin'), screen: 'Admin' }] : []),

  ];

  return (
    <View style={styles.container}>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#111" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('profile.title')}</Text>
        <View style={{ width: 36 }} />
        <TouchableOpacity
          style={styles.bellBtn}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Ionicons name="notifications-outline" size={19} color="#111" />
          {unreadCount > 0 && (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarRow}>

            {/* Avatar — photo or initials */}
            <TouchableOpacity onPress={handlePhotoUpload} disabled={uploading}>
              {user?.photo_url ? (
                <View style={styles.avatarWrapper}>
                  <Image
                    source={{ uri: user.photo_url }}
                    style={styles.avatarImage}
                  />
                  {uploading && (
                    <View style={styles.uploadingOverlay}>
                      <ActivityIndicator color="#fff" />
                    </View>
                  )}
                  <View style={styles.cameraIcon}>
                    <Text style={styles.cameraIconText}>📷</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.avatarWrapper}>
                  <View style={styles.avatar}>
                    {uploading
                      ? <ActivityIndicator color="#fff" />
                      : <Text style={styles.avatarText}>{initials}</Text>
                    }
                  </View>
                  <View style={styles.cameraIcon}>
                    <Text style={styles.cameraIconText}>📷</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>

            {/* Edit button */}
            <TouchableOpacity
              style={styles.editIconBtn}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <Text style={styles.editIcon}>✏️</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.tapPhotoHint}>{t('profile.tapPhoto')}</Text>
          <Text style={styles.userName}>{user?.full_name || 'User'}</Text>
          <Text style={styles.userPhone}>+91 {user?.phone_number || ''}</Text>
          {user?.email ? <Text style={styles.userEmail}>{user.email}</Text> : null}
          {user?.town  ? (
            <View style={styles.townBadge}>
              <Text style={styles.townBadgeText}>📍 {user.town}</Text>
            </View>
          ) : null}
        </View>

        {/* Menu Items */}
        <View style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.menuItem,
                index < menuItems.length - 1 && styles.menuItemBorder,
              ]}
              onPress={() => (item.onPress ? item.onPress() : item.screen && navigation.navigate(item.screen))}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <Text style={styles.menuIcon}>{item.icon}</Text>
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
              </View>
              <Text style={styles.menuArrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#1669ef" />
          <Text style={styles.logoutText}>{t('profile.logout')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.logoutBtn, { borderColor: '#ef4444', marginTop: 8 }]} onPress={handleDeleteAccount}>
          <Ionicons name="trash-outline" size={20} color="#ef4444" />
          <Text style={[styles.logoutText, { color: '#ef4444' }]}>{t('profile.deleteAccount')}</Text>
        </TouchableOpacity>
        <Text style={styles.version}>Univerin v{Constants.expoConfig?.version ?? ''}</Text>
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Tab */}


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
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center', marginLeft: 36 },
  bellBtn:     { width: 30, height: 30, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  notifBadge:     { position: 'absolute', top: -4, right: -4, backgroundColor: '#EF4444', borderRadius: radius.md, minWidth: 16, height: 16, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#fff' },
  notifBadgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  bellIcon:    { fontSize: 22 },

  profileCard: {
    backgroundColor: '#fff', margin: 16, borderRadius: radius.lg,
    padding: 20, alignItems: 'center',
  },
  avatarRow: {
    width: '100%', alignItems: 'center', marginBottom: 8, position: 'relative',
  },
  avatarWrapper: { position: 'relative' },
  avatar: {
    width: 80, height: 80, borderRadius: radius.pill,
    backgroundColor: '#1669ef', justifyContent: 'center', alignItems: 'center',
  },
  avatarImage: {
    width: 80, height: 80, borderRadius: radius.pill,
    borderWidth: 3, borderColor: '#E0E7FF',
  },
  uploadingOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center', alignItems: 'center',
  },
  cameraIcon: {
    position: 'absolute', bottom: 0, right: 0,
    backgroundColor: '#fff', borderRadius: radius.md,
    width: 24, height: 24, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  cameraIconText: { fontSize: 12 },
  avatarText:     { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  editIconBtn: {
    position: 'absolute', right: 0, top: 0,
    width: 32, height: 32, borderRadius: radius.lg,
    backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center',
  },
  editIcon:     { fontSize: 14 },
  tapPhotoHint: { fontSize: 12, color: '#6B7280', marginBottom: 8, textAlign: 'center' },
  userName:     { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 4, textAlign: 'center' },
  userPhone:    { fontSize: 14, color: '#6B7280', marginBottom: 2, textAlign: 'center' },
  userEmail:    { fontSize: 13, color: '#6B7280', marginBottom: 6, textAlign: 'center' },
  townBadge: {
    backgroundColor: '#eff6ff', borderRadius: radius.pill,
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
  menuItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  menuLeft:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIconBox: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center',
  },
  menuIcon:  { fontSize: 18 },
  menuLabel: { fontSize: 14, color: '#111', fontWeight: '500' },
  menuArrow: { fontSize: 20, color: '#6B7280' },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#fff', marginHorizontal: 16, borderRadius: radius.lg,
    padding: 16, marginBottom: 12,
    borderWidth: 1.5, borderColor: '#1669ef',
  },
  logoutText: { fontSize: 15, color: '#1669ef', fontWeight: '700' },
  version:    { textAlign: 'center', fontSize: 12, color: '#6B7280', marginBottom: 8 },

  bottomTab: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#F0F0F0',
    paddingBottom: 24, paddingTop: 10,
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  tabItem:        { flex: 1, alignItems: 'center' },
  tabIcon:        { fontSize: 22, marginBottom: 2, color: '#6B7280' },
  tabLabel:       { fontSize: 12, color: '#6B7280' },
  tabLabelActive: { fontSize: 12, color: '#1669ef', fontWeight: 'bold' },
});