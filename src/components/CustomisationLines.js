import React from 'react';
import { Text, View } from 'react-native';
import { customisationRows } from '../utils/customisation';

// Small grey lines under an item name: the buyer's choices.
export default function CustomisationLines({ lines, style, highlight }) {
  const rows = customisationRows(lines);
  if (!rows.length) return null;
  return (
    <View style={[highlight && { backgroundColor: '#FFFBEB', borderRadius: 8, padding: 8, marginTop: 6 }, style]}>
      {rows.map(r => (
        <Text key={r} style={{ fontSize: 12.5, color: highlight ? '#78350F' : '#4B5563', marginTop: 2, lineHeight: 17 }}>{r}</Text>
      ))}
    </View>
  );
}
