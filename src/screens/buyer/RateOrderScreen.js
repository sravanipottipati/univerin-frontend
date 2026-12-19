import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import { colors, radius } from '../../theme';
import { Button } from '../../components/ui';
import ScreenHeader from '../../components/ScreenHeader';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import BottomSpace from '../../components/BottomSpace';
export default function RateOrderScreen({ navigation, route }) {
  const { t: tr } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const { order } = route.params || {};
  const [rating, setRating]   = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  // Delivery partner rating (12 Dec 2026), shown when a partner delivered the order.
  const [partnerName, setPartnerName] = useState(null);
  const [dpRating, setDpRating] = useState(0);
  const [dpTags, setDpTags] = useState([]);
  useEffect(() => {
    if (!order?.id) return;
    client.get(`/orders/${order.id}/review/`).then((r) => setPartnerName(r.data?.partner_name || null)).catch(() => {});
  }, [order?.id]);

  const handleSubmit = async () => {
    if (rating === 0) { Alert.alert(tr('rate.error'), tr('rate.please_select_a_rating')); return; }
    setLoading(true);
    try {
      await client.post(`/orders/${order.id}/review/`, {
        rating, comment, tags: selectedTags,
        ...(partnerName && dpRating ? { dp_rating: dpRating, dp_tags: dpTags } : {}),
      });
      Alert.alert(tr('rate.thank_you'), tr('rate.your_review_has_been_submitted'), [
        { text: tr('rate.ok'), onPress: () => navigation.goBack() }
      ]);
    } catch (e) {
      Alert.alert(tr('rate.error'), e.response?.data?.error || tr('rate.submitFailed'));
    } finally { setLoading(false); }
  };

  const TAGS = ['Fast Delivery', 'Fresh Products', 'Good Packaging', 'Great Quality', 'Value for Money'];
  const [selectedTags, setSelectedTags] = useState([]);

  return (
    <View style={styles.container}>
      <ScreenHeader title={tr('rate.rate_your_order')} onBack={() => navigation.goBack()} />
      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: kb.bottomPad }} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.shopName}>{order?.shop_name}</Text>
          <Text style={styles.orderNum}>{tr('rate.order')}{order?.order_number}</Text>

          {/* Star Rating */}
          <Text style={styles.rateLabel}>{tr('rate.how_was_your_experience')}</Text>
          <View style={styles.starsRow}>
            {[1,2,3,4,5].map(star => (
              <TouchableOpacity key={star} onPress={() => setRating(star)}>
                <Ionicons
                  name={star <= rating ? 'star' : 'star-outline'}
                  size={44}
                  color={star <= rating ? '#FFA500' : '#CBD3E3'}
                />
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.ratingLabel}>
            {rating === 0 ? tr('rate.tapToRate') : rating === 1 ? tr('rate.poor') : rating === 2 ? tr('rate.fair') : rating === 3 ? tr('rate.good') : rating === 4 ? tr('rate.veryGood') : tr('rate.excellent')}
          </Text>

          {/* Tags */}
          <Text style={styles.sectionLabel}>{tr('rate.what_did_you_like')}</Text>
          <View style={styles.tagsRow}>
            {TAGS.map(tag => (
              <TouchableOpacity
                key={tag}
                style={[styles.tag, selectedTags.includes(tag) && styles.tagActive]}
                onPress={() => setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])}
              >
                <Text style={[styles.tagText, selectedTags.includes(tag) && styles.tagTextActive]}>{tag}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {partnerName ? (
            <View style={styles.dpBox}>
              <Text style={styles.sectionLabel}>{tr('rate.ratePartner', { name: partnerName })}</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => setDpRating(star)}>
                    <Ionicons name={star <= dpRating ? 'star' : 'star-outline'} size={34} color={star <= dpRating ? '#FFA500' : '#CBD3E3'} />
                  </TouchableOpacity>
                ))}
              </View>
              {dpRating > 0 && (
                <View style={styles.tagsRow}>
                  {(dpRating >= 4 ? ['On time', 'Polite', 'Careful with food', 'Easy to reach'] : ['Late', 'Rude', 'Food spilled', 'Did not call', 'Wrong address']).map((tag) => (
                    <TouchableOpacity key={tag} style={[styles.tag, dpTags.includes(tag) && styles.tagActive]}
                      onPress={() => setDpTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]))}>
                      <Text style={[styles.tagText, dpTags.includes(tag) && styles.tagTextActive]}>{tr(`rate.dpTag.${tag}`)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {/* Comment */}
          <Text style={styles.sectionLabel}>{tr('rate.write_a_review_optional')}</Text>
          <TextInput
            style={styles.commentInput}
            placeholder={tr('rate.tell_us_about_your_experience')}
            placeholderTextColor="#5B6785"
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={4}
          />
        </View>
        <View style={{ height: 100 }} />
      </ScrollView>
      <View style={styles.footer}>
        <Button
          onPress={handleSubmit}
          disabled={loading}
          loading={loading}
          style={styles.submitBtn}
        >
          {tr('rate.submit_review')}
        </Button>
        <BottomSpace have={30} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: colors.page },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  backBtn:       { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111', flex: 1, textAlign: 'center' },
  card:          { backgroundColor: colors.surface, borderRadius: radius.lg, margin: 16, padding: 20, borderWidth: 1, borderColor: colors.line },
  shopName:      { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 4 },
  orderNum:      { fontSize: 13, color: '#5B6785', marginBottom: 20 },
  rateLabel:     { fontSize: 15, fontWeight: '600', color: '#111', marginBottom: 12, textAlign: 'center' },
  starsRow:      { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  ratingLabel:   { fontSize: 14, color: '#5B6785', textAlign: 'center', marginBottom: 20 },
  sectionLabel:  { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 10 },
  tagsRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tag:           { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E6EAF2', backgroundColor: '#F5F7FC' },
  tagActive:     { backgroundColor: '#EAF1FE', borderColor: '#1669ef' },
  tagText:       { fontSize: 13, color: '#42506F' },
  tagTextActive: { color: '#1669ef', fontWeight: '600' },
  commentInput:  { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 12, fontSize: 14, color: '#111', backgroundColor: '#F5F7FC', height: 100, textAlignVertical: 'top' },
  footer:        { padding: 16, paddingBottom: 30, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E6EAF2' },
  submitBtn:     { },
  dpBox:         { borderTopWidth: 1, borderTopColor: '#EEF2F9', paddingTop: 16, marginBottom: 8 },
});
