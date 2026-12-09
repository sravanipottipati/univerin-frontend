import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, RefreshControl, Image,
  Dimensions, FlatList, Alert, Platform, Linking, ToastAndroid, Modal,
} from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import * as Location from 'expo-location';
import { getDevicePosition, describePosition } from '../../utils/location';
import { useAutoLocation, distanceMetres } from '../../hooks/useAutoLocation';
import { Ionicons } from '@expo/vector-icons';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import client from '../../api/client';
import { globalStore } from '../../utils/globalStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../../i18n';
import { foodName } from '../../i18n/foodNames';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
const DEFAULT_PRODUCT_IMG = require('../../../assets/default_product.png');
import { ShopCardSkeleton } from '../../components/Skeleton';
import ProductDetailModal from '../../components/ProductDetailModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DEFAULT_RADIUS = 20;
const TEAL       = '#1669ef';
const TEAL_LIGHT = '#eff6ff';
const GRAY       = '#9CA3AF';
const DARK       = '#111827';

// Home page (Dec 2026, sir's design): the four food business types.
const BUSINESS_TYPES = [
  { id: 'restaurant', label: 'Restaurants', sub: 'Meals, Biryani, Curries & More',   emoji: '🍛', bg: '#FFF1E6' },
  { id: 'bakery',     label: 'Bakeries',    sub: 'Cakes, Breads, Puffs & More',      emoji: '🍰', bg: '#FDECF2' },
  { id: 'cafe',       label: 'Cafes',       sub: 'Coffee, Snacks, Burgers & More',   emoji: '☕', bg: '#EEEBFB' },
  { id: 'juice_shop', label: 'Juice Shops', sub: 'Fresh Juices, Milkshakes & More',  emoji: '🥤', bg: '#EAF7E6' },
];
// "Explore by Category": each opens search for that kind of food.
const EXPLORE = [
  { label: 'home.explore.biryani', q: 'Biryani',   emoji: '🍗', bg: '#FFF1E6' },
  { label: 'home.explore.meals', q: 'Meals',     emoji: '🍱', bg: '#FFF1E6' },
  { label: 'home.explore.fastFood', q: 'Fast Food', emoji: '🍔', bg: '#FFF7E0' },
  { label: 'home.explore.cakes', q: 'Cakes',     emoji: '🎂', bg: '#FDECF2' },
  { label: 'home.explore.coffee', q: 'Coffee',    emoji: '☕', bg: '#EEEBFB' },
  { label: 'home.explore.juices', q: 'Juice',     emoji: '🧃', bg: '#EAF7E6' },
];
const CATEGORIES = [
  { id: 'all', label: 'All', icon: 'grid', color: '#1669ef', bg: '#eff6ff' },
  { id: 'restaurant',  label: 'Restaurant',   icon: 'restaurant',  color: '#dc2626', bg: '#FEF2F2' },
  { id: 'bakery',      label: 'Bakery',       icon: 'cafe',        color: '#d97706', bg: '#FFFBEB' },
  { id: 'cafe',        label: 'Cafe',         icon: 'cafe-outline', color: '#92400E', bg: '#FFFBEB' },
  { id: 'juice_shop',  label: 'Juice Shop',   icon: 'beer-outline', color: '#15803D', bg: '#F0FDF4' },
  { id: 'supermarket', label: 'Supermarket',  icon: 'storefront',  color: '#7c3aed', bg: '#F5F3FF' },
  { id: 'veg_fruits',  label: 'Veg & Fruits', icon: 'leaf',        color: '#16a34a', bg: '#F0FDF4' },
];
const TYPE_EMOJI = { restaurant: '🍛', bakery: '🍰', cafe: '☕', juice_shop: '🥤', supermarket: '🛒', veg_fruits: '🥦' };
const MENU_ITEMS = [
  { label: 'menu.myOrders', icon: 'receipt-outline',        route: 'MyOrders' },
  { label: 'menu.wishlist', icon: 'heart-outline',          route: 'Wishlist' },
  { label: 'menu.addresses', icon: 'location-outline',       route: 'Address' },
  { label: 'menu.notifications', icon: 'notifications-outline',  route: 'Notifications' },
  { label: 'menu.help', icon: 'help-circle-outline',    route: 'HelpSupport' },
  { label: 'menu.terms', icon: 'document-text-outline',  route: 'TermsAndConditions' },
  { label: 'menu.privacy', icon: 'shield-checkmark-outline', route: 'PrivacyPolicy' },
  { label: 'menu.profile', icon: 'person-outline',         route: 'Profile' },
];

