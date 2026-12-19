// Opening screen: the sun drops into the U, then the Univerin name and the company line show.
// It starts exactly like the phone's own splash (white U on blue, 200 wide), so there is no jump.
import React, { useEffect, useRef } from 'react';
import { View, Image, Animated, Easing, AccessibilityInfo, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { colors } from '../theme';

export const BRAND_MS = 1350;

export default function BrandScreen() {
  const drop = useRef(new Animated.Value(0)).current;
  const name = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let live = true;
    const play = (calm) => {
      if (!live) return;
      if (calm) drop.setValue(1);
      Animated.sequence([
        Animated.timing(drop, { toValue: 1, duration: calm ? 1 : 420, delay: 80, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
        Animated.timing(name, { toValue: 1, duration: 220, delay: 100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
    };
    // Phones set to "remove animations" get the still logo.
    AccessibilityInfo.isReduceMotionEnabled().then(play, () => play(false));
    return () => { live = false; drop.stopAnimation(); name.stopAnimation(); };
  }, []);

  return (
    <View style={s.page}>
      <Image source={require('../../assets/splash-u.png')} style={s.u} fadeDuration={0} />
      <Animated.View style={[s.sun, {
        opacity: drop.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-190, 0] }) }],
      }]} />
      <Animated.View style={[s.name, { opacity: name }]}>
        <Image source={require('../../assets/app-logo-full.png')} style={s.logo} resizeMode="contain" fadeDuration={0} />
        <View style={s.line} />
        <Text style={s.company}>A UNIVERIN PRIVATE LIMITED COMPANY</Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand600 },
  u: { width: 200, height: 200 },
  sun: { position: 'absolute', width: 22, height: 22, backgroundColor: '#F3A876' },
  name: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  logo: { width: 240, height: 72 },
  line: { width: 180, height: 1, backgroundColor: colors.line, marginTop: 22, marginBottom: 14 },
  company: { fontSize: 12, fontWeight: '700', letterSpacing: 2.4, color: colors.ink2 },
});
