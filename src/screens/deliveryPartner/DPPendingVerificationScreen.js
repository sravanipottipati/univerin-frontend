import React from 'react';
import { View, StyleSheet, TouchableOpacity, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
export default function DPPendingVerificationScreen() {
  const { t } = useLanguage();
  const { logout } = useAuth();

  const handleLogout = () => {
    Alert.alert(t('dppend.logout'), t('dppend.are_you_sure_you_want'), [
      { text: t('dppend.cancel'), style: 'cancel' },
      { text: t('dppend.logout'), style: 'destructive', onPress: async () => await logout() },
    ]);
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <Ionicons name="time-outline" size={56} color="#f59e0b" />
      <Text style={styles.title}>{t('dppend.verification_in_progress')}</Text>
      <Text style={styles.subtitle}>
        {t('dppend.thanks_for_submitting_your_documents')}
      </Text>
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>{t('dppend.logout')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: '#F5F7FC' },
  title: { fontSize: 20, fontWeight: '700', color: '#0B1F4D', marginTop: 16, marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#5B6785', textAlign: 'center', lineHeight: 20, marginBottom: 32 },
  logoutBtn: {
    borderWidth: 1, borderColor: '#1669ef', borderRadius: radius.md,
    paddingHorizontal: 24, paddingVertical: 12,
  },
  logoutText: { color: '#1669ef', fontSize: 15, fontWeight: '700' },
});