// UNIVERIN text (premium look, Dec 2026). Every screen takes Text and TextInput from here, so the
// whole app uses one font: Anek Telugu, the same as the website.
// Two families are built into the app (app.json, expo-font): "Anek" with normal row height for
// English, and "AnekTe" with more room below for Telugu letters, so they are never cut.
import React from 'react';
import { Text as RNText, TextInput as RNTextInput, Animated } from 'react-native';

const TELUGU = /[\u0C00-\u0C7F]/;
const hasTelugu = (c) => (typeof c === 'string' ? TELUGU.test(c) : Array.isArray(c) ? c.some(hasTelugu) : false);

const EN = { fontFamily: 'Anek', includeFontPadding: false };
const TE = { fontFamily: 'AnekTe', includeFontPadding: false };
export const fontFor = (text) => (hasTelugu(text) ? TE : EN);

// Founder, 31 Dec 2026: every screen must fit every phone. Big "font size" in phone settings can still
// make text larger, but at most 1.3 times, so boxes and buttons never break out of the screen.
export const MAX_SCALE = 1.3;

export function Text({ style, ...props }) {
  return <RNText maxFontSizeMultiplier={MAX_SCALE} {...props} style={[fontFor(props.children), style]} />;
}

export function TextInput({ style, ...props }) {
  return <RNTextInput maxFontSizeMultiplier={MAX_SCALE} {...props} style={[fontFor(props.value || props.defaultValue || props.placeholder), style]} />;
}

export function AnimatedText({ style, ...props }) {
  return <Animated.Text maxFontSizeMultiplier={MAX_SCALE} {...props} style={[fontFor(props.children), style]} />;
}
