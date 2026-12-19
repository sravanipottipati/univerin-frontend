import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, Linking, 
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage, translate } from '../../i18n';
import { colors, radius } from '../../theme';
import ScreenHeader from '../../components/ScreenHeader';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
const QUICK_HELP = [
  { icon: 'location-outline', label: 'Track Order', key: 'help.topicTrack', msg: 'Hi, I need help tracking my order.', useIonicon: true },
  { icon: 'refresh-outline', label: 'Return & Refund', key: 'help.topicReturn', msg: 'Hi, I want to request a return or refund.', useIonicon: true },
  { icon: 'card-outline', label: 'Payment Issue', key: 'help.topicPayment', msg: 'Hi, I am facing a payment issue.', useIonicon: true },
  { icon: 'storefront-outline', label: 'Shop Issue', key: 'help.topicShop', msg: 'Hi, I want to report an issue with a shop.', useIonicon: true },
];

// English text here; each question and answer is shown through help.faq.<id> in en.js / te.js.
const FAQS = [
  {
    id: 'track',
    q: 'How do I track my order?',
    a: 'Go to My Orders → tap your order → you can see live status updates.',
  },
  {
    id: 'cancel',
    q: 'Can I cancel my order?',
    a: 'You can cancel before the vendor accepts your order. Go to My Orders → Order Details → Cancel.',
  },
  {
    id: 'payment',
    q: 'What payment methods are accepted?',
    a: 'You can pay online by UPI, cards or net banking.',
  },
  {
    id: 'address',
    q: 'How do I change my delivery address?',
    a: 'You can update your address during checkout before placing the order.',
  },
  {
    id: 'vendor',
    q: 'How do I become a vendor?',
    a: 'Register as a vendor from the signup screen. Your shop will be reviewed and approved within 24 hours.',
  },
  {
    id: 'time',
    q: 'How long does delivery take?',
    a: 'Delivery typically takes 30–60 minutes depending on the shop and your location.',
  },
  {
    id: 'damaged',
    q: 'What if I receive a wrong or damaged item?',
    a: 'Contact us within 24 hours via WhatsApp or email with a photo. We will resolve it within 3–5 business days.',
  },
];

const WHATSAPP_NUMBER = '919000869619';
const SUPPORT_EMAIL   = 'support@univerin.in';
const SUPPORT_PHONE   = '9000869619';

const openWhatsApp = (msg = 'Hi, I need help with my Univerin order.') => {
  const url = `whatsapp://send?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(msg)}`;
  Linking.canOpenURL(url)
    .then(supported => {
      if (supported) {
        Linking.openURL(url);
      } else {
        // fallback to web whatsapp
        Linking.openURL(
          `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`
        );
      }
    })
    .catch(() => Alert.alert(translate('common.error'), translate('vhelp.could_not_open_whatsapp')));
};

