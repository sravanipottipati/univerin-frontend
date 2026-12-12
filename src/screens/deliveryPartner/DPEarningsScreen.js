import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
export default function DPEarningsScreen({ navigation }) {
  const { t } = useLanguage();
  const [earnings, setEarnings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('access_token');
        const res = await client.get('/dp/earnings/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setEarnings(res.data);
      } catch (e) {
        // leave as null, show zero state
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1669ef" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Ionicons name="chevron-back" size={22} color="#1669ef" />
        <Text style={styles.backBtnText}>{t('dpearn.back')}</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{t('dpearn.earnings')}</Text>

      <View style={styles.todayCard}>
        <Text style={styles.todayLabel}>{t('dpearn.today_s_earnings')}</Text>
        <Text style={styles.todayAmount}>₹{earnings?.today_earnings || '0'}</Text>
        <Text style={styles.todayDeliveries}>
          {earnings?.today_deliveries || 0} {earnings?.today_deliveries === 1 ? 'delivery' : 'deliveries'}{' '}{t('dpearn.today')}
        </Text>
        {Number(earnings?.today_incentives) > 0 && (
          <Text style={styles.todayDeliveries}>{t('dpearn.incentivesToday', { amount: earnings.today_incentives })}</Text>
        )}
      </View>

      {earnings?.rating?.count > 0 && (
        <View style={styles.allTimeCard}>
          <View style={styles.allTimeRow}>
            <Ionicons name="star" size={20} color="#F59E0B" />
            <Text style={styles.allTimeLabel}>{t('dpearn.myRating')}</Text>
          </View>
          <Text style={styles.allTimeAmount}>{earnings.rating.average} ★</Text>
          <Text style={styles.allTimeDeliveries}>
            {t('dpearn.ratingFrom', { n: earnings.rating.count })}{earnings.rating.top_tags?.length ? ` · ${earnings.rating.top_tags.slice(0, 3).map((x) => t(`rate.dpTag.${x.tag}`)).join(', ')}` : ''}
          </Text>
        </View>
      )}

      <View style={styles.allTimeCard}>
        <View style={styles.allTimeRow}>
          <Ionicons name="wallet-outline" size={20} color="#6B7280" />
          <Text style={styles.allTimeLabel}>{t('dpearn.all_time_earnings')}</Text>
        </View>
        <Text style={styles.allTimeAmount}>₹{earnings?.all_time_earnings || '0'}</Text>
        <Text style={styles.allTimeDeliveries}>
          {earnings?.all_time_deliveries || 0}{' '}{t('dpearn.total_deliveries_completed')}
        </Text>
        {Number(earnings?.all_time_incentives) > 0 && (
          <Text style={styles.allTimeDeliveries}>{t('dpearn.incentivesAll', { amount: earnings.all_time_incentives })}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    marginBottom: 16, marginTop: 44, alignSelf: 'flex-start',
    paddingVertical: 8, paddingRight: 12,
  },
  backBtnText: { fontSize: 16, color: '#1669ef', fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 20 },
  todayCard: {
    backgroundColor: '#1669ef', borderRadius: radius.lg, padding: 20, marginBottom: 16,
  },
  todayLabel: { fontSize: 13, color: '#DBEAFE', fontWeight: '600' },
  todayAmount: { fontSize: 32, color: '#fff', fontWeight: '800', marginTop: 6 },
  todayDeliveries: { fontSize: 12, color: '#DBEAFE', marginTop: 6 },
  allTimeCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.lg, padding: 20,
  },
  allTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  allTimeLabel: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  allTimeAmount: { fontSize: 24, color: '#111827', fontWeight: '700' },
  allTimeDeliveries: { fontSize: 12, color: '#6B7280', marginTop: 4 },
});	