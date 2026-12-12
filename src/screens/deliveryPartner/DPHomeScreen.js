import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Switch, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { DP_LOCATION_TASK } from '../../tasks/locationTask';

import { useLanguage } from '../../i18n';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
export default function DPHomeScreen({ navigation }) {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const [isOnline, setIsOnline] = useState(false);
  const [toggling, setToggling] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [availableOrderCount, setAvailableOrderCount] = useState(0);
  // Today's online time and any peak/rain bonus running now (12 Dec 2026).
  const [today, setToday] = useState(null);
  useFocusEffect(
    useCallback(() => {
      client.get('/dp/availability/').then((r) => setToday(r.data?.today || null)).catch(() => {});
    }, [isOnline])
  );

  useEffect(() => {
    (async () => {
      const running = await TaskManager.isTaskRegisteredAsync(DP_LOCATION_TASK);
      setIsOnline(running);
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const token = await AsyncStorage.getItem('access_token');
          const res = await client.get('/dp/orders/active/', {
            headers: { Authorization: `Bearer ${token}` },
          });
          setActiveOrder(res.data);
        } catch (e) {
          setActiveOrder(null);
        }
      })();
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let fetching = false;

      const checkAvailableOrders = async () => {
        if (!active || fetching || !isOnline || AppState.currentState !== 'active') return;

        fetching = true;
        try {
          const res = await client.get('/dp/orders/available/');
          if (active) {
            setAvailableOrderCount(Array.isArray(res.data) ? res.data.length : 0);
          }
        } catch (error) {
          console.warn('Could not refresh DP offers:', error.message);
        } finally {
          fetching = false;
        }
      };

      if (isOnline) checkAvailableOrders();
      else setAvailableOrderCount(0);

      const interval = setInterval(checkAvailableOrders, 10000);
      const subscription = AppState.addEventListener('change', state => {
        if (state === 'active') checkAvailableOrders();
      });

      return () => {
        active = false;
        clearInterval(interval);
        subscription.remove();
      };
    }, [isOnline])
  );

  // DP foreground GPS heartbeat: keep stationary online partners eligible.
  useFocusEffect(
    useCallback(() => {
      if (!isOnline) return undefined;

      let active = true;
      let updating = false;

      const refreshLocation = async () => {
        if (!active || updating || AppState.currentState !== 'active') return;

        updating = true;
        try {
          const permission = await Location.getForegroundPermissionsAsync();
          if (!active || permission.status !== 'granted') return;

          const cachedPosition = await Location.getLastKnownPositionAsync({
            maxAge: 60000,
            requiredAccuracy: 100,
          });

          const position = cachedPosition || await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });

          if (!active || AppState.currentState !== 'active') return;

          await client.post('/dp/location/update/', {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        } catch (error) {
          console.warn('DP foreground GPS heartbeat failed:', error.message);
        } finally {
          updating = false;
        }
      };

      refreshLocation();

      const interval = setInterval(refreshLocation, 90000);
      const subscription = AppState.addEventListener('change', state => {
        if (state === 'active') refreshLocation();
      });

      return () => {
        active = false;
        clearInterval(interval);
        subscription.remove();
      };
    }, [isOnline])
  );

  const startLocationTracking = async () => {
    const consented = await new Promise((resolve) => {
      Alert.alert(
        t('dphome.background_location_access'),
        t('dphome.univerin_collects_location_data_when'),
        [
          {
            text: t('dphome.not_now'),
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: t('dphome.continue'),
            onPress: () => resolve(true),
          },
        ],
        {
          cancelable: false,
        }
      );
    });

    if (!consented) return false;

    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      Alert.alert(t('dphome.permission_needed'), t('dphome.location_access_is_required_to'));
      return false;
    }
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      Alert.alert(
        t('dphome.background_location_needed'),
        t('dphome.please_allow_always_location_access')
      );
      return false;
    }

    await Location.startLocationUpdatesAsync(DP_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 15000, // every 15 seconds
      distanceInterval: 30, // or every 30 meters, whichever comes first
      foregroundService: {
        notificationTitle: 'Univerin — You are Online',
        notificationBody: 'Sharing your location to receive delivery orders',
      },
      showsBackgroundLocationIndicator: true,
    });
    return true;
  };

  const stopLocationTracking = async () => {
    const running = await TaskManager.isTaskRegisteredAsync(DP_LOCATION_TASK);
    if (running) {
      await Location.stopLocationUpdatesAsync(DP_LOCATION_TASK);
    }
  };

  const handleToggle = async (value) => {
    setToggling(true);
    let trackingStoppedForOffline = false;
    try {
      if (value) {
        const started = await startLocationTracking();
        if (!started) {
          setToggling(false);
          return; // permission denied, don't flip the switch or call backend
        }
      }

      const token = await AsyncStorage.getItem('access_token');

      // Send a fresh GPS position before going online.
      if (value) {
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        await client.post(
          '/dp/location/update/',
          {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }

      // Stop GPS before changing backend status to Offline.
      // Never report Offline while tracking is still running.
      if (!value) {
        await stopLocationTracking();
        trackingStoppedForOffline = true;
        setIsOnline(false);
      }

      const toggleRes = await client.post(
        '/dp/duty/toggle/',
        { is_online: value },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setIsOnline(value);
      // Offline stops new offers; a delivery in progress still has to be finished.
      if (!value && toggleRes.data?.active_deliveries) {
        Alert.alert(t('dphome.offline'), t('dphome.finishCurrent'));
      }
    } catch (e) {
      if (value) {
        try {
          await stopLocationTracking();
        } catch (stopError) {
          console.warn('Could not stop GPS tracking:', stopError.message);
        }
      }
      const serverError = e.response?.data?.error || e.response?.data?.detail;
      const statusCode = e.response?.status;
      const errorMessage = serverError
        ? String(serverError)
        : e.message || t('dphome.unknownError');

      console.warn('Delivery partner status update failed:', {
        statusCode,
        errorMessage,
      });
      if (!value && trackingStoppedForOffline) {
        Alert.alert(
          t('dphome.gps_stopped_server_update_failed'),
          t('dphome.location_tracking_has_stopped_but')
        );
      } else {
        Alert.alert(
          t('dphome.unable_to_go_online'),
          errorMessage + (statusCode ? ` (HTTP ${statusCode})` : '')
        );
      }
    } finally {
      setToggling(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(t('dphome.logout'), t('dphome.are_you_sure_you_want'), [
      { text: t('dphome.cancel'), style: 'cancel' },
      {
        text: t('dphome.logout'),
        style: 'destructive',
        onPress: async () => {
          try {
            await stopLocationTracking();
          } catch (error) {
            console.warn('Could not stop location tracking during logout:', error);
            Alert.alert(
              t('dphome.unable_to_logout'),
              t('dphome.location_tracking_could_not_be')
            );
            return;
          }

          try {
            await logout();
            navigation.reset({
              index: 0,
              routes: [{ name: 'Login' }],
            });
          } catch (error) {
            console.warn('Logout failed:', error);
            Alert.alert(t('dphome.error'), t('dphome.logout_failed_please_try_again'));
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>{t('dphome.univerin')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <TouchableOpacity onPress={() => navigation.navigate('DPNotifications')}>
            <Ionicons name="notifications-outline" size={26} color="#1669ef" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('DPProfile')}>
            <Ionicons name="person-circle-outline" size={30} color="#1669ef" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statusCard}>
        <View style={[styles.statusDot, isOnline ? styles.dotOnline : styles.dotOffline]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.statusLabel}>{isOnline ? t('dphome.online') : t('dphome.offline')}</Text>
          <Text style={styles.statusSubtext}>
            {isOnline ? t('dphome.sharing') : t('dphome.turnOn')}
          </Text>
        </View>
        <Switch
          value={isOnline}
          onValueChange={handleToggle}
          disabled={toggling}
          trackColor={{ false: '#D1D5DB', true: '#86efac' }}
          thumbColor={isOnline ? '#16a34a' : '#f4f3f4'}
        />
      </View>

      {today?.bonuses_now?.length > 0 && (
        <View style={styles.bonusBanner}>
          <Ionicons name={today.bonuses_now[0].kind === 'rain' ? 'rainy' : 'flash'} size={20} color="#92400E" />
          <Text style={styles.bonusText}>
            {today.bonuses_now.map((b) => t('dphome.bonusNow', { name: b.name, amount: Math.round(Number(b.amount)) })).join('  ·  ')}
          </Text>
        </View>
      )}
      {today && today.online_minutes > 0 && (
        <Text style={styles.onlineToday}>{t('dpavail.onlineToday', { h: Math.floor(today.online_minutes / 60), m: today.online_minutes % 60 })}</Text>
      )}

      {activeOrder && (
        <TouchableOpacity
          style={styles.resumeBanner}
          onPress={() => navigation.navigate('DPActiveOrder', { orderId: activeOrder.id })}
        >
          <Ionicons name="time-outline" size={20} color="#92400E" />
          <View style={{ flex: 1 }}>
            <Text style={styles.resumeTitle}>{t('dphome.order_in_progress')}</Text>
            <Text style={styles.resumeSubtext}>{t('dphome.order')}{activeOrder.order_number}{' '}{t('dphome.tap_to_resume')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#92400E" />
        </TouchableOpacity>
      )}

      <View style={styles.placeholderArea}>
        <Ionicons name="bicycle-outline" size={48} color="#D1D5DB" />
        <Text style={styles.placeholderText}>
          {isOnline ? t('dphome.waiting') : t('dphome.goOnline')}
        </Text>
        {isOnline && (
          <Button
            onPress={() => navigation.navigate('DPOrderOffer')}
            style={styles.checkOrdersBtn}
          >
            {availableOrderCount > 0 ? t('dphome.incoming', { count: availableOrderCount }) : t('dphome.checkOrders')}
          </Button>
        )}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20, paddingTop: 60 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  topBarTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  bonusBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FEF3C7', borderRadius: 12, padding: 12, marginHorizontal: 16, marginTop: 12, borderWidth: 1, borderColor: '#FDE68A' },
  bonusText: { flex: 1, color: '#92400E', fontWeight: '700', fontSize: 14 },
  onlineToday: { marginHorizontal: 16, marginTop: 8, fontSize: 13, color: '#4B5563' },
  statusCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: radius.lg, padding: 16,
  },
  statusDot: { width: 10, height: 10, borderRadius: radius.sm },
  dotOnline: { backgroundColor: '#16a34a' },
  dotOffline: { backgroundColor: '#9CA3AF' },
  statusLabel: { fontSize: 16, fontWeight: '700', color: '#111827' },
  statusSubtext: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  placeholderArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  placeholderText: { fontSize: 14, color: '#6B7280', textAlign: 'center', paddingHorizontal: 40 },
  logoutBtn: {
    borderWidth: 1, borderColor: '#1669ef', borderRadius: radius.md,
    paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center', marginBottom: 20,
  },
  logoutText: { color: '#1669ef', fontSize: 15, fontWeight: '700' },
  checkOrdersBtn: { marginTop: 16 },
  resumeBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFBEB', borderRadius: radius.md, padding: 14, marginTop: 12,
  },
  resumeTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  resumeSubtext: { fontSize: 12, color: '#92400E', marginTop: 2 },
});