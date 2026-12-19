// Seller side of buyer customisation: option groups on a food item.
import React from 'react';
import { View, TouchableOpacity, Switch, StyleSheet, } from 'react-native';
import Alert from './AppAlert';
import { Text, TextInput } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { CUSTOMISATION_TEMPLATES, TEMPLATE_LABEL } from '../utils/customisation';

import { useLanguage } from '../i18n';
import { radius } from '../theme';
const BLUE = '#1669EF';
const TYPES = [
  { id: 'single',   label: 'Pick one' },
  { id: 'multi',    label: 'Pick many' },
  { id: 'text',     label: 'Buyer types' },
  { id: 'schedule', label: 'Date & time' },
];

const copy = (x) => JSON.parse(JSON.stringify(x));

// Returns an error message for the seller, or '' when the groups are fine.
export const customisationProblem = (groups) => {
  const seen = new Set();
  for (const g of groups) {
    const name = (g.name || '').trim();
    if (!name) return 'Each customisation needs a name.';
    if (seen.has(name.toLowerCase())) return `"${name}" is listed twice.`;
    seen.add(name.toLowerCase());
    if (g.type === 'single' || g.type === 'multi') {
      const opts = (g.options || []).filter(o => (o.name || '').trim());
      if (!opts.length) return `"${name}" needs at least one choice.`;
      for (const o of opts) {
        const p = parseFloat(o.price || '0');
        if (!(p >= 0) || p > 10000) return `"${name}": extra price must be between 0 and 10000.`;
      }
    }
  }
  return '';
};

// Groups ready to send to the server (empty choices dropped).
export const cleanCustomisations = (groups) => groups.map(g => {
  const out = { name: g.name.trim(), type: g.type, required: !!g.required };
  if (g.type === 'single' || g.type === 'multi') {
    out.options = g.options.filter(o => (o.name || '').trim())
      .map(o => ({ name: o.name.trim(), price: parseFloat(o.price || '0') || 0 }));
  }
  if (g.type === 'text') out.max_length = parseInt(g.max_length, 10) || 30;
  return out;
});