// Up to three tags for a shop card: its cuisines, then its menu sections.
const shopTags = (shop) => {
  const tags = [];
  const add = (t) => { if (t && !tags.includes(t) && tags.length < 3) tags.push(t); };
  for (const p of shop.products || []) if (p.cuisine) add(p.cuisine);
  for (const p of shop.products || []) if (p.category && !/^[a-z_]+$/.test(p.category)) add(p.category);
  if (!tags.length) add(CATEGORIES.find(c => c.id === shop.category)?.label || shop.category);
  return tags;
};

// ── Subcategories shown below main categories ─────────────────────────────────
const SUBCATEGORIES = {
  vegetables: [
    { id: 'all',           label: 'All Items',    emoji: '🥦' },
    { id: 'fresh_leafies', label: 'Fresh Leafies',emoji: '🥬' },
    { id: 'fresh_veggies', label: 'Fresh Veggies',emoji: '🥕' },
  ],

  supermarket: [
    { id: 'all',            label: 'All Items',           emoji: '🛒' },
    { id: 'staples',        label: 'Staples',             emoji: '🌾' },
    { id: 'dal_pulses',     label: 'Dal & Pulses',        emoji: '🫘' },
    { id: 'oils',           label: 'Oils & Ghee',         emoji: '🫙' },
    { id: 'spices',         label: 'Spices',              emoji: '🌶' },
    { id: 'masala_powders', label: 'Masala & Powders',    emoji: '🌶' },
    { id: 'dry_fruits',     label: 'Dry Fruits & Nuts',   emoji: '🥜' },
    { id: 'snacks',         label: 'Snacks',              emoji: '🍿' },
    { id: 'beverages',      label: 'Beverages',           emoji: '🧃' },
    { id: 'dairy_eggs',     label: 'Dairy & Eggs',        emoji: '🥛' },
    { id: 'cleaning',       label: 'Cleaning',            emoji: '🧹' },
    { id: 'personal_care',  label: 'Personal Care',       emoji: '🧴' },
  ],
  restaurant: [
    { id: 'all',              label: 'All Items',       emoji: '🍽' },
    { id: 'breakfast',        label: 'Breakfast',       emoji: '🍳' },
    { id: 'lunch',            label: 'Lunch',           emoji: '🍛' },
    { id: 'dinner',           label: 'Dinner',          emoji: '🌙' },
    { id: 'vegetarian',       label: 'Veg',             emoji: '🥗' },
    { id: 'non_vegetarian',   label: 'Non-Veg',         emoji: '🍗' },
    { id: 'tiffins_snacks',   label: 'Tiffins',         emoji: '🥙' },
    { id: 'desserts_sweets',  label: 'Desserts',        emoji: '🍮' },
  ],
  bakery: [
    { id: 'all',              label: 'All Items',       emoji: '🎂' },
    { id: 'cakes',            label: 'Cakes',           emoji: '🎂' },
    { id: 'breads',           label: 'Breads',          emoji: '🍞' },
    { id: 'biscuits_cookies', label: 'Biscuits',        emoji: '🍪' },
    { id: 'puffs',            label: 'Puffs',           emoji: '🥐' },
    { id: 'sweets_mithais',   label: 'Sweets',          emoji: '🍬' },
    { id: 'pastries',         label: 'Pastries',        emoji: '🧁' },
  ],
  fast_food: [
    { id: 'all',         label: 'All Items',         emoji: '🍔' },
    { id: 'burgers',     label: 'Burgers',           emoji: '🍔' },
    { id: 'wine-outline',       label: 'Pizza',             emoji: '🍕' },
    { id: 'wraps_rolls', label: 'Wraps & Rolls',     emoji: '🌯' },
    { id: 'fries_sides', label: 'Fries & Sides',     emoji: '🍟' },
    { id: 'fried_chicken',label: 'Fried Chicken',   emoji: '🍗' },
    { id: 'combos',      label: 'Combos',            emoji: '🍱' },
  ],
  chinese: [
    { id: 'all',          label: 'All Items',         emoji: '🥡' },
    { id: 'chinese_rice', label: 'Rice',              emoji: '🍚' },
    { id: 'noodles',      label: 'Noodles',           emoji: '🍜' },
    { id: 'manchurian',   label: 'Manchurian',        emoji: '🥢' },
    { id: 'momos',        label: 'Momos',             emoji: '🥟' },
    { id: 'soups',        label: 'Soups',             emoji: '🍲' },
    { id: 'chilli_dishes',label: 'Chilli Dishes',    emoji: '🌶' },
  ],
  ice_cream: [
    { id: 'all',         label: 'All Items',          emoji: '🍦' },
    { id: 'scoops',      label: 'Scoops',             emoji: '🍨' },
    { id: 'shakes',      label: 'Shakes',             emoji: '🥤' },
    { id: 'sundaes',     label: 'Sundaes',            emoji: '🍧' },
    { id: 'kulfi',       label: 'Kulfi & Indian',     emoji: '🍡' },
    { id: 'waffles',     label: 'Waffles',            emoji: '🧇' },
    { id: 'bulk_packs',  label: 'Party Packs',        emoji: '📦' },
  ],
};

