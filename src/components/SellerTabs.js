// Seller app bottom tabs (redesign, Dec 2026): Home, Orders, Menu, Earnings, Profile.
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../i18n';
import { colors } from '../theme';
import useTablet, { RAIL_WIDTH } from '../hooks/useTablet';

const TABS = [
  { key: 'home',     route: 'VendorHome',     icon: 'home',              iconOff: 'home-outline',       label: 'vhome.dashboard' },
  { key: 'orders',   route: 'VendorOrders',   icon: 'receipt',           iconOff: 'receipt-outline',    label: 'vhome.orders' },
  { key: 'menu',     route: 'VendorProducts', icon: 'restaurant',        iconOff: 'restaurant-outline', label: 'vhome.menu' },
  { key: 'earnings', route: 'VendorWallet',   icon: 'wallet',            iconOff: 'wallet-outline',     label: 'vhome.earnings' },
  { key: 'profile',  route: 'VendorProfile',  icon: 'person',            iconOff: 'person-outline',     label: 'vhome.profile' },
];

export default function SellerTabs({ navigation, active, newCount = 0 }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const { rail } = useTablet();
  return (
    <View style={rail ? [styles.rail, { paddingTop: insets.top + 16 }] : [styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {TABS.map(tab => {
        const on = tab.key === active;
        return (
          <TouchableOpacity key={tab.key} style={rail ? [styles.railTab, on && styles.railOn] : styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}
            onPress={() => { if (!on) navigation.navigate(tab.route); }}>
            <View>
              <Ionicons name={on ? tab.icon : tab.iconOff} size={22} color={on ? colors.brand600 : colors.muted} />
              {tab.key === 'orders' && newCount > 0 && (
                <View style={styles.badge}><Text style={styles.badgeText}>{newCount > 99 ? '99+' : newCount}</Text></View>
              )}
            </View>
            <Text maxFontSizeMultiplier={1.1} style={[styles.label, on && styles.labelOn]} numberOfLines={1}>{t(tab.label)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)', paddingTop: 10 },
  rail: { position: 'absolute', left: 0, top: 0, bottom: 0, width: RAIL_WIDTH, backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.line, gap: 8, paddingHorizontal: 8 },
  railTab: { alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 64, borderRadius: 12 },
  railOn: { backgroundColor: colors.brand50 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48 },
  label: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  labelOn: { color: colors.brand600, fontWeight: '700' },
  badge: { position: 'absolute', top: -6, right: -12, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626', borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, lineHeight: 13, fontWeight: '800', textAlign: 'center', includeFontPadding: false },
});
