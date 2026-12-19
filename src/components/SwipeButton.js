// Slide to confirm, for the order steps (founder, 18 Dec 2026). A touch by mistake does nothing.
// `onDone` may return a promise: the knob stays at the end while it runs, then goes back.
// Screen readers cannot slide, so they get a normal button press.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, StyleSheet, View } from 'react-native';
import { AnimatedText } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

const PAD = 4;
const DONE_AT = 0.8;   // this much of the way counts as a full slide

export default function SwipeButton({ label, onDone, color = colors.brand600, icon = 'chevron-forward', height = 54, disabled = false, busy = false, style }) {
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const [running, setRunning] = useState(false);
  const knob = height - PAD * 2;
  const end = Math.max(0, width - knob - PAD * 2);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const slideTo = (value) => Animated.spring(x, { toValue: value, useNativeDriver: true, bounciness: 0, speed: 20 }).start();
  const run = async () => {
    if (live.current.off) return;
    live.current.off = true;
    setRunning(true);
    slideTo(live.current.end);
    try { await live.current.onDone?.(); } finally {
      if (mounted.current) { setRunning(false); slideTo(0); }
    }
  };
  // The pan handlers are made once, so they read the latest values from here.
  const live = useRef({});
  live.current = { end, onDone, run, off: disabled || busy || running };

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !live.current.off && live.current.end > 0,
    onMoveShouldSetPanResponder: (_, g) => !live.current.off && live.current.end > 0 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,   // a scrolling list must not take the slide
    onPanResponderMove: (_, g) => { if (!live.current.off) x.setValue(Math.min(Math.max(0, g.dx), live.current.end)); },
    onPanResponderRelease: (_, g) => {
      if (live.current.off) return;
      if (g.dx >= live.current.end * DONE_AT) live.current.run(); else slideTo(0);
    },
    onPanResponderTerminate: () => { if (!live.current.off) slideTo(0); },
  })).current;

  const working = busy || running;
  return (
    <View
      style={[s.track, { height, backgroundColor: color }, disabled && s.off, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled, busy: working }}
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={() => live.current.run()}
      onAccessibilityTap={() => live.current.run()}
    >
      <AnimatedText numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}
        style={[s.label, { marginLeft: knob + PAD * 3, opacity: end ? x.interpolate({ inputRange: [0, end], outputRange: [1, 0.15], extrapolate: 'clamp' }) : 1 }]}>
        {label}
      </AnimatedText>
      <Animated.View {...pan.panHandlers} hitSlop={{ top: 8, bottom: 8, left: 8, right: 24 }}
        style={[s.knob, { width: knob, height: knob, transform: [{ translateX: x }] }]}>
        {working ? <ActivityIndicator color={color} /> : <Ionicons name={icon} size={24} color={color} />}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  track: { borderRadius: radius.md, justifyContent: 'center', overflow: 'hidden' },
  off: { opacity: 0.5 },
  label: { color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center', marginRight: 12 },
  knob: { position: 'absolute', left: PAD, top: PAD, borderRadius: radius.sm, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
