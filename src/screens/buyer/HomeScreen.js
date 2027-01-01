import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, RefreshControl, Image,
  Dimensions, FlatList, Platform, Linking, ToastAndroid, Modal,
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text } from '../../components/AppText';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import * as Location from 'expo-location';
import { getDevicePosition, describePosition, locationPermission } from '../../utils/location';
import { useAutoLocation, distanceMetres } from '../../hooks/useAutoLocation';
import { Ionicons } from '@expo/vector-icons';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import client from '../../api/client';
import { globalStore } from '../../utils/globalStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../../i18n';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

import { ShopCardSkeleton } from '../../components/Skeleton';
import ProductDetailModal from '../../components/ProductDetailModal';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import { hs, styles } from './home/styles';
import { heroDish, DEFAULT_RADIUS, TEAL, BUSINESS_TYPES, EXPLORE, getTownCoords, isCoordInIndia } from './home/data';
import OrderAgain from './home/OrderAgain';
import YourUsual from './home/YourUsual';
import { preload } from '../../utils/shopCache';
import VegSwitch from '../../components/VegSwitch';
import DeliveryCodeCard from '../../components/DeliveryCodeCard';
import { hasVeg, useVegMode } from '../../utils/vegMode';
import HomeShopCard from './home/HomeShopCard';
import HomeEmptyState from './home/HomeEmptyState';
import useMultiRecovery from '../../hooks/useMultiRecovery';

// Shown at most once per app session (see the location check below).
let servicesAlertShown = false;

