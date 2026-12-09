import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, TextInput, Linking, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage, translate } from '../../i18n';
import { radius } from '../../theme';
const QUICK_HELP = [
  { icon: 'wallet-outline',        color: '#1669ef', id: 'payment', label: 'Payment & Settlement', bg: '#eff6ff', msg: 'Hi, I have a query about my payment or settlement.' },
  { icon: 'receipt-outline',       color: '#EA580C', id: 'order', label: 'Order Issues',         bg: '#FFF7ED', msg: 'Hi, I have an issue with an order.' },
  { icon: 'cube-outline',          color: '#15803D', id: 'product', label: 'Product Issues',       bg: '#F0FDF4', msg: 'Hi, I have an issue with my product listing.' },
  { icon: 'construct-outline',     color: '#8B5CF6', id: 'tech', label: 'Technical Issues',     bg: '#F5F3FF', msg: 'Hi, I am facing a technical issue with the app.' },
  { icon: 'person-circle-outline', color: '#DC2626', id: 'account', label: 'Account Issues',       bg: '#FEF2F2', msg: 'Hi, I have an issue with my vendor account.' },
];

// English text here; shown through vhelp.faq.<id> in en.js / te.js.
const FAQS = [
  {
    id: 'payments',
    q: 'How do I receive payments?',
    a: 'Payments are settled to your bank account every Monday. You can view your settlement history in the Earnings & Settlements section.',
  },
  {
    id: 'accept',
    q: 'How do I accept or reject an order?',
    a: 'Go to Orders tab → tap the order → use Accept or Reject buttons at the bottom. You must respond within 30 minutes.',
  },
  {
    id: 'products',
    q: 'How do I add or edit products?',
    a: 'Go to Products tab → tap "+ Add New Product" to add, or tap ✏️ on any product to edit it.',
  },
  {
    id: 'openclose',
    q: 'How do I open or close my shop?',
    a: 'On the Dashboard, use the Shop Status toggle to open or close your shop instantly.',
  },
  {
    id: 'fee',
    q: 'What is the platform fee?',
    a: 'Univerin charges commission per order: Vegetables 3%, Groceries 6%, Restaurant/Bakery/FastFood 20%. GST at 18% applies on commission.',
  },
  {
    id: 'approval',
    q: 'When will my shop be approved?',
    a: 'Shop approval usually takes within 24 hours after registration. Contact support if it takes longer.',
  },
  {
    id: 'tcs',
    q: 'What is TCS deduction?',
    a: 'TCS (Tax Collected at Source) at 1% is deducted as per Section 52 of CGST Act, 2017. TCS certificates are issued quarterly.',
  },
];

const WHATSAPP_NUMBER = '919000869619';
const SUPPORT_EMAIL   = 'contact@univerin.in';
const SUPPORT_PHONE   = '9000869619';

