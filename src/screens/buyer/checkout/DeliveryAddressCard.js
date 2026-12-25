// Checkout: "Deliver to" — saved addresses as selectable rows, current
// location, pick on map, add new address, and the address box.
import React from 'react';
import { View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Text, TextInput } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import { colors } from '../../../theme';
import CardHead from '../../../components/CardHead';
import { styles } from './styles';

const ADDR_ICON = { Home: 'home-outline', Work: 'briefcase-outline' };

export default function DeliveryAddressCard({
  navigation, addresses, selectedAddr, address, locatingCurrent,
  onPickAddress, onUseCurrentLocation, onChangeAddress,
  receiverPhone, onChangeReceiverPhone, receiverName, onChangeReceiverName,
}) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <CardHead icon="location-outline" title={t('checkout.deliverTo')} subtitle={t('checkout.deliverToSub')} />

      {addresses.map(addr => {
        const on = selectedAddr?.id === addr.id;
        return (
          <TouchableOpacity key={addr.id} style={[styles.addrOption, on && styles.addrOptionOn]} onPress={() => onPickAddress(addr)}
            accessibilityRole="radio" accessibilityState={{ checked: on }}>
            <View style={[styles.addrIcon, on && styles.addrIconOn]}>
              <Ionicons name={ADDR_ICON[addr.label] || 'location-outline'} size={20} color={on ? colors.brand600 : colors.ink2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addrLabel}>{addr.label}</Text>
              <Text style={styles.addrText} numberOfLines={2}>{addr.full_address}</Text>
            </View>
            <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
          </TouchableOpacity>
        );
      })}

      <View style={styles.locRow}>
        <TouchableOpacity style={styles.locBtn} onPress={onUseCurrentLocation} disabled={locatingCurrent}>
          {locatingCurrent
            ? <ActivityIndicator size="small" color={colors.brand600} />
            : <Ionicons name="locate-outline" size={18} color={colors.brand600} />}
          <Text style={[styles.locText, { flexShrink: 1, textAlign: 'center' }]}>{locatingCurrent ? t('checkout.locating') : t('checkout.currentLocation')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.locBtn} onPress={() => navigation.navigate('MapPicker', { isCheckout: true, onLocationSelected: null })}>
          <Ionicons name="map-outline" size={18} color={colors.brand600} />
          <Text style={[styles.locText, { flexShrink: 1, textAlign: 'center' }]}>{t('checkout.pickOnMap')}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={styles.addNew} onPress={() => navigation.navigate('Address')}>
        <Text style={styles.addNewText}>{t('checkout.addAddress')}</Text>
      </TouchableOpacity>

      <Text style={styles.fieldLabel}>{t('checkout.addressDetails')}</Text>
      <TextInput
        style={styles.addressInput}
        placeholder={t('checkout.addressPlaceholder')}
        placeholderTextColor={colors.muted}
        value={address}
        onChangeText={onChangeAddress}
        multiline
        numberOfLines={3}
      />

      {/* Optional number of the person receiving the order */}
      <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
        {t('checkout.receiverPhone')} <Text style={styles.optionalText}>({t('checkout.optional')})</Text>
      </Text>
      <View style={styles.phoneBox}>
        <Text style={styles.phonePrefix}>+91</Text>
        <TextInput
          style={styles.phoneInput}
          placeholder={t('checkout.receiverPhonePlaceholder')}
          placeholderTextColor={colors.muted}
          value={receiverPhone}
          onChangeText={onChangeReceiverPhone}
          keyboardType="phone-pad"
          maxLength={10}
        />
      </View>
      <Text style={styles.phoneHint}>{t('checkout.receiverPhoneHint')}</Text>
      {/* Ordering for family (25 Dec 2026): their name, so the rider and the tracking link greet them */}
      {!!receiverPhone && onChangeReceiverName && (
        <>
          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>{t('family.name')}</Text>
          <TextInput style={[styles.phoneBox, styles.phoneInput, { paddingHorizontal: 12 }]} placeholder={t('family.namePh')} placeholderTextColor={colors.muted}
            value={receiverName} onChangeText={onChangeReceiverName} maxLength={60} />
        </>
      )}
    </View>
  );
}
