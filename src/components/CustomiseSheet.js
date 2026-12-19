// "Customise your item" sheet shown before a customisable item goes into
// the cart (Dec 2026, sir's Food & Beverage Category Master).
import React, { useEffect, useState } from 'react';
import { View, Modal, ScrollView, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { extraPrice, scheduleDays, SCHEDULE_SLOTS } from '../utils/customisation';
import { useLanguage } from '../i18n';
import { radius } from '../theme';
import BottomSpace from './BottomSpace';

const BLUE = '#1669EF';

export default function CustomiseSheet({ visible, title, subtitle, definition, basePrice, onClose, onConfirm }) {
  const { t } = useLanguage();
  const [picks, setPicks] = useState({});
  const [texts, setTexts] = useState({});
  const [error, setError] = useState('');
  const days = scheduleDays();

  useEffect(() => {
    if (!visible) return;
    setPicks({}); setTexts({}); setError('');
  }, [visible, definition]);

  const toggle = (g, name) => setPicks(p => {
    const cur = p[g.name] || [];
    if (g.type === 'single') return { ...p, [g.name]: cur[0] === name && !g.required ? [] : [name] };
    return { ...p, [g.name]: cur.includes(name) ? cur.filter(n => n !== name) : [...cur, name] };
  });
  const setSchedule = (g, part, value) => setTexts(prev => ({ ...prev, [g.name]: { ...(prev[g.name] || {}), [part]: value } }));

  const price = (parseFloat(basePrice) || 0) + extraPrice(definition, picks);

  const confirm = () => {
    const selection = [];
    for (const g of definition || []) {
      if (g.type === 'single' || g.type === 'multi') {
        const chosen = picks[g.name] || [];
        if (g.required && !chosen.length) return setError(t('customise.pleaseChoose', { name: g.name }));
        selection.push({ group: g.name, choices: chosen });
      } else if (g.type === 'schedule') {
        const s = texts[g.name] || {};
        if ((s.day && !s.slot) || (!s.day && s.slot)) return setError(t('customise.pickBoth', { name: g.name }));
        if (g.required && !s.day) return setError(t('customise.pleaseChoose', { name: g.name }));
        selection.push({ group: g.name, text: s.day ? `${s.day}, ${s.slot}` : '' });
      } else {
        const typed = (texts[g.name] || '').trim();
        if (g.required && !typed) return setError(t('customise.pleaseFill', { name: g.name }));
        selection.push({ group: g.name, text: typed });
      }
    }
    onConfirm(selection);
  };

  const Pill = ({ on, label, onPress }) => (
    <TouchableOpacity onPress={onPress} style={[st.pill, on && st.pillOn]}>
      <Text style={[st.pillText, on && { color: '#1257C7' }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.bg}>
        <View style={st.sheet}>
          <View style={st.head}>
            <View style={{ flex: 1 }}>
              <Text style={st.title} numberOfLines={2}>{title}</Text>
              {!!subtitle && <Text style={st.sub}>{subtitle}</Text>}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={24} color="#0B1F4D" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
            {(definition || []).map(g => (
              <View key={g.name} style={st.section}>
                <View style={st.sectionHead}>
                  <Text style={st.sectionTitle}>{g.name}</Text>
                  <Text style={[st.badge, g.required ? st.req : st.opt]}>{g.required ? t('customise.required') : t('customise.optional')}</Text>
                </View>
                {g.type === 'multi' && <Text style={st.hint}>{t('customise.chooseAny')}</Text>}

                {(g.type === 'single' || g.type === 'multi') && g.options.map(o => {
                  const on = (picks[g.name] || []).includes(o.name);
                  const extra = parseFloat(o.price) || 0;
                  return (
                    <TouchableOpacity key={o.name} style={st.option} onPress={() => toggle(g, o.name)}>
                      <Ionicons
                        name={g.type === 'single' ? (on ? 'radio-button-on' : 'radio-button-off') : (on ? 'checkbox' : 'square-outline')}
                        size={20} color={on ? BLUE : '#5B6785'} />
                      <Text style={st.optionText}>{o.name}</Text>
                      {extra > 0 && <Text style={st.optionPrice}>+₹{extra}</Text>}
                    </TouchableOpacity>
                  );
                })}

                {g.type === 'text' && (
                  <>
                    <TextInput style={st.input} value={texts[g.name] || ''} maxLength={g.max_length || 30}
                      onChangeText={v => setTexts(prev => ({ ...prev, [g.name]: v }))}
                      placeholder={t('customise.type')} placeholderTextColor="#5B6785" />
                    <Text style={st.hint}>{(texts[g.name] || '').length}/{g.max_length || 30}</Text>
                  </>
                )}

                {g.type === 'schedule' && (
                  <>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {days.map(d => <Pill key={d} label={d} on={texts[g.name]?.day === d} onPress={() => setSchedule(g, 'day', d)} />)}
                    </ScrollView>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
                      {SCHEDULE_SLOTS.map(sl => <Pill key={sl} label={sl} on={texts[g.name]?.slot === sl} onPress={() => setSchedule(g, 'slot', sl)} />)}
                    </View>
                  </>
                )}
              </View>
            ))}
          </ScrollView>

          {!!error && <Text style={st.error}>{error}</Text>}
          <TouchableOpacity style={st.btn} onPress={confirm}>
            <Text style={st.btnText}>{t('customise.addToCart')}</Text>
            <Text style={st.btnText}>₹{price % 1 ? price.toFixed(2) : price}</Text>
          </TouchableOpacity>
          <BottomSpace have={20} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  bg:          { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:       { backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingBottom: 20 },
  head:        { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  title:       { fontSize: 17, fontWeight: '700', color: '#0B1F4D' },
  sub:         { fontSize: 13, color: '#42506F', marginTop: 2 },
  section:     { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 8, borderBottomColor: '#EEF2F9' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sectionTitle:{ fontSize: 15, fontWeight: '700', color: '#0B1F4D' },
  badge:       { fontSize: 12, fontWeight: '700', borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  req:         { color: '#92400E', backgroundColor: '#FFFBEB' },
  opt:         { color: '#42506F', backgroundColor: '#EEF2F9' },
  hint:        { fontSize: 12, color: '#42506F', marginTop: 2 },
  option:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  optionText:  { flex: 1, fontSize: 15, color: '#0B1F4D' },
  optionPrice: { fontSize: 14, color: '#0B1F4D', fontWeight: '600' },
  input:       { borderWidth: 1, borderColor: '#CBD3E3', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0B1F4D', marginTop: 6 },
  pill:        { borderWidth: 1.5, borderColor: '#E6EAF2', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8, marginTop: 6 },
  pillOn:      { borderColor: BLUE, backgroundColor: '#EAF1FE' },
  pillText:    { fontSize: 13, fontWeight: '600', color: '#42506F' },
  error:       { color: '#B91C1C', fontSize: 13, textAlign: 'center', marginTop: 10 },
  btn:         { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: BLUE, marginHorizontal: 16, marginTop: 12, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 18 },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
});
