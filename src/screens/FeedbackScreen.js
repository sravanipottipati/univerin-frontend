// Feedback to UNIVERIN, the same screen for buyers, sellers and delivery partners
// (founder, 18 Dec 2026). The Town Admin and Super Admin read it and can reply here.
import React, { useCallback, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Alert from '../components/AppAlert';
import { Text, TextInput } from '../components/AppText';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import client from '../api/client';
import BottomSpace from '../components/BottomSpace';
import ScreenHeader from '../components/ScreenHeader';
import { Button } from '../components/ui';
import useKeyboardAwareScroll from '../hooks/useKeyboardAwareScroll';
import { useLanguage } from '../i18n';
import { colors, radius, lift } from '../theme';

const KINDS = [['idea', 'bulb-outline'], ['problem', 'warning-outline'], ['praise', 'heart-outline'], ['other', 'chatbubble-outline']];
const MAX = 1000;
const MAX_SHOTS = 3;   // screenshots (founder, 22 Dec 2026)

export default function FeedbackScreen({ navigation, route }) {
  const { t } = useLanguage();
  const kb = useKeyboardAwareScroll();
  // Opened from the error screen: the code is filled in, so the team finds the report.
  const errorCode = route?.params?.errorCode || '';
  const [kind, setKind] = useState(errorCode ? 'problem' : 'idea');
  const [shots, setShots] = useState([]);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState(errorCode ? `${t('fb.codeLine', { code: errorCode })}\n` : '');
  const [sending, setSending] = useState(false);
  const [list, setList] = useState([]);

  const load = () => client.get('/users/feedback/').then((r) => setList(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  useFocusEffect(useCallback(() => { load(); }, []));

  const send = async () => {
    if (text.trim().length < 3) { Alert.alert(t('fb.title'), t('fb.write')); return; }
    setSending(true);
    try {
      const body = { kind, message: text.trim(), rating: stars || null, app_version: Constants.expoConfig?.version || '', error_code: errorCode };
      if (shots.length) {
        const form = new FormData();
        Object.entries(body).forEach(([k, v]) => { if (v !== null && v !== '') form.append(k, String(v)); });
        shots.forEach((a, i) => form.append('photo', { uri: a.uri, name: `screenshot-${i + 1}.jpg`, type: a.mimeType || 'image/jpeg' }));
        await client.post('/users/feedback/', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await client.post('/users/feedback/', body);
      }
      setText(''); setStars(0); setShots([]);
      Alert.alert(t('fb.thanks'), t('fb.thanksMsg'));
      load();
    } catch (e) {
      Alert.alert(t('fb.title'), e.response?.status === 429 ? t('fb.tooMany') : (e.response?.data?.error || t('help.failed')));
    } finally { setSending(false); }
  };

  const addShots = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true,
        selectionLimit: MAX_SHOTS - shots.length, quality: 0.6 });
      if (!r.canceled) setShots((old) => [...old, ...r.assets].slice(0, MAX_SHOTS));
    } catch { Alert.alert(t('fb.title'), t('fb.shotFailed')); }
  };

  return (
    <View style={s.container}>
      <ScreenHeader title={t('fb.title')} onBack={() => navigation.goBack()} />
      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 24 + kb.bottomPad }}>
        <View style={s.card}>
          <Text style={s.label}>{t('fb.about')}</Text>
          <View style={s.kinds}>
            {KINDS.map(([key, icon]) => {
              const on = key === kind;
              return (
                <TouchableOpacity key={key} style={[s.kind, on && s.kindOn]} onPress={() => setKind(key)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                  <Ionicons name={icon} size={18} color={on ? colors.brand700 : colors.ink2} />
                  <Text style={[s.kindText, on && s.kindTextOn]}>{t(`fb.kind.${key}`)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={s.label}>{t('fb.stars')}</Text>
          <View style={s.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity key={n} style={s.star} onPress={() => setStars(n === stars ? 0 : n)} accessibilityRole="button" accessibilityLabel={t('fb.starA11y', { n })}>
                <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={32} color={n <= stars ? '#F59E0B' : colors.disabled} />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.label}>{t('fb.message')}</Text>
          <TextInput style={s.input} value={text} onChangeText={setText} multiline maxLength={MAX} textAlignVertical="top"
            placeholder={t('fb.placeholder')} placeholderTextColor={colors.muted} accessibilityLabel={t('fb.message')} />
          <Text style={[s.label, { marginTop: 14 }]}>{t('fb.shots')}</Text>
          <View style={s.shots}>
            {shots.map((a, i) => (
              <View key={a.uri} style={s.shot}>
                <Image source={{ uri: a.uri }} style={s.shotImg} accessibilityIgnoresInvertColors />
                <TouchableOpacity style={s.shotX} onPress={() => setShots((old) => old.filter((_, n) => n !== i))}
                  accessibilityRole="button" accessibilityLabel={t('fb.removeShot')}>
                  <Ionicons name="close" size={14} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
            {shots.length < MAX_SHOTS && (
              <TouchableOpacity style={s.addShot} onPress={addShots} accessibilityRole="button" accessibilityLabel={t('fb.addShot')}>
                <Ionicons name="image-outline" size={22} color={colors.brand700} />
                <Text style={s.addShotText}>{t('fb.addShot')}</Text>
              </TouchableOpacity>
            )}
          </View>
          <Button onPress={send} loading={sending} disabled={sending || text.trim().length < 3} style={s.send}>{t('fb.send')}</Button>
          <Text style={s.hint}>{t('fb.hint')}</Text>
        </View>

        {list.length > 0 && <Text style={s.section}>{t('fb.mine')}</Text>}
        {list.map((f) => (
          <View key={f.id} style={s.card}>
            <Text style={s.meta}>
              {t(`fb.kind.${f.kind}`)}{f.rating ? ` · ${f.rating} ★` : ''} · {new Date(f.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
            </Text>
            <Text style={s.mine}>{f.message}</Text>
            {f.reply ? (
              <View style={s.reply}>
                <Text style={s.replyFrom}>UNIVERIN</Text>
                <Text style={s.replyText}>{f.reply}</Text>
              </View>
            ) : <Text style={[s.meta, f.done && { color: colors.success700 }]}>{t(f.done ? 'fb.seen' : 'fb.sent')}</Text>}
          </View>
        ))}
        <BottomSpace have={24} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  card: { marginBottom: 12, padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  kind: { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 8, paddingVertical: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong },
  kindOn: { backgroundColor: colors.brand50, borderColor: colors.brand600 },
  kindText: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.ink2, textAlign: 'center' },
  kindTextOn: { color: colors.brand700, fontWeight: '800' },
  stars: { flexDirection: 'row', marginBottom: 16, marginLeft: -6 },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 120, maxHeight: 220, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, fontSize: 15, lineHeight: 21, color: colors.ink },
  send: { marginTop: 12 },
  shots: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shot: { width: 72, height: 72 },
  shotImg: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.page },
  shotX: { position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: '#0B1F4D', alignItems: 'center', justifyContent: 'center' },
  addShot: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.brand600, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: colors.brand50 },
  addShotText: { fontSize: 10, fontWeight: '700', color: colors.brand700, textAlign: 'center' },
  hint: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 10, textAlign: 'center' },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: 8, marginBottom: 8, marginLeft: 4 },
  meta: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: colors.muted },
  mine: { fontSize: 14, lineHeight: 20, color: colors.ink, marginVertical: 6 },
  reply: { padding: 10, borderRadius: radius.md, backgroundColor: colors.brand50 },
  replyFrom: { fontSize: 12, fontWeight: '800', color: colors.brand700, marginBottom: 2 },
  replyText: { fontSize: 14, lineHeight: 20, color: colors.ink },
});
