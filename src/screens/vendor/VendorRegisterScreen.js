import React, { useState, useRef, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform, Modal, Image, Linking
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import client from '../../api/client';
import { townOf } from '../../utils/townArea';
import { useAuth } from '../../context/AuthContext';
import * as ImagePicker from 'expo-image-picker';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import BottomSpace from '../../components/BottomSpace';
// Food business types (Dec 2026). The commission and the free-delivery limit come from the
// server (billing/terms/), so this page always shows the terms in use.
const MOV_RUPEES = 350;
const CATEGORIES = [
  { id: 'restaurant', label: 'Restaurant', icon: 'silverware-fork-knife', color: '#DC2626', bg: '#FEF2F2' },
  { id: 'bakery',     label: 'Bakery',     icon: 'cake-variant',          color: '#B45309', bg: '#FFF7ED' },
  { id: 'cafe',       label: 'Cafe',       icon: 'coffee',                color: '#92400E', bg: '#FFFBEB' },
  { id: 'juice_shop', label: 'Juice Shop', icon: 'cup',                   color: '#15803D', bg: '#F0FDF4' },
];
const DRAFT_KEY = 'seller_signup_draft_v1';
const HOURS = ['1','2','3','4','5','6','7','8','9','10','11','12'];
const MINUTES = ['00','15','30','45'];

// Masks all but the last 4 digits: 123456789012 -> XXXX9012
const maskAccount = (n) => (n && n.length > 4 ? 'XXXX' + n.slice(-4) : n);

// Simple clock picker in plain app code (no native library needed).
function TimeField({ label, value, onChange }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(value || '') || [null, '9', '00', 'AM'];
  const [h, setH] = useState(m[1]);
  const [mi, setMi] = useState(m[2]);
  const [ap, setAp] = useState(m[3]);
  const chip = (txt, on, press) => (
    <TouchableOpacity key={txt} onPress={press}
      style={[styles.dayBtn, on && styles.dayBtnActive, { minWidth: 48, alignItems: 'center' }]}>
      <Text style={[styles.dayBtnText, on && styles.dayBtnTextActive]}>{txt}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={styles.halfField}>
      <Text style={styles.label}>{label} *</Text>
      <TouchableOpacity style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: 8 }]} onPress={() => setOpen(true)}>
        <Ionicons name="time-outline" size={18} color="#42506F" />
        <Text style={{ fontSize: 15, color: '#0B1F4D' }}>{value}</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: '#0B1F4D', marginBottom: 12 }}>{label}</Text>
            <Text style={styles.label}>{t('vreg.hour')}</Text>
            <View style={styles.weeklyGrid}>{HOURS.map(x => chip(x, h === x, () => setH(x)))}</View>
            <Text style={styles.label}>{t('vreg.minutes')}</Text>
            <View style={styles.weeklyGrid}>{MINUTES.map(x => chip(x, mi === x, () => setMi(x)))}</View>
            <View style={[styles.weeklyGrid, { marginTop: 8 }]}>{['AM','PM'].map(x => chip(x, ap === x, () => setAp(x)))}</View>
            <Button
              onPress={() => { onChange(`${h}:${mi} ${ap}`); setOpen(false); }}
              style={[styles.nextBtn, { marginTop: 16 }]}
            >
              {t('vreg.set')}{' '}{h}:{mi} {ap}
            </Button>
            <BottomSpace have={20} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const WEEKLY_OFF = ['None','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

// ── Delivery radius options ───────────────────────────────────────────────────
const RADIUS_OPTIONS = ['1', '2', '3', '4', '5', '6', '10', '15', '20'];

export default function VendorRegisterScreen({ navigation }) {
  const { t } = useLanguage();
  const { login, loginWithTokens } = useAuth();
  const [step, setStep]             = useState(1);
  const [loading, setLoading]       = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const [shopName,  setShopName]  = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone,     setPhone]     = useState('');
  const [town,      setTown]      = useState('');
  // Towns set up by UNIVERIN, shown as suggestions so every shop uses one spelling.
  const [knownTowns, setKnownTowns] = useState([]);
  useEffect(() => {
    client.get('/billing/terms/').then(r => setTerms(r.data)).catch(() => {});
    client.get('/towns/').then(r => setKnownTowns(r.data?.towns || [])).catch(() => {});
  }, []);
  const [state,     setState]     = useState('Andhra Pradesh');
  const [address,   setAddress]   = useState('');
  const [gstin,     setGstin]     = useState('');
  const [gstRegistered, setGstRegistered] = useState(false);
  const [pan,       setPan]       = useState('');
  const [fssai,     setFssai]     = useState('');
  const [fssaiCert, setFssaiCert] = useState(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [vendorLat, setVendorLat] = useState(null);
  const [vendorLng, setVendorLng] = useState(null);
  const [otpConfirm, setOtpConfirm] = useState(null);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [vendorOtp, setVendorOtp] = useState(['','','','','','']);
  const registrationBusy = useRef(false);
  const otpVerified = useRef(false);

  const [category,        setCategory]        = useState('restaurant');
  const [categoryConfirmed, setCategoryConfirmed] = useState(false);
  const [deliveryConfirmed, setDeliveryConfirmed] = useState(false);
  const [timingsConfirmed, setTimingsConfirmed] = useState(false);
  // MOV auto-set based on category
  const [deliveryType,    setDeliveryType]    = useState('delivery');
  const [minOrder,        setMinOrder]        = useState(String(MOV_RUPEES));
  const [terms, setTerms] = useState(null);
  const [deliveryTime,    setDeliveryTime]    = useState('30');
  const [deliveryRadius,  setDeliveryRadius]  = useState('6');

  const [accountName, setAccountName] = useState('');
  const [bankName,    setBankName]    = useState('');
  const [accountNo,   setAccountNo]   = useState('');
  const [accountNoConfirm, setAccountNoConfirm] = useState('');
  const kb = useKeyboardAwareScroll();
  const [ifsc,        setIfsc]        = useState('');

  const [openTime,  setOpenTime]  = useState('9:00 AM');
  const [closeTime, setCloseTime] = useState('9:00 PM');
  const [weeklyOff, setWeeklyOff] = useState('None');

  const getMOV = () => terms?.free_delivery_above || MOV_RUPEES;
  // New billing: a new shop starts on Model A. It gets its full price; UNIVERIN's margin is added for the customer.
  const modelA = terms?.model === 'A';
  const commissionText = modelA ? t('vreg.modelA', { pct: terms.margin }) : terms
    ? t('vreg.perOrder', { pct: terms.commission }) + (Number(terms.delivery_share) > 0 ? ` + ${t('vreg.deliveryShare', { pct: terms.delivery_share })}` : '')
    : '—';
  const categoryLabel = CATEGORIES.some(c => c.id === category) ? t(`vreg.cat.${category}`) : category;

  // ── Draft: resume registration after closing the app. The bank account
  // number and the FSSAI photo are never stored on the phone, so a resumed
  // draft goes back to the bank step at most.
  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY).then(raw => {
      if (!raw) return;
      let d; try { d = JSON.parse(raw); } catch (e) { return; }
      Alert.alert(t('vreg.continue_registration'), t('vreg.you_have_a_saved_seller'), [
        { text: t('vreg.start_over'), style: 'destructive', onPress: () => AsyncStorage.removeItem(DRAFT_KEY) },
        { text: t('vreg.continue'), onPress: () => {
          setShopName(d.shopName || ''); setOwnerName(d.ownerName || ''); setPhone(d.phone || '');
          setTown(d.town || ''); setState(d.state || 'Andhra Pradesh'); setAddress(d.address || '');
          setGstRegistered(!!d.gstRegistered); setGstin(d.gstin || ''); setPan(d.pan || ''); setFssai(d.fssai || '');
          if (d.vendorLat != null) { setVendorLat(d.vendorLat); setVendorLng(d.vendorLng); }
          if (CATEGORIES.some(c => c.id === d.category)) setCategory(d.category);
          setDeliveryTime(d.deliveryTime || '30'); setDeliveryRadius(d.deliveryRadius || '6');
          setAccountName(d.accountName || ''); setBankName(d.bankName || ''); setIfsc(d.ifsc || '');
          setOpenTime(d.openTime || '9:00 AM'); setCloseTime(d.closeTime || '9:00 PM'); setWeeklyOff(d.weeklyOff || 'None');
          // Step 1 needs the FSSAI photo again; later steps resume up to bank details.
          setStep(1);
          Alert.alert(t('vreg.draft_restored'), t('vreg.please_re_upload_your_fssai'));
        } },
      ]);
    }).catch(() => {});
  }, []);

  const saveDraft = (nextStep) => {
    const draft = {
      step: nextStep, shopName, ownerName, phone, town, state, address,
      gstRegistered, gstin, pan, fssai, vendorLat, vendorLng, category,
      deliveryTime, deliveryRadius, accountName, bankName, ifsc,
      openTime, closeTime, weeklyOff,
    };
    AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft)).catch(() => {});
  };

  const handleDetectLocation = async () => {
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('vreg.permission_denied'), t('vreg.please_allow_location_access_to'));
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const geocode = await Location.reverseGeocodeAsync({
        latitude:  location.coords.latitude,
        longitude: location.coords.longitude,
      });
      if (geocode.length > 0) {
        const place = geocode[0];
        const detectedTown    = (await townOf(location.coords.latitude, location.coords.longitude)) || place.city || place.subregion || place.district || place.region || '';
        const detectedState   = place.region || '';
        const detectedAddress = [
          place.streetNumber,
          place.street,
          place.subLocality || place.district,
          place.postalCode,
        ].filter(Boolean).join(', ');
        if (detectedTown)    setTown(detectedTown);
        if (detectedState)   setState(detectedState);
        if (detectedAddress) setAddress(detectedAddress);
        setVendorLat(location.coords.latitude);
        setVendorLng(location.coords.longitude);
        Alert.alert(
          t('vreg.location_detected'),
          t('vreg.detectedMsg', { town: detectedTown, state: detectedState, address: detectedAddress })
        );
      } else {
        Alert.alert(t('vreg.could_not_detect'), t('vreg.please_enter_your_address_manually'));
      }
    } catch (e) {
      Alert.alert(t('vreg.error'), t('vreg.could_not_detect_location_please'));
    } finally {
      setGpsLoading(false);
    }
  };

  // Form readiness for the five registration steps
  const basicInfoValid =
    shopName.trim().length > 0 &&
    ownerName.trim().length > 0 &&
    /^[0-9]{10}$/.test(phone) &&
    town.trim().length > 0 &&
    state.trim().length > 0 &&
    vendorLat !== null &&
    vendorLng !== null &&
    (!gstRegistered || /^[0-9A-Z]{15}$/.test(gstin.trim().toUpperCase())) &&
    (pan.trim() === '' || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.trim().toUpperCase())) &&
    /^[0-9]{14}$/.test(fssai) &&
    Boolean(fssaiCert);

  const shopDetailsValid =
    CATEGORIES.some(item => item.id === category) &&
    /^[0-9]{1,3}$/.test(deliveryTime) &&
    Number(deliveryTime) >= 1 &&
    Number(deliveryTime) <= 180;

  const timingsValid =
    openTime.trim().length > 0 &&
    closeTime.trim().length > 0 &&
    WEEKLY_OFF.includes(weeklyOff);

  const bankDetailsValid =
    accountName.trim().length > 0 &&
    bankName.trim().length > 0 &&
    /^[0-9]{9,18}$/.test(accountNo.trim()) &&
    accountNoConfirm.trim() === accountNo.trim() &&
    /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());

  // The first thing still missing on a step, in words, or null when it is complete.
  // Next always answers a tap: a greyed-out button did not say what was wrong (17 Dec 2026).
  const problemOn = (n) => {
    if (n === 1) {
      if (!shopName.trim()) return t('vreg.please_enter_shop_name');
      if (!ownerName.trim()) return t('vreg.please_enter_owner_name');
      if (!town.trim()) return t('vreg.please_enter_your_town');
      if (!state.trim()) return t('vreg.need.state');
      if (vendorLat === null || vendorLng === null) return t('vreg.please_set_your_shop_location');
      if (!/^[0-9]{10}$/.test(phone)) return t('vreg.enter_valid_10_digit_phone');
      if (gstRegistered && gstin.length !== 15) return t('vreg.need.gstin', { n: gstin.length });
      if (pan.trim() && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.trim().toUpperCase())) return t('vreg.need.pan');
      if (!/^[0-9]{14}$/.test(fssai)) return t('vreg.need.fssai', { n: fssai.length });
      if (!fssaiCert) return t('vreg.please_upload_a_photo_of');
      return basicInfoValid ? null : t('vreg.need.check');
    }
    if (n === 2) {
      if (!CATEGORIES.some(item => item.id === category)) return t('vreg.need.category');
      return shopDetailsValid ? null : t('vreg.need.deliveryTime');
    }
    if (n === 3) {
      if (!accountName.trim()) return t('vreg.need.accountName');
      if (!bankName.trim()) return t('vreg.need.bankName');
      if (!/^[0-9]{9,18}$/.test(accountNo.trim())) return t('vreg.need.accountNo');
      if (accountNoConfirm.trim() !== accountNo.trim()) return t('vreg.need.accountMatch');
      return bankDetailsValid ? null : t('vreg.need.ifsc');
    }
    return n !== 4 || timingsValid ? null : t('vreg.need.timings');
  };

  // ── Validation on Next ──
  const goNext = () => {
    if (loading || gpsLoading) return;
    const problem = problemOn(step);
    if (problem) return Alert.alert(t('vreg.need.title'), problem);
    saveDraft(step + 1);
    setStep(prev => prev + 1);
  };

  const goBack = () => {
    if (step === 1) navigation.goBack();
    else setStep(prev => prev - 1);
  };

  // ── Submit ──
  const pickFssaiCert = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled) setFssaiCert(result.assets[0]);
    } catch (err) { Alert.alert(t('vreg.error'), t('vreg.could_not_pick_image')); }
  };

  const handleSubmit = async () => {
    if (loading) return;
    const problem = [1, 2, 3, 4].map(problemOn).find(Boolean);
    if (problem) return Alert.alert(t('vreg.need.title'), problem);
    if (!shopName.trim()) return Alert.alert(t('vreg.error'), t('vreg.shop_name_is_required'));
    if (!town.trim())     return Alert.alert(t('vreg.error'), t('vreg.town_is_required'));
    if (!fssai.trim())    return Alert.alert(t('vreg.fssai_number_required'), t('vreg.please_enter_your_fssai_license'));
    if (!fssaiCert)       return Alert.alert(t('vreg.fssai_certificate_required'), t('vreg.please_upload_a_photo_of'));
    if (!agreedToTerms)   return Alert.alert(t('vreg.agreement_required'), t('vreg.please_read_and_agree_to'));

    setLoading(true);
    try {
      await client.post('/users/send-register-otp/', {
        phone_number: phone,
        full_name: ownerName,
        user_type: 'vendor',
      });
      setLoading(false);
      setShowOtpModal(true);
    } catch (e) {
      const msg = e.response?.data?.error || t('auth.sendFailed');
      Alert.alert(t('vreg.error'), msg);
      setLoading(false);
    }
  };

  const handleVerifyAndRegisterShop = async () => {
    if (registrationBusy.current) return;

    const otpCode = vendorOtp.join('');
    if (!otpVerified.current && otpCode.length !== 6) {
      return Alert.alert(t('vreg.error'), t('vreg.please_enter_complete_otp'));
    }

    registrationBusy.current = true;
    setLoading(true);

    const checkExistingShop = async () => {
      try {
        await client.get('/vendors/myshop/');
        return 'exists';
      } catch (error) {
        if (error.response?.status === 404) return 'missing';
        return 'unknown';
      }
    };

    try {
      if (!otpVerified.current) {
        const verifyResponse = await client.post('/users/verify-register-otp/', {
          phone_number: phone,
          otp: otpCode,
          full_name: ownerName,
          user_type: 'vendor',
        });

        const { user, tokens } = verifyResponse.data;

        if (!user || !tokens?.access || !tokens?.refresh) {
          throw new Error('Authentication data missing after OTP verification.');
        }

        await loginWithTokens(tokens, user);
        otpVerified.current = true;
      }

      const existing = await checkExistingShop();

      if (existing === 'unknown') {
        Alert.alert(t('vreg.connection_error'), t('vreg.unable_to_check_your_shop'));
        return;
      }

      if (existing === 'exists') {
        setShowOtpModal(false);
        Alert.alert(
          t('vreg.shop_already_registered'),
          t('vreg.your_shop_is_already_registered'),
          [{ text: t('vreg.continue'), onPress: () => navigation.replace('VendorHome') }]
        );
        return;
      }

      let response;

      try {
        // Multipart so the FSSAI certificate photo is uploaded too.
        const form = new FormData();
        const fields = {
          shop_name: shopName, category, town, state,
          gstin: gstRegistered ? gstin.trim().toUpperCase() : '',
          pan: pan.trim().toUpperCase(), fssai_number: fssai,
          phone_number: phone, address: address || town,
          latitude: vendorLat, longitude: vendorLng,
          delivery_type: deliveryType,
          estimated_delivery_time: parseInt(deliveryTime, 10),
          delivery_radius: parseFloat(deliveryRadius) || 6,
          min_order: MOV_RUPEES,
          bank_account_name: accountName.trim(), bank_name: bankName.trim(),
          bank_account_number: accountNo.trim(), bank_ifsc_code: ifsc.trim().toUpperCase(),
          opening_time: openTime, closing_time: closeTime, weekly_off: weeklyOff,
        };
        Object.entries(fields).forEach(([k, v]) => {
          if (v !== null && v !== undefined) form.append(k, String(v));
        });
        if (fssaiCert?.uri) {
          form.append('fssai_certificate', {
            uri: fssaiCert.uri,
            name: fssaiCert.fileName || 'fssai_certificate.jpg',
            type: fssaiCert.mimeType || 'image/jpeg',
          });
        }
        response = await client.post('/vendors/register/', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } catch (error) {
        const shopStatus = await checkExistingShop();

        if (shopStatus === 'exists') {
          setShowOtpModal(false);
          Alert.alert(
            t('vreg.shop_registered'),
            t('vreg.your_shop_has_been_registered'),
            [{ text: t('vreg.continue'), onPress: () => navigation.replace('VendorHome') }]
          );
          return;
        }

        if (shopStatus === 'unknown') {
          Alert.alert(
            t('vreg.registration_status_unclear'),
            t('vreg.we_could_not_confirm_whether')
          );
          return;
        }

        throw error;
      }

      console.log('Vendor registered:', response.data);
      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      setShowOtpModal(false);

      Alert.alert(
        t('vreg.registration_submitted'),
        t('vreg.your_shop_registration_was_successful'),
        [{ text: t('vreg.continue'), onPress: () => navigation.replace('VendorHome') }]
      );
    } catch (error) {
      console.log('Vendor registration error:', error.response?.data || error.message);

      const msg =
        error.response?.data?.phone_number?.[0] ||
        error.response?.data?.error ||
        error.response?.data?.detail ||
        error.response?.data?.shop_name?.[0] ||
        error.response?.data?.address?.[0] ||
        error.message ||
        t('vreg.registerFailed');

      Alert.alert(t('vreg.registration_error'), String(msg));
    } finally {
      registrationBusy.current = false;
      setLoading(false);
    }
  };

  // ── Progress Bar ──
  const Progress = () => (
    <View style={styles.progressRow}>
      {[1,2,3,4,5].map(i => (
        <View
          key={i}
          style={[
            styles.progressDot,
            { backgroundColor: i <= step ? '#1669ef' : '#E0E0E0', flex: 1 },
          ]}
        />
      ))}
    </View>
  );

  // ── Step 1 — Basic Info ──
  const renderStep1 = () => (
    <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} style={styles.stepContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.stepTitle}>{t('vreg.basic_information')}</Text>
      <Text style={styles.stepSubtitle}>{t('vreg.step_1_of_5_shop')}</Text>
      <Progress />

      <Text style={styles.label}>{t('vreg.shop_name')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.business_name')}
        placeholderTextColor="#5B6785" value={shopName} onChangeText={setShopName} />

      <Text style={styles.label}>{t('vreg.owner_name')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.your_full_name')}
        placeholderTextColor="#5B6785" value={ownerName} onChangeText={setOwnerName} />

      <Button
        variant="tonal"
        onPress={handleDetectLocation}
        disabled={gpsLoading}
        loading={gpsLoading}
        style={styles.gpsBtn}
      >
        {t('vreg.auto_detect_my_location')}
      </Button>
      <View style={styles.row}>
        <View style={styles.halfField}>
          <Text style={styles.label}>{t('vreg.town_city')}</Text>
          <TextInput
            style={[styles.input, town ? styles.inputFilled : null]}
            placeholder={t('vreg.your_town')}
            placeholderTextColor="#5B6785"
            value={town}
            onChangeText={text => {
              setTown(text);
              if (!text) { setVendorLat(null); setVendorLng(null); }
            }}
          />
        </View>
        <View style={styles.halfField}>
          <Text style={styles.label}>{t('vreg.state')}</Text>
          <TextInput style={styles.input} placeholder={t('vreg.e_g_andhra_pradesh')}
            placeholderTextColor="#5B6785" value={state} onChangeText={setState} />
        </View>
      </View>
      {knownTowns.length > 0 && !knownTowns.includes(town) && (
        <View style={styles.townSuggest}>
          <Text style={styles.townSuggestLabel}>{t('vreg.townSuggest')}</Text>
          <View style={styles.townChips}>
            {knownTowns
              .filter(n => !town || n.toLowerCase().includes(town.trim().toLowerCase().slice(0, 3)))
              .slice(0, 8)
              .map(n => (
                <TouchableOpacity key={n} style={styles.townChip} onPress={() => setTown(n)}>
                  <Text style={styles.townChipText}>{n}</Text>
                </TouchableOpacity>
              ))}
          </View>
        </View>
      )}

      <Text style={styles.label}>{t('vreg.mobile')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.10_digit')}
        placeholderTextColor="#5B6785" value={phone} onChangeText={setPhone}
        keyboardType="phone-pad" maxLength={10} />

      <View style={styles.fieldRow}>
        <View style={styles.halfField}>
          <Text style={styles.label}>{t('vreg.gst_registered')}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <TouchableOpacity onPress={() => setGstRegistered(true)}
              style={{ flex:1, padding:10, borderRadius:radius.sm, borderWidth:1, borderColor: gstRegistered ? '#1669ef':'#CBD3E3', backgroundColor: gstRegistered ? '#EAF1FE':'#fff', alignItems:'center' }}>
              <Text style={{ color: gstRegistered ? '#1669ef':'#555', fontWeight:'600' }}>{t('vreg.yes')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setGstRegistered(false); setGstin(''); }}
              style={{ flex:1, padding:10, borderRadius:radius.sm, borderWidth:1, borderColor: !gstRegistered ? '#1669ef':'#CBD3E3', backgroundColor: !gstRegistered ? '#EAF1FE':'#fff', alignItems:'center' }}>
              <Text style={{ color: !gstRegistered ? '#1669ef':'#555', fontWeight:'600' }}>{t('vreg.no')}</Text>
            </TouchableOpacity>
          </View>
          {gstRegistered && (
            <TextInput style={[styles.input, { marginTop: 8 }]} placeholder={t('vreg.15_digit_gstin')}
              placeholderTextColor="#5B6785" value={gstin}
              onChangeText={(v) => setGstin(v.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
              autoCapitalize="characters" autoCorrect={false} />
          )}
          {gstRegistered && gstin.length < 15 && <Text style={{ fontSize: 12, color: '#B45309', marginTop: 4 }}>{t('vreg.need.gstCount', { n: gstin.length })}</Text>}
        </View>
      </View>
      <View style={styles.fieldRow}>
        <View style={styles.halfField}>
          <Text style={styles.label}>{t('vreg.pan_optional')}</Text>
          <TextInput style={styles.input} placeholder={t('vreg.10_digit_pan')}
            placeholderTextColor="#5B6785" value={pan} onChangeText={setPan}
            autoCapitalize="characters" maxLength={10} />
        </View>
        <View style={styles.halfField}>
          <Text style={styles.label}>{t('vreg.fssai_number')}</Text>
          <TextInput style={styles.input} placeholder={t('vreg.14_digit_fssai_required')}
            placeholderTextColor="#5B6785" value={fssai} onChangeText={setFssai}
            keyboardType="numeric" maxLength={14} />
        </View>
      </View>
      <View style={styles.fieldRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t('vreg.fssai_certificate')}</Text>
          <TouchableOpacity onPress={pickFssaiCert}
            style={{ borderWidth: 1, borderColor: fssaiCert ? '#16a34a' : '#CBD3E3', borderRadius: radius.sm, padding: 12, alignItems: 'center', backgroundColor: fssaiCert ? '#f0fdf4' : '#fff' }}>
            <Text style={{ color: fssaiCert ? '#16a34a' : '#9CA3AF', fontWeight: '500' }}>
              {fssaiCert ? t('vreg.certSelected') : t('vreg.uploadCert')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>


      <View style={{ height: 20 + kb.bottomPad }} />
    </ScrollView>
  );

  // ── Step 2 — Shop Details + Delivery Radius ──
  const renderStep2 = () => (
    <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} style={styles.stepContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.stepTitle}>{t('vreg.business_details')}</Text>
      <Text style={styles.stepSubtitle}>{t('vreg.step_2_of_5_category')}</Text>
      <Progress />

      <Text style={styles.label}>{t('vreg.business_category')}</Text>
      <View style={styles.categoryGrid}>
        {CATEGORIES.map(cat => (
          <TouchableOpacity key={cat.id}
            style={[styles.categoryCard, category === cat.id && styles.categoryCardActive]}
            onPress={() => {
              setCategory(cat.id);
              setCategoryConfirmed(true);
            }}>
            <View style={[styles.categoryIconBox, { backgroundColor: category === cat.id ? cat.color : cat.bg }]}>
              <MaterialCommunityIcons name={cat.icon} size={24} color={category === cat.id ? '#fff' : cat.color} />
            </View>
            <Text style={[styles.categoryLabel, category === cat.id && styles.categoryLabelActive]}>
              {t(`vreg.cat.${cat.id}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.feeInfo}>
        <Text style={styles.feeInfoText}>
          {modelA ? '' : `${t('vreg.commission')} `}<Text style={{ fontWeight: 'bold' }}>{commissionText}</Text>
        </Text>
      </View>

      <Text style={styles.label}>{t('vreg.delivery_time_mins')}</Text>
          <TextInput style={[styles.input, { color: '#1669ef', fontWeight: 'bold' }]} placeholder="30" placeholderTextColor="#5B6785"
            value={deliveryTime}
            onChangeText={(value) => setDeliveryTime(value.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            maxLength={3} />


      {/* ── Delivery Radius ── */}
      <Text style={styles.label}>{t('vreg.delivery_radius')}</Text>
      <View style={styles.radiusInfo}>
        <Text style={styles.radiusInfoText}>
          {t('vreg.platform_default_delivery_radius_is')}{' '}<Text style={{ fontWeight: 'bold', color: '#1669ef' }}>{t('vreg.6_km')}</Text>{t('vreg.buyers_within_this_range_will')}
        </Text>
      </View>

      <View style={{ height: 20 + kb.bottomPad }} />
    </ScrollView>
  );

  // ── Step 3 — Bank Details ──
  const renderStep3 = () => (
    <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} style={styles.stepContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.stepTitle}>{t('vreg.bank_details')}</Text>
      <Text style={styles.stepSubtitle}>{t('vreg.step_3_of_5_for')}</Text>
      <Progress />

      <View style={styles.feeInfo}>
        <Text style={styles.feeInfoText}>{t('vreg.add_your_bank_account_to')}</Text>
      </View>

      <Text style={styles.label}>{t('vreg.account_holder_name')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.name_as_per_bank')}
        placeholderTextColor="#5B6785" value={accountName} onChangeText={setAccountName} />

      <Text style={styles.label}>{t('vreg.bank_name')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.e_g_sbi_hdfc')}
        placeholderTextColor="#5B6785" value={bankName} onChangeText={setBankName} />

      <Text style={styles.label}>{t('vreg.account_number')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.enter_account_number')}
        placeholderTextColor="#5B6785" value={accountNo}
        onChangeText={(v) => setAccountNo(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={18} />

      <Text style={styles.label}>{t('vreg.confirm_account_number')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.re_enter_account_number')}
        placeholderTextColor="#5B6785" value={accountNoConfirm}
        onChangeText={(v) => setAccountNoConfirm(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={18} />
      {accountNoConfirm.length > 0 && accountNoConfirm !== accountNo && (
        <Text style={{ color: '#B91C1C', fontSize: 12, marginTop: 4 }}>{t('vreg.account_numbers_do_not_match')}</Text>
      )}

      <Text style={styles.label}>{t('vreg.ifsc_code')}</Text>
      <TextInput style={styles.input} placeholder={t('vreg.e_g_sbin0001234')}
        placeholderTextColor="#5B6785" value={ifsc}
        onChangeText={(v) => setIfsc(v.toUpperCase())} autoCapitalize="characters" maxLength={11} />

      <View style={styles.optionalNote}>
        <Text style={styles.optionalNoteText}>
          {t('vreg.your_bank_details_are_secure')}
        </Text>
      </View>
      <View style={{ height: 20 + kb.bottomPad }} />
    </ScrollView>
  );

  // ── Step 4 — Timings ──
  const renderStep4 = () => (
    <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} style={styles.stepContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.stepTitle}>{t('vreg.shop_timings')}</Text>
      <Text style={styles.stepSubtitle}>{t('vreg.step_4_of_5_when')}</Text>
      <Progress />

      <View style={styles.row}>
        <TimeField label={t('vreg.openingTime')} value={openTime} onChange={setOpenTime} />
        <TimeField label={t('vreg.closingTime')} value={closeTime} onChange={setCloseTime} />
      </View>

      <Text style={styles.label}>{t('vreg.weekly_off')}</Text>
      <View style={styles.weeklyGrid}>
        {WEEKLY_OFF.map(day => (
          <TouchableOpacity key={day}
            style={[styles.dayBtn, weeklyOff === day && styles.dayBtnActive]}
            onPress={() => { setWeeklyOff(day); setTimingsConfirmed(true); }}>
            <Text style={[styles.dayBtnText, weeklyOff === day && styles.dayBtnTextActive]}>
              {day}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.optionalNote}>
        <Text style={styles.optionalNoteText}>
          {t('vreg.tip_set_your_regular_working')}
        </Text>
      </View>
      <View style={{ height: 20 + kb.bottomPad }} />
    </ScrollView>
  );

  // ── Step 5 — Review ──
  const ReviewCard = ({ title, editStep, children }) => {
  const { t } = useLanguage();
  return (
    <View style={styles.reviewCard}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.reviewSection}>{title}</Text>
        <TouchableOpacity onPress={() => setStep(editStep)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ color: '#1257C7', fontWeight: '600', fontSize: 13 }}>{t('vreg.edit')}</Text>
        </TouchableOpacity>
      </View>
      {children}
    </View>
  );
};
  const Row = ({ k, v }) => (
    <Text style={styles.reviewRow}><Text style={styles.reviewKey}>{k}: </Text>{v}</Text>
  );

  const renderStep5 = () => (
    <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} style={styles.stepContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.stepTitle}>{t('vreg.review_join')}</Text>
      <Text style={styles.stepSubtitle}>{t('vreg.step_5_of_5_confirm')}</Text>
      <Progress />

      <ReviewCard title={t('vreg.shop_owner_details')} editStep={1}>
        <Row k={t('vreg.row.shopName')} v={shopName} />
        <Row k={t('vreg.row.ownerName')} v={ownerName} />
        <Row k={t('vreg.row.mobile')} v={phone} />
        <Row k={t('vreg.row.location')} v={`${town}, ${state}`} />
        <Row k={t('vreg.row.gst')} v={gstRegistered ? gstin.toUpperCase() : t('vreg.no')} />
        <Row k={t('vreg.row.pan')} v={pan ? pan.toUpperCase() : '—'} />
      </ReviewCard>

      <ReviewCard title={t('vreg.business_details')} editStep={2}>
        <Row k={t('vreg.row.category')} v={categoryLabel} />
        <Row k={t(modelA ? 'vreg.row.model' : 'vreg.row.commission')} v={modelA ? t('vagr.modelA') : commissionText} />
        <Row k={t('vreg.row.mov')} v={`₹${getMOV()}`} />
        <Row k={t('vreg.row.deliveryTime')} v={t('vreg.minsValue', { mins: deliveryTime })} />
        <Row k={t('vreg.row.deliveryRadius')} v={`${deliveryRadius} ${t('common.km')}`} />
      </ReviewCard>

      <ReviewCard title={t('vreg.bank_details')} editStep={3}>
        <Row k={t('vreg.row.accountHolder')} v={accountName} />
        <Row k={t('vreg.row.bank')} v={bankName} />
        <Row k={t('vreg.row.accountNumber')} v={maskAccount(accountNo)} />
        <Row k={t('vreg.row.ifsc')} v={ifsc.toUpperCase()} />
      </ReviewCard>

      <ReviewCard title={t('vreg.shop_timings')} editStep={4}>
        <Row k={t('vreg.row.hours')} v={`${openTime} – ${closeTime}`} />
        <Row k={t('vreg.row.weeklyOff')} v={weeklyOff} />
      </ReviewCard>

      <ReviewCard title={t('vreg.fssai_details')} editStep={1}>
        <Row k={t('vreg.row.fssai')} v={fssai} />
        <Row k={t('vreg.row.certificate')} v={fssaiCert ? t('vreg.uploaded') : t('vreg.notUploaded')} />
      </ReviewCard>
      <View style={{ height: 20 + kb.bottomPad }} />
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backBtn}>
          <Text style={styles.backText}>{t('vreg.back')}</Text>
        </TouchableOpacity>
        <Image
            source={require('../../../assets/app-logo-full.png')}
            style={styles.logoIconBox}
            resizeMode="contain"
          />
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.tabRow}>
        <TouchableOpacity style={styles.tabInactive} onPress={() => navigation.navigate('Register')}>
          <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Ionicons name="cart-outline" size={16} color="#888" /><Text style={styles.tabInactiveText}>{t('vreg.buyer')}</Text></View>
        </TouchableOpacity>
        <View style={styles.tabActive}>
          <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Ionicons name="storefront" size={16} color="#1669ef" /><Text style={styles.tabActiveText}>{t('vreg.seller')}</Text></View>
        </View>
      </View>

      {step === 1 && renderStep1()}
      {step === 2 && renderStep2()}
      {step === 3 && renderStep3()}
      {step === 4 && renderStep4()}
      {step === 5 && renderStep5()}

      <View style={styles.footer}>
        {step < 5 ? (
          <View>
            <Button onPress={goNext} disabled={loading || gpsLoading} style={styles.nextBtn}>{t('vreg.next')}</Button>

          </View>
        ) : (
          <>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, paddingHorizontal: 4 }}>
            <TouchableOpacity onPress={() => setAgreedToTerms(!agreedToTerms)}
              style={{ width: 22, height: 22, borderRadius: radius.sm, borderWidth: 2, borderColor: agreedToTerms ? '#1669ef' : '#CBD3E3', backgroundColor: agreedToTerms ? '#1669ef' : '#fff', alignItems: 'center', justifyContent: 'center', marginTop: 2, marginRight: 10 }}>
              {agreedToTerms && <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>✓</Text>}
            </TouchableOpacity>
            <Text style={{ flex: 1, fontSize: 12, color: '#444', lineHeight: 18 }}>
              {t('vreg.i_have_read_and_agree')}{' '}
              <Text style={{ color: '#1669ef', fontWeight: '600' }} onPress={() => Linking.openURL('https://www.univerin.in/seller-agreement')}>{t('vreg.seller_agreement')}</Text>
              {' '}{t('vreg.including_fssai_compliance_obligations_listing')}
            </Text>
          </View>
          <Button
            onPress={handleSubmit}
            disabled={loading}
            loading={loading}
            style={styles.submitBtn}
          >
            {t('vreg.join_as_seller')}
          </Button>
          </>
        )}
        <BottomSpace have={30} />
      </View>

      {/* OTP Verification Modal */}
      <Modal
        visible={showOtpModal}
        animationType="slide"
        transparent
        statusBarTranslucent={false}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'flex-end'
          }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 24, paddingBottom: 40 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 6 }}>{t('vreg.verify_phone_number')}</Text>
            <Text style={{ fontSize: 13, color: '#5B6785', marginBottom: 20 }}>{t('vreg.enter_the_6_digit_otp')}{' '}{phone}</Text>
            <View style={{ marginBottom: 24 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                {vendorOtp.map((digit, index) => (
                  <View
                    key={index}
                    pointerEvents="none"
                    style={{
                      flex: 1,
                      height: 56,
                      borderRadius: radius.md,
                      borderWidth: 1.5,
                      borderColor: digit ? '#1669ef' : '#E6EAF2',
                      backgroundColor: digit ? '#EAF1FE' : '#F5F7FC',
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 22, fontWeight: '700', color: '#111' }}>
                      {digit}
                    </Text>
                  </View>
                ))}
              </View>
              <TextInput
                value={vendorOtp.join('')}
                onChangeText={val => {
                  const digits = val.replace(/[^0-9]/g, '').slice(0, 6);
                  setVendorOtp(Array.from({ length: 6 }, (_, i) => digits[i] || ''));
                }}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                maxLength={6}
                caretHidden
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 56,
                  opacity: 0.01,
                }}
                accessibilityLabel={t('vreg.otpA11y')}
              />
            </View>
            <TouchableOpacity
              style={{ backgroundColor: '#1669ef', padding: 16, borderRadius: radius.lg, alignItems: 'center', marginBottom: 12 }}
              onPress={handleVerifyAndRegisterShop}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{t('vreg.verify_register_shop')}</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowOtpModal(false)}>
              <Text style={{ textAlign: 'center', color: '#5B6785', fontSize: 14 }}>{t('vreg.cancel')}</Text>
            </TouchableOpacity>
            <BottomSpace have={40} />
          </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EAF1FE' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#D6E4FD', backgroundColor: '#EAF1FE',
  },
  backBtn:  { padding: 4, width: 60 },
  backText: { color: '#1669ef', fontSize: 15, fontWeight: '600' },
  logoIconBox: { width: 160, height: 40 },
  tabRow: {
    flexDirection: 'row', margin: 16, borderRadius: radius.lg,
    backgroundColor: '#E6EAF2', padding: 4,
  },
  tabActive: {
    flex: 1, backgroundColor: '#fff', borderRadius: radius.md, padding: 10,
    alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1, shadowRadius: 4, elevation: 2,
  },
  tabActiveText:   { fontWeight: '700', color: '#1669ef', fontSize: 14 },
  tabInactive:     { flex: 1, padding: 10, alignItems: 'center' },
  tabInactiveText: { color: '#5B6785', fontSize: 14, fontWeight: '500' },
  stepContent:  { flex: 1, paddingHorizontal: 16 },
  stepTitle:    { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 16, marginBottom: 4 },
  stepSubtitle: { fontSize: 13, color: '#5B6785', marginBottom: 12 },
  progressRow:  { flexDirection: 'row', gap: 6, marginBottom: 20, height: 5 },
  progressDot:  { height: 5, borderRadius: radius.sm },
  label: { fontSize: 13, color: '#444', fontWeight: '600', marginBottom: 6, marginTop: 4 },
  input: {
    borderWidth: 1.5, borderColor: '#E6EAF2', borderRadius: radius.md,
    padding: 13, fontSize: 15, marginBottom: 12, backgroundColor: '#F5F7FC', color: '#111',
  },
  inputFilled: { borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  row:         { flexDirection: 'row', gap: 12 },
  halfField:   { flex: 1 },
  passwordWrapper: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1.5,
    borderColor: '#E6EAF2', borderRadius: radius.md, backgroundColor: '#F5F7FC',
    marginBottom: 12, overflow: 'hidden',
  },
  passwordInput: { flex: 1, padding: 13, fontSize: 15, color: '#111' },
  eyeButton:     { paddingHorizontal: 14, paddingVertical: 13 },
  eyeText:       { fontSize: 13, color: '#1669ef', fontWeight: '600' },
  gpsBtn: { marginBottom: 10 },
  townSuggest: { marginTop: -4, marginBottom: 12 },
  townSuggestLabel: { fontSize: 12, color: '#5B6785', marginBottom: 6 },
  townChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  townChip: { borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EAF1FE', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
  townChipText: { fontSize: 13, color: '#1669ef', fontWeight: '600' },
  townDetected: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#dcfce7', borderRadius: radius.md, padding: 10, marginBottom: 12,
  },
  townDetectedText: { fontSize: 13, color: '#15803D', fontWeight: '600' },
  townDetectedSub:  { fontSize: 12, color: '#15803D', marginTop: 2 },
  townClear:        { fontSize: 18, color: '#EF4444', fontWeight: '700', paddingHorizontal: 8 },
  townManual: {
    backgroundColor: '#FFF7ED', borderRadius: radius.md, padding: 10,
    marginBottom: 12, borderWidth: 1, borderColor: '#FED7AA',
  },
  townManualText:  { fontSize: 13, color: '#EA580C', fontWeight: '500' },
  categoryGrid:    { flexDirection: 'row', flexWrap: 'nowrap', gap: 8, marginBottom: 12 },
  categoryCard: {
    flex: 1,
    borderWidth: 1.5, borderColor: '#E6EAF2',
    borderRadius: radius.md, padding: 10, alignItems: 'center', backgroundColor: '#F5F7FC',
  },
  categoryCardActive:  { borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  categoryIconBox:     { width: 40, height: 40, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  categoryLabel:       { fontSize: 12, color: '#42506F', fontWeight: '600', textAlign: 'center' },
  categoryLabelActive: { color: '#1669ef' },
  feeInfo: {
    backgroundColor: '#EAF1FE', borderRadius: radius.md, padding: 10,
    marginBottom: 12, borderWidth: 1, borderColor: '#bfdbfe',
  },
  feeInfoText:  { fontSize: 13, color: '#1669ef' },
  optionalNote: {
    backgroundColor: '#fefce8', borderRadius: radius.md, padding: 10,
    marginTop: 4, borderWidth: 1, borderColor: '#fde68a',
  },
  optionalNoteText: { fontSize: 12, color: '#854d0e' },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  toggleBtn: {
    flex: 1, borderWidth: 1.5, borderColor: '#E6EAF2',
    borderRadius: radius.md, padding: 10, alignItems: 'center', backgroundColor: '#F5F7FC',
  },
  toggleBtnActive:     { borderColor: '#1669ef', backgroundColor: '#1669ef' },
  toggleBtnText:       { fontSize: 12, color: '#42506F', fontWeight: '600' },
  toggleBtnTextActive: { color: '#fff' },

  // ── Delivery Radius ──────────────────────────────────────────────────────────
  radiusSubLabel: { fontSize: 12, color: '#5B6785', marginBottom: 10, marginTop: -4 },
  radiusRow:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  radiusChip: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill,
    borderWidth: 1.5, borderColor: '#E6EAF2', backgroundColor: '#F5F7FC',
  },
  radiusChipActive:     { borderColor: '#1669ef', backgroundColor: '#1669ef' },
  radiusChipText:       { fontSize: 13, fontWeight: '700', color: '#42506F' },
  radiusChipTextActive: { color: '#fff' },
  radiusInfo: {
    backgroundColor: '#EAF1FE', borderRadius: radius.md, padding: 12,
    marginBottom: 12, borderWidth: 1, borderColor: '#bfdbfe',
  },
  radiusInfoText: { fontSize: 13, color: '#1669ef', lineHeight: 18 },
  // ────────────────────────────────────────────────────────────────────────────

  weeklyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  dayBtn: {
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.pill,
    paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#F5F7FC',
  },
  dayBtnActive:     { backgroundColor: '#1669ef', borderColor: '#1669ef' },
  dayBtnText:       { fontSize: 13, color: '#42506F' },
  dayBtnTextActive: { color: '#fff', fontWeight: '600' },
  reviewCard: {
    backgroundColor: '#F5F7FC', borderRadius: radius.lg, padding: 14,
    marginBottom: 12, borderWidth: 1, borderColor: '#E6EAF2',
  },
  reviewSection: { fontSize: 14, fontWeight: '700', color: '#111', marginBottom: 8 },
  reviewRow:     { fontSize: 13, color: '#42506F', marginBottom: 4 },
  reviewKey:     { fontWeight: '600', color: '#333' },
  approvalNote:  { backgroundColor: '#dcfce7', borderRadius: radius.md, padding: 14, marginBottom: 20 },
  approvalText:  { fontSize: 13, color: '#15803D', lineHeight: 18, fontWeight: '500' },
  footer: {
    padding: 16, paddingBottom: 30,
    borderTopWidth: 1, borderTopColor: '#D6E4FD', backgroundColor: '#EAF1FE',
  },
  nextBtn:           { },
  submitBtn:         { },
  skipBtn: { paddingVertical: 12, alignItems: 'center' },
  skipBtnText: { color: '#1669ef', fontSize: 14, fontWeight: '600' },
});