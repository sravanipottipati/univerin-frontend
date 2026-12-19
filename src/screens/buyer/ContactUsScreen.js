import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, SafeAreaView, Linking, } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage, translate } from '../../i18n';
import { colors, radius } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';
import BottomSpace from '../../components/BottomSpace';
const SUPPORT_EMAIL = 'support@univerin.in';
const SUPPORT_PHONE = '9000869619';
// Grievance officer (E-Commerce Rules, 2020), from the founder, 19 Dec 2026.
const GRIEVANCE = { name: 'Amudala Subramanyam', phone: '9000869619', email: 'grievance@univerin.in' };

const openEmail = () => Linking.openURL('mailto:' + SUPPORT_EMAIL).catch(() => Alert.alert(translate('common.error'), translate('contact.emailFailed')));
const openCall = () => Linking.openURL('tel:' + SUPPORT_PHONE).catch(() => Alert.alert(translate('common.error'), translate('contact.phoneFailed')));

export default function ContactUsScreen({ navigation }) {
  const { t } = useLanguage();
  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title={t('contact.contact_us')} onBack={() => navigation.goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.banner}>
          <Ionicons name="headset-outline" size={40} color="#fff" />
          <Text style={styles.bannerTitle}>{t('contact.we_are_here_to_help')}</Text>
          <Text style={styles.bannerSub}>{t('contact.reach_us_via_email_or')}</Text>
        </View>
        <Text style={styles.sectionTitle}>{t('contact.get_in_touch')}</Text>
        <View style={styles.contactCard}>
          <TouchableOpacity style={styles.contactItem} onPress={openEmail}>
            <View style={[styles.contactIconBox, { backgroundColor: '#EAF1FE' }]}>
              <Ionicons name="mail-outline" size={24} color="#1669EF" />
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{t('contact.email')}</Text>
              <Text style={styles.contactSub}>{SUPPORT_EMAIL}</Text>
              <Text style={styles.contactHint}>{t('contact.response_within_24_hours')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity style={styles.contactItem} onPress={openCall}>
            <View style={[styles.contactIconBox, { backgroundColor: '#fef9c3' }]}>
              <Ionicons name="call-outline" size={24} color="#15803D" />
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{t('contact.call_us')}</Text>
              <Text style={styles.contactSub}>+91 {SUPPORT_PHONE}</Text>
              <Text style={styles.contactHint}>{t('contact.mon_sat_9am_6pm')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionTitle}>{t('contact.grievance')}</Text>
        <View style={styles.contactCard}>
          <TouchableOpacity style={styles.contactItem} onPress={() => Linking.openURL('mailto:' + GRIEVANCE.email).catch(() => Alert.alert(t('common.error'), t('contact.emailFailed')))}>
            <View style={[styles.contactIconBox, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="person-outline" size={24} color="#B45309" />
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{GRIEVANCE.name}</Text>
              <Text style={styles.contactSub}>{GRIEVANCE.email}</Text>
              <Text style={styles.contactSub}>+91 {GRIEVANCE.phone}</Text>
              <Text style={styles.contactHint}>{t('contact.grievanceHint')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionTitle}>{t('contact.business_information')}</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoRow}><Text style={styles.infoLabel}>{t('contact.company')}</Text><Text style={styles.infoValue}>{t('contact.univerin_private_limited')}</Text></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}><Text style={styles.infoLabel}>{t('contact.gstin')}</Text><Text style={styles.infoValue}>{t('contact.37aadcu8846j1zp')}</Text></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}><Text style={styles.infoLabel}>{t('contact.address')}</Text><Text style={styles.infoValue}>{t('contact.4_11_sankarapuram_govindampalli_obulavaripalle')}</Text></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}><Text style={styles.infoLabel}>{t('contact.support_hours')}</Text><Text style={styles.infoValue}>{t('contact.mon_sat_9am_6pm')}</Text></View>
        </View>
        <BottomSpace h={40} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  scroll: { padding: 16 },
  banner: { backgroundColor: '#1669ef', borderRadius: radius.lg, padding: 24, alignItems: 'center', marginBottom: 16 },
  bannerIcon: { fontSize: 36, marginBottom: 8 },
  bannerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  bannerSub: { fontSize: 14, color: 'rgba(255,255,255,0.85)' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#111', marginBottom: 12, marginTop: 4 },
  contactCard: { backgroundColor: colors.surface, borderRadius: radius.lg, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  contactItem: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  contactIconBox: { width: 48, height: 48, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  contactIcon: { fontSize: 24 },
  contactInfo: { flex: 1 },
  contactTitle: { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 },
  contactSub: { fontSize: 13, color: '#42506F', marginBottom: 2 },
  contactHint: { fontSize: 12, color: '#5B6785' },
  divider: { height: 1, backgroundColor: '#F5F7FC', marginHorizontal: 16 },
  infoCard: { backgroundColor: colors.surface, borderRadius: radius.lg, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  infoRow: { flexDirection: 'row', padding: 16, gap: 12 },
  infoLabel: { fontSize: 13, color: '#5B6785', width: 100, flexShrink: 0 },
  infoValue: { fontSize: 13, color: '#111', flex: 1, fontWeight: '500' },
});
