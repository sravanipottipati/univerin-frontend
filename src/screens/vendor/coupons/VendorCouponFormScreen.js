// Create or edit a restaurant offer: discount, minimum bill, validity, days,
// hours, quantity, who can use it (founder, 12 Dec 2026).
import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import Alert from '../../../components/AppAlert';
import { Text, TextInput } from '../../../components/AppText';

import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { radius } from '../../../theme';
import { Button } from '../../../components/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import TimeField from '../../../components/TimeField';
import BottomSpace from '../../../components/BottomSpace';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const iso = (d) => d.toLocaleDateString('en-CA');
const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const to12 = (hhmm) => { if (!hhmm) return ''; const [h, m] = hhmm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const to24 = (txt) => { const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(txt || ''); if (!m) return null; const h = (Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0); return `${String(h).padStart(2, '0')}:${m[2]}`; };

export default function VendorCouponFormScreen({ navigation, route }) {
  const { t } = useLanguage();
  const c = route.params?.coupon;
  const used = (c?.used || 0) > 0;
  const [name, setName] = useState(c?.name || '');
  const [code, setCode] = useState(c?.code || '');
  const [type, setType] = useState(c?.discount_type || 'percent');
  const [value, setValue] = useState(c ? String(Number(c.discount_value)) : '10');
  const [maxDisc, setMaxDisc] = useState(c?.max_discount ? String(Number(c.max_discount)) : '');
  const [minBill, setMinBill] = useState(c ? String(Number(c.min_bill)) : '');
  const [lifetime, setLifetime] = useState(!!c?.lifetime);
  const [until, setUntil] = useState(c && !c.lifetime ? iso(new Date(new Date(c.ends_at).getTime() - 1000)) : plus(30));
  const [days, setDays] = useState(c?.days || []);
  const [hasHours, setHasHours] = useState(!!c?.start_time);
  const [start, setStart] = useState(to12(c?.start_time) || '12:00 PM');
  const [end, setEnd] = useState(to12(c?.end_time) || '3:00 PM');
  const [qty, setQty] = useState(c?.total_quantity ? String(c.total_quantity) : '');
  const [perCustomer, setPerCustomer] = useState(String(c?.per_customer_limit || 1));
  const [firstTime, setFirstTime] = useState(!!c?.first_time_only);
  const [channel, setChannel] = useState(c?.channel || 'dine_in');
  const [description, setDescription] = useState(c?.description || '');
  const [terms, setTerms] = useState(c?.terms || '');
  const [saving, setSaving] = useState(false);

  const chip = (label, on, onPress, disabled) => (
    <TouchableOpacity key={label} style={[s.chip, on && s.chipOn, disabled && { opacity: 0.5 }]} onPress={onPress} disabled={disabled}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
  const field = (label, val, set, props = {}) => (
    <>
      <Text style={s.label}>{label}</Text>
      <TextInput style={[s.input, props.editable === false && s.locked]} value={val} onChangeText={set} placeholderTextColor="#9CA3AF" {...props} />
    </>
  );

  const preview = () => {
    const v = Number(value) || 0;
    let h = type === 'percent' ? t('vcoup.pvPercent', { v }) : t('vcoup.pvFlat', { v });
    if (type === 'percent' && Number(maxDisc)) h += ' ' + t('vcoup.pvUpTo', { v: Number(maxDisc) });
    if (Number(minBill)) h += ' ' + t('vcoup.pvMin', { v: Number(minBill) });
    return h;
  };

  const save = async () => {
    setSaving(true);
    const body = {
      name, code, discount_type: type, discount_value: value, max_discount: type === 'percent' ? maxDisc : '',
      min_bill: minBill || 0, ends_at: until, lifetime, days, start_time: hasHours ? to24(start) : null, end_time: hasHours ? to24(end) : null,
      total_quantity: qty, per_customer_limit: perCustomer, first_time_only: firstTime, description, terms, channel,
    };
    try {
      if (c) await client.patch(`/offers/seller/coupons/${c.id}/`, body);
      else await client.post('/offers/seller/coupons/', body);
      Alert.alert(t('vcoup.saved'), t('vcoup.savedMsg'), [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert(t('vcoup.error'), e.response?.data?.error || t('vcoup.failed'));
    } finally { setSaving(false); }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={c ? t('vcoup.edit') : t('vcoup.new')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <View style={s.preview}><Text style={s.previewText}>{preview()}</Text></View>
        {used && <Text style={s.note}>{t('vcoup.usedNote')}</Text>}

        {field(t('vcoup.name'), name, setName, { placeholder: t('vcoup.namePh'), editable: !used, maxLength: 80 })}
        {field(t('vcoup.code'), code, (x) => setCode(x.toUpperCase().replace(/[^A-Z0-9]/g, '')), { placeholder: 'WEEKEND20', autoCapitalize: 'characters', editable: !used, maxLength: 20 })}

        <Text style={s.label}>{t('vcoup.discount')}</Text>
        <View style={s.row}>
          {chip(t('vcoup.percent'), type === 'percent', () => setType('percent'), used)}
          {chip(t('vcoup.flat'), type === 'flat', () => setType('flat'), used)}
        </View>
        <View style={s.two}>
          <View style={{ flex: 1 }}>{field(type === 'percent' ? t('vcoup.percentOff') : t('vcoup.rupeesOff'), value, setValue, { keyboardType: 'numeric', editable: !used })}</View>
          {type === 'percent' && <View style={{ flex: 1 }}>{field(t('vcoup.maxDiscount'), maxDisc, setMaxDisc, { keyboardType: 'numeric', placeholder: t('vcoup.noLimit'), editable: !used })}</View>}
        </View>
        {field(t('vcoup.minBill'), minBill, setMinBill, { keyboardType: 'numeric', placeholder: '0', editable: !used })}

        <Text style={s.label}>{t('vcoup.whereUse')}</Text>
        <View style={s.row}>
          {chip(t('vcoup.ch.dine_in'), channel === 'dine_in', () => setChannel('dine_in'), used)}
          {chip(t('vcoup.ch.online'), channel === 'online', () => setChannel('online'), used)}
          {chip(t('vcoup.ch.both'), channel === 'both', () => setChannel('both'), used)}
        </View>
        {channel !== 'dine_in' && <Text style={s.hint}>{t('vcoup.onlineHint')}</Text>}

        <Text style={s.label}>{t('vcoup.whoCanUse')}</Text>
        <View style={s.row}>
          {chip(t('vcoup.everyone'), !firstTime, () => setFirstTime(false), used)}
          {chip(t('vcoup.firstTime'), firstTime, () => setFirstTime(true), used)}
        </View>

        <Text style={s.label}>{t('vcoup.validTill')}</Text>
        <View style={s.row}>
          {[7, 15, 30, 90].map((n) => chip(t('vcoup.days', { n }), !lifetime && until === plus(n), () => { setLifetime(false); setUntil(plus(n)); }))}
          {chip(t('vcoup.lifetime'), lifetime, () => setLifetime(true))}
        </View>
        {lifetime ? <Text style={s.hint}>{t('vcoup.lifetimeHint')}</Text>
          : <TextInput style={[s.input, { marginTop: 8 }]} value={until} onChangeText={setUntil} placeholder="YYYY-MM-DD" />}

        <Text style={s.label}>{t('vcoup.onDays')}</Text>
        <View style={s.row}>{DAYS.map((d, i) => chip(t(`dpavail.day.${d}`), days.includes(i), () => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i]), used))}</View>
        <Text style={s.hint}>{t('vcoup.daysHint')}</Text>

        <Text style={s.label}>{t('vcoup.hours')}</Text>
        <View style={s.row}>
          {chip(t('vcoup.allDay'), !hasHours, () => setHasHours(false), used)}
          {chip(t('vcoup.someHours'), hasHours, () => setHasHours(true), used)}
        </View>
        {hasHours && (
          <View style={s.two}>
            <TimeField style={{ flex: 1 }} label={t('dpavail.from')} value={start} onChange={setStart} />
            <TimeField style={{ flex: 1 }} label={t('dpavail.to')} value={end} onChange={setEnd} />
          </View>
        )}

        <View style={s.two}>
          <View style={{ flex: 1 }}>{field(t('vcoup.totalQty'), qty, setQty, { keyboardType: 'numeric', placeholder: t('vcoup.noLimit') })}</View>
          <View style={{ flex: 1 }}>{field(t('vcoup.perCustomer'), perCustomer, setPerCustomer, { keyboardType: 'numeric', editable: !used })}</View>
        </View>
        {field(t('vcoup.description'), description, setDescription, { placeholder: t('vcoup.descriptionPh'), maxLength: 300 })}
        {field(t('vcoup.terms'), terms, setTerms, { placeholder: t('vcoup.termsPh'), multiline: true, style: [s.input, { minHeight: 70, textAlignVertical: 'top' }] })}
        <Text style={s.hint}>{t('vcoup.fundingNote')}</Text>
        <Button onPress={save} loading={saving} disabled={saving} style={{ marginTop: 16 }}>{c ? t('vcoup.saveChanges') : t('vcoup.create')}</Button>
        <BottomSpace have={60} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  preview: { backgroundColor: '#EAF1FE', borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: '#BFDBFE', borderStyle: 'dashed' },
  previewText: { fontSize: 16, fontWeight: '700', color: '#1257C7', textAlign: 'center' },
  note: { fontSize: 12, color: '#B45309', marginTop: 10 },
  label: { fontSize: 13, fontWeight: '600', color: '#42506F', marginTop: 16, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0B1F4D' },
  locked: { backgroundColor: '#EEF2F9', color: '#5B6785' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  two: { flexDirection: 'row', gap: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E6EAF2', backgroundColor: '#F5F7FC' },
  chipOn: { backgroundColor: '#1669ef', borderColor: '#1669ef' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#42506F' },
  chipTextOn: { color: '#fff' },
  hint: { fontSize: 12, color: '#5B6785', marginTop: 6 },
});
