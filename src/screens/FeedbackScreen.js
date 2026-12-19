// Feedback to UNIVERIN, the same screen for buyers, sellers and delivery partners
// (founder, 18 Dec 2026). The Town Admin and Super Admin read it and can reply here.
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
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

export default function FeedbackScreen({ navigation }) {
  const { t } = useLanguage();
  const kb = useKeyboardAwareScroll();
  const [kind, setKind] = useState('idea');
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [list, setList] = useState([]);

  const load = () => client.get('/users/feedback/').then((r) => setList(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  useFocusEffect(useCallback(() => { load(); }, []));

  const send = async () => {
    if (text.trim().length < 3) { Alert.alert(t('fb.title'), t('fb.write')); return; }
    setSending(true);
    try {
      await client.post('/users/feedback/', { kind, message: text.trim(), rating: stars || null, app_version: Constants.expoConfig?.version || '' });
      setText(''); setStars(0);
      Alert.alert(t('fb.thanks'), t('fb.thanksMsg'));
      load();
    } catch (e) {
      Alert.alert(t('fb.title'), e.response?.status === 429 ? t('fb.tooMany') : t('help.failed'));
    } finally { setSending(false); }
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
  hint: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 10, textAlign: 'center' },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: 8, marginBottom: 8, marginLeft: 4 },
  meta: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: colors.muted },
  mine: { fontSize: 14, lineHeight: 20, color: colors.ink, marginVertical: 6 },
  reply: { padding: 10, borderRadius: radius.md, backgroundColor: colors.brand50 },
  replyFrom: { fontSize: 12, fontWeight: '800', color: colors.brand700, marginBottom: 2 },
  replyText: { fontSize: 14, lineHeight: 20, color: colors.ink },
});
