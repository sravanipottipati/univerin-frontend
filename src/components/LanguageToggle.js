// Small "English | తెలుగు" switch for screens shown before login.
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { useLanguage, LANGUAGES } from '../i18n';
import { radius } from '../theme';

export default function LanguageToggle({ style }) {
  const { lang, setLang, canChoose } = useLanguage();
  if (!canChoose) return null;
  return (
    <View style={[st.wrap, style]}>
      {LANGUAGES.map(l => (
        <TouchableOpacity key={l.id} onPress={() => setLang(l.id)} style={[st.btn, lang === l.id && st.on]}
          accessibilityRole="button" accessibilityState={{ selected: lang === l.id }}>
          <Text style={[st.text, lang === l.id && st.textOn]}>{l.native}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  wrap:   { flexDirection: 'row', alignSelf: 'center', backgroundColor: '#EEF2F7', borderRadius: radius.pill, padding: 3 },
  btn:    { paddingHorizontal: 16, paddingVertical: 7, borderRadius: radius.pill },
  on:     { backgroundColor: '#1669EF' },
  text:   { fontSize: 14, fontWeight: '600', color: '#42506F' },
  textOn: { color: '#fff' },
});
