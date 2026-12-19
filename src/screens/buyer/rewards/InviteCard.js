// Invite a friend: the buyer's own code to share, and a box for a new buyer to type a friend's code.
import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Share, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import client from '../../../api/client';
import { Text, TextInput } from '../../../components/AppText';
import { colors, radius, lift } from '../../../theme';

const LINK = 'https://play.google.com/store/apps/details?id=com.univerin.app';
const REASONS = ['off', 'already', 'not_new', 'wrong', 'own', 'circle'];

export default function InviteCard({ invite, rupees, t, onDone }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const amount = rupees(invite.amount);
  const min = rupees(invite.min);
  const share = () => Share.share({ message: t('inv.message', { code: invite.code, amount, min, link: LINK }) }).catch(() => {});
  const send = async () => {
    setBusy(true); setError('');
    try {
      await client.post('/offers/rewards/friend-code/', { code: typed });
      setTyped('');
      await onDone();
    } catch (e) {
      const reason = e.response?.data?.reason;
      setError(REASONS.includes(reason) ? t(`inv.no.${reason}`) : t('inv.failed'));
    } finally { setBusy(false); }
  };

  return (
    <View style={s.card}>
      <Text style={s.title}>{t('inv.title')}</Text>
      <Text style={s.sub}>{t('inv.how', { amount, min })}</Text>
      <View style={s.codeRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.small}>{t('inv.yourCode')}</Text>
          <Text style={s.code} selectable>{invite.code}</Text>
        </View>
        <TouchableOpacity style={s.btn} onPress={share} accessibilityRole="button">
          <Ionicons name="share-social-outline" size={18} color="#fff" />
          <Text style={s.btnText}>{t('inv.share')}</Text>
        </TouchableOpacity>
      </View>
      {invite.joined > 0 && <Text style={s.sub}>{t('inv.count', { joined: invite.joined, rewarded: invite.rewarded })}</Text>}

      {invite.can_enter && (
        <View style={s.enter}>
          <Text style={s.label}>{t('inv.haveCode')}</Text>
          <View style={s.row}>
            <TextInput style={s.input} value={typed} onChangeText={(x) => { setTyped(x.toUpperCase().replace(/[^A-Z0-9]/g, '')); setError(''); }}
              placeholder={t('inv.codePh')} placeholderTextColor={colors.disabled} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
            <TouchableOpacity style={[s.btn, (!typed || busy) && { opacity: 0.5 }]} disabled={!typed || busy} onPress={send}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>{t('inv.use')}</Text>}
            </TouchableOpacity>
          </View>
          {!!error && <Text style={s.error}>{error}</Text>}
        </View>
      )}
      {['waiting', 'check', 'due'].includes(invite.mine) && (
        <View style={s.ok}>
          <Ionicons name="checkmark-circle" size={18} color={colors.success700} />
          <Text style={s.okText}>{t(invite.mine === 'waiting' ? 'inv.mineWaiting' : 'inv.mineCheck', { amount, min })}</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...lift, padding: 16, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 3 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.warning50, borderRadius: radius.md, padding: 12, marginTop: 12 },
  small: { fontSize: 12, color: colors.warning700 },
  code: { fontSize: 22, fontWeight: '800', letterSpacing: 2, color: colors.ink },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.brand600, borderRadius: radius.md, paddingHorizontal: 16, minHeight: 44 },
  btnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  enter: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 14, paddingTop: 12 },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, fontSize: 15, color: colors.ink, minHeight: 44 },
  error: { fontSize: 13, color: colors.danger600, marginTop: 8 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.success50, borderRadius: radius.md, padding: 10, marginTop: 12 },
  okText: { flex: 1, fontSize: 13, color: colors.success700 },
});
