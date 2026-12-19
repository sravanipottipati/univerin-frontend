// Admin: manage the food categories and subcategories sellers pick from on
// Add Food Item (Dec 2026). Changes reach sellers at once — no app update.
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  Modal, RefreshControl, KeyboardAvoidingView, Platform,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import client from '../../api/client';
import { radius } from '../../theme';

const BLUE = '#1669EF';
const TYPES = [
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'bakery',     label: 'Bakery' },
  { id: 'cafe',       label: 'Cafe' },
  { id: 'juice_shop', label: 'Juice Shop' },
];
const errorText = (e) => e?.response?.data?.error || (e?.response?.status === 403 ? 'Admin access required.' : 'Something went wrong. Please try again.');

export default function AdminCategoriesScreen({ navigation }) {
  const [type, setType] = useState('restaurant');
  const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState({});
  const [dialog, setDialog] = useState(null); // { title, value, onSave }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await client.get('/vendors/food-categories/', { params: { type, all: 1 } });
      setCats(res.data?.categories || []);
    } catch (e) { Alert.alert('Error', errorText(e)); }
    finally { setLoading(false); }
  }, [type]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); await load(); }
    catch (e) { Alert.alert('Could not save', errorText(e)); }
    finally { setBusy(false); }
  };

  const ask = (title, value, onSave) => setDialog({ title, value: value || '', onSave });

  const addCategory = () => ask(`New ${TYPES.find(t => t.id === type).label} category`, '', name =>
    run(() => client.post('/vendors/food-categories/admin/categories/', { business_type: type, name })));
  const addSub = (cat) => ask(`New subcategory in ${cat.name}`, '', name =>
    run(async () => { await client.post('/vendors/food-categories/admin/subcategories/', { category: cat.id, name }); setOpen(o => ({ ...o, [cat.id]: true })); }));

  const catMenu = (cat) => Alert.alert(cat.name, 'What do you want to do?', [
    { text: 'Rename', onPress: () => ask('Rename category', cat.name, name =>
        run(() => client.patch(`/vendors/food-categories/admin/categories/${cat.id}/`, { name }))) },
    { text: cat.is_active ? 'Hide from sellers' : 'Show to sellers', onPress: () =>
        run(() => client.patch(`/vendors/food-categories/admin/categories/${cat.id}/`, { is_active: !cat.is_active })) },
    { text: 'Delete', style: 'destructive', onPress: () => Alert.alert('Delete category?',
        `Delete "${cat.name}" and its ${cat.subcategories.length} subcategories? Products already listed keep their category.`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => run(() => client.delete(`/vendors/food-categories/admin/categories/${cat.id}/`)) },
        ]) },
    { text: 'Cancel', style: 'cancel' },
  ]);
  const subMenu = (sub) => Alert.alert(sub.name, 'What do you want to do?', [
    { text: 'Rename', onPress: () => ask('Rename subcategory', sub.name, name =>
        run(() => client.patch(`/vendors/food-categories/admin/subcategories/${sub.id}/`, { name }))) },
    { text: sub.is_active ? 'Hide from sellers' : 'Show to sellers', onPress: () =>
        run(() => client.patch(`/vendors/food-categories/admin/subcategories/${sub.id}/`, { is_active: !sub.is_active })) },
    { text: 'Delete', style: 'destructive', onPress: () =>
        run(() => client.delete(`/vendors/food-categories/admin/subcategories/${sub.id}/`)) },
    { text: 'Cancel', style: 'cancel' },
  ]);
  const move = (index, dir) => {
    const other = cats[index + dir];
    if (!other) return;
    const cat = cats[index];
    run(async () => {
      await client.patch(`/vendors/food-categories/admin/categories/${cat.id}/`, { sort_order: other.sort_order });
      await client.patch(`/vendors/food-categories/admin/categories/${other.id}/`, { sort_order: cat.sort_order === other.sort_order ? cat.sort_order + dir : cat.sort_order });
    });
  };

  return (
    <View style={st.container}>
      <View style={st.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={st.iconBtn}><Ionicons name="arrow-back" size={22} color="#fff" /></TouchableOpacity>
        <Text style={st.headerTitle}>Food Categories</Text>
        <View style={st.iconBtn}>{busy && <ActivityIndicator color="#fff" />}</View>
      </View>

      <View style={st.tabs}>
        {TYPES.map(t => (
          <TouchableOpacity key={t.id} onPress={() => { setType(t.id); setOpen({}); }} style={[st.tab, type === t.id && st.tabOn]}>
            <Text style={[st.tabText, type === t.id && { color: '#fff' }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={st.note}>Sellers see changes immediately on Add Food Item. Products already listed are not changed.</Text>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} colors={[BLUE]} />}>
        {loading ? <ActivityIndicator color={BLUE} style={{ marginTop: 40 }} /> : cats.map((cat, i) => (
          <View key={cat.id} style={[st.card, !cat.is_active && { opacity: 0.55 }]}>
            <View style={st.catRow}>
              <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }} onPress={() => setOpen(o => ({ ...o, [cat.id]: !o[cat.id] }))}>
                <Ionicons name={open[cat.id] ? 'chevron-down' : 'chevron-forward'} size={18} color="#42506F" />
                <View style={{ flex: 1 }}>
                  <Text style={st.catName}>{cat.name}</Text>
                  <Text style={st.catSub}>{cat.subcategories.length} subcategories{cat.is_active ? '' : ' · Hidden'}</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => move(i, -1)} disabled={i === 0} style={[st.small, i === 0 && { opacity: 0.3 }]}><Ionicons name="arrow-up" size={16} color="#42506F" /></TouchableOpacity>
              <TouchableOpacity onPress={() => move(i, 1)} disabled={i === cats.length - 1} style={[st.small, i === cats.length - 1 && { opacity: 0.3 }]}><Ionicons name="arrow-down" size={16} color="#42506F" /></TouchableOpacity>
              <TouchableOpacity onPress={() => catMenu(cat)} style={st.small}><Ionicons name="ellipsis-vertical" size={18} color="#42506F" /></TouchableOpacity>
            </View>
            {open[cat.id] && (
              <View style={st.subs}>
                {cat.subcategories.map(sub => (
                  <TouchableOpacity key={sub.id} style={[st.subRow, !sub.is_active && { opacity: 0.5 }]} onPress={() => subMenu(sub)}>
                    <Text style={st.subName}>{sub.name}{sub.is_active ? '' : '  (hidden)'}</Text>
                    <Ionicons name="ellipsis-horizontal" size={16} color="#5B6785" />
                  </TouchableOpacity>
                ))}
                <TouchableOpacity onPress={() => addSub(cat)} style={{ paddingVertical: 10 }}>
                  <Text style={st.link}>+ Add subcategory</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
        {!loading && (
          <TouchableOpacity style={st.addBtn} onPress={addCategory}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={st.addText}>Add main category</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => setDialog(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.dialogBg}>
          <View style={st.dialog}>
            <Text style={st.dialogTitle}>{dialog?.title}</Text>
            <TextInput style={st.input} value={dialog?.value} autoFocus maxLength={60}
              onChangeText={v => setDialog(d => ({ ...d, value: v }))} placeholder="Name" placeholderTextColor="#5B6785" />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 18, marginTop: 16 }}>
              <TouchableOpacity onPress={() => setDialog(null)}><Text style={[st.link, { color: '#42506F' }]}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => {
                const name = (dialog?.value || '').trim();
                if (!name) return;
                const save = dialog.onSave; setDialog(null); save(name);
              }}><Text style={st.link}>Save</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#F5F7FC' },
  header:     { flexDirection: 'row', alignItems: 'center', paddingTop: 52, paddingHorizontal: 12, paddingBottom: 16, backgroundColor: '#0A2472', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  iconBtn:    { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle:{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700', color: '#fff'},
  tabs:       { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingTop: 12 },
  tab:        { flex: 1, paddingVertical: 9, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#CBD3E3', alignItems: 'center', backgroundColor: '#fff' },
  tabOn:      { backgroundColor: BLUE, borderColor: BLUE },
  tabText:    { fontSize: 12.5, fontWeight: '700', color: '#42506F' },
  note:       { fontSize: 12, color: '#42506F', paddingHorizontal: 16, marginTop: 10 },
  card:       { backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: '#E6EAF2', marginBottom: 10 },
  catRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, gap: 4 },
  catName:    { fontSize: 15, fontWeight: '700', color: '#0B1F4D' },
  catSub:     { fontSize: 12, color: '#42506F', marginTop: 2 },
  small:      { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  subs:       { borderTopWidth: 1, borderTopColor: '#EEF2F9', paddingHorizontal: 38, paddingBottom: 4 },
  subRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2F9' },
  subName:    { fontSize: 14, color: '#0B1F4D' },
  link:       { fontSize: 15, fontWeight: '700', color: BLUE },
  addBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: BLUE, borderRadius: radius.md, paddingVertical: 14, marginTop: 6 },
  addText:    { color: '#fff', fontSize: 16, fontWeight: '700' },
  dialogBg:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
  dialog:     { backgroundColor: '#fff', borderRadius: radius.lg, padding: 20 },
  dialogTitle:{ fontSize: 17, fontWeight: '700', color: '#0B1F4D', marginBottom: 12 },
  input:      { borderWidth: 1, borderColor: '#CBD3E3', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0B1F4D' },
});
