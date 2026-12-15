// Cards side by side on a tablet, one below the other on a phone.
import React from 'react';
import { View } from 'react-native';

export default function CardGrid({ columns, items, render, gap = 12 }) {
  return (
    <View style={{ flexDirection: 'row', gap, alignItems: 'flex-start' }}>
      {Array.from({ length: columns }, (_, c) => (
        <View key={c} style={{ flex: 1, minWidth: 0, gap }}>
          {items.filter((_x, i) => i % columns === c).map(render)}
        </View>
      ))}
    </View>
  );
}
