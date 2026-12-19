import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { radius, lift } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import TimeField from '../../components/TimeField';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import BottomSpace from '../../components/BottomSpace';
const CATEGORIES = [
  { key: 'restaurant', icon: 'restaurant-outline' },
  { key: 'bakery',     icon: 'pizza-outline' },
  { key: 'cafe',       icon: 'cafe-outline' },
  { key: 'juice_shop', icon: 'beer-outline' },
];

const DELIVERY_TIMES = ['15 mins', '30 mins', '45 mins', '60 mins', '90 mins', '120 mins'];
const inMinutes = (label) => Number(label) || parseInt(label, 10) || 30;
const WEEKLY_OFFS = ['None', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function VendorEditShopScreen({ navigation, route }) {
  const { t: tr } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const { shop } = route.params || {};
  const [shopName, setShopName]         = useState(shop?.shop_name || '');
  const [ownerName, setOwnerName]       = useState(shop?.owner_name || '');
  const [address, setAddress]           = useState(shop?.address || '');
  const [town, setTown]                 = useState(shop?.town || '');
  const [state, setState]               = useState(shop?.state || 'Andhra Pradesh');
  const [gstin, setGstin]               = useState(shop?.gstin || '');
  const [pan, setPan]                   = useState(shop?.pan || '');
  const [fssai, setFssai]               = useState(shop?.fssai_number || '');
  const [phone, setPhone]               = useState(shop?.phone_number || '');
  const [category, setCategory]         = useState(shop?.category || 'restaurant');
  const [deliveryRadius, setDeliveryRadius] = useState(shop?.delivery_radius?.toString() || '5');
  const getDefaultMOV = (cat) => {
    const mov = { 'restaurant': '499', 'bakery': '399' };
    return mov[cat?.toLowerCase()] || '199';
  };
  const storedMOV = parseFloat(shop?.min_order || shop?.min_order_value || 0);
  const [minOrder, setMinOrder] = useState(storedMOV > 100 ? storedMOV.toString() : getDefaultMOV(shop?.category));
  const [deliveryTime, setDeliveryTime] = useState(`${shop?.estimated_delivery_time || 30} mins`);
  const [bannerImage, setBannerImage]   = useState(null);

  const pickBannerImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setBannerImage(result.assets[0]);
  };
  // FSSAI certificate photo (sellers who signed up before 7 Dec 2026 have none saved).
  const [fssaiCert, setFssaiCert]       = useState(null);
  const hasCert = Boolean(shop?.fssai_certificate);
  const pickFssaiCert = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setFssaiCert(result.assets[0]);
  };
  const [openTime, setOpenTime]         = useState(shop?.opening_time || '9:00 AM');
  const [closeTime, setCloseTime]       = useState(shop?.closing_time || '9:00 PM');
  // Breaks inside shop hours and extra categories (founder, 12 Dec 2026).
  const [breaks, setBreaks]             = useState(Array.isArray(shop?.breaks) ? shop.breaks : []);
  const [extraCats, setExtraCats]       = useState(Array.isArray(shop?.extra_categories) ? shop.extra_categories : []);
  const [weeklyOff, setWeeklyOff]       = useState(shop?.weekly_off || 'None');
  const [description, setDescription]   = useState(shop?.description || '');
  const [latitude, setLatitude]         = useState(shop?.latitude || null);


  const [longitude, setLongitude]       = useState(shop?.longitude || null);
  const [loading, setLoading]           = useState(false);
  const [locLoading, setLocLoading]     = useState(false);
  const [showCatPicker, setShowCatPicker] = useState(false);

  // Pick up location from VendorMapPicker
  React.useEffect(() => {
    if (route?.params?.pickedLat && route?.params?.pickedLng) {
      setLatitude(route.params.pickedLat.toString());
      setLongitude(route.params.pickedLng.toString());
    }
  }, [route?.params?.pickedLat, route?.params?.pickedLng]);

  const handleGetLocation = async () => {
    setLocLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { Alert.alert(tr('vshop.permission_denied'), tr('vshop.please_allow_location_access')); return; }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLatitude(loc.coords.latitude);
      setLongitude(loc.coords.longitude);
      Alert.alert(tr('vshop.location_set'), `Lat: ${loc.coords.latitude.toFixed(4)}, Lng: ${loc.coords.longitude.toFixed(4)}`);
    } catch (e) {
      Alert.alert(tr('vshop.error'), tr('vshop.could_not_get_location_try'));
    } finally { setLocLoading(false); }
  };

  const handleSave = async () => {
    if (!shopName.trim()) { Alert.alert(tr('vshop.error'), tr('vshop.shop_name_is_required')); return; }
    if (!ownerName.trim()) { Alert.alert(tr('vshop.error'), tr('vreg.please_enter_owner_name')); return; }
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (bannerImage || fssaiCert) {
        const formData = new FormData();
        formData.append('shop_name', shopName.trim());
        formData.append('address', address.trim());
        formData.append('town', town.trim());
        formData.append('state', state.trim());
        formData.append('gstin', gstin.trim());
        formData.append('pan', pan.trim());
        formData.append('fssai_number', fssai.trim());
        formData.append('phone_number', phone.trim());
        formData.append('description', description.trim());
        formData.append('category', category);
        formData.append('delivery_radius', parseFloat(deliveryRadius) || 5);
        formData.append('estimated_delivery_time', inMinutes(deliveryTime));
        formData.append('owner_name', ownerName.trim());
        formData.append('min_order', parseFloat(minOrder) || 100);
        formData.append('opening_time', openTime);
        formData.append('closing_time', closeTime);
        formData.append('weekly_off', weeklyOff);
        formData.append('breaks', JSON.stringify(breaks));
        formData.append('extra_categories', JSON.stringify(extraCats));
        if (latitude) formData.append('latitude', parseFloat(latitude));
        if (longitude) formData.append('longitude', parseFloat(longitude));
        if (bannerImage) formData.append('banner_image', { uri: bannerImage.uri, name: 'banner.jpg', type: 'image/jpeg' });
        if (fssaiCert) {
          formData.append('fssai_certificate', {
            uri: fssaiCert.uri, name: fssaiCert.fileName || 'fssai_certificate.jpg', type: fssaiCert.mimeType || 'image/jpeg',
          });
        }
        await client.patch('/vendors/myshop/', formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
        });
      } else {
        await client.patch('/vendors/myshop/', {
          shop_name:       shopName.trim(),
          address:         address.trim(),
          town:            town.trim(),
          state:           state.trim(),
          gstin:           gstin.trim(),
          pan:             pan.trim(),
          fssai_number:    fssai.trim(),
          phone_number:    phone.trim(),
          description:     description.trim(),
          category:        category,
          delivery_radius: parseFloat(deliveryRadius) || 5,
          estimated_delivery_time: inMinutes(deliveryTime),
          owner_name:      ownerName.trim(),
          min_order:       parseFloat(minOrder) || 100,
          opening_time:    openTime,
          closing_time:    closeTime,
          weekly_off:      weeklyOff,
          breaks,
          extra_categories: extraCats,
          ...(latitude  && { latitude:  parseFloat(latitude)  }),
          ...(longitude && { longitude: parseFloat(longitude) }),
        }, { headers: { Authorization: `Bearer ${token}` } });
      }
      Alert.alert(tr('vshop.updated'), tr('vshop.shop_details_updated_successfully'), [
        { text: tr('vshop.ok'), onPress: () => navigation.goBack() }
      ]);
    } catch (e) {
      console.log('Edit shop error:', JSON.stringify(e.response?.data), e.message);
      Alert.alert(tr('vshop.error'), e.response?.data?.error || JSON.stringify(e.response?.data) || e.message || tr('vshop.updateFailed'));
    } finally { setLoading(false); }
  };

  const selectedCat = CATEGORIES.find(c => c.key === category);

  return (
    <View style={styles.container}>
      <ScreenHeader title={tr('vshop.edit_shop_details')} onBack={() => navigation.goBack()} />
      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: kb.bottomPad }} keyboardShouldPersistTaps="handled">
        {/* Basic Info */}
        <View style={styles.card}>
          {/* Shop Banner */}
          <Text style={styles.sectionTitle}>{tr('vshop.shop_photo_banner')}</Text>
          <TouchableOpacity onPress={pickBannerImage} style={{ marginBottom: 16, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1.5, borderColor: bannerImage ? '#16a34a' : '#E6EAF2', borderStyle: 'dashed' }}>
            {bannerImage ? (
              <Image source={{ uri: bannerImage.uri }} style={{ width: '100%', height: 160, resizeMode: 'cover' }} />
            ) : shop?.banner_image ? (
              <Image source={{ uri: shop.banner_image }} style={{ width: '100%', height: 160, resizeMode: 'cover' }} />
            ) : (
              <View style={{ height: 120, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F7FC' }}>
                <Ionicons name="image-outline" size={36} color="#9CA3AF" />
                <Text style={{ color: '#5B6785', marginTop: 8, fontSize: 13 }}>{tr('vshop.tap_to_upload_shop_photo')}</Text>
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>{tr('vshop.basic_information')}</Text>

          <Text style={styles.label}>{tr('vshop.shop_name')}</Text>
          <TextInput style={styles.input} value={shopName} onChangeText={setShopName} placeholder={tr('vshop.enter_shop_name')} placeholderTextColor="#5B6785" />

          <Text style={styles.label}>{tr('vreg.owner_name')}</Text>
          <TextInput style={styles.input} value={ownerName} onChangeText={setOwnerName} placeholder={tr('vreg.please_enter_owner_name')} maxLength={100} placeholderTextColor="#5B6785" />

          <Text style={styles.label}>{tr('vshop.phone_number')}</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder={tr('vshop.enter_phone_number')} keyboardType="phone-pad" placeholderTextColor="#5B6785" />

          <Text style={styles.label}>{tr('vshop.description')}</Text>
          <TextInput style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} placeholder={tr('vshop.describe_your_shop')} placeholderTextColor="#5B6785" multiline />

          <Text style={styles.label}>{tr('vshop.address')}</Text>
          <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder={tr('vshop.enter_address')} placeholderTextColor="#5B6785" />

          <Text style={styles.label}>{tr('vshop.town')}</Text>
          <TextInput style={styles.input} value={town} onChangeText={setTown} placeholder={tr('vshop.enter_town')} placeholderTextColor="#5B6785" />
        <Text style={styles.label}>{tr('vshop.state')}</Text>
          <TextInput style={styles.input} value={state} onChangeText={setState} placeholder={tr('vshop.e_g_andhra_pradesh')} placeholderTextColor="#5B6785" />
        <Text style={styles.label}>{tr('vshop.gstin_optional')}</Text>
          <TextInput style={styles.input} value={gstin} onChangeText={setGstin} placeholder={tr('vshop.15_digit_gstin')} placeholderTextColor="#5B6785" autoCapitalize="characters" maxLength={15} />
        <Text style={styles.label}>{tr('vshop.pan_optional')}</Text>
          <TextInput style={styles.input} value={pan} onChangeText={setPan} placeholder={tr('vshop.10_digit_pan')} placeholderTextColor="#5B6785" autoCapitalize="characters" maxLength={10} />
        <Text style={styles.label}>{tr('vshop.fssai_number_optional')}</Text>
          <TextInput style={styles.input} value={fssai} onChangeText={setFssai} placeholder={tr('vshop.14_digit_fssai')} placeholderTextColor="#5B6785" keyboardType="numeric" maxLength={14} />
        <Text style={styles.label}>{tr('vshop.fssaiCert')}</Text>
          <TouchableOpacity onPress={pickFssaiCert} style={[styles.certBox, fssaiCert || hasCert ? styles.certOk : styles.certMissing]} accessibilityRole="button">
            <Ionicons name={fssaiCert || hasCert ? 'checkmark-circle' : 'alert-circle'} size={20} color={fssaiCert || hasCert ? '#15803D' : '#B45309'} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.certTitle, { color: fssaiCert || hasCert ? '#15803D' : '#B45309' }]}>
                {fssaiCert ? tr('vshop.certSelected') : hasCert ? tr('vshop.certUploaded') : tr('vshop.certMissing')}
              </Text>
              <Text style={styles.certSub}>{fssaiCert ? tr('vshop.certSaveHint') : hasCert ? tr('vshop.certReplace') : tr('vshop.certMissingHint')}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Category — read only */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{tr('vshop.shop_category')}</Text>
          <View style={[styles.dropdown, { backgroundColor: '#F0FDF4' }]}>
            <Text style={[styles.dropdownText, { color: '#16a34a', fontWeight: '600' }]}>
              {selectedCat ? tr(`vreg.cat.${selectedCat.key}`) : category}
            </Text>
            <Ionicons name="lock-closed-outline" size={16} color="#16a34a" />
          </View>
          <Text style={{ fontSize: 12, color: '#5B6785', marginTop: 4 }}>{tr('vshop.category_cannot_be_changed_after')}</Text>
          <Text style={styles.label}>{tr('vshop.alsoSells')}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {CATEGORIES.filter(c => c.key !== category).map(c => {
              const on = extraCats.includes(c.key);
              return (
                <TouchableOpacity key={c.key} style={[styles.radiusBtn, on && styles.radiusBtnActive, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}
                  onPress={() => setExtraCats(on ? extraCats.filter(x => x !== c.key) : [...extraCats, c.key])}>
                  <Ionicons name={on ? 'checkmark' : c.icon} size={14} color={on ? '#fff' : '#42506F'} />
                  <Text style={[styles.radiusBtnText, on && { color: '#fff' }]}>{tr(`vreg.cat.${c.key}`)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={{ fontSize: 12, color: '#5B6785', marginTop: 6 }}>{tr('vshop.alsoSellsHint')}</Text>
        </View>

        {/* Shop timings with breaks */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{tr('vshop.timings')}</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TimeField style={{ flex: 1 }} label={tr('vreg.openingTime')} value={openTime} onChange={setOpenTime} />
            <TimeField style={{ flex: 1 }} label={tr('vreg.closingTime')} value={closeTime} onChange={setCloseTime} />
          </View>
          <Text style={styles.label}>{tr('vshop.breaks')}</Text>
          {breaks.length === 0 && <Text style={{ fontSize: 12, color: '#5B6785' }}>{tr('vshop.noBreaks')}</Text>}
          {breaks.map((b, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <TimeField style={{ flex: 1 }} label={tr('vshop.breakFrom')} value={b.start}
                onChange={v => setBreaks(breaks.map((x, j) => (j === i ? { ...x, start: v } : x)))} />
              <TimeField style={{ flex: 1 }} label={tr('vshop.breakTo')} value={b.end}
                onChange={v => setBreaks(breaks.map((x, j) => (j === i ? { ...x, end: v } : x)))} />
              <TouchableOpacity onPress={() => setBreaks(breaks.filter((_, j) => j !== i))} style={{ padding: 12 }}
                accessibilityLabel={tr('vshop.removeBreak')}>
                <Ionicons name="trash-outline" size={20} color="#DC2626" />
              </TouchableOpacity>
            </View>
          ))}
          {breaks.length < 5 && (
            <TouchableOpacity onPress={() => setBreaks([...breaks, { start: '2:00 PM', end: '4:00 PM' }])}
              style={[styles.radiusBtn, { alignSelf: 'flex-start', marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
              <Ionicons name="add" size={16} color="#1669ef" />
              <Text style={[styles.radiusBtnText, { color: '#1669ef' }]}>{tr('vshop.addBreak')}</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.label}>{tr('vshop.weeklyOff')}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {WEEKLY_OFFS.map(d => (
              <TouchableOpacity key={d} style={[styles.radiusBtn, weeklyOff === d && styles.radiusBtnActive]} onPress={() => setWeeklyOff(d)}>
                <Text style={[styles.radiusBtnText, weeklyOff === d && { color: '#fff' }]}>{tr(`vshop.day.${d}`)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={{ fontSize: 12, color: '#5B6785', marginTop: 8 }}>{tr('vshop.timingsHint')}</Text>
        </View>

        {/* Delivery Settings */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{tr('vshop.delivery_settings')}</Text>

          <Text style={styles.label}>{tr('vshop.delivery_radius_km')}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {['1', '2', '3', '5', '10', '15', '20'].map(r => (
              <TouchableOpacity key={r}
                style={[styles.radiusBtn, deliveryRadius === r && styles.radiusBtnActive]}
                onPress={() => setDeliveryRadius(r)}>
                <Text style={[styles.radiusBtnText, deliveryRadius === r && { color: '#fff' }]}>{r}{' '}{tr('vshop.km')}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput style={styles.input} value={deliveryRadius} onChangeText={setDeliveryRadius}
            placeholder={tr('vshop.custom_radius_in_km')} keyboardType="numeric" placeholderTextColor="#5B6785" />

          <Text style={styles.label}>{tr('vshop.estimated_delivery_time')}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {(DELIVERY_TIMES.includes(deliveryTime) ? DELIVERY_TIMES : [deliveryTime, ...DELIVERY_TIMES]).map(t => (
              <TouchableOpacity key={t}
                style={[styles.radiusBtn, deliveryTime === t && styles.radiusBtnActive]}
                onPress={() => setDeliveryTime(t)}>
                <Text style={[styles.radiusBtnText, deliveryTime === t && { color: '#fff' }]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>{tr('vshop.minimum_order')}</Text>
          <View style={[styles.input, { justifyContent: 'center', backgroundColor: '#EEF2F9' }]}>
            <Text style={{ color: '#42506F', fontSize: 15 }}>₹{minOrder} <Text style={{ fontSize: 12, color: '#5B6785' }}>{tr('vshop.contact_support_to_change')}</Text></Text>
          </View>
        </View>

        {/* Location */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{tr('vshop.shop_location_gps')}</Text>
          <Button
            onPress={handleGetLocation}
            disabled={locLoading}
            icon={<Ionicons name="location-sharp" size={18} color="#fff" />}
            style={styles.gpsBtn}
          >
            {locLoading ? tr('vshop.gettingLocation') : latitude ? tr('vshop.locationSetTap') : tr('vshop.useCurrentLocation')}
          </Button>
          <Button
            onPress={() => navigation.navigate('VendorMapPicker', {
            initialLat: latitude,
            initialLng: longitude,
            returnScreen: 'VendorEditShop',
            extraParams: { shop },
          })}
            icon={<Ionicons name="map-outline" size={18} color="#fff" />}
            style={[styles.gpsBtn, { marginTop: 8 }]}
          >
            {tr('vshop.pick_on_map')}
          </Button>
          {latitude ? (
            <Text style={styles.gpsCoords}>📍 {parseFloat(latitude).toFixed(4)}, {parseFloat(longitude).toFixed(4)}</Text>
          ) : (
            <Text style={styles.gpsHint}>{tr('vshop.set_your_shop_gps_so')}</Text>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
      <View style={styles.footer}>
        <Button
          onPress={handleSave}
          disabled={loading}
          loading={loading}
          style={styles.saveBtn}
        >
          {tr('vshop.save_changes')}
        </Button>
        <BottomSpace have={30} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  certBox:     { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.sm, padding: 12, marginBottom: 12 },
  certOk:      { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' },
  certMissing: { borderColor: '#FED7AA', backgroundColor: '#FFF7ED' },
  certTitle:   { fontSize: 15, fontWeight: '600' },
  certSub:     { fontSize: 13, color: '#42506F', marginTop: 2 },
  container:      { flex: 1, backgroundColor: '#F5F7FC' },
  header:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  backBtn:        { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  card:           { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, margin: 16, marginBottom: 0, padding: 16 },
  sectionTitle:   { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 8 },
  label:          { fontSize: 13, fontWeight: '600', color: '#42506F', marginBottom: 6, marginTop: 12 },
  input:          { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 12, fontSize: 14, color: '#111', backgroundColor: '#F5F7FC' },
  dropdown:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 12, backgroundColor: '#F5F7FC' },
  dropdownText:   { fontSize: 14, color: '#111' },
  pickerDropdown: { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, marginTop: 4, backgroundColor: '#fff' },
  pickerItem:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  pickerItemActive: { backgroundColor: '#EAF1FE' },
  pickerItemText: { fontSize: 14, color: '#111' },
  radiusBtn:      { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E6EAF2', backgroundColor: '#F5F7FC' },
  radiusBtnActive: { backgroundColor: '#1669ef', borderColor: '#1669ef' },
  radiusBtnText:  { fontSize: 13, fontWeight: '600', color: '#42506F' },
  gpsBtn:         { marginBottom: 6 },
  gpsCoords:      { fontSize: 12, color: '#15803D', marginBottom: 8 },
  gpsHint:        { fontSize: 12, color: '#5B6785', marginBottom: 8 },
  footer:         { padding: 16, paddingBottom: 30, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E6EAF2' },
  saveBtn:        { },
});