const SHOP_COLORS = ['#4CAF50', '#FF7043', '#FFA726', '#42A5F5', '#AB47BC', '#26A69A'];

const OFFERS = [
  { id: '1', tag: 'SUMMER SPECIAL',  title: 'Ice Cream',     title2: 'Every Day!',     subtitle: 'Summer Holidays = Ice Cream Delivered Daily',        icon: 'snow-outline',             bg: '#0284c7' },
  { id: '2', tag: 'BEAT THE HEAT',   title: 'Cold Drinks',   title2: 'Delivered Fast', subtitle: 'Fresh Juices & Cold Drinks from Local Shops',         icon: 'water-outline',            bg: '#0369a1' },
  { id: '3', tag: 'FARM FRESH',      title: 'Straight From', title2: 'Local Farms',    subtitle: 'Fresh Vegetables and Fruits Every Single Day',        icon: 'leaf-outline',             bg: '#14532d' },
  { id: '4', tag: 'TOO HOT TO COOK', title: 'Order Food',    title2: 'Stay Cool',      subtitle: 'Fresh Meals from Local Restaurants in Minutes',       icon: 'restaurant-outline',       bg: '#7c2d12' },
  { id: '5', tag: 'SUMMER STOCK UP', title: 'Groceries',     title2: 'Delivered Now',  subtitle: 'No More Market Trips in the Heat — Order Online',     icon: 'cart-outline',             bg: '#1254c4' },
  { id: '6', tag: 'DAILY FRESH',     title: 'Milk & Dairy',  title2: 'Every Morning',  subtitle: 'Fresh Milk, Curd & Paneer Delivered to Your Door',    icon: 'wine-outline',             bg: '#16a34a' },
  { id: '7', tag: 'SUPPORT LOCAL',   title: 'Every Order',   title2: 'Helps a Family', subtitle: 'Your Purchase Directly Supports Local Vendors',       icon: 'heart-outline',            bg: '#581c87' },
];

const TOWN_COORDS = {
  'nellore':   { lat: 14.4426, lng: 79.9865 },
  'warangal':  { lat: 17.9784, lng: 79.5941 },
  'hyderabad': { lat: 17.3850, lng: 78.4867 },
  'vizag':     { lat: 17.6868, lng: 83.2185 },
  'tirupati':  { lat: 13.6288, lng: 79.4192 },
  'guntur':    { lat: 16.3067, lng: 80.4365 },
  'kadapa':    { lat: 14.4674, lng: 78.8241 },
  'default':   { lat: 14.4426, lng: 79.9865 },
};

const getTownCoords = (townName) => {
  const key = (townName || '').toLowerCase();
  return TOWN_COORDS[key] || TOWN_COORDS['default'];
};

const isCoordInIndia = (lat, lng) =>
  lat >= 6.0 && lat <= 37.0 && lng >= 68.0 && lng <= 97.0;

