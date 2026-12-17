// Empty space at the end of a sheet, footer or scrolling page, so the phone's own
// back / home / recent buttons never cover the last button (sir, 16 Dec 2026).
// h = smallest height wanted; have = bottom padding the parent already gives.
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function BottomSpace({ h = 0, have = 0 }) {
  const insets = useSafeAreaInsets();
  return <View style={{ height: Math.max(h, insets.bottom + 12 - have, 0) }} />;
}
