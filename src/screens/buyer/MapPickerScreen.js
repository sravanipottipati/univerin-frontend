import React, { useState, useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, Platform
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { getDevicePosition } from '../../utils/location';
import { townOf } from '../../utils/townArea';
import { globalStore } from '../../utils/globalStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import BottomSpace from '../../components/BottomSpace';
const GOOGLE_API_KEY = 'AIzaSyCS_YRu6O61LCZn_QlypzjcjSdeRqbQaDI';

export default function MapPickerScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { onLocationSelected } = route.params || {};
  const mapRef = useRef(null);

  const [region, setRegion] = useState({
    latitude: 14.4426, longitude: 79.9865,
    latitudeDelta: 0.01, longitudeDelta: 0.01,
  });
  const [marker, setMarker]       = useState(null);
  const [address, setAddress]     = useState('');
  const [houseNo, setHouseNo]     = useState('');
  const [landmark, setLandmark]   = useState('');
  const [loading, setLoading]     = useState(false);
  const [locating, setLocating]   = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching]   = useState(false);
  // Founder, 31 Dec 2026: help buyers put the pin exactly on their house.
  const [satellite, setSatellite]   = useState(false);
  const [phoneAt, setPhoneAt]       = useState(null);     // where the phone is (GPS), to warn about a far pin
  const [roughHint, setRoughHint]   = useState(false);    // the pin came from a search: only near the area

  useEffect(() => {
    const saved = globalStore.hasCustomLocation
      ? globalStore.lastPickedLocation
      : null;

    if (
      saved &&
      Number.isFinite(Number(saved.lat)) &&
      Number.isFinite(Number(saved.lng))
    ) {
      const latitude = Number(saved.lat);
      const longitude = Number(saved.lng);

      const savedRegion = {
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };

      setRegion(savedRegion);
      setMarker({ latitude, longitude });
      setAddress(saved.address || '');
      mapRef.current?.animateToRegion(savedRegion, 500);
    } else {
      getCurrentLocation();
    }
  }, []);

  const getCurrentLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const position = await getDevicePosition({ precise: true });
      if (!position) throw new Error('Location unavailable');
      const { latitude, longitude } = position;
      const newRegion = { latitude, longitude, latitudeDelta: 0.004, longitudeDelta: 0.004 };
      setRegion(newRegion);
      setMarker({ latitude, longitude });
      setPhoneAt({ latitude, longitude });
      setRoughHint(false);
      mapRef.current?.animateToRegion(newRegion, 500);
      await reverseGeocode(latitude, longitude);
    } catch (e) {
      Alert.alert(t('map.error'), t('map.could_not_get_location'));
    } finally { setLocating(false); }
  };

  const reverseGeocode = async (lat, lng) => {
    setLoading(true);
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_API_KEY}`
      );
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        setAddress(data.results[0].formatted_address);
      }
    } catch (e) {
    } finally { setLoading(false); }
  };

  const handleSearchAddress = async () => {
    if (!searchText.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchText)}&key=${GOOGLE_API_KEY}`
      );
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const { lat, lng } = data.results[0].geometry.location;
        const newRegion = { latitude: lat, longitude: lng, latitudeDelta: 0.01, longitudeDelta: 0.01 };
        setRegion(newRegion);
        setMarker({ latitude: lat, longitude: lng });
        mapRef.current?.animateToRegion(newRegion, 500);
        setAddress(data.results[0].formatted_address);
        setRoughHint(true);                // a search finds the area, not the house
      } else {
        Alert.alert(t('map.not_found'), t('map.could_not_find_that_location'));
      }
    } catch (e) {
      Alert.alert(t('map.error'), t('map.search_failed_please_try_again'));
    } finally { setSearching(false); }
  };

  const handleMapPress = async (e) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setMarker({ latitude, longitude });
    setRoughHint(false);
    await reverseGeocode(latitude, longitude);
  };

  const kmFromPhone = () => {
    if (!phoneAt || !marker) return 0;
    const r = (d) => (d * Math.PI) / 180;
    const a = Math.sin(r(marker.latitude - phoneAt.latitude) / 2) ** 2
      + Math.cos(r(phoneAt.latitude)) * Math.cos(r(marker.latitude)) * Math.sin(r(marker.longitude - phoneAt.longitude) / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(a));
  };

  const handleConfirm = async (sure = false) => {
    if (!marker) { Alert.alert(t('map.error'), t('map.please_select_a_location_on')); return; }
    if (!sure && roughHint) {
      Alert.alert(t('loc.searchTitle'), t('loc.searchMsg'), [{ text: t('loc.moveIt'), style: 'cancel' }, { text: t('loc.itsRight'), onPress: () => handleConfirm(true) }]);
      return;
    }
    const far = kmFromPhone();
    if (!sure && route.params?.isCheckout && far > 2) {
      Alert.alert(t('loc.farTitle'), t('loc.farMsg', { km: far.toFixed(1) }), [{ text: t('loc.moveIt'), style: 'cancel' }, { text: t('loc.itsRight'), onPress: () => handleConfirm(true) }]);
      return;
    }
    const { isHomeScreen } = route.params || {};
    if (isHomeScreen) {
      const selectedLocation = {
        lat: marker.latitude,
        lng: marker.longitude,
        address: address,
        source: 'manual',
      };

      try {
        await AsyncStorage.setItem(
          'lastPickedLocation',
          JSON.stringify(selectedLocation)
        );
      } catch (error) {
        console.log('Could not persist selected location:', error);
      }

      globalStore.homeLocation = selectedLocation;
      globalStore.lastPickedLocation = selectedLocation;
      globalStore.hasCustomLocation = true;

      navigation.goBack();
      return;
    }
    const { isCheckout } = route.params || {};
    if (isCheckout) {
      globalStore.checkoutAddress = address;
      globalStore.checkoutCoords = { lat: marker.latitude, lng: marker.longitude };
      navigation.goBack();
      return;
    }
    const { isTownSelection } = route.params || {};
    if (isTownSelection) {
      const townGuess = (await townOf(marker.latitude, marker.longitude)) || address.split(',').slice(-3, -2)[0]?.trim() || address.split(',')[0]?.trim() || '';
      globalStore.townSelectionLocation = {
        lat: marker.latitude,
        lng: marker.longitude,
        address: address,
        town: townGuess,
      };
      navigation.goBack();
      return;
    }
    if (!houseNo.trim()) { Alert.alert(t('map.error'), t('map.please_enter_house_flat_number')); return; }
    const fullAddress = `${houseNo}${landmark ? ', ' + landmark : ''}, ${address}`;
    navigation.navigate('Address', {
      selectedLocation: {
        lat: marker.latitude,
        lng: marker.longitude,
        full_address: fullAddress,
        town: (await townOf(marker.latitude, marker.longitude)) || address.split(',').slice(-3, -2)[0]?.trim() || '',
        pincode: address.match(/\d{6}/)?.[0] || '',
      }
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('map.select_location')}</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        region={region}
        onPress={handleMapPress}
        showsUserLocation
        showsMyLocationButton={false}
        mapType={satellite ? 'hybrid' : 'standard'}
      >
        {marker && <Marker coordinate={marker} draggable
          onDragEnd={(e) => { const c = e.nativeEvent.coordinate; setMarker(c); setRoughHint(false); reverseGeocode(c.latitude, c.longitude); }} />}
      </MapView>

      {/* Satellite view: see the roofs and find the house (31 Dec 2026) */}
      <TouchableOpacity style={styles.satBtn} onPress={() => setSatellite((x) => !x)} accessibilityRole="button">
        <Ionicons name={satellite ? 'map-outline' : 'earth-outline'} size={18} color="#1669ef" />
        <Text style={styles.satText}>{satellite ? t('loc.mapView') : t('loc.satellite')}</Text>
      </TouchableOpacity>

      {/* Search Bar */}
      <View style={styles.searchBarWrapper}>
        <TouchableOpacity onPress={handleSearchAddress} disabled={searching}>
          <Ionicons name="search-outline" size={22} color="#1669ef" />
        </TouchableOpacity>
        <TextInput
          style={styles.searchBarInput}
          placeholder={t('map.search_for_area_street_name')}
          placeholderTextColor="#5B6785"
          value={searchText}
          onChangeText={setSearchText}
          onSubmitEditing={handleSearchAddress}
          returnKeyType="search"
        />
        {searching ? (
          <ActivityIndicator size="small" color="#1669ef" />
        ) : searchText.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Current Location Button */}
      <TouchableOpacity style={styles.locationBtn} onPress={getCurrentLocation} disabled={locating}>
        {locating
          ? <ActivityIndicator size="small" color="#1669ef" />
          : <Ionicons name="locate" size={22} color="#1669ef" />
        }
      </TouchableOpacity>

      {/* Address Card */}
      <ScrollView style={styles.card} contentContainerStyle={{ paddingBottom: 20 }} keyboardShouldPersistTaps='handled'>
        <View style={styles.tip}>
          <Ionicons name="hand-left-outline" size={16} color="#92400E" />
          <Text style={styles.tipText}>{roughHint ? t('loc.searchTip') : t('loc.tip')}</Text>
        </View>
        {loading
          ? <ActivityIndicator size="small" color="#1669ef" style={{ marginBottom: 8 }} />
          : <Text style={styles.addressText} numberOfLines={2}>{address || t('map.tapToSelect')}</Text>
        }
        {!route.params?.isHomeScreen && !route.params?.isCheckout && !route.params?.isTownSelection && (
          <>
            <TextInput
              style={styles.input}
              placeholder={t('map.house_flat_floor_no')}
              placeholderTextColor="#5B6785"
              value={houseNo}
              onChangeText={setHouseNo}
            />
            <TextInput
              style={styles.input}
              placeholder={t('map.landmark_optional')}
              placeholderTextColor="#5B6785"
              value={landmark}
              onChangeText={setLandmark}
            />
          </>
        )}
        <Button
          onPress={() => handleConfirm(false)}
          style={styles.confirmBtn}
        >
          {route.params?.isHomeScreen ? t('map.setLocation') : route.params?.isCheckout ? t('map.useAddress') : route.params?.isTownSelection ? t('map.confirmThis') : t('map.confirm')}
        </Button>
        <BottomSpace have={54} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#fff' },
  satBtn:       { position: 'absolute', left: 16, top: 170, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff',
                  paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, elevation: 4, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6 },
  satText:      { fontSize: 13, fontWeight: '700', color: '#1669ef' },
  tip:          { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#FFF7ED', borderRadius: 10, padding: 10, marginBottom: 10 },
  tipText:      { flex: 1, fontSize: 13, color: '#92400E', lineHeight: 18 },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  backBtn:      { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle:  { fontSize: 18, fontWeight: '700', color: '#fff', flex: 1, textAlign: 'center' },
  map:          { position: 'absolute', top: 90, left: 0, right: 0, bottom: 0 },
  locationBtn:  { position: 'absolute', right: 16, top: 170, backgroundColor: '#fff', width: 44, height: 44, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 4 },
  searchBarWrapper: {
    position: 'absolute', top: 102, left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fff', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 5,
  },
  searchBarInput: { flex: 1, fontSize: 14, color: '#111' },
  card:         { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', padding: 16, paddingBottom: 34, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 8 },
  addressText:  { fontSize: 14, color: '#111', marginBottom: 12, fontWeight: '500' },
  input:        { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 12, fontSize: 14, color: '#111', marginBottom: 10 },
  confirmBtn:   { },
});