export default function HomeScreen({ navigation, route }) {
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [shops, setShops]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [category, setCategory]       = useState('all');
  const [subcategory, setSubcategory] = useState('all');
  const [menuOpen, setMenuOpen]       = useState(false);
  const [showAllShops, setShowAllShops] = useState(false);
  const [isOffline, setIsOffline]     = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [popularProducts, setPopularProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const isFetchingRef                 = useRef(false);
  const shopRequestIdRef              = useRef(0);
  const lastFetchRef                  = useRef(null);
  const lastTownRef                   = useRef(null);
  const hasCustomLocationRef          = useRef(false);
  const [locationReady, setLocationReady] = useState(false);

  const { user, setUser }                        = useAuth();
  useMultiRecovery(navigation);
  const { shop: cartShop, cartCount, cartTotal, fetchCartFromDb, carts, addToCart, removeFromCart } = useCart();
  const [wishlistCount, setWishlistCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      client.get('/vendors/wishlist/').then(res => setWishlistCount((res.data.wishlist || []).length)).catch(() => {});
      client.get('/orders/notifications/').then(res => setUnreadCount(res.data.unread || 0)).catch(() => {});
    }, [])
  );
  // Offer messages: asked once, after the first delivered order. Both answers are equal, nothing is chosen for them.
  useEffect(() => {
    const answer = (yes) => client.post('/users/offer-messages/', { yes, place: 'ask' }).catch(() => {});
    client.get('/users/offer-messages/').then((r) => {
      if (!r.data?.ask) return;
      Alert.alert(t('offmsg.askTitle'), t('offmsg.askBody'), [
        { text: t('offmsg.no'), style: 'cancel', onPress: () => answer(false) },
        { text: t('offmsg.yes'), onPress: () => answer(true) },
      ]);
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [town, setTown]                          = useState(globalStore.hasCustomLocation && globalStore.lastPickedLocation ? (globalStore.lastPickedLocation.address?.split(',').slice(0, 2).join(',') || 'Selected Location') : (user?.town || 'Nellore'));

  // Show the shops from the last visit straight away while fresh ones load.
  useEffect(() => {
    AsyncStorage.getItem('home_shops_cache').then(saved => {
      if (!saved) return;
      try {
        const cached = JSON.parse(saved);
        if (Array.isArray(cached?.shops) && cached.shops.length > 0) {
          setShops(prev => (prev.length === 0 ? cached.shops : prev));
          setLoading(false);
        }
      } catch (e) {}
    }).catch(() => {});
  }, []);

  // Load saved location on app start
  useEffect(() => {
    AsyncStorage.getItem('lastPickedLocation').then(saved => {
      if (saved) {
        try {
          const loc = JSON.parse(saved);
          const lat = Number(loc?.lat);
          const lng = Number(loc?.lng);

          if (
            loc?.lat != null &&
            loc?.lng != null &&
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 && lat <= 90 &&
            lng >= -180 && lng <= 180
          ) {
            const restoredLocation = { ...loc, lat, lng };
            const shortAddress =
              restoredLocation.address?.split(',').slice(0, 2).join(',') ||
              'Selected Location';

            if (restoredLocation.source === 'manual') {
              globalStore.lastPickedLocation = restoredLocation;
              globalStore.hasCustomLocation = true;
              hasCustomLocationRef.current = true;
              setTown(shortAddress);
            } else {
              globalStore.lastPickedLocation = null;
              globalStore.hasCustomLocation = false;
              hasCustomLocationRef.current = false;
            }
          } else {
            console.log('Saved location has invalid coordinates');
          }
        } catch (e) { console.log('Location parse error:', e); }
      }
    }).catch(e => {
      console.log('Location restore error:', e);
    }).finally(() => {
      setLocationReady(true);
    });
  }, []);

  const fetchPopularProducts = async (t) => {
    try {
      const res = await client.get(`/vendors/popular-products/?town=${t || town}`);
      setPopularProducts(Array.isArray(res.data) ? res.data.slice(0, 12) : []);
    } catch (e) { console.log('Popular:', e.message); }
  };

  const fetchShops = useCallback(async (currentTown, overrideLat=null, overrideLng=null) => {
    const requestId = ++shopRequestIdRef.current;
    const isLatest = () => requestId === shopRequestIdRef.current;
    const t = currentTown || town;

    let coords = getTownCoords(t);
    const selected = globalStore.hasCustomLocation
      ? globalStore.lastPickedLocation
      : null;

    if (overrideLat != null && overrideLng != null) {
      coords = { lat: overrideLat, lng: overrideLng };
      if (isLatest()) setLocationDenied(false);
    } else if (selected?.lat != null && selected?.lng != null) {
      coords = { lat: selected.lat, lng: selected.lng };
      if (isLatest()) setLocationDenied(false);
    } else {
      try {
        // Ask once per app session; after that use location only if allowed.
        const status = await locationPermission({ ask: true });
        if (!isLatest()) return;

        if (status !== 'granted') {
          setLocationDenied(true);
          setLoading(false);
          setRefreshing(false);
          return;
        }

        setLocationDenied(false);

        const position = await getDevicePosition();
        if (!isLatest()) return;
        if (!position) throw new Error('Location unavailable');

        const { latitude, longitude } = position;
        if (!isCoordInIndia(latitude, longitude)) {
          console.log('GPS coordinates outside supported region');
          setLocationDenied(true);
          setShops([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }

        coords = { lat: latitude, lng: longitude };

        if (!globalStore.hasCustomLocation && !globalStore.lastPickedLocation) {
          try {
            const described = await describePosition(coords.lat, coords.lng);
            if (!isLatest()) return;

            const address = described.address || t;

            if (!globalStore.hasCustomLocation) {
              globalStore.lastPickedLocation = {
                lat: coords.lat, lng: coords.lng, address,
              };
            }
          } catch (geoErr) {
            if (isLatest() && !globalStore.hasCustomLocation) {
              globalStore.lastPickedLocation = {
                lat: coords.lat, lng: coords.lng, address: t,
              };
            }
          }
        }
      } catch (e) {
        if (!isLatest()) return;
        console.log('GPS location error:', e.message);
        setLocationDenied(true);
        setShops([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
    }

    if (!isLatest()) return;

    try {
      const params = new URLSearchParams({
        town: t,
        lat: String(coords.lat),
        lng: String(coords.lng),
        radius: String(DEFAULT_RADIUS),
        lite: '1',                                      // cards only; each shop page loads its own menu (30 Dec 2026)
      });

      const res = await client.get(`/vendors/nearby/?${params.toString()}`);
      if (!isLatest()) return;

      setIsOffline(false);
      const list = Array.isArray(res.data) ? res.data
        : Array.isArray(res.data?.shops) ? res.data.shops
        : Array.isArray(res.data?.results) ? res.data.results
        : [];
      setShops(list);
      preload(list);                                   // instant app: menus ready before the tap
      AsyncStorage.setItem('home_shops_cache', JSON.stringify({ shops: list.slice(0, 30) })).catch(() => {});
    } catch (e) {
      if (!isLatest()) return;
      const offline = e.message === 'Network Error' || !e.response;
      // Instant app: with no internet keep the shops already on screen (from the last visit) instead of a blank page.
      if (!offline) setShops([]);
      setIsOffline(offline);
    } finally {
      if (isLatest()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [town]);

  useFocusEffect(
    useCallback(() => {
      if (!locationReady) return;

      // Check device location services whenever Buyer Home opens.
      (async () => {
        try {
          // Phone GPS off: remind once per app session, not on every visit.
          if (servicesAlertShown) return;
          const enabled = await Location.hasServicesEnabledAsync();

          if (!enabled) {
            servicesAlertShown = true;
            Alert.alert(
              t('home.turnOnLocation'),
              t('home.locationOffMsg'),
              [
                { text: t('dphome.not_now'), style: 'cancel' },
                {
                  text: t('home.turnOnLocation'),
                  onPress: async () => {
                    try {
                      if (Platform.OS === 'android') {
                        await Location.enableNetworkProviderAsync();
                      } else {
                        await Linking.openURL('App-Prefs:Privacy&path=LOCATION');
                      }
                    } catch (error) {
                      Alert.alert(
                        t('home.locationSettings'),
                        t('home.locationSettingsMsg'),
                        [
                          { text: 'OK' },
                          {
                            text: t('home.selectManually'),
                            onPress: () => navigation.navigate('TownSelection'),
                          },
                        ]
                      );
                    }
                  },
                },
              ]
            );
          }
        } catch (error) {
          console.log('Location services check:', error.message);
        }
      })();

      fetchCartFromDb();

      if (globalStore.homeLocation) {
        const loc = globalStore.homeLocation;
        globalStore.homeLocation = null;
        const shortAddress = loc.address?.split(',').slice(0, 2).join(',') || 'Selected Location';
        const isManual = loc.source === 'manual';
        hasCustomLocationRef.current = isManual;
        globalStore.hasCustomLocation = isManual;
        setLocationDenied(false);
        // Save persistently so Checkout can use it as a fallback address
        const savedLocation = {
          lat: loc.lat,
          lng: loc.lng,
          address: loc.address,
          source: loc.source,
        };
        globalStore.lastPickedLocation = savedLocation;
        AsyncStorage.setItem(
          'lastPickedLocation',
          JSON.stringify(savedLocation)
        );
        setTown(shortAddress);
        setLoading(true);
        lastTownRef.current = `${loc.lat},${loc.lng}`;
        lastFetchRef.current = Date.now();
        fetchShops(shortAddress, loc.lat, loc.lng);
        fetchPopularProducts(shortAddress);
        return;
      }

      if (globalStore.hasCustomLocation && globalStore.lastPickedLocation) {
        hasCustomLocationRef.current = true;

        const loc = globalStore.lastPickedLocation;
        const shortAddress =
          loc.address?.split(',').slice(0, 2).join(',') || 'Selected Location';

        const locationKey = `${loc.lat},${loc.lng}`;
        const now = Date.now();
        const locationChanged = lastTownRef.current !== locationKey;
        const cacheExpired =
          !lastFetchRef.current ||
          now - lastFetchRef.current > 5 * 60 * 1000;

        if (locationChanged || cacheExpired || shops.length === 0) {
          setTown(shortAddress);
          setLoading(true);

          lastTownRef.current = locationKey;
          lastFetchRef.current = now;

          fetchShops(shortAddress, loc.lat, loc.lng);
          fetchPopularProducts(shortAddress);
        }
        return;
      }

      const currentTown = user?.town || 'Nellore';
      if (currentTown !== town) setTown(currentTown);

      const now = Date.now();
      const townChanged = lastTownRef.current !== currentTown;
      const cacheExpired = !lastFetchRef.current || (now - lastFetchRef.current) > 5 * 60 * 1000;

      if (townChanged || cacheExpired || shops.length === 0) {
        if (shops.length === 0) setLoading(true);
        lastTownRef.current = currentTown;
        lastFetchRef.current = now;
        fetchShops(currentTown);
        fetchPopularProducts(currentTown);
      }
    }, [user?.town, locationReady])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    recheckLocation();

    const savedLocation = globalStore.hasCustomLocation
      ? globalStore.lastPickedLocation
      : null;

    if (savedLocation?.lat != null && savedLocation?.lng != null) {
      fetchShops(town, savedLocation.lat, savedLocation.lng);
    } else {
      fetchShops(town);
    }
  };

  // Live location, like delivery apps: on open, when the buyer comes back
  // to the app, and every minute while Home is open. Shops reload only
  // when the buyer has moved more than 300 m.
  const applyLiveLocation = useCallback((live) => {
    const manual = globalStore.hasCustomLocation ? globalStore.lastPickedLocation : null;
    // A location the buyer picked by hand stays while they are near it.
    if (manual && distanceMetres(manual, live) < 1000) return;

    // Keep the buyer's town right by itself: a village inside a town's area is that town.
    if (user && live.area && live.area !== user.town) {
      client.patch('/users/profile/', { town: live.area }).then((r) => {
        const updated = { ...user, town: r.data?.user?.town || live.area };
        setUser(updated);
        AsyncStorage.setItem('user', JSON.stringify(updated)).catch(() => {});
      }).catch(() => {});
    }

    const shortAddress =
      (live.address || '').split(',').slice(0, 2).join(',') ||
      live.town ||
      'Current location';
    const saved = {
      lat: live.lat,
      lng: live.lng,
      address: live.address || shortAddress,
      source: 'gps',
    };
    hasCustomLocationRef.current = false;
    globalStore.hasCustomLocation = false;
    globalStore.lastPickedLocation = saved;
    AsyncStorage.setItem('lastPickedLocation', JSON.stringify(saved)).catch(() => {});
    setLocationDenied(false);
    setTown(shortAddress);
    lastTownRef.current = `${live.lat},${live.lng}`;
    lastFetchRef.current = Date.now();
    fetchShops(shortAddress, live.lat, live.lng);
    fetchPopularProducts(live.town || user?.town);
    if (manual && Platform.OS === 'android') {
      ToastAndroid.show(t('home.locationUpdated'), ToastAndroid.SHORT);
    }
  }, [fetchShops, user]);

  const { recheck: recheckLocation } = useAutoLocation({
    enabled: locationReady && isFocused,
    onMove: applyLiveLocation,
  });

  // When category changes reset subcategory
  const handleCategorySelect = (cat) => {
    setCategory(prev => (prev === cat ? 'all' : cat));
    setSubcategory('all');
    setShowAllShops(false);
  };

  const vegMode = useVegMode();
  // Veg mode hides shops with no veg food; closed shops go after the open ones (founder, 25 Dec 2026).
  const filteredShops = shops.filter(shop =>
    // A shop's extra categories count too (founder, 1 Jan 2027: Thanush Cafe is also a restaurant).
    (category === 'all' || shop.category === category || (shop.categories || []).includes(category)) && (!vegMode || hasVeg(shop))
  ).sort((a, b) => (a.is_open === false ? 1 : 0) - (b.is_open === false ? 1 : 0));

  
  

  

  const openShop = (shop) => navigation.navigate('ShopDetail', {
    vendorId: shop.id, shopName: shop.shop_name, distance: shop.distance,
  });

  

  // Founder, 1 Jan 2027: every shop near the buyer shows, not only the first 5 (closed ones were hidden below).
  const visibleShops = showAllShops ? filteredShops : filteredShops.slice(0, 30);
  const isAdminUser = !!(user && (user.user_type === 'admin' || user.is_staff || user.is_admin));
  const activeType = BUSINESS_TYPES.find(t => t.id === category);

  return (
    <View style={styles.container}>

      {isOffline && (
        <View style={styles.offlineBanner}>
          <Ionicons name="wifi-outline" size={14} color="#fff" />
          <Text style={styles.offlineBannerText}>{t('home.offline')}</Text>
        </View>
      )}

      <View style={[styles.header, { alignItems: 'center' }]}>
        <TouchableOpacity style={[styles.locationRow, { flex: 1 }]} onPress={() => navigation.navigate('MapPicker', { isHomeScreen: true, onLocationSelected: null })}>
          <Ionicons name="location-sharp" size={20} color="#FFB648" />
          <Text style={[styles.locationText, { flexShrink: 1 }]} numberOfLines={1}>{town}</Text>
          <Ionicons name="chevron-down" size={16} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Wishlist')}>
            <Ionicons name="heart-outline" size={21} color="#fff" />
            {wishlistCount > 0 && <View style={styles.wishlistDot} />}
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={21} color="#fff" />
            {unreadCount > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.tabBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.searchWrap, { flexDirection: 'row', alignItems: 'center' }]}>
      <TouchableOpacity style={[styles.searchBar, { flex: 1, marginRight: 8 }]} onPress={() => navigation.navigate('Search')} activeOpacity={0.8}>
        <Ionicons name="search-outline" size={18} color="#42506F" />
        <Text style={styles.searchPlaceholder} numberOfLines={1}>{t('home.search')}</Text>
      </TouchableOpacity>
      <VegSwitch style={{ marginRight: 16, marginTop: 4, marginBottom: 12 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={TEAL} colors={[TEAL]} />}
      >
        {/* ── Welcome: a dish for this time of day ── */}
        <View style={hs.hero}>
          <Text style={hs.heroText} numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>{t('home.hero')}</Text>
          <Image source={heroDish()} style={hs.heroImg} resizeMode="contain" />
        </View>

        {/* ── Business types (sir's design) ── */}
        <View style={hs.typesRow}>
          {BUSINESS_TYPES.map(bt => {
            const on = category === bt.id;
            return (
              <TouchableOpacity key={bt.id} activeOpacity={0.85} onPress={() => handleCategorySelect(bt.id)}
                style={[hs.typeCard, { backgroundColor: bt.bg }, on && hs.typeCardOn]}>
                {bt.img ? <Image source={bt.img} style={hs.typeImg} resizeMode="contain" /> : <Text style={hs.typeEmoji}>{bt.emoji}</Text>}
                <Text style={hs.typeLabel} numberOfLines={1} adjustsFontSizeToFit>{t(`home.type.${bt.id}`)}</Text>
                <Text style={hs.typeSub} numberOfLines={3}>{t(`home.type.${bt.id}.sub`)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Order again (nothing for a new buyer) ── */}
        <DeliveryCodeCard navigation={navigation} t={t} />
        {!activeType && <YourUsual shops={shops} navigation={navigation} />}
        {!activeType && <OrderAgain shops={shops} navigation={navigation} />}

        {/* ── Explore by Category ── */}
        <View style={hs.sectionHead}>
          <Text style={hs.sectionTitle}>{t('home.explore')}</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Search')} style={hs.viewAll}>
            <Text style={hs.viewAllText}>{t('home.viewAll')}</Text>
            <Ionicons name="arrow-forward" size={15} color={TEAL} />
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
          {EXPLORE.map(e => (
            <TouchableOpacity key={e.label} style={hs.exploreItem} onPress={() => navigation.navigate('Search', { query: e.q })}>
              <View style={[hs.exploreCircle, { backgroundColor: e.bg }]}>{e.img ? <Image source={e.img} style={hs.exploreImg} resizeMode="contain" /> : <Text style={{ fontSize: 30 }}>{e.emoji}</Text>}</View>
              <Text style={hs.exploreLabel} numberOfLines={1}>{t(e.label)}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={hs.exploreItem} onPress={() => navigation.navigate('Search')}>
            <View style={[hs.exploreCircle, { backgroundColor: '#EAF1FE' }]}><Ionicons name="grid-outline" size={28} color={TEAL} /></View>
            <Text style={hs.exploreLabel} numberOfLines={2}>{t('home.explore.all')}</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* ── Shops ── */}
        <View style={hs.sectionHead}>
          <Text style={hs.sectionTitle}>{activeType ? t('home.typeNearYou', { type: t(`home.type.${activeType.id}`) }) : t('home.popular')}</Text>
          {filteredShops.length > 30 && (
            <TouchableOpacity onPress={() => setShowAllShops(v => !v)} style={hs.viewAll}>
              <Text style={hs.viewAllText}>{showAllShops ? t('home.showLess') : t('home.viewAllCount', { count: filteredShops.length })}</Text>
              {!showAllShops && <Ionicons name="arrow-forward" size={15} color={TEAL} />}
            </TouchableOpacity>
          )}
        </View>
        {activeType && (
          <TouchableOpacity onPress={() => handleCategorySelect(activeType.id)} style={hs.filterChip}>
            <Text style={hs.filterChipText}>{t('home.showingOnly', { type: t(`home.type.${activeType.id}`) })}</Text>
            <Ionicons name="close" size={14} color="#1257C7" />
          </TouchableOpacity>
        )}

        {locationDenied ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="location-outline" size={40} color="#1669ef" />
            </View>
            <Text style={styles.emptyTitle}>{t('home.turnOnLocation')}</Text>
            <Text style={styles.emptySubtitle}>{t('home.turnOnLocationSub')}</Text>
            <Button
              onPress={() => navigation.navigate('MapPicker', { isHomeScreen: true, onLocationSelected: null })}
              icon={<Ionicons name="map-outline" size={16} color="#fff" />}
              style={styles.emptyBtn}
            >
              {t('home.pickOnMap')}
            </Button>
          </View>
        ) : loading ? (
          <>{[1,2,3].map(i => <ShopCardSkeleton key={i} />)}</>
        ) : filteredShops.length === 0 ? (
          <HomeEmptyState isOffline={isOffline} onRetry={onRefresh} onChangeLocation={() => navigation.navigate('TownSelection')} />
        ) : (
          visibleShops.map(shop => <HomeShopCard key={shop.id} shop={shop} onPress={openShop} />)
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <ProductDetailModal product={selectedProduct} visible={showProductModal} onClose={() => setShowProductModal(false)} navigation={navigation} />

    </View>
  );
}