export default function CustomisationEditor({ groups, onChange, shopType }) {
  const { t: tr } = useLanguage();
  const template = CUSTOMISATION_TEMPLATES[shopType];
  const set = (i, patch) => onChange(groups.map((g, idx) => (idx === i ? { ...g, ...patch } : g)));
  const setOption = (i, j, patch) => set(i, { options: groups[i].options.map((o, k) => (k === j ? { ...o, ...patch } : o)) });

  const useTemplate = () => {
    const have = new Set(groups.map(g => g.name.trim().toLowerCase()));
    const add = copy(template).filter(g => !have.has(g.name.toLowerCase()));
    onChange([...groups, ...add]);
  };
  const removeGroup = (i) => Alert.alert(tr('cedit.remove'), tr('cedit.removeConfirm', { name: groups[i].name || tr('cedit.thisCustomisation') }), [
    { text: tr('cedit.cancel'), style: 'cancel' },
    { text: tr('cedit.remove'), style: 'destructive', onPress: () => onChange(groups.filter((_, idx) => idx !== i)) },
  ]);

  return (
    <View>
      <Text style={s.title}>{tr('cedit.customisation_for_buyers')}{' '}<Text style={s.optional}>{tr('cedit.optional')}</Text></Text>
      <Text style={s.hint}>{tr('cedit.choices_the_buyer_makes_when')}</Text>

      {template && (
        <TouchableOpacity style={s.template} onPress={useTemplate}>
          <Ionicons name="sparkles-outline" size={16} color="#1257C7" />
          <Text style={s.templateText}>{tr('cedit.add')}{' '}{TEMPLATE_LABEL[shopType]}{' '}{tr('cedit.options')}{template.map(g => g.name).join(', ')})</Text>
        </TouchableOpacity>
      )}

      {groups.map((g, i) => (
        <View key={i} style={s.group}>
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} value={g.name} onChangeText={v => set(i, { name: v })}
              placeholder={tr('cedit.name_e_g_sugar_level')} placeholderTextColor="#5B6785" maxLength={40} />
            <TouchableOpacity onPress={() => removeGroup(i)} style={{ padding: 6 }}>
              <Ionicons name="trash-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
          <View style={[s.row, { flexWrap: 'wrap', marginTop: 8 }]}>
            {TYPES.map(t => (
              <TouchableOpacity key={t.id} style={[s.type, g.type === t.id && s.typeOn]}
                onPress={() => set(i, { type: t.id, options: (t.id === 'single' || t.id === 'multi') ? (g.options?.length ? g.options : [{ name: '', price: '0' }]) : undefined })}>
                <Text style={[s.typeText, g.type === t.id && { color: '#1257C7' }]}>{tr(`cedit.type.${t.id}`)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={[s.row, { justifyContent: 'space-between', marginTop: 6 }]}>
            <Text style={s.small}>{tr('cedit.buyer_must_choose_required')}</Text>
            <Switch value={!!g.required} onValueChange={v => set(i, { required: v })}
              trackColor={{ true: '#93C5FD', false: '#CBD3E3' }} thumbColor={g.required ? BLUE : '#F5F7FC'} />
          </View>

          {(g.type === 'single' || g.type === 'multi') && (
            <View style={{ marginTop: 4 }}>
              <View style={s.row}>
                <Text style={[s.small, { flex: 1 }]}>{tr('cedit.choice')}</Text>
                <Text style={[s.small, { width: 92 }]}>{tr('cedit.extra_price')}</Text>
                <View style={{ width: 30 }} />
              </View>
              {(g.options || []).map((o, j) => (
                <View key={j} style={[s.row, { marginTop: 6 }]}>
                  <TextInput style={[s.input, { flex: 1 }]} value={o.name} onChangeText={v => setOption(i, j, { name: v })}
                    placeholder={tr('cedit.e_g_less_sugar')} placeholderTextColor="#5B6785" maxLength={40} />
                  <TextInput style={[s.input, { width: 92 }]} value={String(o.price ?? '')} keyboardType="decimal-pad"
                    onChangeText={v => setOption(i, j, { price: v.replace(/[^0-9.]/g, '') })} placeholder="0" placeholderTextColor="#5B6785" />
                  <TouchableOpacity style={{ width: 30, alignItems: 'center' }}
                    onPress={() => set(i, { options: g.options.filter((_, k) => k !== j) })}>
                    <Ionicons name="close-circle-outline" size={20} color="#42506F" />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity onPress={() => set(i, { options: [...(g.options || []), { name: '', price: '0' }] })} style={{ marginTop: 8 }}>
                <Text style={s.link}>{tr('cedit.add_choice')}</Text>
              </TouchableOpacity>
            </View>
          )}
          {g.type === 'text' && (
            <View style={[s.row, { marginTop: 6 }]}>
              <Text style={[s.small, { flex: 1 }]}>{tr('cedit.most_letters_the_buyer_can')}</Text>
              <TextInput style={[s.input, { width: 70 }]} value={String(g.max_length ?? 30)} keyboardType="number-pad"
                onChangeText={v => set(i, { max_length: v.replace(/[^0-9]/g, '').slice(0, 3) })} />
            </View>
          )}
          {g.type === 'schedule' && <Text style={[s.small, { marginTop: 6 }]}>{tr('cedit.buyer_picks_a_day_next')}</Text>}
        </View>
      ))}

      <TouchableOpacity style={s.add} onPress={() => onChange([...groups, { name: '', type: 'single', required: false, options: [{ name: '', price: '0' }] }])}>
        <Ionicons name="add" size={18} color={BLUE} />
        <Text style={s.addText}>{tr('cedit.add_customisation')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  title:        { fontSize: 15, fontWeight: '700', color: '#0B1F4D' },
  optional:     { fontSize: 13, fontWeight: '400', color: '#42506F' },
  hint:         { fontSize: 12, color: '#42506F', marginTop: 4 },
  template:     { flexDirection: 'row', gap: 6, alignItems: 'flex-start', backgroundColor: '#EAF1FE', borderRadius: radius.md, padding: 10, marginTop: 10 },
  templateText: { flex: 1, fontSize: 13, color: '#1257C7', fontWeight: '600' },
  group:        { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 12, marginTop: 10 },
  row:          { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input:        { borderWidth: 1, borderColor: '#CBD3E3', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: '#0B1F4D', backgroundColor: '#fff' },
  type:         { borderWidth: 1.5, borderColor: '#E6EAF2', borderRadius: radius.lg, paddingHorizontal: 10, paddingVertical: 5 },
  typeOn:       { borderColor: BLUE, backgroundColor: '#EAF1FE' },
  typeText:     { fontSize: 12.5, fontWeight: '600', color: '#42506F' },
  small:        { fontSize: 12.5, color: '#42506F' },
  link:         { fontSize: 14, fontWeight: '700', color: BLUE },
  add:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 10, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: BLUE },
  addText:      { fontSize: 15, fontWeight: '700', color: BLUE },
});
