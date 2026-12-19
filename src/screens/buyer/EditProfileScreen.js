import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
export default function EditProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail]       = useState(user?.email || '');
  const [loading, setLoading]   = useState(false);

  const initials = fullName
    ? fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert(t('editp.error'), t('editp.please_enter_your_full_name'));
      return;
    }
    setLoading(true);
    try {
      await client.patch('/users/profile/', { full_name: fullName, email });
      const updatedUser = { ...user, full_name: fullName, email };
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      Alert.alert(t('editp.success'), t('editp.profile_updated_successfully'), [
        { text: t('editp.ok'), onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      console.log('EDIT PROFILE ERROR:', e.message, 'STATUS:', e.response?.status, 'DATA:', JSON.stringify(e.response?.data));
      Alert.alert(t('editp.error'), t('editp.failed_to_update_profile_please'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{flex:1}}>
    <View style={styles.container}>
      {/* Header */}
      <ScreenHeader title={t('editp.edit_profile')} onBack={() => navigation.goBack()} />

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.avatarName}>{fullName || t('editp.yourName')}</Text>
          <Text style={styles.avatarPhone}>+91 {user?.phone_number}</Text>
        </View>

        {/* Form */}
        <View style={styles.formCard}>
          <Text style={styles.fieldLabel}>{t('editp.full_name')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('editp.enter_your_full_name')}
            placeholderTextColor="#5B6785"
            value={fullName}
            onChangeText={setFullName}
          />

          <Text style={styles.fieldLabel}>{t('editp.phone_number')}</Text>
          <View style={styles.inputDisabled}>
            <Text style={styles.inputDisabledText}>+91 {user?.phone_number}</Text>
            <Ionicons name="lock-closed-outline" size={16} color="#5B6785" />
          </View>
          <Text style={styles.fieldHint}>{t('editp.phone_number_cannot_be_changed')}</Text>

          <Text style={styles.fieldLabel}>{t('editp.email_address')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('editp.enter_your_email_optional')}
            placeholderTextColor="#5B6785"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.fieldLabel}>{t('editp.town')}</Text>
          <TouchableOpacity
            style={styles.townBtn}
            onPress={() => navigation.navigate('TownSelection')}
          >
            <Text style={[styles.townBtnText, { flexShrink: 1 }]}>
              {user?.town || t('editp.selectTown')}
            </Text>
            <Text style={styles.townBtnArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Save Button */}
        <Button
          onPress={handleSave}
          disabled={loading}
          loading={loading}
          style={styles.saveBtn}
        >
          {t('editp.save_changes')}
        </Button>

        <View style={{ height: 80 }} />
      </ScrollView>
      {/* Bottom Tab */}
      <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E6EAF2', paddingBottom: Math.max(insets.bottom, 20), paddingTop: 10 }}>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}>
          <Ionicons name="home-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('editp.home')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Cart' })}>
          <Ionicons name="cart-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('editp.cart')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'MyOrders' })}>
          <Ionicons name="receipt-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('editp.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })}>
          <Ionicons name="person-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('editp.profile')}</Text>
        </TouchableOpacity>
      </View>
    </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2',
  },
  backBtn:     { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  backText:    { fontSize: 24, color: '#111' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  avatarSection: {
    alignItems: 'center', paddingVertical: 28,
    backgroundColor: '#fff', marginBottom: 16,
  },
  avatar: {
    width: 84, height: 84, borderRadius: radius.pill,
    backgroundColor: '#1669ef', justifyContent: 'center',
    alignItems: 'center', marginBottom: 10,
  },
  avatarText:  { color: '#fff', fontSize: 30, fontWeight: 'bold' },
  avatarName:  { fontSize: 16, fontWeight: 'bold', color: '#111', marginBottom: 4 },
  avatarPhone: { fontSize: 13, color: '#5B6785' },
  formCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    marginHorizontal: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  fieldLabel: {
    fontSize: 13, fontWeight: '600', color: '#42506F',
    marginBottom: 8, marginTop: 14,
  },
  input: {
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md,
    padding: 12, fontSize: 14, color: '#111', backgroundColor: '#F5F7FC',
  },
  inputDisabled: {
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md,
    padding: 12, backgroundColor: '#EEF2F9',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  inputDisabledText: { fontSize: 14, color: '#5B6785' },
  lockedIcon:  { fontSize: 14 },
  fieldHint:   { fontSize: 12, color: '#5B6785', marginTop: 4 },
  townBtn: {
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md,
    padding: 12, backgroundColor: '#F5F7FC',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  townBtnText:  { fontSize: 14, color: '#111' },
  townBtnArrow: { fontSize: 18, color: '#5B6785' },
  saveBtn: { marginHorizontal: 16 },
});