const openWhatsApp = (msg = 'Hi, I am a Univerin vendor and need support.') => {
  const url = `whatsapp://send?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(msg)}`;
  Linking.canOpenURL(url)
    .then(supported => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Linking.openURL(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`);
      }
    })
    .catch(() => Alert.alert(translate('common.error'), translate('vhelp.could_not_open_whatsapp')));
};

const openEmail = () => {
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Vendor Support Request`)
    .catch(() => Alert.alert(translate('common.error'), translate('vhelp.could_not_open_email_app')));
};

const openCall = () => {
  Linking.openURL(`tel:${SUPPORT_PHONE}`)
    .catch(() => Alert.alert(translate('common.error'), translate('vhelp.could_not_open_phone_app')));
};

export default function VendorHelpScreen({ navigation }) {
  const { t } = useLanguage();
  const [search, setSearch]           = useState('');
  const [expandedFaq, setExpandedFaq] = useState(null);

  const faqs = FAQS.map(f => ({ ...f, q: t(`vhelp.faq.${f.id}.q`), a: t(`vhelp.faq.${f.id}.a`) }));
  const filteredFaqs = faqs.filter(f =>
    f.q.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#111" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('vhelp.help_support')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>



        {/* Search */}
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder={t('vhelp.search_help_topics')}
            placeholderTextColor="#6B7280"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Quick Help */}
        <Text style={styles.sectionTitle}>{t('vhelp.quick_help')}</Text>
        <View style={styles.quickList}>
          {QUICK_HELP.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.quickItem, index < QUICK_HELP.length - 1 && styles.quickItemBorder]}
              onPress={() => Alert.alert(t('vhelp.help'), t(`vhelp.topicMsg.${item.id}`))}
            >
              <View style={[styles.quickIconBox, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <Text style={styles.quickLabel}>{t(`vhelp.topic.${item.id}`)}</Text>
              <Text style={styles.quickArrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* FAQs */}
        <Text style={styles.sectionTitle}>{t('vhelp.frequently_asked_questions')}</Text>
        <View style={styles.faqCard}>
          {filteredFaqs.length === 0 ? (
            <View style={styles.noResult}>
              <Text style={styles.noResultText}>{t('vhelp.no_results_found')}</Text>

            </View>
          ) : (
            filteredFaqs.map((faq, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.faqItem,
                  index < filteredFaqs.length - 1 && styles.faqItemBorder,
                ]}
                onPress={() => setExpandedFaq(expandedFaq === index ? null : index)}
              >
                <View style={styles.faqRow}>
                  <Text style={styles.faqQuestion}>{faq.q}</Text>
                  <Text style={styles.faqArrow}>
                    {expandedFaq === index ? '▲' : '▼'}
                  </Text>
                </View>
                {expandedFaq === index && (
                  <Text style={styles.faqAnswer}>{faq.a}</Text>
                )}
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Contact Support */}
        <Text style={styles.sectionTitle}>{t('vhelp.contact_us')}</Text>
        <View style={styles.contactCard}>


          {/* Email */}
          <TouchableOpacity style={[styles.contactItem, styles.contactItemBorder]} onPress={openEmail}>
            <View style={[styles.contactIconBox, { backgroundColor: '#eff6ff' }]}>
              <Text style={styles.contactIcon}>📧</Text>
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{t('vhelp.email')}</Text>
              <Text style={styles.contactSub}>{SUPPORT_EMAIL}</Text>
            </View>
            <Text style={styles.contactArrow}>›</Text>
          </TouchableOpacity>

          {/* Call */}
          <TouchableOpacity style={styles.contactItem} onPress={openCall}>
            <View style={[styles.contactIconBox, { backgroundColor: '#fef9c3' }]}>
              <Text style={styles.contactIcon}>📞</Text>
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{t('vhelp.call_us')}</Text>
              <Text style={styles.contactSub}>{t('vhelp.mon_sat_9am_6pm')}</Text>
            </View>
            <Text style={styles.contactArrow}>›</Text>
          </TouchableOpacity>

        </View>

        {/* Address */}
        <View style={styles.addressCard}>
          <Text style={styles.addressTitle}>{t('vhelp.registered_address')}</Text>
          <Text style={styles.addressText}>{t('vhelp.univerin_private_limited')}</Text>
          <Text style={styles.addressText}>{t('vhelp.4_11_sankarapuram_govindampalli')}</Text>
          <Text style={styles.addressText}>{t('vhelp.obulavaripalle_516105')}</Text>
          <Text style={styles.addressText}>{t('vhelp.andhra_pradesh_india')}</Text>
          <Text style={styles.addressText}>{t('vhelp.gstin_37aadcu8846j1zp')}</Text>
        </View>

        <View style={{ height: 80 }} />
      </ScrollView>
      {/* Bottom Tab */}
      <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingBottom: 20, paddingTop: 10 }}>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('VendorHome')}>
          <Ionicons name="home-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#6B7280' }}>{t('vhelp.home')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('VendorOrders')}>
          <Ionicons name="receipt-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#6B7280' }}>{t('vhelp.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('VendorProducts')}>
          <Ionicons name="cube-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#6B7280' }}>{t('vhelp.products')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('VendorProfile')}>
          <Ionicons name="person-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#6B7280' }}>{t('vhelp.profile')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#F6F7F9' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backBtn:     { width: 36, height: 36, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },

  whatsappBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#25D366', margin: 16, borderRadius: radius.lg, padding: 16,
  },
  whatsappLeft:      { flexDirection: 'row', alignItems: 'center', gap: 12 },
  whatsappIcon:      { fontSize: 28 },
  whatsappTitle:     { fontSize: 15, fontWeight: 'bold', color: '#fff' },
  whatsappSub:       { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  whatsappBadge:     { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  whatsappBadgeText: { fontSize: 12, color: '#fff', fontWeight: '600' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: radius.md,
    marginHorizontal: 16, marginBottom: 16, padding: 12,
  },
  searchIcon:  { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#111' },

  sectionTitle: {
    fontSize: 15, fontWeight: 'bold', color: '#111',
    marginHorizontal: 16, marginBottom: 10, marginTop: 4,
  },

  quickList:       { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 16, overflow: 'hidden' },
  quickItem:       { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  quickItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  quickIconBox:    { width: 40, height: 40, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  quickIcon:       { fontSize: 20 },
  quickLabel:      { flex: 1, fontSize: 14, fontWeight: '500', color: '#111' },
  quickArrow:      { fontSize: 20, color: '#6B7280' },

  faqCard:       { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 16, overflow: 'hidden' },
  faqItem:       { padding: 16 },
  faqItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  faqRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQuestion:   { fontSize: 14, fontWeight: '600', color: '#111', flex: 1, paddingRight: 8 },
  faqArrow:      { fontSize: 12, color: '#6B7280' },
  faqAnswer:     { fontSize: 13, color: '#4B5563', marginTop: 10, lineHeight: 20 },

  noResult:     { padding: 24, alignItems: 'center' },
  noResultText: { fontSize: 14, color: '#6B7280', marginBottom: 8 },
  noResultLink: { fontSize: 14, color: '#25D366', fontWeight: '600' },

  contactCard:       { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 16, overflow: 'hidden' },
  contactItem:       { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  contactItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  contactIconBox:    { width: 44, height: 44, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  contactIcon:       { fontSize: 22 },
  contactInfo:       { flex: 1 },
  contactTitle:      { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 },
  contactSub:        { fontSize: 12, color: '#6B7280' },
  contactArrow:      { fontSize: 20, color: '#6B7280' },

  addressCard:  { backgroundColor: '#fff', borderRadius: radius.lg, marginHorizontal: 16, marginBottom: 16, padding: 16 },
  addressTitle: { fontSize: 14, fontWeight: 'bold', color: '#111', marginBottom: 10 },
  addressText:  { fontSize: 13, color: '#4B5563', lineHeight: 22 },
});