const openEmail = (subject = 'Univerin Support Request') => {
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`)
    .catch(() => Alert.alert(translate('common.error'), translate('vhelp.could_not_open_email_app')));
};

const openCall = () => {
  Linking.openURL(`tel:${SUPPORT_PHONE}`)
    .catch(() => Alert.alert(translate('common.error'), translate('vhelp.could_not_open_phone_app')));
};

export default function HelpSupportScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const [search, setSearch]         = useState('');
  const [expandedFaq, setExpandedFaq] = useState(null);

  const faqs = FAQS.map(f => ({ ...f, q: t(`help.faq.${f.id}.q`), a: t(`help.faq.${f.id}.a`) }));
  const filteredFaqs = faqs.filter(f =>
    f.q.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>

      {/* Header */}
      <ScreenHeader title={t('help.help_support')} onBack={() => navigation.goBack()} />

      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: kb.bottomPad }} keyboardShouldPersistTaps="handled">

        

        {/* Search */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#5B6785" />
          <TextInput
            style={styles.searchInput}
            placeholder={t('help.search_help_topics')}
            placeholderTextColor="#5B6785"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Quick Help */}
        <Text style={styles.sectionTitle}>{t('help.quick_help')}</Text>
        <View style={styles.quickGrid}>
          {QUICK_HELP.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.quickCard}
              onPress={() => openEmail(item.label)}
            >
              {item.useIonicon ? <Ionicons name={item.icon} size={22} color="#555" style={{marginBottom: 8}} /> : <Text style={styles.quickIcon}>{item.icon}</Text>}
              <Text style={styles.quickLabel}>{t(item.key)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* FAQs */}
        <Text style={styles.sectionTitle}>{t('help.frequently_asked_questions')}</Text>
        <View style={styles.faqCard}>
          {filteredFaqs.length === 0 ? (
            <View style={styles.noResult}>
              <Text style={styles.noResultText}>{t('help.no_results_found')}</Text>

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
        <Text style={styles.sectionTitle}>{t('help.contact_us')}</Text>
        <View style={styles.contactCard}>

          {/* Email */}
          <TouchableOpacity style={styles.contactItem} onPress={openEmail}>
            <View style={[styles.contactIconBox, { backgroundColor: '#EAF1FE' }]}>
              <Ionicons name="mail-outline" size={24} color="#1669EF" />
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{t('help.email')}</Text>
              <Text style={styles.contactSub}>{SUPPORT_EMAIL}</Text>
            </View>
            <Text style={styles.contactArrow}>›</Text>
          </TouchableOpacity>

          <View style={styles.contactDivider} />

          {/* Call */}
          <TouchableOpacity style={styles.contactItem} onPress={openCall}>
            <View style={[styles.contactIconBox, { backgroundColor: '#fef9c3' }]}>
              <Ionicons name="call-outline" size={24} color="#15803D" />
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactTitle}>{t('help.call_us')}</Text>
              <Text style={styles.contactSub}>{t('help.mon_sat_9am_6pm')}</Text>
            </View>
            <Text style={styles.contactArrow}>›</Text>
          </TouchableOpacity>

        </View>

        {/* Address */}
        <View style={styles.addressCard}>
          <Text style={styles.addressTitle}>{t('help.registered_address')}</Text>
          <Text style={styles.addressText}>{t('help.univerin_private_limited')}</Text>
          <Text style={styles.addressText}>{t('help.4_11_sankarapuram_govindampalli')}</Text>
          <Text style={styles.addressText}>{t('help.obulavaripalle_516105')}</Text>
          <Text style={styles.addressText}>{t('help.andhra_pradesh_india')}</Text>
          <Text style={styles.addressText}>{t('help.gstin_37aadcu8846j1zp')}</Text>
        </View>

        <View style={{ height: 80 }} />
      </ScrollView>
      {/* Bottom Tab */}
      <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)', paddingBottom: Math.max(insets.bottom, 20), paddingTop: 10 }}>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Home' })}>
          <Ionicons name="home-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('help.home')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Cart' })}>
          <Ionicons name="cart-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('help.cart')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'MyOrders' })}>
          <Ionicons name="receipt-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('help.orders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })}>
          <Ionicons name="person-outline" size={25} color="#9CA3AF" />
          <Text style={{ fontSize: 12, color: '#5B6785' }}>{t('help.profile')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2',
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
  whatsappBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4,
  },
  whatsappBadgeText: { fontSize: 12, color: '#fff', fontWeight: '600' },

  searchBar: { marginTop: 16, marginBottom: 16, marginHorizontal: 16,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: radius.md,
      padding: 12,
  },
  searchIcon:  { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#111' },

  sectionTitle: {
    fontSize: 15, fontWeight: 'bold', color: '#111',
    marginHorizontal: 16, marginBottom: 12, marginTop: 4,
  },

  quickGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    paddingHorizontal: 12, marginBottom: 8,
  },
  quickCard: {
    width: '45%', backgroundColor: colors.surface, borderRadius: radius.lg,
    margin: '2.5%', padding: 16, alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  quickIcon:  { fontSize: 28, marginBottom: 8 },
  quickLabel: { fontSize: 13, fontWeight: '600', color: '#111', textAlign: 'center' },

  faqCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    marginHorizontal: 16, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  faqItem:       { padding: 16 },
  faqItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F7FC' },
  faqRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQuestion:   { fontSize: 14, fontWeight: '600', color: '#111', flex: 1, paddingRight: 8 },
  faqArrow:      { fontSize: 12, color: '#5B6785' },
  faqAnswer:     { fontSize: 13, color: '#42506F', marginTop: 10, lineHeight: 20 },

  noResult:     { padding: 24, alignItems: 'center' },
  noResultText: { fontSize: 14, color: '#5B6785', marginBottom: 8 },
  noResultLink: { fontSize: 14, color: '#25D366', fontWeight: '600' },

  contactCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    marginHorizontal: 16, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  contactItem:    { flexDirection: 'row', alignItems: 'center', padding: 16 },
  contactDivider: { height: 1, backgroundColor: '#F5F7FC', marginHorizontal: 16 },
  contactIconBox: {
    width: 44, height: 44, borderRadius: radius.pill,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  contactIcon:  { fontSize: 22 },
  contactInfo:  { flex: 1 },
  contactTitle: { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 },
  contactSub:   { fontSize: 12, color: '#5B6785' },
  contactArrow: { fontSize: 20, color: '#5B6785' },

  addressCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    marginHorizontal: 16, marginBottom: 16, padding: 16, borderWidth: 1, borderColor: colors.line },
  addressTitle: { fontSize: 14, fontWeight: 'bold', color: '#111', marginBottom: 10 },
  addressText:  { fontSize: 13, color: '#42506F', lineHeight: 22 },
});