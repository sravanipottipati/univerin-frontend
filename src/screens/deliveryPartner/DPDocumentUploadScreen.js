import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Image,
  Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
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

  const pickImage = async (docKey, useCamera) => {
    try {
      let result;
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (perm.status !== 'granted') return Alert.alert(t('dpdoc.permission_needed'), t('dpdoc.camera_access_is_required_for'));
        result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.8, cameraType: ImagePicker.CameraType.front });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.8 });
      }
      if (!result.canceled) {
        setImages((prev) => ({ ...prev, [docKey]: result.assets[0] }));
      }
    } catch (e) {
      Alert.alert(t('dpdoc.error'), t('dpdoc.could_not_pick_image'));
    }
  };

  const requiredDocs = DOC_TYPES.filter((d) => d.required);
  const allRequiredPicked = requiredDocs.every((d) => images[d.key]);

  const handleSubmit = async () => {
    if (!allRequiredPicked) {
      return Alert.alert(t('dpdoc.missing_documents'), t('dpdoc.please_upload_aadhaar_driving_licence'));
    }
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      const formData = new FormData();
      DOC_TYPES.forEach((d) => {
        if (images[d.key]) {
          formData.append(d.key, {
            uri: images[d.key].uri,
            name: `${d.key}.jpg`,
            type: 'image/jpeg',
          });
        }
      });
      const res = await client.post('/dp/onboarding/documents/', formData, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
      });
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
      <Text style={styles.step}>{t('dpreg.stepOf', { n: 3, total: 3 })}</Text>
      <Text style={styles.title}>{t('dpdoc.upload_documents')}</Text>
      <Text style={styles.subtitle}>{t('dpdoc.we_need_these_to_verify')}</Text>

      {DOC_TYPES.map((doc) => (
        <TouchableOpacity
          key={doc.key}
          style={styles.docCard}
          onPress={() => pickImage(doc.key, doc.useCamera)}
        >
          {images[doc.key] ? (
            <Image source={{ uri: images[doc.key].uri }} style={styles.docThumb} />
          ) : (
            <View style={styles.docPlaceholder}>
              <Ionicons name={doc.useCamera ? 'camera-outline' : 'document-attach-outline'} size={22} color="#6B7280" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.docLabel}>{t(`dpdoc.${doc.key}`)}</Text>
            <Text style={styles.docStatus}>
              {images[doc.key] ? t('dpdoc.uploadedChange') : doc.useCamera ? t('dpdoc.tapPhoto') : t('dpdoc.tapUpload')}
            </Text>
          </View>
          {images[doc.key] && <Ionicons name="checkmark-circle" size={22} color="#16a34a" />}
        </TouchableOpacity>
      ))}

      <Button
        onPress={handleSubmit}
        disabled={loading || !allRequiredPicked}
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
  container: { flex: 1, backgroundColor: '#F6F7F9' },
  inner: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 4, marginTop: 4 },
  step: { fontSize: 12, fontWeight: '700', color: '#1257C7', backgroundColor: '#EFF6FF', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', marginTop: 32 },
  subtitle: { fontSize: 14, color: '#6B7280', marginBottom: 24 },
  docCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.md, backgroundColor: '#fff',
    padding: 12, marginBottom: 12,
  },
  docThumb: { width: 48, height: 48, borderRadius: radius.sm },
  docPlaceholder: {
    width: 48, height: 48, borderRadius: radius.sm, backgroundColor: '#F3F4F6',
    alignItems: 'center', justifyContent: 'center',
  },
  docLabel: { fontSize: 14, fontWeight: '600', color: '#111827' },
  docStatus: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  primaryBtn: { marginTop: 20 },
});