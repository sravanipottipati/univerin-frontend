import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import BottomSpace from '../../components/BottomSpace';
const VEHICLE_TYPES = [
  { id: 'bike',    label: 'Bike',    icon: 'bicycle' },
  { id: 'scooter', label: 'Scooter', icon: 'speedometer-outline' },
  { id: 'bicycle', label: 'Bicycle', icon: 'bicycle-outline' },
];

export default function DPVehicleDetailsScreen({ navigation }) {
  const { t } = useLanguage();
  const [vehicleType, setVehicleType] = useState('bike');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [loading, setLoading] = useState(false);
  // Founder, 11 Dec 2026: every delivery partner works in one town.
  const [towns, setTowns] = useState([]);
  const [town, setTown] = useState('');

  useEffect(() => {
    client.get('/towns/').then((r) => setTowns(r.data?.towns || [])).catch(() => {});
    client.get('/users/profile/').then((r) => { if (r.data?.town) setTown(r.data.town); }).catch(() => {});
  }, []);

  const handleContinue = async () => {
    if (!vehicleNumber.trim()) {
      return Alert.alert(t('dpveh.error'), t('dpveh.please_enter_your_vehicle_registration'));
    }
    if (towns.length && !town) {
      return Alert.alert(t('dpveh.error'), t('dpveh.chooseTown'));
    }
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (town) await client.patch('/users/profile/', { town });
      await client.post(
        '/dp/onboarding/vehicle/',
        { vehicle_type: vehicleType, vehicle_number: vehicleNumber.trim().toUpperCase() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      navigation.navigate('DPDocumentUpload');
    } catch (e) {
      const msg = e.response?.data?.error || t('dpveh.saveFailed');
      Alert.alert(t('dpveh.error'), msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <StatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.inner} showsVerticalScrollIndicator={false}>
        <Text style={styles.step}>{t('dpreg.stepOf', { n: 2, total: 3 })}</Text>
        <Text style={styles.title}>{t('dpveh.vehicle_details')}</Text>
        <Text style={styles.subtitle}>{t('dpveh.tell_us_what_you_ll')}</Text>

        {towns.length > 0 && (
          <>
            <Text style={styles.label}>{t('dpveh.yourTown')}</Text>
            <View style={styles.townRow}>
              {towns.map((name) => (
                <TouchableOpacity key={name} style={[styles.townChip, town === name && styles.typeCardActive]} onPress={() => setTown(name)}>
                  <Text style={[styles.typeLabel, town === name && styles.typeLabelActive]}>{name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <Text style={styles.label}>{t('dpveh.vehicle_type')}</Text>
        <View style={styles.typeRow}>
          {VEHICLE_TYPES.map((v) => (
            <TouchableOpacity
              key={v.id}
              style={[styles.typeCard, vehicleType === v.id && styles.typeCardActive]}
              onPress={() => setVehicleType(v.id)}
            >
              <Ionicons name={v.icon} size={26} color={vehicleType === v.id ? '#1669ef' : '#5B6785'} />
              <Text style={[styles.typeLabel, vehicleType === v.id && styles.typeLabelActive]}>{t(`dpveh.type.${v.id}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>{t('dpveh.vehicle_registration_number')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('dpveh.e_g_ts09ab1234')}
          value={vehicleNumber}
          onChangeText={setVehicleNumber}
          autoCapitalize="characters"
        />

        <Button
          onPress={handleContinue}
          disabled={loading}
          loading={loading}
          style={styles.primaryBtn}
        >
          {t('dpveh.continue')}
        </Button>
        <BottomSpace have={24} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },
  inner: { flexGrow: 1, padding: 24 },
  title: { fontSize: 22, fontWeight: '800', color: '#0B1F4D', marginBottom: 4, marginTop: 4 },
  step: { fontSize: 12, fontWeight: '700', color: '#1257C7', backgroundColor: '#EAF1FE', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', marginTop: 32 },
  subtitle: { fontSize: 14, color: '#5B6785', marginBottom: 24 },
  label: { fontSize: 13, fontWeight: '600', color: '#42506F', marginBottom: 10, marginTop: 8 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  typeCard: {
    flex: 1, borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, backgroundColor: '#fff',
    paddingVertical: 16, alignItems: 'center', gap: 6,
  },
  typeCardActive: { borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  townRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  townChip: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 16 },
  typeLabel: { fontSize: 13, color: '#5B6785', fontWeight: '600' },
  typeLabelActive: { color: '#1669ef' },
  input: {
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0B1F4D', backgroundColor: '#fff',
  },
  primaryBtn: { marginTop: 28 },
});