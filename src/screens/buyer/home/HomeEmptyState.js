// Part of the Home screen (split out of HomeScreen.js, no change in behaviour).
import React from 'react';
import { View, } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import { Button } from '../../../components/ui';
import { styles } from './styles';

// Shown when there is no internet or no shops near the chosen location.
export default function HomeEmptyState({ isOffline, onRetry, onChangeLocation }) {
  const { t } = useLanguage();
  if (isOffline) return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="wifi-outline" size={40} color="#9CA3AF" />
      </View>
      <Text style={styles.emptyTitle}>{t('home.noInternet')}</Text>
      <Text style={styles.emptySubtitle}>{t('home.noInternetSub')}</Text>
      <Button
        onPress={onRetry}
        icon={<Ionicons name="refresh-outline" size={16} color="#fff" />}
        style={styles.emptyBtn}
      >
        {t('common.tryAgain')}
      </Button>
    </View>
  );
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="storefront-outline" size={40} color="#1669ef" />
      </View>
      <Text style={styles.emptyTitle}>{t('home.noShops')}</Text>
      <Text style={styles.emptySubtitle}>{t('home.noShopsSub')}</Text>
      <Button
        onPress={onChangeLocation}
        icon={<Ionicons name="location-outline" size={16} color="#fff" />}
        style={styles.emptyBtn}
      >
        {t('home.changeLocation')}
      </Button>
    </View>
  );
}
