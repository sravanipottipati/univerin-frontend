// Keeps forms and detail pages readable on a tablet: centred, at most 900 wide.
// Call it once per screen, outside any component: const Wide = wide(Screen).
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../theme';

export const READABLE = { width: '100%', maxWidth: 900, alignSelf: 'center' };

export default function wide(Screen) {
  return function WideScreen(props) {
    return (
      <View style={s.page}>
        <View style={s.column}><Screen {...props} /></View>
      </View>
    );
  };
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  column: { flex: 1, ...READABLE },
});
