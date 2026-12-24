// When something breaks, the user sees this screen with an error code instead of the app closing
// (founder, 22 Dec 2026: "Users ki kuda error yento chupinchu ma, screenshot app feedback lo upload cheyachu").
import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import * as Updates from 'expo-updates';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { useLanguage } from '../i18n';
import { colors, radius } from '../theme';
import { reportError, onFatal } from '../utils/errorReport';

// "Tell us" opens Feedback with the code after the app starts again.
let pendingCode = null;
export const takePendingCode = () => { const c = pendingCode; pendingCode = null; return c; };

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { code: null, round: 0 };
  }

  static getDerivedStateFromError() {
    return { code: 'pending' };
  }

  componentDidMount() {
    onFatal((code) => this.setState({ code }));
  }

  componentDidCatch(error, info) {
    this.setState({ code: reportError(error, { fatal: true, extra: info?.componentStack || '' }) });
  }

  restart = async () => {
    try { await Updates.reloadAsync(); } catch { this.setState((s) => ({ code: null, round: s.round + 1 })); }
  };

  tellUs = () => {
    pendingCode = this.state.code;
    this.setState((s) => ({ code: null, round: s.round + 1 }));
  };

  render() {
    if (this.state.code) {
      return <ErrorScreen code={this.state.code === 'pending' ? '' : this.state.code} onRestart={this.restart} onTell={this.tellUs} />;
    }
    return <React.Fragment key={this.state.round}>{this.props.children}</React.Fragment>;
  }
}

function ErrorScreen({ code, onRestart, onTell }) {
  const { t } = useLanguage();
  return (
    <View style={s.page} accessibilityRole="alert">
      <View style={s.icon}><Ionicons name="alert-circle-outline" size={54} color={colors.danger600 || '#DC2626'} /></View>
      <Text style={s.title}>{t('err.title')}</Text>
      <Text style={s.sub}>{t('err.sub')}</Text>
      {!!code && (
        <View style={s.codeBox}>
          <Text style={s.codeLabel}>{t('err.code')}</Text>
          <Text style={s.code} selectable>{code}</Text>
        </View>
      )}
      <TouchableOpacity style={s.main} onPress={onRestart} accessibilityRole="button">
        <Ionicons name="refresh" size={20} color="#fff" />
        <Text style={s.mainText}>{t('err.restart')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.second} onPress={onTell} accessibilityRole="button">
        <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.brand700} />
        <Text style={s.secondText}>{t('err.tell')}</Text>
      </TouchableOpacity>
      <Text style={s.hint}>{t('err.hint')}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page || '#F5F7FC', alignItems: 'center', justifyContent: 'center', padding: 28 },
  icon: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  sub: { fontSize: 15, lineHeight: 22, color: colors.ink2, textAlign: 'center', marginTop: 8, maxWidth: 320 },
  codeBox: { marginTop: 20, paddingVertical: 12, paddingHorizontal: 22, borderRadius: radius.md, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center' },
  codeLabel: { fontSize: 12, fontWeight: '700', color: colors.muted },
  code: { fontSize: 24, fontWeight: '800', letterSpacing: 2, color: colors.ink, marginTop: 2 },
  main: { marginTop: 26, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand600, borderRadius: radius.md, paddingVertical: 14, width: '100%', maxWidth: 320 },
  mainText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  second: { marginTop: 10, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand50, borderRadius: radius.md, paddingVertical: 14, width: '100%', maxWidth: 320 },
  secondText: { color: colors.brand700, fontSize: 16, fontWeight: '800' },
  hint: { marginTop: 16, fontSize: 12, lineHeight: 17, color: colors.muted, textAlign: 'center', maxWidth: 300 },
});
