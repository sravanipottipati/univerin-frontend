// Delivery partner profile (redesign, 13 Dec 2026). Logout now stops GPS sharing first.
import React, { useCallback, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { useLanguage, LANGUAGES } from '../../i18n';
import { colors, radius, lift } from '../../theme';
import PartnerTabs from '../../components/PartnerTabs';
import { DP_LOCATION_TASK } from '../../tasks/locationTask';
import { saveDutyChoice } from '../../tasks/duty';

const STATUS = {
  pending_kyc: [colors.warning700, colors.warning50],
  pending_verification: [colors.warning700, colors.warning50],
  approved: [colors.success700, colors.success50],
  rejected: [colors.danger600, colors.danger50],
};

export default function DPProfileScreen({ navigation }) {
  const { t, lang, setLang, canChoose } = useLanguage();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [dp, setDp] = useState(null);
  const [loading, setLoading] = useState(true);
  const initials = user?.full_name ? user.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : 'DP';

  useFocusEffect(useCallback(() => {
    client.get('/dp/onboarding/status/').then((r) => setDp(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []));

  const deleteAccount = () => Alert.alert(t('dpprof.request_account_deletion'), t('dpprof.are_you_sure_you_want'), [
    { text: t('dpprof.cancel'), style: 'cancel' },
    { text: t('dpprof.request_deletion'), style: 'destructive', onPress: async () => {
      try {
        const r = await client.post('/users/delete-account-request/');
        if (r.data?.created === false) Alert.alert(t('dpprof.deletion_request_already_pending'), t('dpprof.you_already_have_an_active'));
        else Alert.alert(t('dpprof.request_submitted'), t('dpprof.your_account_deletion_request_has'));
      } catch { Alert.alert(t('dpprof.request_failed'), t('dpprof.unable_to_submit_your_request')); }
    } },
  ]);

  const doLogout = () => Alert.alert(t('dpprof.logout'), t('dpprof.are_you_sure_you_want_2'), [
    { text: t('dpprof.cancel'), style: 'cancel' },
    { text: t('dpprof.logout'), style: 'destructive', onPress: async () => {
      try {
        await saveDutyChoice('off');
        if (await TaskManager.isTaskRegisteredAsync(DP_LOCATION_TASK)) await Location.stopLocationUpdatesAsync(DP_LOCATION_TASK);
      } catch (e) {
        Alert.alert(t('dphome.unable_to_logout'), t('dphome.location_tracking_could_not_be'));
        return;
      }
      try { await client.post('/dp/duty/toggle/', { is_online: false }); } catch { /* the server also sets silent partners offline */ }
      await logout();
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } },
  ]);

  const chooseLanguage = () => Alert.alert(t('lang.title'), t('lang.choose'), [
    ...LANGUAGES.map((l) => ({ text: l.native, onPress: () => setLang(l.id) })),
    { text: t('common.cancel'), style: 'cancel' },
  ]);

  const Row = ({ icon, tint = colors.brand600, bg = colors.brand50, label, sub, onPress, last }) => (
    <TouchableOpacity style={[s.row, !last && s.rowBorder]} onPress={onPress} accessibilityRole="button">
      <View style={[s.rowIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={20} color={tint} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowLabel}>{label}</Text>
        {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.disabled} />
    </TouchableOpacity>
  );

  const [fg, bg] = STATUS[dp?.status] || [colors.muted, colors.page];
  const current = LANGUAGES.find((l) => l.id === lang);

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>{t('dptabs.profile')}</Text>
        <TouchableOpacity style={s.bell} onPress={() => navigation.navigate('DPNotifications')} accessibilityLabel={t('vhome.notifications')}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110 + insets.bottom }}>
        <View style={s.card}>
          <View style={s.who}>
            <View style={s.logo}><Text style={s.logoText}>{initials}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name} numberOfLines={1}>{user?.full_name || t('vorder.delivery_partner')}</Text>
              <Text style={s.meta}>+91 {user?.phone_number}{user?.town ? ` · ${user.town}` : ''}</Text>
            </View>
          </View>
          <View style={s.facts}>
            {loading ? <ActivityIndicator color={colors.brand600} /> : (
              <>
                <View style={s.fact}>
                  <Text style={[s.factLabel, { flexShrink: 1 }]}>{t('dpprof.verification_status')}</Text>
                  {dp?.status ? <Text style={[s.pill, { color: fg, backgroundColor: bg }]}>{t(`dpprof.status.${dp.status}`)}</Text> : <Text style={s.factValue}>—</Text>}
                </View>
                {dp?.vehicle_type ? (
                  <View style={s.fact}>
                    <Text style={s.factLabel}>{t('dpprof.vehicle')}</Text>
                    <Text style={s.factValue}>{dp.vehicle_type.charAt(0).toUpperCase() + dp.vehicle_type.slice(1)} · {dp.vehicle_number}</Text>
                  </View>
                ) : null}
                {dp?.rejection_reason ? <Text style={s.reject}>{t('dpprof.reason')} {dp.rejection_reason}</Text> : null}
              </>
            )}
          </View>
        </View>

        <Text style={s.section}>{t('vprof.secMoney')}</Text>
        <View style={s.card}>
          <Row icon="wallet-outline" tint={colors.success700} bg={colors.success50} label={t('dpprof.earnings')} onPress={() => navigation.navigate('DPEarnings')} />
          <Row icon="card-outline" label={t('dppay.title')} onPress={() => navigation.navigate('DPPayout')} />
          <Row icon="shield-checkmark-outline" label={t('dep.title')} onPress={() => navigation.navigate('DPDeposit')} />
          <Row icon="people-outline" tint={colors.success700} bg={colors.success50} label={t('ref.title')} onPress={() => navigation.navigate('DPReferral')} last />
        </View>

        <Text style={s.section}>{t('dpprof.secWork')}</Text>
        <View style={s.card}>
          <Row icon="calendar-outline" tint={colors.warning700} bg={colors.warning50} label={t('dpavail.title')} onPress={() => navigation.navigate('DPAvailability')} />
          {canChoose && <Row icon="language-outline" tint="#6D28D9" bg="#F5F3FF" label={t('lang.title')} sub={current?.native} onPress={chooseLanguage} />}
          <Row icon="help-circle-outline" label={t('dpprof.help_support')} onPress={() => navigation.navigate('DPHelp')} />
          <Row icon="chatbubble-ellipses-outline" tint={colors.warning700} bg={colors.warning50} label={t('fb.title')} sub={t('fb.sub')} onPress={() => navigation.navigate('Feedback')} last />
        </View>

        <Text style={s.section}>{t('vprof.secHelp')}</Text>
        <View style={s.card}>
          <Row icon="shield-checkmark-outline" tint={colors.muted} bg={colors.page} label={t('dpprof.privacy_policy')} onPress={() => navigation.navigate('PrivacyPolicy')} />
          <Row icon="document-text-outline" tint={colors.muted} bg={colors.page} label={t('dpprof.terms_conditions')} onPress={() => navigation.navigate('TermsAndConditions')} last />
        </View>

        <TouchableOpacity style={s.logout} onPress={doLogout}>
          <Ionicons name="log-out-outline" size={20} color={colors.ink} />
          <Text style={s.logoutText}>{t('dpprof.logout')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.delete} onPress={deleteAccount}>
          <Text style={s.deleteText}>{t('dpprof.request_account_deletion')}</Text>
        </TouchableOpacity>
        <Text style={s.version}>{t('dpprof.versionLine', { v: Constants.expoConfig?.version || '' })}</Text>
      </ScrollView>
      <PartnerTabs navigation={navigation} active="profile" />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0A2472', paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: '#fff'},
  bell: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, overflow: 'hidden' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  logo: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 20, fontWeight: '800', color: colors.brand700 },
  name: { fontSize: 17, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 13, color: colors.ink2, marginTop: 2 },
  facts: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  factLabel: { fontSize: 14, color: colors.ink2 },
  factValue: { fontSize: 14, fontWeight: '700', color: colors.ink },
  pill: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
  reject: { fontSize: 13, color: colors.danger600 },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 20, marginBottom: 8, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, marginTop: 24, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  logoutText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  delete: { alignItems: 'center', justifyContent: 'center', height: 44, marginTop: 8 },
  deleteText: { fontSize: 14, fontWeight: '600', color: colors.danger600 },
  version: { textAlign: 'center', fontSize: 12, color: colors.muted, marginTop: 8 },
});
