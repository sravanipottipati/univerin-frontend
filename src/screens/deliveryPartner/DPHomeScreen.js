import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, StyleSheet, TouchableOpacity, Switch, AppState, ScrollView, RefreshControl } from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoalCard, GoingHome, clockHour } from '../../components/PartnerGoal';
import PartnerTabs from '../../components/PartnerTabs';
import SosButton from '../../components/SosButton';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { DP_LOCATION_TASK } from '../../tasks/locationTask';
import { dutyAction, readDutyChoice, saveDutyChoice } from '../../tasks/duty';

import { useLanguage } from '../../i18n';
import { colors, radius, lift, sunset } from '../../theme';
import { sayOffers } from '../../utils/partnerVoice';
import { ringFor } from '../../utils/orderRing';
import { loadPartnerOrders } from '../../utils/partnerOrders';
import { shortOrderNo } from '../../utils/orderNo';

const startBackgroundTask = () => Location.startLocationUpdatesAsync(DP_LOCATION_TASK, {
  accuracy: Location.Accuracy.High,
  timeInterval: 15000, // every 15 seconds
  distanceInterval: 30, // or every 30 meters, whichever comes first
  foregroundService: {
    notificationTitle: 'Univerin — You are Online',
    notificationBody: 'Sharing your location to receive delivery orders',
  },
  showsBackgroundLocationIndicator: true,
});

// Founder, 31 Dec 2026: on some phones Android's background location fails to start
// ("SharedPreferences.getAll() on a null object"). Then we try once more, and if it still fails the
// rider goes online anyway and the location is sent while the app is open.
let watcher = null;
const sendPoint = async (loc) => {
  try {
    const token = await AsyncStorage.getItem('access_token');
    if (!token || !loc?.coords) return;
    await client.post('/dp/location/update/', { latitude: loc.coords.latitude, longitude: loc.coords.longitude, many_orders: true },
      { headers: { Authorization: `Bearer ${token}` } });
  } catch {}
};
const startLocationTask = async () => {
  try { await startBackgroundTask(); return; } catch (e) { console.warn('Background location failed, retrying:', e?.message); }
  await new Promise((r) => setTimeout(r, 1500));
  try { await startBackgroundTask(); return; } catch (e) { console.warn('Background location failed again:', e?.message); }
  if (!watcher) {
    try {
      watcher = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 30 }, sendPoint);
    } catch {}
  }
  try { sendPoint(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })); } catch {}
};
const stopWatcher = () => { try { watcher?.remove(); } catch {} watcher = null; };

