import React from 'react';
import { View, Text, StyleSheet, ScrollView, Linking, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
export default function DPHelpScreen({ navigation }) {
  const { t } = useLanguage();
  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }}>
      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Ionicons name="chevron-back" size={22} color="#1669ef" />
        <Text style={styles.backBtnText}>{t('dphelp.back')}</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{t('dphelp.help_support')}</Text>
      <Text style={styles.subtitle}>{t('dphelp.we_re_here_to_help')}</Text>

      <TouchableOpacity style={styles.contactCard} onPress={() => Linking.openURL('tel:+919010056936')}>
        <Ionicons name="call-outline" size={22} color="#1669ef" />
        <View style={{ flex: 1 }}>
          <Text style={styles.contactTitle}>{t('dphelp.call_support')}</Text>
          <Text style={styles.contactSubtext}>{t('dphelp.available_9_am_9_pm')}</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity style={styles.contactCard} onPress={() => Linking.openURL('mailto:contact@univerin.in')}>
        <Ionicons name="mail-outline" size={22} color="#1669ef" />
        <View style={{ flex: 1 }}>
          <Text style={styles.contactTitle}>{t('dphelp.email_support')}</Text>
          <Text style={styles.contactSubtext}>{t('dphelp.contact_univerin_in')}</Text>
        </View>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>{t('dphelp.common_questions')}</Text>
      <View style={styles.faqItem}>
        <Text style={styles.faqQ}>{t('dphelp.what_if_a_customer_isn')}</Text>
        <Text style={styles.faqA}>{t('dphelp.contact_support_immediately_using_the')}</Text>
      </View>
      <View style={styles.faqItem}>
        <Text style={styles.faqQ}>{t('dphelp.what_if_the_delivery_otp')}</Text>
        <Text style={styles.faqA}>{t('dphelp.double_check_with_the_customer')}</Text>
      </View>
      <View style={styles.faqItem}>
        <Text style={styles.faqQ}>{t('dphelp.when_will_my_earnings_be')}</Text>
        <Text style={styles.faqA}>{t('dphelp.settlement_details_will_be_shared')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    marginBottom: 16, marginTop: 44, alignSelf: 'flex-start',
    paddingVertical: 8, paddingRight: 12,
  },
  backBtnText: { fontSize: 16, color: '#1669ef', fontWeight: '600' },
  title: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 4 },
  subtitle: { fontSize: 13, color: '#6B7280', marginBottom: 20 },
  contactCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.md, padding: 14, marginBottom: 10,
  },
  contactTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  contactSubtext: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 20, marginBottom: 10 },
  faqItem: { marginBottom: 14 },
  faqQ: { fontSize: 13, fontWeight: '700', color: '#111827', marginBottom: 4 },
  faqA: { fontSize: 13, color: '#6B7280', lineHeight: 18 },
});