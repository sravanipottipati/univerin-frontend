// Add Food Item / Edit Food Item (Dec 2026), from sir's design and the
// Food & Beverage Category Master. One screen for adding and editing:
// editing passes `product` in the route params.
import React, { useEffect, useMemo, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, ActivityIndicator, Image, Switch, Modal,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import client from '../../api/client';
import useKeyboardAwareScroll from '../../hooks/useKeyboardAwareScroll';
import { categoriesFor, CUISINES, FOOD_TYPES, OTHER } from '../../constants/foodCategories';
import CustomisationEditor, { customisationProblem, cleanCustomisations } from '../../components/CustomisationEditor';

import { useLanguage } from '../../i18n';
import { foodName } from '../../i18n/foodNames';
import { radius } from '../../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRODUCT_PREP } from '../../components/PrepTime';
import BottomSpace from '../../components/BottomSpace';
const BLUE = '#1669EF';
const GST_RATES = ['0', '5', '12', '18'];

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const discountPercent = (regular, offer) => {
  const r = num(regular), o = num(offer);
  if (!(r > 0) || !(o > 0) || o >= r) return null;
  return Math.round(((r - o) / r) * 100);
};
// Server keeps `price` = what the buyer pays and `mrp` = regular price when
// there is an offer. The form shows regular + optional offer.
const toRow = (v) => {
  const price = num(v.price), mrp = num(v.mrp);
  const hasOffer = mrp > 0 && price > 0 && price < mrp;
  return {
    id: v.id, name: v.name || '',
    regular: hasOffer ? String(mrp) : (price > 0 ? String(price) : ''),
    offer: hasOffer ? String(price) : '',
    available: v.is_available ?? true,
  };
};
const toServerPrice = (row) => {
  const regular = num(row.regular), offer = num(row.offer);
  return offer > 0 ? { price: offer, mrp: regular } : { price: regular, mrp: null };
};

// Dropdown with an "Other – type your own" option at the end.
function Picker({ label, required, value, options, onChange, placeholder, disabled }) {
  const { t: tr, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  // Typing mode: a name not in the list (seller's own), or no list at all
  // (subcategory of the seller's own main category). The parent remounts
  // this picker with a new `key` when its list changes.
  const [typing, setTyping] = useState((value !== '' && !options.includes(value)) || (!disabled && options.length === 0));
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.label}>{label}{required && <Text style={s.req}> *</Text>}</Text>
      <TouchableOpacity style={[s.input, s.select, disabled && { opacity: 0.5 }]} disabled={disabled}
        onPress={() => setOpen(true)}>
        <Text style={[s.selectText, !value && !typing && { color: '#5B6785' }]} numberOfLines={1}>
          {typing ? OTHER : (value ? foodName(value, lang) : placeholder)}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#42506F" />
      </TouchableOpacity>
      {typing && (
        <TextInput style={[s.input, { marginTop: 6 }]} value={value} onChangeText={onChange}
          placeholder={tr('food.typeField', { field: label.toLowerCase() })} placeholderTextColor="#5B6785" maxLength={60} />
      )}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.sheetBg}>
          <View style={s.sheet}>
            <View style={s.sheetHead}>
              <Text style={s.sheetTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}><Ionicons name="close" size={22} color="#0B1F4D" /></TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {options.map(opt => (
                <TouchableOpacity key={opt} style={s.option}
                  onPress={() => { setTyping(false); onChange(opt); setOpen(false); }}>
                  <Text style={[s.optionText, value === opt && !typing && { color: BLUE, fontWeight: '700' }]}>{foodName(opt, lang)}</Text>
                  {value === opt && !typing && <Ionicons name="checkmark-circle" size={18} color={BLUE} />}
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={s.option}
                onPress={() => { setTyping(true); onChange(''); setOpen(false); }}>
                <Text style={[s.optionText, { color: BLUE }]}>{OTHER}{' '}{tr('food.type_your_own')}</Text>
              </TouchableOpacity>
            </ScrollView>
            <BottomSpace have={24} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function FoodItemFormScreen({ navigation, route }) {
  const { t: tr } = useLanguage();
  const insets = useSafeAreaInsets();
  const { product, onGoBack, shopCategory } = route.params || {};
  const editing = !!product;

  const [shopType, setShopType] = useState(shopCategory || '');
  // A shop can sell in more than one category (e.g. restaurant + bakery): offer all their lists (founder, 15 Dec 2026).
  const [shopTypes, setShopTypes] = useState(shopCategory ? [shopCategory] : []);
  const [gstRegistered, setGstRegistered] = useState(false);
  // New billing (launch, 28 Dec 2026): GST on food comes from UNIVERIN's settings, so the seller does not pick it.
  const [autoGst, setAutoGst] = useState(null);   // e.g. '5%' when the new billing is on
  // Lists come from the server (admin can edit them); the copy built into
  // the app is only used if the server can't be reached.
  const [remoteMaster, setRemoteMaster] = useState(null);
  const typesKey = shopTypes.join(',');
  useEffect(() => {
    if (!shopTypes.length) return;
    let alive = true;
    client.get('/vendors/food-categories/').then(res => {
      const byType = res.data?.types || {};
      const m = {};
      shopTypes.forEach(type => (byType[type] || []).forEach(c => {
        const subs = (c.subcategories || []).map(x => x.name);
        m[c.name] = [...new Set([...(m[c.name] || []), ...subs])];
      }));
      if (alive && Object.keys(m).length) setRemoteMaster(m);
    }).catch(() => {});
    return () => { alive = false; };
  }, [typesKey]);
  const master = useMemo(() => {
    if (remoteMaster) return remoteMaster;
    const m = {};
    (shopTypes.length ? shopTypes : [shopType]).forEach(type => Object.entries(categoriesFor(type)).forEach(([cat, subs]) => {
      m[cat] = [...new Set([...(m[cat] || []), ...subs])];
    }));
    return m;
  }, [remoteMaster, typesKey, shopType]);
  const mainOptions = Object.keys(master);

  // Older products used keys like "food_meals": the seller picks a new category on edit.
  const startCategory = product?.category && !/^[a-z_]+$/.test(product.category) ? product.category : '';
  const [name, setName]           = useState(product?.name || '');
  const [image, setImage]         = useState(null);
  const [category, setCategory]   = useState(startCategory);
  const [subcategory, setSubcat]  = useState(startCategory ? (product?.subcategory || '') : '');
  const [foodType, setFoodType]   = useState(product?.food_type || (product ? (product.is_veg === false ? 'non_veg' : 'veg') : ''));
  const [cuisine, setCuisine]     = useState(product?.cuisine || '');
  const [description, setDesc]    = useState(product?.description || '');
  const [gst, setGst]             = useState(product?.gst_percentage ? String(parseInt(product.gst_percentage, 10)) : '0');
  const [available, setAvailable] = useState(product?.is_available ?? true);
  const [prepMin, setPrepMin] = useState(product?.prep_minutes ?? null);
  const [rows, setRows] = useState(() => {
    if (product?.variants?.length) return product.variants.map(toRow);
    if (product) return [{ ...toRow({ price: product.price, mrp: product.mrp }), name: '' }];
    return [{ name: '', regular: '', offer: '', available: true }];
  });
  const [deletedIds, setDeletedIds] = useState([]);
  // Combo: one name, several items, one price (founder, 15 Dec 2026).
  const [isCombo, setIsCombo] = useState(!!product?.combo_items?.length);
  const [comboItems, setComboItems] = useState(() => (product?.combo_items?.length
    ? product.combo_items.map(c => ({ qty: String(c.qty || 1), name: c.name || '' }))
    : [{ qty: '1', name: '' }, { qty: '1', name: '' }]));
  const setComboItem = (i, field, val) => setComboItems(list => list.map((c, idx) => idx === i ? { ...c, [field]: val } : c));
  const cleanCombo = () => comboItems.filter(c => c.name.trim()).map(c => ({ name: c.name.trim(), qty: parseInt(c.qty, 10) || 1 }));
  const [customs, setCustoms] = useState(() => (product?.customisations || []).map(g => ({
    ...g, options: g.options?.map(o => ({ name: o.name, price: String(parseFloat(o.price) || 0) })),
  })));
  const [saving, setSaving] = useState(false);
  const kb = useKeyboardAwareScroll();

  useEffect(() => {
    client.get('/vendors/myshop/').then(res => {
      if (res.data?.category) {
        setShopType(res.data.category);
        setShopTypes([res.data.category, ...((res.data.extra_categories || []).filter(c => c && c !== res.data.category))]);
      }
      setGstRegistered(!!(res.data?.gstin && res.data.gstin.trim()));
    }).catch(() => {});
    client.get('/billing/my-agreement/').then((r) => { if (r.data?.in_use === 'new') setAutoGst(r.data.new_terms?.food_gst || '5%'); }).catch(() => {});
  }, []);

  const subOptions = master[category] || [];
  const needsCuisine = shopType === 'restaurant' || shopTypes.includes('restaurant') || (!shopType);

  const updateRow = (i, field, val) => setRows(r => r.map((row, idx) => idx === i ? { ...row, [field]: val } : row));
  const addRow = () => setRows(r => [...r, { name: '', regular: '', offer: '', available: true }]);
  const removeRow = (i) => {
    if (rows.length === 1) return;
    const row = rows[i];
    if (row.id) setDeletedIds(d => [...d, row.id]);
    setRows(r => r.filter((_, idx) => idx !== i));
  };

  const pickImage = async (source) => {
    try {
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') return Alert.alert(tr('food.permission_needed'), tr('food.camera_permission_required'));
      }
      const opts = { allowsEditing: true, aspect: [1, 1], quality: 0.7 };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync({ ...opts, mediaTypes: ['images'] });
      if (!result.canceled) setImage(result.assets[0]);
    } catch (e) { Alert.alert(tr('food.error'), tr('food.could_not_pick_image')); }
  };
  const choosePhoto = () => Alert.alert(tr('food.food_image'), tr('food.choose_image_source'), [
    { text: tr('food.camera'), onPress: () => pickImage('camera') },
    { text: tr('food.gallery'), onPress: () => pickImage('gallery') },
    { text: tr('food.cancel'), style: 'cancel' },
  ]);

  // Returns an error message, or '' when the form is ready to save.
  const problem = () => {
    if (!name.trim()) return 'Please enter the product name.';
    if (!category.trim()) return 'Please choose a main category.';
    if (!subcategory.trim()) return 'Please choose a subcategory.';
    if (!foodType) return 'Please choose the food type.';
    if (needsCuisine && !cuisine.trim()) return 'Please choose the cuisine.';
    for (const [i, row] of rows.entries()) {
      const label = rows.length > 1 ? tr('food.variantN', { n: i + 1 }) : tr('food.price');
      if (rows.length > 1 && !row.name.trim()) return `${label}: please enter a name (e.g. Half, Full).`;
      if (!(num(row.regular) > 0)) return `${label}: please enter the regular price.`;
      if (row.offer.trim() && !(num(row.offer) > 0 && num(row.offer) < num(row.regular)))
        return `${label}: offer price must be lower than the regular price.`;
    }
    if (isCombo && cleanCombo().length < 2) return tr('combo.needTwo');
    if (isCombo && comboItems.some(c => c.name.trim() && !(parseInt(c.qty, 10) >= 1 && parseInt(c.qty, 10) <= 99))) return tr('combo.badQty');
    const customErr = customisationProblem(customs);
    if (customErr) return customErr;
    if (prepMin === null) return tr('prep.choose');
    return '';
  };

  const save = async () => {
    const err = problem();
    if (err) return Alert.alert(tr('food.please_check'), err);
    setSaving(true);
    try {
      // One row without a name = a single price, no variants.
      const single = rows.length === 1 && !rows[0].name.trim();
      const cheapest = [...rows].sort((a, b) => toServerPrice(a).price - toServerPrice(b).price)[0];
      const base = toServerPrice(cheapest);
      const fields = {
        name: name.trim(), description: description.trim(),
        category: category.trim(), subcategory: subcategory.trim(),
        food_type: foodType, cuisine: needsCuisine ? cuisine.trim() : '',
        price: base.price, mrp: base.mrp ?? '',
        gst_percentage: gstRegistered ? (parseFloat(gst) || 0) : 0,
        is_available: available,
        prep_minutes: prepMin,
        customisations: JSON.stringify(cleanCustomisations(customs)),
        combo_items: JSON.stringify(isCombo ? cleanCombo() : []),
      };
      const form = new FormData();
      Object.entries(fields).forEach(([k, v]) => form.append(k, String(v)));
      if (image?.uri) form.append('image', { uri: image.uri, name: 'product_image.jpg', type: 'image/jpeg' });
      const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

      const res = editing
        ? await client.patch(`/vendors/products/${product.id}/`, form, multipart)
        : await client.post('/vendors/products/add/', form, multipart);
      const productId = editing ? product.id : res.data?.product?.id;

      for (const id of deletedIds) await client.delete(`/vendors/variants/${id}/`);
      if (single) {
        // A product that had variants and now has one plain price: remove the old variant.
        if (rows[0].id) await client.delete(`/vendors/variants/${rows[0].id}/`);
      } else {
        for (const row of rows) {
          const body = { name: row.name.trim(), ...toServerPrice(row), is_available: row.available,
                         stock_quantity: row.available ? 100 : 0 };
          if (row.id) await client.patch(`/vendors/variants/${row.id}/`, body);
          else await client.post(`/vendors/products/${productId}/variants/`, body);
        }
      }
      Alert.alert(editing ? tr('food.updatedTitle') : tr('food.addedTitle'), tr('food.savedMsg', { name: name.trim() }), [
        { text: tr('food.ok'), onPress: () => { onGoBack && onGoBack(); navigation.goBack(); } },
      ]);
    } catch (e) {
      const data = e.response?.data;
      const msg = data?.error || data?.price?.[0] || data?.price || (data ? Object.values(data).flat().join('\n') : '') || tr('food.saveFailed');
      Alert.alert(tr('food.error'), String(msg));
    } finally { setSaving(false); }
  };

  const remove = () => Alert.alert(tr('food.delete_product'), tr('vprod.deleteConfirm', { name }), [
    { text: tr('food.cancel'), style: 'cancel' },
    { text: tr('food.delete'), style: 'destructive', onPress: async () => {
      try { await client.delete(`/vendors/products/${product.id}/`); onGoBack && onGoBack(); navigation.goBack(); }
      catch (e) { Alert.alert(tr('food.error'), tr('food.could_not_delete_product')); }
    } },
  ]);

  const photo = image?.uri || (editing ? product?.image_url : null);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={s.container}>
        <View style={[s.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>{editing ? tr('food.editTitle') : tr('food.addTitle')}</Text>
          {editing ? (
            <TouchableOpacity onPress={remove} style={s.iconBtn}><Ionicons name="trash-outline" size={21} color="#fff" /></TouchableOpacity>
          ) : <View style={s.iconBtn} />}
        </View>

        <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 + kb.bottomPad }} keyboardShouldPersistTaps="handled">
          <View style={s.card}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={s.upload} onPress={choosePhoto}>
                {photo ? <Image source={{ uri: photo }} style={s.uploadImg} /> : (
                  <>
                    <Ionicons name="image-outline" size={30} color={BLUE} />
                    <Text style={s.uploadText}>{tr('food.upload_food_image')}</Text>
                    <Text style={s.uploadHint}>{tr('food.jpg_png')}</Text>
                  </>
                )}
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={[s.label, { marginTop: 0 }]}>{tr('food.product_name')}<Text style={s.req}> *</Text></Text>
                <TextInput style={s.input} value={name} onChangeText={setName}
                  placeholder={tr('food.e_g_chicken_dum_biryani')} placeholderTextColor="#5B6785" maxLength={200} />
              </View>
            </View>

            <View style={s.row}>
              <Picker key={`main-${shopType}-${remoteMaster ? 'live' : 'local'}`} label={tr('food.mainCategory')} required value={category} options={mainOptions}
                placeholder={tr('food.select')} onChange={(v) => { setCategory(v); setSubcat(''); }} />
              <Picker key={`sub-${shopType}-${remoteMaster ? 'live' : 'local'}-${category in master ? category : 'own'}-${!category}`} label={tr('food.subcategory')} required value={subcategory} options={subOptions}
                placeholder={tr('food.select')} onChange={setSubcat} disabled={!category} />
            </View>

            <Text style={s.label}>{tr('combo.kind')}</Text>
            <View style={s.row}>
              {[false, true].map(c => (
                <TouchableOpacity key={String(c)} onPress={() => setIsCombo(c)} style={[s.chip, isCombo === c && s.chipOn]}>
                  <Ionicons name={c ? 'albums-outline' : 'fast-food-outline'} size={15} color={isCombo === c ? BLUE : '#42506F'} />
                  <Text style={[s.chipText, isCombo === c && { color: BLUE }]}>{c ? tr('combo.combo') : tr('combo.single')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {isCombo && (
              <View style={s.comboBox}>
                <Text style={[s.label, { marginTop: 0 }]}>{tr('combo.inside')}<Text style={s.req}> *</Text></Text>
                <Text style={s.hint}>{tr('combo.insideHint')}</Text>
                {comboItems.map((c, i) => (
                  <View key={i} style={[s.tableRow, { marginBottom: 8 }]}>
                    <TextInput style={[s.cell, { width: 54, textAlign: 'center' }]} value={c.qty} keyboardType="number-pad" maxLength={2}
                      onChangeText={v => setComboItem(i, 'qty', v.replace(/[^0-9]/g, ''))} placeholder="1" placeholderTextColor="#5B6785" />
                    <Text style={{ color: '#5B6785', fontWeight: '700' }}>×</Text>
                    <TextInput style={[s.cell, { flex: 1 }]} value={c.name} onChangeText={v => setComboItem(i, 'name', v)}
                      placeholder={i === 0 ? tr('combo.eg1') : tr('combo.eg2')} placeholderTextColor="#5B6785" maxLength={60} />
                    <TouchableOpacity onPress={() => setComboItems(list => list.length > 1 ? list.filter((_, idx) => idx !== i) : list)} style={{ padding: 6 }}
                      accessibilityLabel={tr('food.delete')}>
                      <Ionicons name="close-circle" size={22} color="#9CA3AF" />
                    </TouchableOpacity>
                  </View>
                ))}
                {comboItems.length < 20 && (
                  <TouchableOpacity style={s.addVariant} onPress={() => setComboItems(list => [...list, { qty: '1', name: '' }])}>
                    <Ionicons name="add" size={18} color={BLUE} />
                    <Text style={s.addVariantText}>{tr('combo.addItem')}</Text>
                  </TouchableOpacity>
                )}
                <Text style={[s.hint, { marginTop: 8, marginBottom: 0 }]}>{tr('combo.priceHint')}</Text>
              </View>
            )}

            <Text style={s.label}>{tr('food.food_type')}<Text style={s.req}> *</Text></Text>
            <View style={s.row}>
              {FOOD_TYPES.map(t => {
                const on = foodType === t.id;
                return (
                  <TouchableOpacity key={t.id} onPress={() => setFoodType(t.id)}
                    style={[s.chip, on && { borderColor: t.color, backgroundColor: t.bg }]}>
                    <Ionicons name={t.icon} size={15} color={t.color} />
                    <Text style={[s.chipText, on && { color: t.color }]}>{tr(`food.type.${t.id}`)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {needsCuisine && (
              <View style={s.row}>
                <Picker label={tr('food.cuisine')} required value={cuisine} options={CUISINES}
                  placeholder={tr('food.select_cuisine')} onChange={setCuisine} />
              </View>
            )}

            <View style={s.divider} />
            <Text style={[s.label, { marginTop: 0 }]}>{tr('food.variants_size_portion')}<Text style={s.req}> *</Text></Text>
            <Text style={s.hint}>{tr('food.add_size_portion_or_quantity')}{' '}<Text style={{ color: BLUE, fontWeight: '600' }}>{tr('food.offer_price_is_optional')}</Text></Text>
            <View style={s.tableHead}>
              <Text style={[s.th, { flex: 1.3 }]}>{tr('food.variant')}</Text>
              <Text style={[s.th, { flex: 1 }]}>{tr('food.regular')}</Text>
              <Text style={[s.th, { flex: 1 }]}>{tr('food.offer')}</Text>
              <Text style={[s.th, { width: 92 }]}>{tr('food.available')}</Text>
            </View>
            {rows.map((row, i) => {
              const off = discountPercent(row.regular, row.offer);
              const offerBad = row.offer.trim() !== '' && num(row.offer) >= num(row.regular);
              return (
                <View key={row.id || `new-${i}`} style={s.variant}>
                  <View style={s.tableRow}>
                    <TextInput style={[s.cell, { flex: 1.3 }]} value={row.name} onChangeText={v => updateRow(i, 'name', v)}
                      placeholder={rows.length > 1 ? tr('food.half') : tr('customise.optional')} placeholderTextColor="#5B6785" maxLength={100} />
                    <TextInput style={[s.cell, { flex: 1 }]} value={row.regular} keyboardType="decimal-pad"
                      onChangeText={v => updateRow(i, 'regular', v.replace(/[^0-9.]/g, ''))} placeholder="100" placeholderTextColor="#5B6785" />
                    <TextInput style={[s.cell, { flex: 1 }, offerBad && { borderColor: '#DC2626' }]} value={row.offer} keyboardType="decimal-pad"
                      onChangeText={v => updateRow(i, 'offer', v.replace(/[^0-9.]/g, ''))} placeholder="e.g. 90" placeholderTextColor="#5B6785" />
                    <View style={{ width: 92, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
                      <Switch value={row.available} onValueChange={v => updateRow(i, 'available', v)}
                        trackColor={{ true: '#86EFAC', false: '#CBD3E3' }} thumbColor={row.available ? '#16A34A' : '#F5F7FC'} />
                      <TouchableOpacity onPress={() => removeRow(i)} disabled={rows.length === 1} style={{ padding: 4, opacity: rows.length === 1 ? 0.3 : 1 }}>
                        <Ionicons name="trash-outline" size={18} color="#42506F" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  {off != null && <Text style={s.offBadge}>{off}{tr('food.off_buyer_pays')}{num(row.offer)} (₹{num(row.regular)}{' '}{tr('food.shown_crossed_out')}</Text>}
                  {offerBad && <Text style={s.err}>{tr('food.offer_price_must_be_lower')}</Text>}
                </View>
              );
            })}
            <TouchableOpacity style={s.addVariant} onPress={addRow}>
              <Ionicons name="add" size={18} color={BLUE} />
              <Text style={s.addVariantText}>{tr('food.add_variant')}</Text>
            </TouchableOpacity>

            <View style={s.divider} />
            <CustomisationEditor groups={customs} onChange={setCustoms} shopType={shopType} />

            <View style={s.divider} />
            <Text style={[s.label, { marginTop: 0 }]}>{tr('food.description')}</Text>
            <TextInput style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]} value={description} onChangeText={setDesc}
              placeholder={tr('food.e_g_spicy_andhra_style')} placeholderTextColor="#5B6785" multiline maxLength={500} />

            {autoGst ? (
              <Text style={{ fontSize: 13, color: '#5B6785', marginTop: 12 }}>{tr('food.gstAuto', { rate: autoGst })}</Text>
            ) : gstRegistered && (
              <>
                <Text style={s.label}>{tr('food.gst')}</Text>
                <View style={s.row}>
                  {GST_RATES.map(r => (
                    <TouchableOpacity key={r} onPress={() => setGst(r)} style={[s.chip, gst === r && s.chipOn]}>
                      <Text style={[s.chipText, gst === r && { color: BLUE }]}>{r}%</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <Text style={s.label}>{tr('prep.title')}<Text style={s.req}> *</Text></Text>
            <View style={s.row}>
              {PRODUCT_PREP.map((m) => (
                <TouchableOpacity key={m} onPress={() => setPrepMin(m)} style={[s.chip, prepMin === m && s.chipOn]}
                  accessibilityRole="radio" accessibilityState={{ selected: prepMin === m }}>
                  <Text style={[s.chipText, prepMin === m && { color: BLUE }]}>{m === 0 ? tr('prep.readily') : tr('prep.min', { n: m })}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>{tr('food.availability')}<Text style={s.req}> *</Text></Text>
            <View style={s.row}>
              {[true, false].map(v => (
                <TouchableOpacity key={String(v)} onPress={() => setAvailable(v)}
                  style={[s.chip, available === v && (v ? { borderColor: '#16A34A', backgroundColor: '#F0FDF4' } : { borderColor: '#42506F', backgroundColor: '#EEF2F9' })]}>
                  <Ionicons name={available === v ? 'radio-button-on' : 'radio-button-off'} size={16} color={v ? '#16A34A' : '#42506F'} />
                  <Text style={[s.chipText, available === v && { color: v ? '#16A34A' : '#0B1F4D' }]}>{v ? tr('food.available') : tr('order.unavailable')}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.7 }]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.saveText}>{editing ? tr('vshop.save_changes') : tr('food.saveProduct')}</Text>}
          </TouchableOpacity>
          <BottomSpace have={40} />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#F5F7FC' },
  header:      { flexDirection: 'row', alignItems: 'center', paddingTop: 52, paddingHorizontal: 12, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  iconBtn:     { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700', color: '#fff'},
  card:        { backgroundColor: '#fff', borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: '#E6EAF2' },
  upload:      { width: 112, height: 112, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: BLUE, backgroundColor: '#EAF1FE', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  uploadImg:   { width: '100%', height: '100%' },
  uploadText:  { fontSize: 12, fontWeight: '600', color: '#1257C7', marginTop: 4, textAlign: 'center' },
  uploadHint:  { fontSize: 12, color: '#42506F' },
  label:       { fontSize: 14, fontWeight: '600', color: '#0B1F4D', marginTop: 14, marginBottom: 6 },
  req:         { color: '#DC2626' },
  hint:        { fontSize: 12, color: '#42506F', marginBottom: 8 },
  input:       { borderWidth: 1, borderColor: '#CBD3E3', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0B1F4D', backgroundColor: '#fff' },
  select:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText:  { fontSize: 15, color: '#0B1F4D', flex: 1, marginRight: 6 },
  row:         { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip:        { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, paddingHorizontal: 8, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#E6EAF2', backgroundColor: '#fff' },
  chipOn:      { borderColor: BLUE, backgroundColor: '#EAF1FE' },
  chipText:    { fontSize: 14, fontWeight: '600', color: '#42506F' },
  divider:     { height: 1, backgroundColor: '#E6EAF2', marginVertical: 16 },
  comboBox:    { marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: '#F5F9FF', borderWidth: 1, borderColor: '#D6E4FD' },
  tableHead:   { flexDirection: 'row', gap: 6, backgroundColor: '#EEF2F9', borderRadius: radius.sm, paddingVertical: 7, paddingHorizontal: 6 },
  th:          { fontSize: 12.5, fontWeight: '700', color: '#42506F' },
  variant:     { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#EEF2F9' },
  tableRow:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cell:        { borderWidth: 1, borderColor: '#CBD3E3', borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 7, fontSize: 14, color: '#0B1F4D' },
  offBadge:    { alignSelf: 'flex-start', marginTop: 5, fontSize: 12, fontWeight: '700', color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 2 },
  err:         { fontSize: 12, color: '#B91C1C', marginTop: 4 },
  addVariant:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 10, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: BLUE, backgroundColor: '#F5F9FF' },
  addVariantText: { fontSize: 15, fontWeight: '700', color: BLUE },
  saveBtn:     { backgroundColor: BLUE, borderRadius: radius.lg, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  saveText:    { color: '#fff', fontSize: 16, fontWeight: '700' },
  sheetBg:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet:       { backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingBottom: 24 },
  sheetHead:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E6EAF2' },
  sheetTitle:  { fontSize: 17, fontWeight: '700', color: '#0B1F4D' },
  option:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#EEF2F9' },
  optionText:  { fontSize: 15, color: '#0B1F4D' },
});