export default function DPHomeScreen({ navigation }) {
  const { t, lang } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  // Today's money for the summary card (redesign, 13 Dec 2026).
  const [earn, setEarn] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadEarn = () => client.get('/dp/earnings/').then((r) => setEarn(r.data)).catch(() => {});
  // Target, level, busy time, going home and SOS (sir, 18 Dec 2026). Older servers do not have it.
  const [smart, setSmart] = useState(null);
  const [deposit, setDeposit] = useState(null);      // security deposit: pay before taking orders
  const [referral, setReferral] = useState(null);    // rider referral (28 Dec 2026)
  const [month, setMonth] = useState(null);          // monthly Silver / Gold status
  const loadSmart = () => client.get('/dp/assistant/').then((r) => setSmart(r.data)).catch(() => {});
  const loadDeposit = () => client.get('/dp/deposit/').then((r) => setDeposit(r.data)).catch(() => {});
  useFocusEffect(useCallback(() => { loadEarn(); loadSmart(); loadDeposit(); client.get('/dp/referral/').then((r) => setReferral(r.data)).catch(() => {}); client.get('/dp/month/').then((r) => setMonth(r.data)).catch(() => {}); }, []));
  const [isOnline, setIsOnline] = useState(false);
  const [toggling, setToggling] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [activeCount, setActiveCount] = useState(0);
  const [availableOrderCount, setAvailableOrderCount] = useState(0);
  // Today's online time and any peak/rain bonus running now (12 Dec 2026).
  const [today, setToday] = useState(null);
  // Counts On/Off taps, so an answer asked for before a tap can never undo it.
  const taps = useRef(0);
  const tapping = useRef(false);

  // The server knows if the partner is Online. The phone can stop the location task by
  // itself, so after a delivery the screen showed Offline (founder, 18 Dec 2026).
  const syncDuty = useCallback(async () => {
    const tapsBefore = taps.current;
    const tapped = () => tapping.current || taps.current !== tapsBefore;
    let info;
    try {
      info = (await client.get('/dp/availability/')).data?.today;
    } catch { return; } // no network: keep what the screen shows
    if (!info) return;
    setToday(info);
    try {
      const running = await TaskManager.isTaskRegisteredAsync(DP_LOCATION_TASK);
      const choice = await readDutyChoice();
      if (tapped()) return;
      const action = dutyAction({
        serverOnline: !!info.online_since, running, choice, activeDeliveries: info.active_deliveries || 0,
      });
      if (action === 'resume') {
        // Only with the permissions already given; never ask here.
        const fg = await Location.getForegroundPermissionsAsync();
        const bg = await Location.getBackgroundPermissionsAsync();
        if (tapped() || AppState.currentState !== 'active') return;
        if (fg.status !== 'granted' || bg.status !== 'granted') { setIsOnline(false); return; }
        await startLocationTask();
        // Switched Off or logged out while it was starting: stop it again.
        if (tapped() || (await readDutyChoice()) === 'off') {
          stopWatcher();
          if (await TaskManager.isTaskRegisteredAsync(DP_LOCATION_TASK)) await Location.stopLocationUpdatesAsync(DP_LOCATION_TASK);
          return;
        }
        setIsOnline(true);
      } else if (action === 'stop') {
        stopWatcher();
        await Location.stopLocationUpdatesAsync(DP_LOCATION_TASK).catch(() => {});
        setIsOnline(false);
      } else {
        setIsOnline(action === 'online');
      }
    } catch (error) {
      console.warn('Could not check the Online status:', error.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncDuty();
      const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') syncDuty(); });
      return () => subscription.remove();
    }, [syncDuty, isOnline])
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
          const { orders, stops } = await loadPartnerOrders();
          setActiveOrder(orders.find((o) => o.id === stops[0]?.order_id) || orders[0] || null);
          setActiveCount(orders.length);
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
            if (Array.isArray(res.data) && res.data.length) {
              // Ring first (loud, our own sound), then the voice says the money and distance.
              const rang = await ringFor(res.data.map((o) => o.id));
              const offers = res.data, lang = langRef.current;
              if (rang) setTimeout(() => sayOffers(offers, lang), 7000); else sayOffers(offers, lang);
            }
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
            many_orders: true,   // this app can show more than one order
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

    await startLocationTask();
    return true;
  };

  const stopLocationTracking = async () => {
    stopWatcher();
    const running = await TaskManager.isTaskRegisteredAsync(DP_LOCATION_TASK);
    if (running) {
      await Location.stopLocationUpdatesAsync(DP_LOCATION_TASK);
    }
  };

  const handleToggle = async (value) => {
    setToggling(true);
    taps.current += 1;
    tapping.current = true;
    let trackingStoppedForOffline = false;
    try {
      if (!value) await saveDutyChoice('off');
      if (value) {
        const started = await startLocationTracking();
        if (!started) {
          setToggling(false);
          return; // permission denied, don't flip the switch or call backend
        }
        await saveDutyChoice('on');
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
            many_orders: true,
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
      // No security deposit yet: open its screen instead of an error box.
      if (value && e.response?.data?.deposit_required) {
        navigation.navigate('DPDeposit');
        return;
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
      tapping.current = false;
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
            taps.current += 1;
            await saveDutyChoice('off');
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

  const mins = today?.online_minutes || 0;
  const firstName = (user?.full_name || '').split(' ')[0];
  const onRefresh = async () => { setRefreshing(true); await Promise.all([loadEarn(), loadSmart()]); setRefreshing(false); };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.logo}><Text style={styles.logoText}>{(firstName || 'U').charAt(0).toUpperCase()}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.hello} numberOfLines={1}>{t('dphome.hello', { name: firstName || t('vorder.delivery_partner') })}</Text>
          <Text style={styles.meta} numberOfLines={1}>{user?.town || t('dphome.univerin')}</Text>
        </View>
        <SosButton active={!!smart?.sos} numbers={smart?.sos_numbers} onChange={(sos) => setSmart((x) => ({ ...x, sos }))} />
        <TouchableOpacity style={styles.bell} onPress={() => navigation.navigate('DPNotifications')} accessibilityLabel={t('vhome.notifications')}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand600} colors={[colors.brand600]} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 110 + insets.bottom }}>

        {/* Online / offline */}
        <View style={[styles.duty, isOnline ? styles.dutyOn : styles.dutyOff]}>
          <View style={[styles.dot, { backgroundColor: isOnline ? colors.success700 : colors.disabled }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.dutyTitle, { color: isOnline ? colors.success700 : colors.ink }]}>{isOnline ? t('dphome.online') : t('dphome.offline')}</Text>
            <Text style={styles.dutySub}>{isOnline ? t('dphome.sharing') : t('dphome.turnOn')}</Text>
          </View>
          <Switch value={isOnline} onValueChange={handleToggle} disabled={toggling}
            trackColor={{ false: colors.lineStrong, true: colors.success700 }} thumbColor="#fff" />
        </View>

        {today?.bonuses_now?.length > 0 && (
          <View style={styles.bonus}>
            <Ionicons name={today.bonuses_now[0].kind === 'rain' ? 'rainy' : 'flash'} size={20} color={colors.warning700} />
            <Text style={styles.bonusText}>
              {today.bonuses_now.map((b) => t('dphome.bonusNow', { name: b.name, amount: Math.round(Number(b.amount)) })).join('  ·  ')}
            </Text>
          </View>
        )}

        {/* Delivery in progress */}
        {activeOrder && (
          <TouchableOpacity style={styles.active} onPress={() => navigation.navigate('DPActiveOrder', { orderId: activeOrder.id })}>
            <View style={styles.activeIcon}><Ionicons name="navigate" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>{activeCount > 1 ? t('many.inProgress', { count: activeCount }) : t('dphome.order_in_progress')}</Text>
              <Text style={styles.activeSub}>{t('dphome.order')}{shortOrderNo(activeOrder)} · {t('dphome.tap_to_resume')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.brand700} />
          </TouchableOpacity>
        )}

        {/* Today */}
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>{t('dphome.earnedToday')}</Text>
          <Text style={styles.heroValue}>₹{Math.round(Number(earn?.today_earnings || 0)).toLocaleString('en-IN')}</Text>
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{earn?.today_deliveries || 0}</Text>
              <Text style={styles.tileLabel}>{t('dphome.deliveries')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{Math.floor(mins / 60)}h {mins % 60}m</Text>
              <Text style={styles.tileLabel}>{t('dphome.onlineTime')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{earn?.rating?.average ? `${earn.rating.average}★` : '—'}</Text>
              <Text style={styles.tileLabel}>{t('dphome.rating')}</Text>
            </View>
          </View>
        </View>

        {!!smart?.target && <GoalCard data={smart} onPress={() => navigation.navigate('DPWeek')} />}

        {month?.enabled && (
          <View style={[styles.card, { gap: 6 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="medal-outline" size={22} color={month.status === 'gold' ? '#B45309' : month.status === 'silver' ? '#64748B' : '#92400E'} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.ink, flex: 1 }}>{t(`mon.${month.status}`)} · {t('mon.thisMonth', { n: month.deliveries })}</Text>
            </View>
            {month.next ? (
              <>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E5E7EB', overflow: 'hidden' }}>
                  <View style={{ height: 8, width: `${Math.min(100, (month.deliveries / month.next.at) * 100)}%`, backgroundColor: month.next.status === 'gold' ? '#D97706' : '#64748B' }} />
                </View>
                <Text style={{ fontSize: 13, color: colors.ink2 }}>{t('mon.next', { left: month.next.left, status: t(`mon.${month.next.status}`), amount: `₹${Math.round(Number(month.next.reward))}` })}</Text>
              </>
            ) : <Text style={{ fontSize: 13, color: colors.ink2 }}>{t('mon.top', { amount: `₹${Math.round(Number(month.champion))}` })}</Text>}
          </View>
        )}

        {referral?.enabled && (
          <TouchableOpacity style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' }]}
            onPress={() => navigation.navigate('DPReferral')} accessibilityRole="button">
            <Ionicons name="people-outline" size={24} color={colors.success700} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.ink }}>{referral.can_enter_code ? t('ref.haveCode') : t('ref.earnUpTo', { amount: `₹${Math.round(Number(referral.max))}` })}</Text>
              <Text style={{ fontSize: 13, color: colors.ink2 }}>{referral.can_enter_code ? t('ref.enterHint') : t('ref.perRider')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.success700} />
          </TouchableOpacity>
        )}

        {deposit?.required && !deposit.can_take_orders && (
          <TouchableOpacity style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#FCD34D', backgroundColor: '#FFFBEB' }]}
            onPress={() => navigation.navigate('DPDeposit')} accessibilityRole="button">
            <Ionicons name="shield-checkmark-outline" size={24} color={colors.warning700} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.ink }}>{t(deposit.status === 'top_up' ? 'dep.homeTopUp' : 'dep.homeTitle', { amount: `₹${Math.round(Number(deposit.due))}` })}</Text>
              <Text style={{ fontSize: 13, color: colors.ink2 }}>{t('dep.homeSub')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.warning700} />
          </TouchableOpacity>
        )}

        {/* Orders */}
        <View style={styles.card}>
          <View style={styles.waitIcon}><Ionicons name={isOnline ? 'radio-outline' : 'moon-outline'} size={26} color={isOnline ? colors.brand600 : colors.muted} /></View>
          <Text style={styles.waitTitle}>{isOnline ? t('dphome.waiting') : t('dphome.goOnline')}</Text>
          {isOnline && (
            <TouchableOpacity style={[styles.offersBtn, availableOrderCount > 0 && styles.offersBtnHot]} onPress={() => navigation.navigate('DPOrderOffer')}>
              <Ionicons name="list" size={18} color="#fff" />
              <Text style={[styles.offersText, { flexShrink: 1 }]}>{availableOrderCount > 0 ? t('dphome.incoming', { count: availableOrderCount }) : t('dphome.checkOrders')}</Text>
            </TouchableOpacity>
          )}
          {isOnline && !!smart?.busy && (
            <Text style={styles.busy}>{t('busy.best', { from: clockHour(smart.busy.best_from), to: clockHour(smart.busy.best_to) })}</Text>
          )}
        </View>

        {/* Another rider cannot finish an order: take it over with their code (24 Dec 2026). */}
        <TouchableOpacity style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]} onPress={() => navigation.navigate('DPTakeOver')} accessibilityRole="button">
          <Ionicons name="swap-horizontal" size={22} color={colors.brand700} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink }}>{t('takeover.title')}</Text>
            <Text style={{ fontSize: 13, color: colors.muted }}>{t('takeover.homeSub')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.disabled} />
        </TouchableOpacity>

        {isOnline && !!smart?.home && <GoingHome home={smart.home} onChange={(home) => setSmart((x) => ({ ...x, home }))} />}
      </ScrollView>

      <PartnerTabs navigation={navigation} active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0A2472', paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  logo: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 20, fontWeight: '800', color: colors.brand700 },
  hello: { fontSize: 17, fontWeight: '700', color: '#fff'},
  meta: { fontSize: 12, fontWeight: '500', color: '#FFD9A6', marginTop: 1 },
  bell: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },

  duty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, borderWidth: 1 },
  dutyOn: { backgroundColor: colors.success50, borderColor: '#BBF7D0' },
  dutyOff: { backgroundColor: colors.surface, borderColor: colors.line },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dutyTitle: { fontSize: 17, fontWeight: '800' },
  dutySub: { fontSize: 12, color: colors.ink2, marginTop: 2 },

  bonus: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.warning50, borderWidth: 1, borderColor: '#FED7AA' },
  bonusText: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.warning700 },

  active: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100 },
  activeIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  activeTitle: { fontSize: 15, fontWeight: '800', color: colors.brand700 },
  activeSub: { fontSize: 12, color: colors.ink2, marginTop: 2 },

  hero: { marginTop: 12, ...sunset, borderRadius: radius.lg, padding: 16 },
  heroLabel: { fontSize: 12, fontWeight: '500', color: '#FFD9A6' },
  heroValue: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', marginTop: 2 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tile: { flex: 1, backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: radius.md, padding: 10 },
  tileValue: { fontSize: 17, fontWeight: '800', color: '#fff' },
  tileLabel: { fontSize: 12, color: '#FFD9A6', marginTop: 2 },

  card: { marginTop: 12, alignItems: 'center', gap: 10, padding: 20, backgroundColor: colors.surface, borderRadius: radius.lg, ...lift },
  waitIcon: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  busy: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.success700, textAlign: 'center' },
  waitTitle: { fontSize: 14, color: colors.ink2, textAlign: 'center', paddingHorizontal: 20 },
  offersBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'stretch', height: 52, borderRadius: radius.md, backgroundColor: colors.brand600, marginTop: 4 },
  offersBtnHot: { backgroundColor: colors.success700 },
  offersText: { fontSize: 16, fontWeight: '800', color: '#fff' },
});
