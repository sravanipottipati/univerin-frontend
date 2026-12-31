import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import client from '../../api/client';
import * as Location from 'expo-location';
import { getDevicePosition } from '../../utils/location';
import { townOf } from '../../utils/townArea';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader, { HeaderIcon } from '../../components/ScreenHeader';
import BottomSpace from '../../components/BottomSpace';
const LABELS = ['Home', 'Work', 'Other'];

export default function AddressScreen({ navigation, route }) {
  const { t } = useLanguage();
  const [addresses, setAddresses]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [modalVisible, setModal]    = useState(false);
  const [editAddress, setEdit]      = useState(null);
  const [label, setLabel]           = useState('Home');
  const [fullAddress, setFullAddr]  = useState('');
  const [town, setTown]             = useState('');
  const [pincode, setPincode]       = useState('');
  const [point, setPoint]           = useState(null);   // the exact map point, saved with the address (31 Dec 2026)
  const [state, setState]           = useState('Andhra Pradesh');
  const [saving, setSaving]         = useState(false);

  const [locating, setLocating] = useState(false);

  const useCurrentLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('addr.permission_denied'), t('addr.please_allow_location_access'));
        return;
      }
      const position = await getDevicePosition({ precise: true });
      if (!position) throw new Error('Location unavailable');
      const { latitude, longitude } = position;
      const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (geo && geo.length > 0) {
        const g = geo[0];
        const addr = [g.name, g.street, g.district, g.city, g.region].filter(Boolean).join(', ');
        setFullAddr(addr);
        setTown((await townOf(latitude, longitude)) || g.city || g.district || g.region || '');
        setPincode(g.postalCode || '');
      }
    } catch (e) {
      Alert.alert(t('addr.error'), t('addr.could_not_get_location_please'));
    } finally {
      setLocating(false);
    }
  };



  // Get location from MapPicker
  useEffect(() => {
    if (route?.params?.selectedLocation) {
      const loc = route.params.selectedLocation;
      setFullAddr(loc.full_address);
      if (Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lng))) setPoint({ lat: Number(loc.lat), lng: Number(loc.lng) });
      if (loc.town) setTown(loc.town);
      if (loc.pincode) setPincode(loc.pincode);
      // NOTE: do NOT reset editAddress here — if the user was editing an
      // existing address and used "pick on map" to refine the location,
      // this would wrongly clear the edit context and cause Save to
      // create a brand new address (POST) instead of updating (PATCH).
      setModal(true);
    }
  }, [route?.params?.selectedLocation]);

  const fetchAddresses = async () => {
    try {
      const res = await client.get('/users/addresses/');
      setAddresses(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.log('Error:', e.message);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchAddresses(); }, []));

  const openAdd = () => {
    setEdit(null);
    setLabel('Home');
    setFullAddr('');
    setTown('');
    setPincode('');
    setModal(true);
  };

  const openEdit = (addr) => {
    setEdit(addr);
    setLabel(addr.label);
    setFullAddr(addr.full_address);
    setTown(addr.town);
    setPincode(addr.pincode || '');
    setState(addr.state || 'Andhra Pradesh');
    setModal(true);
  };

  const handleSave = async () => {
    if (!fullAddress.trim()) { Alert.alert(t('addr.error'), t('addr.please_enter_address')); return; }
    if (!town.trim())        { Alert.alert(t('addr.error'), t('addr.please_enter_town')); return; }
    setSaving(true);
    try {
      if (editAddress) {
        await client.patch(`/users/addresses/${editAddress.id}/`, {
          label, full_address: fullAddress, town, pincode, state,
          ...(point ? { latitude: point.lat, longitude: point.lng } : {}),
        });
      } else {
        await client.post('/users/addresses/', {
          label, full_address: fullAddress, town, pincode, state,
          ...(point ? { latitude: point.lat, longitude: point.lng } : {}),
        });
      }
      setPoint(null);
      setModal(false);
      fetchAddresses();
    } catch (e) {
      Alert.alert(t('addr.error'), t('addr.could_not_save_address'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (addr) => {
    Alert.alert(t('addr.delete_address'), t('addr.deleteConfirm', { label: addr.label }), [
      { text: t('addr.cancel'), style: 'cancel' },
      {
        text: t('addr.delete'), style: 'destructive',
        onPress: async () => {
          try {
            await client.delete(`/users/addresses/${addr.id}/`);
            fetchAddresses();
          } catch (e) {
            Alert.alert(t('addr.error'), t('addr.could_not_delete_address'));
          }
        },
      },
    ]);
  };

  const handleSetDefault = async (addr) => {
    try {
      await client.post(`/users/addresses/${addr.id}/default/`);
      fetchAddresses();
    } catch (e) {
      Alert.alert(t('addr.error'), t('addr.could_not_set_default'));
    }
  };

  const labelIcon = (l) => (l === 'Home' ? 'home-outline' : l === 'Work' ? 'briefcase-outline' : 'location-outline');

  return (
    <View style={styles.container}>

      {/* Header */}
      <ScreenHeader title={t('addr.my_addresses')} onBack={() => navigation.navigate('BuyerTabs', { screen: 'Profile' })} right={<HeaderIcon icon="add-circle-outline" onPress={openAdd} label={t('addr.add')} />} />

      {loading ? (
        <ActivityIndicator size="large" color="#1669ef" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>

          {addresses.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="location-outline" size={56} color="#1669EF" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>{t('addr.no_addresses_saved')}</Text>
              <Text style={styles.emptySubtitle}>{t('addr.add_your_delivery_address')}</Text>
              <Button onPress={openAdd} style={styles.addFirstBtn}>{t('addr.add_address')}</Button>
            </View>
          ) : (
            addresses.map(addr => (
              <View key={addr.id} style={[styles.addressCard, addr.is_default && styles.addressCardDefault]}>
                <View style={styles.cardTop}>
                  <View style={styles.labelRow}>
                    <Ionicons name={labelIcon(addr.label)} size={20} color="#1669EF" />
                    <Text style={styles.labelText}>{addr.label}</Text>
                    {addr.is_default && (
                      <View style={styles.defaultBadge}>
                        <Text style={styles.defaultBadgeText}>{t('addr.default')}</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.cardActions}>
                    <TouchableOpacity onPress={() => openEdit(addr)} style={styles.editBtn}>
                      <Ionicons name="create-outline" size={20} color="#1669EF" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(addr)} style={styles.deleteBtn}>
                      <Ionicons name="trash-outline" size={20} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.addressText}>{addr.full_address}</Text>
                <Text style={styles.townText}>{addr.town}{addr.pincode ? ` - ${addr.pincode}` : ''}</Text>
                {!addr.is_default && (
                  <TouchableOpacity
                    style={styles.setDefaultBtn}
                    onPress={() => handleSetDefault(addr)}
                  >
                    <Text style={styles.setDefaultText}>{t('addr.set_as_default')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
          <BottomSpace h={40} />
        </ScrollView>
      )}

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView behavior="padding" style={{flex:1}}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { flexShrink: 1 }]}>
                {editAddress ? t('addr.editTitle') : t('addr.addTitle')}
              </Text>
              <TouchableOpacity onPress={() => setModal(false)}>
                <Ionicons name="close" size={24} color="#0B1F4D" />
              </TouchableOpacity>
            </View>

            {/* Label Selector */}
            <Text style={styles.fieldLabel}>{t('addr.label')}</Text>
            <View style={styles.labelSelector}>
              {LABELS.map(l => (
                <TouchableOpacity
                  key={l}
                  style={[styles.labelChip, label === l && styles.labelChipActive]}
                  onPress={() => setLabel(l)}
                >
                  <Text style={[styles.labelChipText, label === l && styles.labelChipTextActive]}>
                    <Ionicons name={labelIcon(l)} size={14} color={label === l ? "#1669EF" : "#42506F"} /> {l}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Location Buttons Row */}
            <View style={styles.locationRow}>
              <TouchableOpacity style={styles.locationBtn} onPress={() => navigation.navigate('MapPicker', {
                returnScreen: 'AddressScreen'
              })}>
                <Ionicons name="map-outline" size={18} color="#1669ef" />
                <Text style={[styles.locationBtnText, { flexShrink: 1 }]}>{t('addr.pick_from_map')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.locationBtn} onPress={useCurrentLocation} disabled={locating}>
                {locating
                  ? <ActivityIndicator size="small" color="#1669ef" />
                  : <Ionicons name="location-outline" size={18} color="#1669ef" />
                }
                <Text style={[styles.locationBtnText, { flexShrink: 1 }]}>{locating ? t('addr.detecting') : t('checkout.currentLocation')}</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>{t('addr.full_address')}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder={t('addr.house_no_street_area')}
              placeholderTextColor="#5B6785"
              value={fullAddress}
              onChangeText={setFullAddr}
              multiline
              numberOfLines={3}
            />

            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <Text style={styles.fieldLabel}>{t('addr.town')}</Text>
                <TextInput
                  style={styles.input}
                  placeholder={t('addr.town')}
                  placeholderTextColor="#5B6785"
                  value={town}
                  onChangeText={setTown}
                />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.fieldLabel}>{t('addr.pincode')}</Text>
                <TextInput
                  style={styles.input}
                  placeholder="524001"
                  placeholderTextColor="#5B6785"
                  value={pincode}
                  onChangeText={setPincode}
                  keyboardType="numeric"
                  maxLength={6}
                />
              </View>
            </View>
            <View style={styles.halfField}>
              <Text style={styles.fieldLabel}>{t('addr.state')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('addr.e_g_andhra_pradesh')}
                placeholderTextColor="#5B6785"
                value={state}
                onChangeText={setState}
              />
            </View>

            <Button
              onPress={handleSave}
              disabled={saving}
              loading={saving}
              style={styles.saveBtn}
            >
              {editAddress ? t('vshop.save_changes') : t('addr.addAddress')}
            </Button>
            <BottomSpace have={40} />
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>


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
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  backText: { fontSize: 24, color: '#111' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  addBtn: {
    backgroundColor: '#1669ef', borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  addBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyEmoji: { fontSize: 52, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 6 },
  emptySubtitle: { fontSize: 14, color: '#5B6785', marginBottom: 24 },
  addFirstBtn: { },

  addressCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  addressCardDefault: { borderWidth: 1.5, borderColor: '#1669ef' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelIcon: { fontSize: 18 },
  labelText: { fontSize: 14, fontWeight: 'bold', color: '#111' },
  defaultBadge: {
    backgroundColor: '#EAF1FE', borderRadius: radius.pill,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  defaultBadgeText: { fontSize: 12, color: '#1669ef', fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 8 },
  editBtn: {
    width: 32, height: 32, borderRadius: radius.sm,
    backgroundColor: '#EAF1FE', justifyContent: 'center', alignItems: 'center',
  },
  editBtnText: { fontSize: 14 },
  deleteBtn: {
    width: 32, height: 32, borderRadius: radius.sm,
    backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center',
  },
  deleteBtnText: { fontSize: 14 },
  addressText: { fontSize: 14, color: '#111', lineHeight: 20, marginBottom: 4 },
  townText: { fontSize: 13, color: '#5B6785', marginBottom: 10 },
  setDefaultBtn: {
    alignSelf: 'flex-start', borderWidth: 1, borderColor: '#1669ef',
    borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 5,
  },
  setDefaultText: { fontSize: 12, color: '#1669ef', fontWeight: '600' },

  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#fff', borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  locationRow:     { flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 12 },
  locationBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 11, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  locationBtnText: { fontSize: 14, fontWeight: '600', color: '#1669ef' },
  modalTitle: { fontSize: 17, fontWeight: 'bold', color: '#111' },
  modalClose: { fontSize: 20, color: '#5B6785' },

  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#42506F', marginBottom: 6, marginTop: 12 },
  input: {
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md,
    padding: 12, fontSize: 14, color: '#111', backgroundColor: '#F5F7FC',
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  rowFields: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },

  labelSelector: { flexDirection: 'row', gap: 8 },
  labelChip: {
    flex: 1, borderWidth: 1, borderColor: '#E6EAF2',
    borderRadius: radius.md, padding: 10, alignItems: 'center',
    backgroundColor: '#F5F7FC',
  },
  labelChipActive: { borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  labelChipText: { fontSize: 13, color: '#42506F', fontWeight: '500' },
  labelChipTextActive: { color: '#1669ef', fontWeight: 'bold' },

  saveBtn: { marginTop: 20 },
});