import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius } from '../../theme';
import BottomSpace from '../../components/BottomSpace';

const sections = [
  {
    title: '1. Order Cancellation',
    content: [
      'Before the restaurant accepts: cancel any time, full refund.',
      'After the restaurant accepts but before cooking starts: cancel with an OTP sent to your phone, full refund.',
      'After cooking starts: contact Univerin support.',
      'If the restaurant rejects the order or does not accept it in 10 minutes, it is cancelled automatically with a full refund.',
      'To cancel, go to My Orders → Order Details → Cancel Order.',
    ],
  },
  {
    title: '2. Refund Policy',
    content: [
      'For COD orders — no advance payment, so no refund processing needed.',
      'In case of wrong or damaged products — contact support within 24 hours.',
      'Refund disputes are resolved within 3–5 business days.',
      'A full refund includes the platform fee and delivery charges.',
      'Refunds go to your original payment method in 5–7 working days.',
      'Contact: contact@univerin.in for all refund queries.',
    ],
  },
  {
    title: '3. Return Policy',
    content: [
      'Returns are accepted for wrong or damaged items only.',
      'Report the issue within 24 hours of delivery with photo evidence.',
      'Perishable items (food) cannot be returned once delivered.',
      'Return pickup will be arranged by Univerin support team.',
    ],
  },
  {
    title: '4. Non-Refundable Items',
    content: [
      'Orders cancelled after cooking has started, unless support approves a refund.',
      'Delivered food, unless it was wrong or damaged and reported within 24 hours.',
    ],
  },
  {
    title: '5. How to Raise a Refund Request',
    content: [
      'Step 1: Go to My Orders → tap the order.',
      'Step 2: Tap "Report Issue" or contact support.',
      'Step 3: Describe the issue and attach photo if applicable.',
      'Step 4: Our team will review and respond within 24 hours.',
      'Step 5: An approved refund reaches you in 5–7 working days.',
    ],
  },
  {
    title: '6. Contact for Refunds',
    content: [
      'Email: contact@univerin.in',
      'Phone: 9000869619',
      'WhatsApp: +91 9000869619',
      'Support hours: Mon–Sat, 9AM – 6PM',
    ],
  },
];

export default function RefundPolicyScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#111" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Refund & Cancellation</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Banner */}
        <View style={styles.banner}>
          <Text style={styles.bannerIcon}>↩️</Text>
          <Text style={styles.bannerTitle}>Refund & Cancellation Policy</Text>
          <Text style={styles.bannerSub}>Univerin Private Limited</Text>
          <Text style={styles.bannerDate}>Effective Date: 28 April 2026</Text>
        </View>

        {/* Intro */}
        <View style={styles.introCard}>
          <Text style={styles.introText}>
            We want you to have a great experience with Univerin. If something goes wrong
            with your order, we're here to help. Please read our refund and cancellation
            policy below.
          </Text>
        </View>

        {/* Sections */}
        {sections.map((section, index) => (
          <View key={index} style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.content.map((point, i) => (
              <View key={i} style={styles.pointRow}>
                <View style={styles.bullet} />
                <Text style={styles.pointText}>{point}</Text>
              </View>
            ))}
          </View>
        ))}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Univerin Private Limited</Text>
          <Text style={styles.footerText}>GSTIN: 37AADCU8846J1ZP</Text>
          <Text style={styles.footerText}>contact@univerin.in | 9000869619</Text>
          <Text style={styles.footerText}>univerin.in</Text>
        </View>

        <BottomSpace h={40} />
      </ScrollView>
    </SafeAreaView>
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
  scroll:      { padding: 16 },

  banner: {
    backgroundColor: '#ea580c', borderRadius: radius.lg, padding: 24,
    alignItems: 'center', marginBottom: 16,
  },
  bannerIcon:  { fontSize: 36, marginBottom: 8 },
  bannerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  bannerSub:   { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginBottom: 4 },
  bannerDate:  { fontSize: 12, color: 'rgba(255,255,255,0.7)' },

  introCard: {
    backgroundColor: '#fff', borderRadius: radius.md, padding: 16, marginBottom: 12,
    borderLeftWidth: 4, borderLeftColor: '#ea580c',
  },
  introText: { fontSize: 13, color: '#4B5563', lineHeight: 20 },

  sectionCard:  { backgroundColor: '#fff', borderRadius: radius.md, padding: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#ea580c', marginBottom: 12 },
  pointRow:     { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  bullet: {
    width: 6, height: 6, borderRadius: radius.sm, backgroundColor: '#ea580c',
    marginTop: 6, marginRight: 10, flexShrink: 0,
  },
  pointText: { fontSize: 13, color: '#444', lineHeight: 20, flex: 1 },

  footer: {
    backgroundColor: '#fff', borderRadius: radius.md, padding: 16,
    alignItems: 'center', marginTop: 8,
  },
  footerText: { fontSize: 12, color: '#6B7280', marginBottom: 4 },
});
