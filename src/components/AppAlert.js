// UNIVERIN popup (founder, 18 Dec 2026): every confirmation and message in our own design,
// in place of the phone's grey box. Used exactly like React Native's Alert:
//   Alert.alert(title, message, [{ text, style: 'cancel' | 'destructive', onPress }], { cancelable })
// <AlertHost /> sits once in App.js. Without it (app in the background), the phone's own box is used.
import React, { useEffect, useRef, useState } from 'react';
import { Alert as PhoneAlert, Animated, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../i18n';
import { Text } from './AppText';
import { colors, radius } from '../theme';

let show = null;
let nextId = 0;

const Alert = {
  alert(title, message, buttons, options) {
    // iOS cannot open this popup over another open sheet, so it keeps its own box.
    if (!show || Platform.OS === 'ios') { PhoneAlert.alert(title, message, buttons, options); return; }
    show({ id: ++nextId, title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }], options: options || {} });
  },
};
export default Alert;

export function AlertHost() {
  const { t } = useLanguage();
  const [queue, setQueue] = useState([]);            // one at a time, in the order they came
  const closed = useRef(0);                          // the last popup answered: a double tap does nothing
  const pop = useRef(new Animated.Value(0.92)).current;
  const now = queue[0];

  useEffect(() => {
    show = (item) => { Keyboard.dismiss(); setQueue((q) => [...q, item]); };
    return () => { show = null; };
  }, []);
  useEffect(() => {
    if (!now) return;
    pop.setValue(0.92);
    Animated.spring(pop, { toValue: 1, friction: 7, tension: 120, useNativeDriver: true }).start();
  }, [now?.id]);

  if (!now) return null;
  const finish = (then) => {
    if (closed.current >= now.id) return;
    closed.current = now.id;
    setQueue((q) => q.slice(1));
    then?.();
  };
  const away = () => { if (now.options.cancelable) finish(now.options.onDismiss); };

  const { buttons } = now;
  const danger = buttons.some((b) => b.style === 'destructive');
  const problem = now.title === t('common.error');
  const actions = buttons.filter((b) => b.style !== 'cancel');
  const main = actions[actions.length - 1] || buttons[buttons.length - 1];
  const stacked = buttons.length > 2 || buttons.some((b) => String(b.text || '').length > 14);
  const shown = stacked ? [...buttons].sort((a, b) => (b === main) - (a === main) || (a.style === 'cancel') - (b.style === 'cancel')) : buttons;
  const red = danger || problem;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={away}>
      <View style={s.back}>
        <Pressable style={s.away} onPress={away} accessible={false} />
        <Animated.View key={now.id} style={[s.card, { transform: [{ scale: pop }] }]} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[s.icon, red && s.iconRed]}>
            <Ionicons name={problem ? 'close' : danger ? 'alert' : actions.length && buttons.length > 1 ? 'help' : 'information'} size={30} color={red ? colors.danger600 : colors.brand600} />
          </View>
          {!!now.title && <Text style={s.title}>{now.title}</Text>}
          {!!now.message && (
            <ScrollView style={s.scroll} contentContainerStyle={s.scrollIn} bounces={false}>
              <Text style={s.message}>{now.message}</Text>
            </ScrollView>
          )}
          <View style={[s.buttons, !stacked && s.row]}>
            {shown.map((b, i) => {
              const isMain = b === main;
              return (
                <TouchableOpacity key={i} activeOpacity={0.85} accessibilityRole="button" onPress={() => finish(b.onPress)}
                  style={[s.btn, !stacked && s.half, isMain ? (b.style === 'destructive' ? s.btnRed : s.btnMain) : s.btnSoft]}>
                  <Text style={[s.btnText, !isMain && { color: b.style === 'destructive' ? colors.danger600 : colors.ink }]}>{b.text || 'OK'}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  back:     { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(6,14,40,0.6)' },
  away:     { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card:     { width: '100%', maxWidth: 400, maxHeight: '86%', backgroundColor: colors.surface, borderRadius: 30, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 20, alignItems: 'center',
              boxShadow: '0px 18px 44px rgba(6,14,40,0.35)' },
  icon:     { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  iconRed:  { backgroundColor: colors.danger50 },
  title:    { fontSize: 21, lineHeight: 29, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  scroll:   { alignSelf: 'stretch', flexGrow: 0, flexShrink: 1, marginTop: 6 },
  scrollIn: { paddingHorizontal: 4 },
  message:  { fontSize: 15.5, lineHeight: 23, color: colors.ink2, textAlign: 'center' },
  buttons:  { alignSelf: 'stretch', gap: 10, marginTop: 22 },
  row:      { flexDirection: 'row' },
  half:     { flex: 1 },
  btn:      { minHeight: 52, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  btnMain:  { backgroundColor: colors.brand600 },
  btnRed:   { backgroundColor: colors.danger600 },
  btnSoft:  { backgroundColor: '#EEF2F9' },
  btnText:  { fontSize: 16, fontWeight: '700', color: '#fff', textAlign: 'center' },
});
