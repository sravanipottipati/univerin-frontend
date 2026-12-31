// Rider at the door saves the exact location into the customer's address (founder, 31 Dec 2026).
// The next order from this address then comes to this point, not to the middle of the town.
import React, { useState } from 'react';
import { TouchableOpacity, View, ActivityIndicator, StyleSheet } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import Alert from './AppAlert';
import client from '../api/client';
import { colors } from '../theme';

export default function SaveExactLocation({ orderId, rough, t }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error(t('exact.noGps'));
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      const r = await client.post(`/dp/orders/${orderId}/exact-location/`, {
        latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0),
      });
      setDone(true);
      Alert.alert(t('exact.savedTitle'), r.data?.message || t('exact.saved'));
    } catch (e) {
      Alert.alert(t('exact.failedTitle'), e.response?.data?.error || e.message || t('exact.failed'));
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <View style={[s.box, s.ok]}>
        <Ionicons name="checkmark-circle" size={18} color={colors.success700} />
        <Text style={[s.text, { color: colors.success700 }]}>{t('exact.savedShort')}</Text>
      </View>
    );
  }
  return (
    <TouchableOpacity style={[s.box, rough && s.warn]} onPress={save} disabled={busy} accessibilityRole="button">
      {busy ? <ActivityIndicator color={colors.brand700} /> : <Ionicons name="pin" size={18} color={rough ? '#B45309' : colors.brand700} />}
      <View style={{ flex: 1 }}>
        <Text style={[s.text, rough && { color: '#92400E' }]}>{t('exact.button')}</Text>
        <Text style={s.sub}>{rough ? t('exact.roughSub') : t('exact.sub')}</Text>
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: '#EEF4FF', borderWidth: 1, borderColor: '#C9DAFB' },
  warn: { backgroundColor: '#FFF7ED', borderColor: '#FCD9A8' },
  ok: { backgroundColor: '#E8F7EC', borderColor: '#BFE6CA' },
  text: { fontSize: 14, fontWeight: '800', color: colors.brand700 },
  sub: { fontSize: 12, color: '#5B6785', marginTop: 2 },
});
