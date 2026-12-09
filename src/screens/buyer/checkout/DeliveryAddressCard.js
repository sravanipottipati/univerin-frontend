// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import { styles } from './styles';

// "Deliver to": saved address chips, current location, pick on map, and the address box.
export default function DeliveryAddressCard({
  navigation, addresses, selectedAddr, address, locatingCurrent,
  onPickAddress, onUseCurrentLocation, onChangeAddress,
}) {
  const { t } = useLanguage();
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{t('checkout.deliverTo')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Address')}>
          <Text style={styles.changeBtn}>{t('checkout.addAddress')}</Text>
        </TouchableOpacity>
      </View>
      {addresses.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.addrRow}>
          {addresses.map(addr => (
            <TouchableOpacity
              key={addr.id}
              style={[styles.addrChip, selectedAddr?.id === addr.id && styles.addrChipActive]}
              onPress={() => onPickAddress(addr)}
            >
              <Text style={styles.addrChipIcon}>
                {addr.label === 'Home' ? '🏠' : addr.label === 'Work' ? '💼' : '📍'}
              </Text>
              <Text style={[styles.addrChipText, selectedAddr?.id === addr.id && styles.addrChipTextActive]}>
                {addr.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        <TouchableOpacity style={styles.locationQuickBtn} onPress={onUseCurrentLocation} disabled={locatingCurrent}>
          {locatingCurrent
            ? <ActivityIndicator size="small" color="#1669ef" />
            : <Ionicons name="locate-outline" size={16} color="#1669ef" />
          }
          <Text style={styles.locationQuickText}>{locatingCurrent ? t('checkout.locating') : t('checkout.currentLocation')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.locationQuickBtn} onPress={() => navigation.navigate('MapPicker', { isCheckout: true, onLocationSelected: null })}>
          <Ionicons name="map-outline" size={16} color="#1669ef" />
          <Text style={styles.locationQuickText}>{t('checkout.pickOnMap')}</Text>
        </TouchableOpacity>
      </View>
      <TextInput
        style={styles.addressInput}
        placeholder={t('checkout.addressPlaceholder')}
        placeholderTextColor="#6B7280"
        value={address}
        onChangeText={onChangeAddress}
        multiline
        numberOfLines={3}
      />
    </View>
  );
}
