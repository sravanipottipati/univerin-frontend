// Top bar used on buyer screens: back button, title, optional buttons on the right.
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../i18n';
import { colors, type } from '../theme';

export default function ScreenHeader({ title, subtitle, onBack, right }) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  return (
    <View style={[s.bar, { paddingTop: insets.top + 8 }]}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={s.btn} accessibilityLabel={t('shop.back')}>
          <Ionicons name="arrow-back" size={22} color={colors.ink} />
        </TouchableOpacity>
      ) : <View style={s.spacer} />}
      <View style={s.titleBox}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      <View style={s.right}>{right}</View>
    </View>
  );
}

// A round icon button for the right side of the header.
export function HeaderIcon({ icon, onPress, color, label }) {
  return (
    <TouchableOpacity onPress={onPress} style={s.btn} accessibilityLabel={label}>
      <Ionicons name={icon} size={22} color={color || colors.ink} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  bar:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8, backgroundColor: colors.surface,
              borderBottomWidth: 1, borderBottomColor: colors.line },
  btn:      { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  spacer:   { width: 8 },
  titleBox: { flex: 1, marginLeft: 4 },
  title:    { ...type.title, color: colors.ink },
  subtitle: { ...type.caption, color: colors.muted },
  right:    { flexDirection: 'row', alignItems: 'center', minWidth: 8 },
});
