// Delivery partner bottom tabs (redesign, 13 Dec 2026; Orders tab 1 Jan 2027): Home, Orders, Earnings, My hours, Profile.
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../i18n';
import { colors } from '../theme';

const TABS = [
  { key: 'home',     route: 'DPHome',         icon: 'bicycle',  iconOff: 'bicycle-outline',  label: 'dptabs.home' },
  { key: 'orders',   route: 'DPOrderOffer',   icon: 'receipt',  iconOff: 'receipt-outline',  label: 'dptabs.orders' },   // founder, 1 Jan 2027
  { key: 'earnings', route: 'DPEarnings',     icon: 'wallet',   iconOff: 'wallet-outline',   label: 'dptabs.earnings' },
  { key: 'hours',    route: 'DPAvailability', icon: 'calendar', iconOff: 'calendar-outline', label: 'dptabs.hours' },
  { key: 'profile',  route: 'DPProfile',      icon: 'person',   iconOff: 'person-outline',   label: 'dptabs.profile' },
];

export default function PartnerTabs({ navigation, active }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {TABS.map((tab) => {
        const on = tab.key === active;
        return (
          <TouchableOpacity key={tab.key} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}
            onPress={() => { if (!on) navigation.navigate(tab.route); }}>
            <Ionicons name={on ? tab.icon : tab.iconOff} size={22} color={on ? colors.brand600 : colors.muted} />
            <Text maxFontSizeMultiplier={1.1} style={[styles.label, on && styles.labelOn]} numberOfLines={1}>{t(tab.label)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)', paddingTop: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48 },
  label: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  labelOn: { color: colors.brand600, fontWeight: '700' },
});
