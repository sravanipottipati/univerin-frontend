import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import BottomSpace from '../../components/BottomSpace';
const REASONS = [
  'Wrong item delivered',
  'Damaged / Spoiled product',
  'Missing items in order',
  'Quality not as expected',
  'Expired product',
  'Other',
];

export default function ReturnOrderScreen({ navigation, route }) {
  const { t } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const { order } = route.params || {};
  const [selectedReason, setSelectedReason] = useState('');
  const [comment, setComment]               = useState('');
  const [photo, setPhoto]                   = useState(null);
  const [loading, setLoading]               = useState(false);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert(t('ret.permission_needed'), t('ret.please_allow_camera_access')); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const handleSubmit = async () => {
    if (!selectedReason) { Alert.alert(t('ret.error'), t('ret.please_select_a_reason')); return; }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('reason', selectedReason);
      formData.append('comment', comment);
      if (photo) {
        formData.append('photo', { uri: photo.uri, name: 'refund_photo.jpg', type: 'image/jpeg' });
      }
      await client.post(`/orders/${order.id}/refund/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      Alert.alert(t('ret.request_submitted'), t('ret.your_return_request_has_been'), [
        { text: t('ret.ok'), onPress: () => navigation.goBack() }
      ]);
    } catch (e) {
      Alert.alert(t('ret.error'), e.response?.data?.error || t('ret.submitFailed'));
    } finally { setLoading(false); }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('ret.return_refund')} onBack={() => navigation.goBack()} />
      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: kb.bottomPad }} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.shopName}>{order?.shop_name}</Text>
          <Text style={styles.orderNum}>{t('ret.order')}{order?.order_number}</Text>

          {/* Refund info */}
          <View style={styles.refundBanner}>
            <Ionicons name="information-circle-outline" size={18} color="#1669ef" />
            <Text style={styles.refundText}>{t('ret.refund_will_be_processed_in')}</Text>
          </View>

          {/* Reason Selection */}
          <Text style={styles.sectionLabel}>{t('ret.select_reason_for_return')}</Text>
          {REASONS.map(reason => (
            <TouchableOpacity
              key={reason}
              style={[styles.reasonItem, selectedReason === reason && styles.reasonItemActive]}
              onPress={() => setSelectedReason(reason)}
            >
              <View style={[styles.radio, selectedReason === reason && styles.radioActive]}>
                {selectedReason === reason && <View style={styles.radioDot} />}
              </View>
              <Text style={[styles.reasonText, selectedReason === reason && styles.reasonTextActive]}>{reason}</Text>
            </TouchableOpacity>
          ))}

          {/* Photo Upload */}
          <Text style={[styles.sectionLabel, { marginTop: 16 }]}>{t('ret.add_photo_evidence_optional')}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <TouchableOpacity style={styles.photoBtn} onPress={pickPhoto}>
              <Ionicons name="images-outline" size={18} color="#1669ef" />
              <Text style={styles.photoBtnText}>{t('ret.gallery')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.photoBtn} onPress={takePhoto}>
              <Ionicons name="camera-outline" size={18} color="#1669ef" />
              <Text style={styles.photoBtnText}>{t('ret.camera')}</Text>
            </TouchableOpacity>
          </View>
          {photo && (
            <View style={{ marginBottom: 12 }}>
              <Image source={{ uri: photo.uri }} style={{ width: '100%', height: 160, borderRadius: radius.md, resizeMode: 'cover' }} />
              <TouchableOpacity onPress={() => setPhoto(null)} style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: radius.md, padding: 4 }}>
                <Ionicons name="close" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
          {/* Comment */}
          <Text style={[styles.sectionLabel, { marginTop: 4 }]}>{t('ret.additional_details_optional')}</Text>
          <TextInput
            style={styles.commentInput}
            placeholder={t('ret.describe_your_issue')}
            placeholderTextColor="#5B6785"
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={3}
          />
        </View>
        <View style={{ height: 100 }} />
      </ScrollView>
      <View style={styles.footer}>
        <Button
          variant="danger"
          onPress={handleSubmit}
          disabled={loading}
          loading={loading}
          style={styles.submitBtn}
        >
          {t('ret.submit_return_request')}
        </Button>
        <BottomSpace have={30} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: colors.page },
  header:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  backBtn:          { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  card:             { backgroundColor: colors.surface, borderRadius: radius.lg, margin: 16, padding: 20, borderWidth: 1, borderColor: colors.line },
  shopName:         { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 4 },
  orderNum:         { fontSize: 13, color: '#5B6785', marginBottom: 16 },
  refundBanner:     { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#EAF1FE', borderRadius: radius.md, padding: 12, marginBottom: 20 },
  refundText:       { fontSize: 13, color: '#1669ef', flex: 1 },
  sectionLabel:     { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 10 },
  reasonItem:       { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: '#E6EAF2', marginBottom: 8, backgroundColor: '#F5F7FC' },
  reasonItemActive: { borderColor: '#1669ef', backgroundColor: '#EAF1FE' },
  radio:            { width: 20, height: 20, borderRadius: radius.md, borderWidth: 2, borderColor: '#CBD3E3', justifyContent: 'center', alignItems: 'center' },
  radioActive:      { borderColor: '#1669ef' },
  radioDot:         { width: 10, height: 10, borderRadius: radius.sm, backgroundColor: '#1669ef' },
  reasonText:       { fontSize: 14, color: '#42506F', flex: 1 },
  reasonTextActive: { color: '#1669ef', fontWeight: '600' },
  commentInput:     { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 12, fontSize: 14, color: '#111', backgroundColor: '#F5F7FC', height: 80, textAlignVertical: 'top' },
  photoBtn:         { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: '#1669ef', borderRadius: radius.md, padding: 10, backgroundColor: '#EAF1FE' },
  photoBtnText:     { fontSize: 13, color: '#1669ef', fontWeight: '600' },
  footer:           { padding: 16, paddingBottom: 30, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E6EAF2' },
  submitBtn:        { },
});