export default function HomeScreen({ navigation, route }) {
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [shops, setShops]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [category, setCategory]       = useState('all');
  const [subcategory, setSubcategory] = useState('all');
  const [bannerIndex, setBannerIndex] = useState(0);
  const [menuOpen, setMenuOpen]       = useState(false);
  const [showAllShops, setShowAllShops] = useState(false);
  const [isOffline, setIsOffline]     = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [popularProducts, setPopularProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const bannerRef                     = useRef(null);
  const isFetchingRef                 = useRef(false);
  const shopRequestIdRef              = useRef(0);
  const lastFetchRef                  = useRef(null);
  const lastTownRef                   = useRef(null);
  const hasCustomLocationRef          = useRef(false);
  const [locationReady, setLocationReady] = useState(false);

  const { user }                                 = useAuth();
  const { shop: cartShop, cartCount, cartTotal, fetchCartFromDb, carts, addToCart, removeFromCart } = useCart();
  const [wishlistCount, setWishlistCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      client.get('/vendors/wishlist/').then(res => setWishlistCount((res.data.wishlist || []).length)).catch(() => {});
      client.get('/orders/notifications/').then(res => setUnreadCount(res.data.unread || 0)).catch(() => {});
    }, [])
  );
  const [town, setTown]                          = useState(globalStore.hasCustomLocation && globalStore.lastPickedLocation ? (globalStore.lastPickedLocation.address?.split(',').slice(0, 2).join(',') || 'Selected Location') : (user?.town || 'Nellore'));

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

  useEffect(() => {
    const timer = setInterval(() => {
      setBannerIndex(prev => {
        const next = (prev + 1) % OFFERS.length;
        bannerRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 3000);
    return () => clearInterval(timer);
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
        const { status } = await Location.requestForegroundPermissionsAsync();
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
      });

      const res = await client.get(`/vendors/nearby/?${params.toString()}`);
      if (!isLatest()) return;

      setIsOffline(false);
      if (Array.isArray(res.data)) setShops(res.data);
      else if (Array.isArray(res.data?.shops)) setShops(res.data.shops);
      else if (Array.isArray(res.data?.results)) setShops(res.data.results);
      else setShops([]);
    } catch (e) {
      if (!isLatest()) return;
      setShops([]);
      setIsOffline(e.message === 'Network Error' || !e.response);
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
          const enabled = await Location.hasServicesEnabledAsync();

          if (!enabled) {
            Alert.alert(
              'Turn On Location',
              'Please enable your phone location services to find nearby shops accurately.',
              [
                { text: 'Not Now', style: 'cancel' },
                {
                  text: 'Turn On Location',
                  onPress: async () => {
                    try {
                      if (Platform.OS === 'android') {
                        await Location.enableNetworkProviderAsync();
                      } else {
                        await Linking.openURL('App-Prefs:Privacy&path=LOCATION');
                      }
                    } catch (error) {
                      Alert.alert(
                        'Location Settings',
                        'Please turn on Location Services in your phone settings.',
                        [
                          { text: 'OK' },
                          {
                            text: 'Select Manually',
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
      ToastAndroid.show('Location updated to your current area', ToastAndroid.SHORT);
    }
  }, [fetchShops, user?.town]);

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

  const filteredShops = shops.filter(shop =>
    category === 'all' || shop.category === category
  );

  const getShopColor = (index) => SHOP_COLORS[index % SHOP_COLORS.length];
  const activeCatColor = CATEGORIES.find(c => c.id === category)?.color || TEAL;

  const EmptyState = () => {
    if (isOffline) return (
      <View style={styles.emptyState}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="wifi-outline" size={40} color="#9CA3AF" />
        </View>
        <Text style={styles.emptyTitle}>{t('home.noInternet')}</Text>
        <Text style={styles.emptySubtitle}>{t('home.noInternetSub')}</Text>
        <TouchableOpacity style={styles.emptyBtn} onPress={onRefresh}>
          <Ionicons name="refresh-outline" size={16} color="#fff" />
          <Text style={styles.emptyBtnText}>{t('common.tryAgain')}</Text>
        </TouchableOpacity>
      </View>
    );
    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="storefront-outline" size={40} color="#1669ef" />
        </View>
        <Text style={styles.emptyTitle}>{t('home.noShops')}</Text>
        <Text style={styles.emptySubtitle}>{t('home.noShopsSub')}</Text>
        <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('TownSelection')}>
          <Ionicons name="location-outline" size={16} color="#fff" />
          <Text style={styles.emptyBtnText}>{t('home.changeLocation')}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const openShop = (shop) => navigation.navigate('ShopDetail', {
    vendorId: shop.id, shopName: shop.shop_name, distance: shop.distance,
  });

  const ShopCard = ({ shop }) => {
    const mins = parseInt(shop.estimated_delivery_time, 10) || 30;
    const tags = shopTags(shop);
    return (
      <TouchableOpacity style={hs.shopCard} activeOpacity={0.9} onPress={() => openShop(shop)}>
        <View style={hs.shopImgBox}>
          {shop.banner_image
            ? <Image source={{ uri: shop.banner_image }} style={hs.shopImg} resizeMode="cover" />
            : <Text style={{ fontSize: 46 }}>{TYPE_EMOJI[shop.category] || '🏪'}</Text>}
        </View>
        <View style={hs.shopBody}>
          <Text style={hs.shopName} numberOfLines={2}>{shop.shop_name}</Text>
          <Text style={hs.shopTags} numberOfLines={1}>{tags.map(x => foodName(x, lang)).join('  •  ')}</Text>
          <View style={hs.metaRow}>
            <Ionicons name="star" size={13} color="#F59E0B" />
            <Text style={hs.metaText}>
              {shop.rating > 0 ? parseFloat(shop.rating).toFixed(1) : t('home.new')}
              {shop.total_reviews > 0 ? ` (${shop.total_reviews})` : ''}
            </Text>
            <Text style={hs.metaSep}>|</Text>
            <Ionicons name="time-outline" size={13} color="#4B5563" />
            <Text style={hs.metaText}>{mins}–{mins + 10} {t('common.mins')}</Text>
          </View>
          <View style={hs.metaRow}>
            <View style={[hs.openPill, !shop.is_open && hs.closedPill]}>
              <Text style={[hs.openText, !shop.is_open && { color: '#B91C1C' }]}>{shop.is_open ? t('home.openNow') : t('home.closed')}</Text>
            </View>
            <Text style={hs.distance}>{(shop.distance === 0 || shop.distance == null) ? '0.1' : shop.distance} {t('common.km')}</Text>
          </View>
          <View style={hs.orderBtn}>
            <Text style={hs.orderBtnText}>{t('home.orderNow')}</Text>
            <Ionicons name="arrow-forward" size={15} color="#fff" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const visibleShops = showAllShops ? filteredShops : filteredShops.slice(0, 5);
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
        <TouchableOpacity onPress={() => setMenuOpen(true)} style={hs.menuBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="menu" size={26} color={DARK} />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.locationRow, { flex: 1 }]} onPress={() => navigation.navigate('MapPicker', { isHomeScreen: true, onLocationSelected: null })}>
          <Ionicons name="location-sharp" size={18} color={TEAL} />
          <Text style={[styles.locationText, { flexShrink: 1 }]} numberOfLines={1}>{town}</Text>
          <Ionicons name="chevron-down" size={16} color="#4B5563" />
        </TouchableOpacity>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Wishlist')}>
            <Ionicons name="heart-outline" size={20} color="#374151" />
            {wishlistCount > 0 && <View style={styles.wishlistDot} />}
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={20} color="#374151" />
            {unreadCount > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.tabBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={styles.searchBar} onPress={() => navigation.navigate('Search')} activeOpacity={0.8}>
        <Ionicons name="search-outline" size={18} color="#4B5563" />
        <Text style={styles.searchPlaceholder}>{t('home.search')}</Text>
      </TouchableOpacity>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={TEAL} colors={[TEAL]} />}
      >
        {/* ── Business types (sir's design) ── */}
        <View style={hs.typesRow}>
          {BUSINESS_TYPES.map(bt => {
            const on = category === bt.id;
            return (
              <TouchableOpacity key={bt.id} activeOpacity={0.85} onPress={() => handleCategorySelect(bt.id)}
                style={[hs.typeCard, { backgroundColor: bt.bg }, on && hs.typeCardOn]}>
                <Text style={hs.typeEmoji}>{bt.emoji}</Text>
                <Text style={hs.typeLabel} numberOfLines={1} adjustsFontSizeToFit>{t(`home.type.${bt.id}`)}</Text>
                <Text style={hs.typeSub} numberOfLines={3}>{t(`home.type.${bt.id}.sub`)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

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
              <View style={[hs.exploreCircle, { backgroundColor: e.bg }]}><Text style={{ fontSize: 30 }}>{e.emoji}</Text></View>
              <Text style={hs.exploreLabel} numberOfLines={1}>{t(e.label)}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={hs.exploreItem} onPress={() => navigation.navigate('Search')}>
            <View style={[hs.exploreCircle, { backgroundColor: '#EFF6FF' }]}><Ionicons name="grid-outline" size={28} color={TEAL} /></View>
            <Text style={hs.exploreLabel} numberOfLines={2}>{t('home.explore.all')}</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* ── Shops ── */}
        <View style={hs.sectionHead}>
          <Text style={hs.sectionTitle}>{activeType ? t('home.typeNearYou', { type: t(`home.type.${activeType.id}`) }) : t('home.popular')}</Text>
          {filteredShops.length > 5 && (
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
            <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('MapPicker', { isHomeScreen: true, onLocationSelected: null })}>
              <Ionicons name="map-outline" size={16} color="#fff" />
              <Text style={styles.emptyBtnText}>{t('home.pickOnMap')}</Text>
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <>{[1,2,3].map(i => <ShopCardSkeleton key={i} />)}</>
        ) : filteredShops.length === 0 ? (
          <EmptyState />
        ) : (
          visibleShops.map(shop => <ShopCard key={shop.id} shop={shop} />)
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <ProductDetailModal product={selectedProduct} visible={showProductModal} onClose={() => setShowProductModal(false)} navigation={navigation} />

      {/* ── ☰ Menu ── */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={hs.menuBg}>
          <View style={hs.menu}>
            <View style={hs.menuHead}>
              <View style={hs.menuAvatar}><Ionicons name="person" size={22} color={TEAL} /></View>
              <View style={{ flex: 1 }}>
                <Text style={hs.menuName} numberOfLines={1}>{user?.full_name || t('home.welcome')}</Text>
                {!!user?.phone_number && <Text style={hs.menuPhone}>{user.phone_number}</Text>}
              </View>
              <TouchableOpacity onPress={() => setMenuOpen(false)}><Ionicons name="close" size={24} color={DARK} /></TouchableOpacity>
            </View>
            {[...MENU_ITEMS, ...(isAdminUser ? [{ label: 'menu.admin', icon: 'construct-outline', route: 'Admin' }] : [])].map(m => (
              <TouchableOpacity key={m.route} style={hs.menuItem}
                onPress={() => { setMenuOpen(false); navigation.navigate(m.route); }}>
                <Ionicons name={m.icon} size={21} color="#374151" />
                <Text style={hs.menuItemText}>{t(m.label)}</Text>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setMenuOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

const hs = StyleSheet.create({
  menuBtn:      { marginRight: 8, padding: 2 },
  typesRow:     { flexDirection: 'row', gap: 8, paddingHorizontal: 12, marginTop: 14 },
  typeCard:     { flex: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  typeCardOn:   { borderColor: TEAL },
  typeEmoji:    { fontSize: 38 },
  typeLabel:    { fontSize: 13.5, fontWeight: '800', color: DARK, marginTop: 6 },
  typeSub:      { fontSize: 12.5, color: '#374151', textAlign: 'center', marginTop: 2, lineHeight: 14 },
  sectionHead:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 22, marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: DARK, flexShrink: 1 },
  viewAll:      { flexDirection: 'row', alignItems: 'center', gap: 3 },
  viewAllText:  { fontSize: 14, fontWeight: '700', color: TEAL },
  exploreItem:  { width: 76, alignItems: 'center', marginHorizontal: 3 },
  exploreCircle:{ width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  exploreLabel: { fontSize: 12, fontWeight: '600', color: DARK, marginTop: 6, textAlign: 'center' },
  filterChip:   { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginLeft: 16, marginBottom: 8, backgroundColor: '#EFF6FF', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  filterChipText: { fontSize: 12.5, fontWeight: '600', color: '#1257C7' },
  shopCard:     { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 10, gap: 12 },
  shopImgBox:   { width: 118, minHeight: 130, borderRadius: 12, overflow: 'hidden', backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  shopImg:      { width: '100%', height: '100%' },
  shopBody:     { flex: 1 },
  shopName:     { fontSize: 16, fontWeight: '800', color: DARK },
  shopTags:     { fontSize: 12.5, color: '#4B5563', marginTop: 3 },
  metaRow:      { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  metaText:     { fontSize: 12.5, color: '#374151', fontWeight: '600' },
  metaSep:      { color: '#D1D5DB', marginHorizontal: 4 },
  openPill:     { borderWidth: 1, borderColor: '#16A34A', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  closedPill:   { borderColor: '#DC2626' },
  openText:     { fontSize: 12.5, fontWeight: '700', color: '#15803D' },
  distance:     { fontSize: 12, color: '#4B5563', marginLeft: 6 },
  orderBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: TEAL, borderRadius: 20, paddingVertical: 8, marginTop: 10 },
  orderBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  menuBg:       { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.4)' },
  menu:         { width: '78%', maxWidth: 340, backgroundColor: '#fff', paddingTop: 48 },
  menuHead:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  menuAvatar:   { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  menuName:     { fontSize: 16, fontWeight: '700', color: DARK },
  menuPhone:    { fontSize: 13, color: '#4B5563', marginTop: 2 },
  menuItem:     { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  menuItemText: { flex: 1, fontSize: 15, color: DARK, fontWeight: '500' },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },

  offlineBanner: {
    backgroundColor: '#EF4444', paddingVertical: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  offlineBannerText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  headerLeft:   {},
  deliverTo:    { fontSize: 12, color: '#6B7280', fontWeight: '500', marginBottom: 2 },
  locationRow:  { flexDirection: 'row', alignItems: 'center', gap: 3 },
  locationText: { fontSize: 16, fontWeight: '800', color: DARK },
  headerRight:  { flexDirection: 'row', gap: 8 },
  wishlistDot: {
    position: 'absolute', top: -2, right: -2,
    backgroundColor: '#EF4444', borderRadius: 5,
    width: 10, height: 10,
    borderWidth: 1.5, borderColor: '#fff',
  },
  iconBtn: { position: 'relative',
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#F8F9FA', justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: '#EFEFEF',
  },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F3F4F6', borderRadius: 12,
    marginHorizontal: 16, marginVertical: 12, padding: 13,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  searchPlaceholder: { fontSize: 14, color: GRAY, flex: 1 },

  bannerList: { marginBottom: 8 },
  bannerCard: {
    width: SCREEN_WIDTH - 32, borderRadius: 16, padding: 20, marginHorizontal: 16,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginRight: 12, height: 110,
  },
  bannerLeft: { flex: 1 },
  bannerTag: {
    backgroundColor: 'rgba(255,255,255,0.25)', alignSelf: 'flex-start',
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8,
  },
  bannerTagText:  { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  bannerTitle:    { color: '#fff', fontSize: 20, fontWeight: 'bold', marginBottom: 4, lineHeight: 24 },
  bannerSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  bannerIconBox: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
  },

  dotsRow:   { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 16 },
  dot2:      { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D1D5DB' },
  dotActive: { backgroundColor: TEAL, width: 20, borderRadius: 3 },

  categoriesRow: { paddingLeft: 16, marginBottom: 16 },
  categoryItem:  { alignItems: 'center', marginRight: 12, marginBottom: 8, width: 72 },
  categoryCard: {
    width: 64, height: 64, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center', marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
  },
  categoryCardActive: {
    shadowColor: '#1669ef', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
  },
  categoryLabel: { fontSize: 12, color: '#333', textAlign: 'center', fontWeight: '600', lineHeight: 14 },

  // ── Subcategory Chips ────────────────────────────────────────────────────────
  subCatRow: { marginBottom: 12 },
  subCatChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#fff', borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1.5, borderColor: '#E5E7EB',
    marginRight: 8,
  },
  subCatEmoji: { fontSize: 14 },
  subCatLabel: { fontSize: 12, color: '#4B5563', fontWeight: '500' },

  sectionTitle: {
    fontSize: 17, fontWeight: 'bold', color: DARK,
    marginLeft: 16, marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginRight: 16, marginBottom: 12,
  },
  shopCount: { fontSize: 13, color: '#6B7280', marginRight: 4 },

  shopCard: {
    backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 12,
    borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
    flexDirection: 'row', alignItems: 'center', padding: 16, gap: 16,
  },
  shopThumb: {
    width: 84, height: 84, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0,
  },
  shopCardBody:  { flex: 1 },
  shopCardTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 3,
  },
  shopName:      { fontSize: 15, fontWeight: 'bold', color: DARK, flex: 1, marginRight: 6 },
  openBadge:     { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  openDot:       { width: 6, height: 6, borderRadius: 3 },
  openBadgeText: { fontSize: 11, fontWeight: '600' },
  shopCategory:  { fontSize: 12, color: '#6B7280', marginBottom: 7 },
  shopMeta:      { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  ratingBox:     { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingStars:   { fontSize: 13, color: '#F59E0B' },
  ratingText:    { fontSize: 12, fontWeight: 'bold', color: DARK },
  ratingNew:     { fontSize: 12, color: '#6B7280' },
  reviewCount:   { fontSize: 11, color: '#6B7280' },
  metaDot:       { fontSize: 11, color: '#D1D5DB' },
  shopMetaText:  { fontSize: 12, color: '#4B5563' },
  shopDistance:  { fontSize: 12, color: TEAL, fontWeight: '600' },
  deliveryFree:  { fontSize: 12, color: '#15803D', fontWeight: '600' },

  emptyState: {
    alignItems: 'center', marginTop: 60,
    paddingHorizontal: 32, paddingBottom: 20,
  },
  emptyIconCircle: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: '#F3F4F6', justifyContent: 'center',
    alignItems: 'center', marginBottom: 20,
    borderWidth: 2, borderColor: '#E5E7EB',
  },
  emptyTitle:    { fontSize: 18, fontWeight: '800', color: DARK, marginBottom: 8, textAlign: 'center' },
  emptySubtitle: { fontSize: 13, color: '#6B7280', marginBottom: 24, textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    backgroundColor: TEAL, borderRadius: 12,
    paddingHorizontal: 24, paddingVertical: 13,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    shadowColor: TEAL, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 5,
  },
  emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  cartBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: TEAL, marginHorizontal: 16, borderRadius: 14,
    padding: 14, position: 'absolute', bottom: 74, left: 0, right: 0,
    shadowColor: TEAL, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 8,
  },
  cartBarLeft:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 8,
    width: 28, height: 28, justifyContent: 'center', alignItems: 'center',
  },
  cartBadgeText: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  cartBarItems:  { color: '#fff', fontSize: 13, fontWeight: '600' },
  cartBarRight:  { alignItems: 'flex-end' },
  cartBarShop:   { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginBottom: 2 },
  cartBarTotal:  { color: '#fff', fontSize: 15, fontWeight: 'bold' },

  bottomTab: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#F0F0F0',
    paddingBottom: 24, paddingTop: 8,
    position: 'absolute', bottom: 0, left: 0, right: 0,
    shadowColor: '#000', shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 10,
  },
  tabItem:        { flex: 1, alignItems: 'center', gap: 3, paddingTop: 4 },
  tabIconWrap:    { position: 'relative' },
  tabLabel:       { fontSize: 12.5, color: GRAY, fontWeight: '500' },
  tabLabelActive: { color: TEAL, fontWeight: '700' },
  headerBadge: {
    position: 'absolute', top: -4, right: -4,
    backgroundColor: '#EF4444', borderRadius: 9,
    minWidth: 16, height: 16, justifyContent: 'center',
    alignItems: 'center', paddingHorizontal: 3,
    borderWidth: 1.5, borderColor: '#fff',
  },
  tabBadge: {
    position: 'absolute', top: -5, right: -8,
    backgroundColor: '#EF4444', borderRadius: 9,
    minWidth: 16, height: 16, justifyContent: 'center',
    alignItems: 'center', paddingHorizontal: 3,
    borderWidth: 1.5, borderColor: '#fff',
  },
  tabBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  popularCard: { width: 140, backgroundColor: '#fff', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: '#E5E7EB', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  trendingBadge: { backgroundColor: '#ff6b35', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, alignSelf: 'flex-start', marginBottom: 6 },
  trendingBadgeText: { fontSize: 11, color: '#fff', fontWeight: '700' },
  popularImgBox: { width: '100%', height: 90, justifyContent: 'center', alignItems: 'center', marginBottom: 8, backgroundColor: '#F8F9FA', borderRadius: 10, overflow: 'hidden' },
  popularImg: { width: '100%', height: '100%' },
  popularName: { fontSize: 12, fontWeight: '600', color: '#111', marginBottom: 3, lineHeight: 16 },
  popularShop: { fontSize: 12, color: '#6B7280', marginBottom: 6 },
  popularBottom: {},
  popularPrice: { fontSize: 14, fontWeight: '800', color: '#1669ef' },
  popularAddBtnFull: { backgroundColor: '#1669ef', borderRadius: 10, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  popularAddBtnFullText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  popularQtyControl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1669ef', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  popularQtyBtn: { paddingHorizontal: 4 },
  popularQtyBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  popularQtyText: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
});