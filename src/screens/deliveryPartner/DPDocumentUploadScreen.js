import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Image,
  ActivityIndicator, ScrollView,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

// Founder, 31 Dec 2026: shrink every document photo before sending: 1600 px wide, JPEG 60%
// (about 200-400 KB), still easy to read. If shrinking fails, the picked photo is sent as it is.
async function shrink(asset) {
  try {
    const wide = (asset.width || 0) > 1600;
    const out = await ImageManipulator.manipulateAsync(asset.uri, wide ? [{ resize: { width: 1600 } }] : [],
      { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG });
    return { ...asset, uri: out.uri, width: out.width, height: out.height };
  } catch (e) {
    return asset;
  }
}
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import BottomSpace from '../../components/BottomSpace';
const DOC_TYPES = [
  { key: 'aadhaar_document',         label: 'Aadhaar Card',        required: true,  useCamera: false },
  { key: 'driving_licence_document', label: 'Driving Licence',     required: true,  useCamera: false },
  { key: 'selfie_photo',             label: 'Selfie Photo',        required: true,  useCamera: true  },
  { key: 'pan_document',             label: 'PAN Card (optional)', required: false, useCamera: false },
];

export default function DPDocumentUploadScreen({ navigation }) {
  const { t } = useLanguage();
  const [images, setImages] = useState({});
  const [loading, setLoading] = useState(false);
  // 31 Dec 2026: each photo is sent as soon as it is chosen, small, with time for slow internet.
  const [sending, setSending] = useState({});     // docKey -> true while uploading
  const [sent, setSent] = useState({});           // docKey -> true when the server has it

  const sendOne = async (docKey, asset) => {
    setSending((x) => ({ ...x, [docKey]: true }));
    try {
      const token = await AsyncStorage.getItem('access_token');
      const formData = new FormData();
      formData.append(docKey, { uri: asset.uri, name: `${docKey}.jpg`, type: 'image/jpeg' });
      await client.post('/dp/onboarding/documents/', formData, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }, timeout: 120000,
      });
      setSent((x) => ({ ...x, [docKey]: true }));
    } catch (e) {
      setImages((prev) => { const n = { ...prev }; delete n[docKey]; return n; });
      Alert.alert(t('dpdoc.error'), e.response?.data?.error || t('dpdoc.oneFailed'));
    } finally {
      setSending((x) => ({ ...x, [docKey]: false }));
    }
  };

  const pickImage = async (docKey, useCamera) => {
    try {
      let result;
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (perm.status !== 'granted') return Alert.alert(t('dpdoc.permission_needed'), t('dpdoc.camera_access_is_required_for'));
        result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7, cameraType: ImagePicker.CameraType.front });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7 });
      }
      if (!result.canceled) {
        const small = await shrink(result.assets[0]);
        setImages((prev) => ({ ...prev, [docKey]: small }));
        setSent((x) => ({ ...x, [docKey]: false }));
        sendOne(docKey, small);
      }
    } catch (e) {
      Alert.alert(t('dpdoc.error'), t('dpdoc.could_not_pick_image'));
    }
  };

  const requiredDocs = DOC_TYPES.filter((d) => d.required);
  const allRequiredPicked = requiredDocs.every((d) => images[d.key] && sent[d.key]);
  const anySending = Object.values(sending).some(Boolean);

  const handleSubmit = async () => {
    if (!allRequiredPicked) {
      return Alert.alert(t('dpdoc.missing_documents'), t('dpdoc.please_upload_aadhaar_driving_licence'));
    }
    setLoading(true);
    try {
      // The photos are already on the server (sent one by one); this only submits them for checking.
      const res = await client.post('/dp/onboarding/documents/', {}, { timeout: 60000 });
      if (res.data.status === 'pending_verification') {
        navigation.replace('DPPendingVerification');
      } else {
        navigation.replace('DPHome');
      }
    } catch (e) {
      const msg = e.response?.data?.error || t('dpdoc.uploadFailed');
      Alert.alert(t('dpdoc.error'), msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.inner}>
      <StatusBar style="dark" />
      <Text style={styles.step}>{t('dpreg.stepOf', { n: 3, total: 3 })}</Text>
      <Text style={styles.title}>{t('dpdoc.upload_documents')}</Text>
      <Text style={styles.subtitle}>{t('dpdoc.we_need_these_to_verify')}</Text>

      {DOC_TYPES.map((doc) => (
        <TouchableOpacity
          key={doc.key}
          style={styles.docCard}
          onPress={() => !sending[doc.key] && pickImage(doc.key, doc.useCamera)}
        >
          {images[doc.key] ? (
            <Image source={{ uri: images[doc.key].uri }} style={styles.docThumb} />
          ) : (
            <View style={styles.docPlaceholder}>
              <Ionicons name={doc.useCamera ? 'camera-outline' : 'document-attach-outline'} size={22} color="#5B6785" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.docLabel}>{t(`dpdoc.${doc.key}`)}</Text>
            <Text style={styles.docStatus}>
              {sending[doc.key] ? t('dpdoc.sending') : sent[doc.key] ? t('dpdoc.uploadedChange') : doc.useCamera ? t('dpdoc.tapPhoto') : t('dpdoc.tapUpload')}
            </Text>
          </View>
          {sending[doc.key] ? <ActivityIndicator color="#1669ef" /> : sent[doc.key] && <Ionicons name="checkmark-circle" size={22} color="#16a34a" />}
        </TouchableOpacity>
      ))}

      <Button
        onPress={handleSubmit}
        disabled={loading || anySending || !allRequiredPicked}
        loading={loading}
        style={styles.primaryBtn}
      >
        {t('dpdoc.submit_for_verification')}
      </Button>
      <BottomSpace have={40} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },
  inner: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: '#0B1F4D', marginBottom: 4, marginTop: 4 },
  step: { fontSize: 12, fontWeight: '700', color: '#1257C7', backgroundColor: '#EAF1FE', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', marginTop: 32 },
  subtitle: { fontSize: 14, color: '#5B6785', marginBottom: 24 },
  docCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, backgroundColor: '#fff',
    padding: 12, marginBottom: 12,
  },
  docThumb: { width: 48, height: 48, borderRadius: radius.sm },
  docPlaceholder: {
    width: 48, height: 48, borderRadius: radius.sm, backgroundColor: '#EEF2F9',
    alignItems: 'center', justifyContent: 'center',
  },
  docLabel: { fontSize: 14, fontWeight: '600', color: '#0B1F4D' },
  docStatus: { fontSize: 12, color: '#5B6785', marginTop: 2 },
  primaryBtn: { marginTop: 20 },
});