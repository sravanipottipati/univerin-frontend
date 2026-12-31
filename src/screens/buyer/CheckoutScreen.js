import React, { useState, useEffect, useCallback, useRef } from 'react';
import CouponCard from './checkout/CouponCard';
import WhenCard from './checkout/WhenCard';
import CustomisationLines from '../../components/CustomisationLines';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, 
} from 'react-native';
import Alert from '../../components/AppAlert';
import { Text, TextInput } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';
import { useCart } from '../../context/CartContext';
import { globalStore } from '../../utils/globalStore';
import * as Location from 'expo-location';
import { getDevicePosition } from '../../utils/location';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import {
  prepareCodCheckout,
  checkCodCheckoutStatus,
  clearCodCheckout,
} from '../../utils/codCheckout';
import { findLatePayments, rememberUnpaid } from '../../utils/unpaidPayments';
import { radius } from '../../theme';
import { Button } from '../../components/ui';
import { styles } from './checkout/styles';
import { calculateDistance, getDeliveryInfo } from './checkout/delivery';
import { buildRazorpayHtml } from './checkout/razorpayHtml';
import PendingPaymentBanner from './checkout/PendingPaymentBanner';
import DeliveryAddressCard from './checkout/DeliveryAddressCard';
import OrderSummaryCard from './checkout/OrderSummaryCard';
import BillCard from './checkout/BillCard';
import PaymentMethodCard from './checkout/PaymentMethodCard';
import CardHead from '../../components/CardHead';
import BottomSpace from '../../components/BottomSpace';

export default function CheckoutScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { cart, products, shop, distance } = route.params;
  const { clearShopCart } = useCart();
  const { user } = useAuth();

  const [address, setAddress]           = useState('');
  const [calcDistance, setCalcDistance] = useState(null);
  const [note, setNote]                 = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [loading, setLoading]           = useState(false);
  const [locatingCurrent, setLocatingCurrent] = useState(false);
  const [payment, setPayment]           = useState('online');
  const [addresses, setAddresses]       = useState([]);
  const [selectedAddr, setSelectedAddr] = useState(null);
  const [deliveryCoords, setDeliveryCoords] = useState(null);
  const locationRequestId = useRef(0);
  const geocodeTimer = useRef(null);

  useEffect(() => {
    return () => {
      if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    };
  }, []);

  const setDeliveryLocation = (newAddress, coords = null) => {
    if (geocodeTimer.current) {
      clearTimeout(geocodeTimer.current);
      geocodeTimer.current = null;
    }
    locationRequestId.current += 1;
    setAddress(newAddress);
    setDeliveryCoords(coords);
    setCalcDistance(null);
    setSelectedAddr(null);
    globalStore.checkoutAddress = null;
    globalStore.checkoutCoords = null;
    if (coords && shop?.latitude && shop?.longitude) {
      setCalcDistance(calculateDistance(
        coords.lat, coords.lng,
        Number(shop.latitude), Number(shop.longitude)
      ));
    }
  };
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [razorpayData, setRazorpayData] = useState(null);
  const [placedOrder, setPlacedOrder]   = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null);
  const confirmingPaymentRef = useRef(false);
  const processingRazorpayCallbackRef = useRef(false);
  const placingOrderRef = useRef(false);
  const locationConfirmedRef = useRef(false);   // the buyer said the pin is exactly their house (31 Dec 2026)
  const codRecoveryInProgressRef = useRef(false);
  const pendingPaymentStorageKey = user?.id
    ? `univerin_pending_payment_${user.id}`
    : null;

  // Automatic COD checkout recovery
  useFocusEffect(useCallback(() => {
    if (!user?.id || codRecoveryInProgressRef.current) {
      return undefined;
    }

    let active = true;

    const recoverCodCheckout = async () => {
      codRecoveryInProgressRef.current = true;
      setLoading(true);

      try {
        const result = await checkCodCheckoutStatus(user.id, client);

        if (!active || result.status === 'none') return;

        let order = result.order;

        // If no order exists yet, safely retry the original request.
        // The original UUID prevents duplicate orders.
        if (result.status === 'not_found') {
          const response = await client.post(
            '/orders/place/',
            result.pending.payload
          );

          order = response.data?.order;
        }

        if (!order?.id) {
          throw new Error('COD recovery did not return a confirmed order.');
        }

        if (!active) return;

        try {
          await clearCodCheckout(
            user.id,
            result.pending.client_request_id
          );
        } catch (storageError) {
          console.log('COD recovery cleanup failed:', storageError.message);
        }

        try {
          await clearShopCart(
            result.pending.payload.vendor_id
          );
        } catch (cartError) {
          console.log('Recovered COD order: cart cleanup failed:', cartError.message);
        }

        if (!active) return;

        navigation.replace('OrderSuccess', {
          order,
          calculatedTotal: Number(order.total_amount),
        });

      } catch (error) {
        console.log(
          'COD recovery failed:',
          error.response?.status,
          error.response?.data || error.message
        );

        if (active) {
          Alert.alert(
            t('checkout.codRecoveryTitle'),
            t('checkout.codRecoveryMsg')
          );
        }
      } finally {
        codRecoveryInProgressRef.current = false;

        if (active) {
          setLoading(false);
        }
      }
    };

    recoverCodCheckout();

    return () => {
      active = false;
    };
  }, [user?.id, clearShopCart, navigation]));





  const savePendingPayment = async (paymentData, orderData) => {
    if (!pendingPaymentStorageKey) {
      throw new Error('Buyer account information is unavailable.');
    }

    const pending = {
      razorpay_order_id: paymentData.razorpay_order_id,
      razorpay_payment_id: paymentData.razorpay_payment_id,
      razorpay_signature: paymentData.razorpay_signature,
      order_data: orderData,
      saved_at: new Date().toISOString(),
    };

    // Keep an in-memory recovery copy even if device storage fails.
    setPendingPayment(pending);

    await AsyncStorage.setItem(
      pendingPaymentStorageKey,
      JSON.stringify(pending)
    );

    return pending;
  };

  // quiet: no messages, used when the screen opens.
  const recoverPendingPayment = async (pending, fromConfirmation = false, quiet = false) => {
    if (confirmingPaymentRef.current && !fromConfirmation) return;

    if (!pending?.razorpay_order_id) {
      Alert.alert(
        t('checkout.recoveryUnavailable'),
        t('checkout.refMissingMsg')
      );
      return;
    }

    if (!fromConfirmation) {
      confirmingPaymentRef.current = true;
    }
    setLoading(true);

    try {
      const res = await client.post(
        '/orders/payment/recover-checkout/',
        { razorpay_order_id: pending.razorpay_order_id }
      );

      if (!res.data?.order) {
        throw new Error('Recovery response does not contain an order.');
      }

      if (pendingPaymentStorageKey) {
        try {
          await AsyncStorage.removeItem(pendingPaymentStorageKey);
        } catch (storageError) {
          console.log('Recovery cleanup failed:', storageError.message);
        }
      }

      setPendingPayment(null);
      setShowRazorpay(false);
      clearShopCart(pending.order_data?.vendor_id || pending.vendor_id);

      navigation.replace('OrderSuccess', {
        order: res.data.order,
        calculatedTotal: Number(res.data.order.total_amount),
      });
    } catch (error) {
      console.log(
        'Payment recovery unsuccessful:',
        error.response?.status,
        error.response?.data || error.message
      );

      // The server asked Razorpay and nothing was paid (Razorpay was closed, or the
      // payment failed): let the buyer pay again. Never when Razorpay told us "paid".
      if (error.response?.data?.status === 'unpaid' && !fromConfirmation && !pending.razorpay_payment_id) {
        try {
          await rememberUnpaid(user.id, pending);
          await AsyncStorage.removeItem(pendingPaymentStorageKey);
          setPendingPayment(null);
          if (!quiet) Alert.alert(t('checkout.notPaidTitle'), t('checkout.notPaidMsg'));
          return;
        } catch (storageError) {
          console.log('Unable to release the unpaid checkout:', storageError.message);
        }
      }
      if (quiet) return;

      Alert.alert(
        t('checkout.statusNotResolved'),
        t('checkout.statusNotResolvedMsg')
      );
    } finally {
      if (!fromConfirmation) {
        confirmingPaymentRef.current = false;
      }
      setLoading(false);
    }
  };

  const confirmPendingPayment = async (pending) => {
    if (confirmingPaymentRef.current) return;
    confirmingPaymentRef.current = true;

    try {
      const res = await client.post(
        '/orders/payment/place-after-payment/',
        {
          razorpay_order_id: pending.razorpay_order_id,
          razorpay_payment_id: pending.razorpay_payment_id,
          razorpay_signature: pending.razorpay_signature,
          order_data: pending.order_data,
        }
      );

      if (!res.data?.order) {
        throw new Error('Order confirmation response is incomplete.');
      }

      // Django has confirmed the order. Storage cleanup must not
      // turn a successful order into a reported payment failure.
      if (pendingPaymentStorageKey) {
        try {
          await AsyncStorage.removeItem(pendingPaymentStorageKey);
        } catch (storageError) {
          console.log(
            'Confirmed order: pending payment cleanup failed:',
            storageError.message
          );
          // Keep the saved record for a safe idempotent retry later.
        }
      }

      setPendingPayment(null);
      setShowRazorpay(false);
      clearShopCart(pending.order_data.vendor_id);

      navigation.replace('OrderSuccess', {
        order: res.data.order,
        calculatedTotal: Number(res.data.order.total_amount),
      });
    } catch (error) {
      console.log('Order confirmation failed:', error.message);
      setShowRazorpay(false);

      // Keep the shared guard throughout both confirmation attempts.
      await recoverPendingPayment(pending, true);
    } finally {
      confirmingPaymentRef.current = false;
    }
  };

  useEffect(() => {
    if (!pendingPaymentStorageKey) return;

    let active = true;

    const restorePendingPayment = async () => {
      try {
        const saved = await AsyncStorage.getItem(pendingPaymentStorageKey);
        if (!active) return;
        if (!saved) {
          // A payment closed earlier may have arrived late: that order is placed now.
          const [late] = await findLatePayments(user.id);
          if (!active || !late) return;
          if (late.vendorId) clearShopCart(late.vendorId);
          navigation.replace('OrderSuccess', { order: late.order, calculatedTotal: Number(late.order.total_amount) });
          return;
        }

        const pending = JSON.parse(saved);

        const awaitingResult =
          pending?.status === 'awaiting_payment_result' &&
          typeof pending.razorpay_order_id === 'string' &&
          pending.razorpay_order_id.length > 0;

        const awaitingConfirmation =
          pending?.razorpay_order_id &&
          pending?.razorpay_payment_id &&
          pending?.razorpay_signature &&
          pending?.order_data;

        if (awaitingResult || awaitingConfirmation) {
          setPendingPayment(pending);
          recoverPendingPayment(pending, false, true);
        } else {
          Alert.alert(
            t('checkout.recoveryRequired'),
            t('checkout.savedIncompleteMsg')
          );
        }
      } catch (error) {
        console.log('Unable to restore pending payment:', error.message);
        Alert.alert(
          t('checkout.recoveryUnavailable'),
          t('checkout.checkPrevFailedMsg')
        );
      }
    };

    restorePendingPayment();

    return () => {
      active = false;
    };
  }, [pendingPaymentStorageKey]);

  const shopHasGST = !!(shop?.gstin && shop.gstin.trim());
  const cartItems = products.filter(p => cart[p.id] > 0).map(p => {
    const qty = cart[p.id];
    const price = parseFloat(p.price) || 0;
    const gstRate = parseFloat(p.gst_percentage) || 0;
    const pricingMode = p.gst_pricing_mode || 'exclusive';

    const baseTotal = Math.round(price * qty * 100) / 100;
    const total = shopHasGST && pricingMode !== 'inclusive'
      ? Math.round(baseTotal * (1 + gstRate / 100) * 100) / 100
      : baseTotal;

    return { ...p, qty, total };
  });

  const subtotal      = cartItems.reduce((sum, item) => sum + item.total, 0);
  const totalMrp      = cartItems.reduce((sum, item) => {
    const mrp = parseFloat(item.mrp) || 0;
    const price = parseFloat(item.price) || 0;
    return sum + (mrp > price ? mrp * item.qty : price * item.qty);
  }, 0);
  const totalSavings  = Math.round(totalMrp - subtotal);
  const deliveryInfo  = getDeliveryInfo(calcDistance, subtotal, shop?.min_order_value);
  const platformFee   = 10;
  const platformFeeGST = parseFloat((platformFee * 1.18).toFixed(1));
  const deliveryFeeGST = deliveryInfo.deliveryFee;
  const legacyTotal    = Math.round(subtotal + deliveryFeeGST + platformFeeGST);

  // Billing phase 1 (Dec 2026): when the new billing is switched on at the
  // server, the bill comes from the server and the app only shows it.
  const [quote, setQuote] = useState(null);
  // Bumped to fetch the bill again (e.g. after the server's total differed).
  const [quoteNonce, setQuoteNonce] = useState(0);
  // Restaurant coupon: 'auto' = best one, '' = none, or a code the buyer chose.
  const [couponChoice, setCouponChoice] = useState('auto');
  const [scheduledFor, setScheduledFor] = useState('');   // scheduled orders: '' = as soon as possible
  const [couponMeta, setCouponMeta] = useState(null);
  const quoteItems = cartItems.map(item => ({
    product_id: item.base_product_id || item.id,
    variant_id: item.variant_id || null,
    quantity:   item.qty,
    ...(item.selection ? { customisation: item.selection } : {}),
  }));
  const quoteKey = JSON.stringify([shop?.id, deliveryCoords?.lat, deliveryCoords?.lng, quoteItems, quoteNonce, couponChoice]);
  useEffect(() => {
    if (!shop?.id || quoteItems.length === 0 || deliveryCoords?.lat == null || deliveryCoords?.lng == null) {
      setQuote(null);
      return;
    }
    let active = true;
    const body = {
      vendor_id: shop.id,
      items: quoteItems,
      delivery_latitude: Number(deliveryCoords.lat),
      delivery_longitude: Number(deliveryCoords.lng),
      coupon_code: couponChoice,
    };
    // One retry when the network drops, so a brief failure does not show an old bill.
    client.post('/billing/quote/', body)
      .catch(err => (err.response ? Promise.reject(err) : client.post('/billing/quote/', body)))
      .then(res => {
      if (!active) return;
      setQuote(res.data?.enabled ? res.data.breakdown : null);
      setCouponMeta(res.data?.enabled ? { coupon: res.data.coupon, error: res.data.coupon_error, available: res.data.available_coupons } : null);
    }).catch(err => {
      if (!active) return;
      const d = err.response?.data;
      setQuote(d?.enabled && d?.serviceable === false ? { notServiceable: true } : null);
    });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);
  const v2 = quote && !quote.notServiceable ? quote : null;
  // Founder, 31 Dec 2026: with the new billing the server decides how far a shop delivers (up to 10 km).
  const outOfRange = quote ? !!quote.notServiceable : deliveryInfo.outOfRange;
  const total = v2 ? Number(v2.customer_total) : legacyTotal;
  const billWaiting = !!shop?.billing && !quote;
  // Cash on delivery is switched off together with the new billing.
  useEffect(() => {
    if (quote && payment === 'cod') setPayment('online');
  }, [quote, payment]);

  useFocusEffect(useCallback(() => {
    if (globalStore.checkoutAddress) {
      const selectedAddress = globalStore.checkoutAddress;
      const coords = globalStore.checkoutCoords;
      setDeliveryLocation(selectedAddress, coords || null);
      if (coords && shop?.latitude && shop?.longitude) {
        const dist = calculateDistance(
          coords.lat, coords.lng,
          parseFloat(shop.latitude), parseFloat(shop.longitude)
        );
        setCalcDistance(dist);
      }
      // Keep map-selected location available when returning to checkout.
      return;
    }
    // Refresh saved addresses on focus, but preserve any existing selection.
    const initialRequestId = locationRequestId.current;
    let cancelled = false;

    const fetchAddresses = async () => {
      try {
        const res = await client.get('/users/addresses/');
        const data = Array.isArray(res.data) ? res.data : [];
        if (cancelled) return;
        setAddresses(data);
        if (initialRequestId !== locationRequestId.current ||
            globalStore.checkoutAddress) return;
        // Only initialize the default address on the first selection.
        if (locationRequestId.current !== 0) return;

        const defaultAddr = data.find(a => a.is_default);
        if (defaultAddr) {
          const at = Number.isFinite(Number(defaultAddr.latitude)) && defaultAddr.latitude !== null
            ? { lat: Number(defaultAddr.latitude), lng: Number(defaultAddr.longitude) } : null;
          setDeliveryLocation(defaultAddr.full_address, at);
          setSelectedAddr(defaultAddr);
          if (!at) geocodeAndSetDistance(defaultAddr.full_address);
        } else if (globalStore.lastPickedLocation) {
          // No saved address - fall back to last location picked on Home/Map Picker
          setDeliveryLocation(
            globalStore.lastPickedLocation.address,
            {
              lat: globalStore.lastPickedLocation.lat,
              lng: globalStore.lastPickedLocation.lng,
            }
          );
          if (globalStore.lastPickedLocation.lat && shop?.latitude) {
            const dist = calculateDistance(
              globalStore.lastPickedLocation.lat, globalStore.lastPickedLocation.lng,
              parseFloat(shop.latitude), parseFloat(shop.longitude)
            );
            setCalcDistance(dist);
          }
        }
      } catch (e) { console.log('Address fetch error:', e.message); }
    };
    fetchAddresses();
    return () => { cancelled = true; };
  }, []));

  // Delivery distance is calculated only from the selected delivery address.

  const useCurrentLocation = async () => {
    if (geocodeTimer.current) {
      clearTimeout(geocodeTimer.current);
      geocodeTimer.current = null;
    }
    const requestId = ++locationRequestId.current;
    setLocatingCurrent(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const position = await getDevicePosition({ precise: true });
      if (!position) throw new Error('Location unavailable');
      const { latitude, longitude } = position;
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=AIzaSyCS_YRu6O61LCZn_QlypzjcjSdeRqbQaDI`);
      const data = await res.json();
      if (data.results?.[0] &&
          requestId === locationRequestId.current) {
        setDeliveryLocation(
          data.results[0].formatted_address,
          { lat: latitude, lng: longitude }
        );
        if (shop?.latitude && shop?.longitude) {
          const dist = calculateDistance(latitude, longitude, parseFloat(shop.latitude), parseFloat(shop.longitude));
          setCalcDistance(dist);
        }
      }
    } catch (e) { Alert.alert(t('common.error'), t('checkout.noLocation')); }
    finally { setLocatingCurrent(false); }
  };

  const geocodeAndSetDistance = async (addressText) => {
    const requestId = ++locationRequestId.current;
    setDeliveryCoords(null);
    setCalcDistance(null);
    try {
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(addressText)}&key=AIzaSyCS_YRu6O61LCZn_QlypzjcjSdeRqbQaDI`);
      const data = await res.json();
      if (data.results?.[0]) {
        const { lat, lng } = data.results[0].geometry.location;
        if (requestId !== locationRequestId.current) return;
        setDeliveryCoords({ lat, lng });
        if (shop?.latitude && shop?.longitude) {
          const dist = calculateDistance(lat, lng, parseFloat(shop.latitude), parseFloat(shop.longitude));
          setCalcDistance(dist);
        }
      }
    } catch (e) { console.log('Geocode error:', e.message); }
  };

  useEffect(() => { locationConfirmedRef.current = false; }, [deliveryCoords?.lat, deliveryCoords?.lng]);   // a new pin needs a new yes

  const handlePlaceOrder = async () => {
    if (placingOrderRef.current) return;
    placingOrderRef.current = true;

    try {
    if (payment === 'online') {
      if (!pendingPaymentStorageKey) {
        Alert.alert(
          t('checkout.paymentUnavailable'),
          t('checkout.accountUnknownMsg')
        );
        return;
      }

      try {
        const saved = await AsyncStorage.getItem(pendingPaymentStorageKey);

        if (saved || pendingPayment || confirmingPaymentRef.current) {
          Alert.alert(
            t('checkout.prevPaymentPending'),
            t('checkout.prevPaymentPendingMsg')
          );
          return;
        }
      } catch (error) {
        Alert.alert(
          t('checkout.statusUnavailable'),
          t('checkout.statusUnavailableMsg')
        );
        return;
      }
    }

    if (outOfRange) {
      Alert.alert(t('checkout.outsideTitle'), t('checkout.outsideMsg'));
      return;
    }
    if (deliveryInfo.distanceUnknown) {
      // Button is already visually disabled in this state - no need for a popup
      return;
    }
    if (!address.trim()) {
      Alert.alert(t('common.error'), t('checkout.enterAddress'));
      return;
    }
    const receiver = receiverPhone.replace(/\D/g, '');
    if (receiver && !/^[6-9]\d{9}$/.test(receiver)) {
      Alert.alert(t('common.error'), t('checkout.receiverPhoneInvalid'));
      return;
    }
    const lat = Number(deliveryCoords?.lat);
    const lng = Number(deliveryCoords?.lng);
    if (
      !deliveryCoords ||
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180
    ) {
      Alert.alert(
        t('checkout.locationRequired'),
        t('checkout.locationRequiredMsg')
      );
      return;
    }
    setLoading(true);
    try {
      const orderItems = cartItems.map(item => ({
        product_id: item.base_product_id || item.id,
        variant_id: item.variant_id || null,
        quantity:   item.qty,
        price:      parseFloat(item.price).toFixed(2),
        ...(item.selection ? { customisation: item.selection } : {}),
      }));

      if (payment === 'online') {
        // For online payment: Create Razorpay order FIRST, no Univerin order yet
        const payRes = await client.post('/orders/payment/create-razorpay/', {
          vendor_id: shop.id,
          coupon_code: v2?.coupon?.code || '',
          items: orderItems.map(({ product_id, variant_id, quantity, customisation }) => ({
            product_id,
            variant_id,
            quantity,
            ...(customisation ? { customisation } : {}),
          })),
          delivery_address: address,
          delivery_latitude: lat,
          delivery_longitude: lng,
          ...(locationConfirmedRef.current ? { location_confirmed: true } : {}),
          notes: note,
          receiver_phone: receiver,
          ...(scheduledFor ? { scheduled_for: scheduledFor } : {}),
          ...(receiver && receiverName.trim() ? { receiver_name: receiverName.trim() } : {}),
        });
        // Verify the server-confirmed amount before opening Razorpay.
        const backendAmountPaise = Number(payRes.data?.amount);
        const displayedAmountPaise = v2 ? Math.round(total * 100) : Math.round(total) * 100;

        if (
          !Number.isSafeInteger(backendAmountPaise) ||
          backendAmountPaise <= 0
        ) {
          Alert.alert(
            t('checkout.amountUnavailable'),
            t('checkout.amountUnavailableMsg')
          );
          return;
        }

        if (backendAmountPaise !== displayedAmountPaise) {
          // Load the bill again so the screen shows the server's numbers.
          setQuoteNonce(n => n + 1);
          Alert.alert(
            t('checkout.totalChanged'),
            t('checkout.totalChangedMsg', { shown: v2 ? total.toFixed(2) : Math.round(total), verified: (backendAmountPaise / 100).toFixed(2) })
          );
          return;
        }

        // Persist the checkout before opening Razorpay.
        // A payment may succeed even if the app closes before its callback.
        if (!pendingPaymentStorageKey) {
          Alert.alert(
            t('checkout.paymentUnavailable'),
            t('checkout.saveRecoveryFailedMsg')
          );
          return;
        }

        const awaitingPayment = {
          status: 'awaiting_payment_result',
          razorpay_order_id: payRes.data.razorpay_order_id,
          vendor_id: shop.id,
          amount_paise: backendAmountPaise,
          saved_at: new Date().toISOString(),
        };

        try {
          await AsyncStorage.setItem(
            pendingPaymentStorageKey,
            JSON.stringify(awaitingPayment)
          );
          setPendingPayment(awaitingPayment);
        } catch (storageError) {
          console.log('Unable to save checkout recovery:', storageError.message);
          Alert.alert(
            t('checkout.paymentUnavailable'),
            t('checkout.saveRecoveryNoRazorpayMsg')
          );
          return;
        }

        // Store order data to use after payment
        setPlacedOrder({
          orderItems,
          vendor_id: shop.id,
          delivery_address: address,
          delivery_latitude: lat,
          delivery_longitude: lng,
          notes: note,
          receiver_phone: receiver,
          delivery_fee: deliveryFeeGST,
          total: Math.round(total),
        });
        setRazorpayData({
          ...payRes.data,
          prefill_contact: user?.phone_number || '',
          prefill_name: user?.full_name || '',
        });
        setShowRazorpay(true);
      } else {
        // COD: Persist the exact checkout request before submission.
        if (!user?.id) {
          throw new Error('Buyer account information is unavailable.');
        }

        const codPayload = {
          vendor_id: shop.id,
          items: orderItems,
          delivery_address: address,
          delivery_latitude: lat,
          delivery_longitude: lng,
          ...(locationConfirmedRef.current ? { location_confirmed: true } : {}),
          payment_mode: 'cod',
          instructions: note,
          receiver_phone: receiver,
          delivery_fee: deliveryFeeGST,
          total: Math.round(total),
        };

        const pending = await prepareCodCheckout(user.id, codPayload);

        const res = await client.post(
          '/orders/place/',
          pending.payload
        );

        if (!res.data?.order?.id) {
          throw new Error('Order confirmation is incomplete.');
        }

        try {
          await clearCodCheckout(user.id, pending.client_request_id);
        } catch (storageError) {
          console.log('Confirmed COD order: pending cleanup failed:', storageError.message);
        }

        try {
          await clearShopCart(shop.id);
        } catch (cartError) {
          console.log('Confirmed COD order: cart cleanup failed:', cartError.message);
        }

        navigation.replace('OrderSuccess', {
          order: res.data.order,
          calculatedTotal: Number(res.data.order.total_amount),
        });
      }
    } catch (e) {
      console.log('ORDER ERROR:', JSON.stringify(e.response?.data), e.message);
      const msg = e.response?.data?.error || t('checkout.orderFailed');
      if (e.response?.data?.location_rough) {
        // Founder, 31 Dec 2026: the pin is the middle of the town. Help the buyer put it on the house.
        Alert.alert(t('loc.roughTitle'), t('loc.roughMsg'), [
          { text: t('loc.setOnMap'), onPress: () => navigation.navigate('MapPicker', { isCheckout: true, onLocationSelected: null }) },
          { text: t('loc.exactHouse'), onPress: () => { locationConfirmedRef.current = true; Alert.alert(t('loc.thanks'), t('loc.payAgain')); } },
        ]);
        return;
      }
      Alert.alert(t('common.error'), msg);
    } finally {
      setLoading(false);
    }
    } finally {
      placingOrderRef.current = false;
    }
  };

  const handleRazorpayResponse = async (data) => {
    if (
      processingRazorpayCallbackRef.current ||
      confirmingPaymentRef.current
    ) return;

    // Accept callbacks only for the checkout opened in this session.
    // A previously saved payment must never be overwritten.
    if (
      !pendingPayment ||
      pendingPayment.status !== 'awaiting_payment_result' ||
      !razorpayData?.razorpay_order_id ||
      pendingPayment.razorpay_order_id !== razorpayData.razorpay_order_id
    ) {
      setShowRazorpay(false);
      Alert.alert(
        t('checkout.statusUncertain'),
        t('checkout.matchFailedMsg')
      );
      return;
    }

    if (
      data.razorpay_order_id &&
      data.razorpay_order_id !== pendingPayment.razorpay_order_id
    ) {
      setShowRazorpay(false);
      Alert.alert(
        t('checkout.verificationRequired'),
        t('checkout.refMismatchMsg')
      );
      return;
    }

    if (data.razorpay_payment_id) {
      processingRazorpayCallbackRef.current = true;
    }

    if (!data.razorpay_payment_id) {
      setShowRazorpay(false);
      await recoverPendingPayment(pendingPayment);
      return;
    }

    if (!placedOrder) {
      setShowRazorpay(false);
      Alert.alert(
        t('checkout.confirmPending'),
        t('checkout.detailsNoCheckoutMsg')
      );
      return;
    }

    try {
      const orderData = {
        vendor_id: placedOrder.vendor_id,
        items: placedOrder.orderItems,
        delivery_address: placedOrder.delivery_address,
        delivery_latitude: placedOrder.delivery_latitude,
        delivery_longitude: placedOrder.delivery_longitude,
        notes: placedOrder.notes,
        receiver_phone: placedOrder.receiver_phone,
        delivery_fee: placedOrder.delivery_fee,
        total: placedOrder.total,
      };

      let pending;

      try {
        pending = await savePendingPayment(data, orderData);
      } catch (storageError) {
        console.log('Pending payment storage failed:', storageError.message);

        // Preserve confirmation details for the current app session.
        pending = {
          razorpay_order_id: data.razorpay_order_id,
          razorpay_payment_id: data.razorpay_payment_id,
          razorpay_signature: data.razorpay_signature,
          order_data: orderData,
        };

        setPendingPayment(pending);
      }

      await confirmPendingPayment(pending);
    } catch (error) {
      console.log('Payment callback processing error:', error.message);
      setShowRazorpay(false);
      Alert.alert(
        t('checkout.confirmPending'),
        t('checkout.maySucceededMsg')
      );
    }
  };



  if (showRazorpay && razorpayData) {
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => {
            setShowRazorpay(false);
            recoverPendingPayment(pendingPayment);
          }} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('checkout.pay', { amount: v2 ? total.toFixed(2) : total.toFixed(0) })}</Text>
          <View style={{ width: 36 }} />
        </View>
        <WebView
          source={{ html: buildRazorpayHtml(razorpayData) }}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);
              if (data.cancelled) {
                setShowRazorpay(false);
                recoverPendingPayment(pendingPayment);
              } else {
                handleRazorpayResponse(data);
              }
            } catch(e) { console.log('WebView message error:', e); }
          }}
          onError={(e) => console.log('WebView error:', e.nativeEvent)}
          onLoadEnd={() => console.log('WebView loaded!')}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          mixedContentMode="always"
          originWhitelist={['*']}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          userAgent="Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/91.0.4472.120 Mobile Safari/537.36"
          renderLoading={() => (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#1669ef" />
              <Text style={{ marginTop: 12, color: '#5B6785' }}>{t('checkout.loadingPayment')}</Text>
            </View>
          )}
        />
      </View>
    );
  }

  // Founder, 31 Dec 2026: a saved address with its exact point is used as it is; looking the text up
  // again gives the middle of the town in small places.
  const savedPoint = (addr) => (Number.isFinite(Number(addr?.latitude)) && Number.isFinite(Number(addr?.longitude)) && addr.latitude !== null
    ? { lat: Number(addr.latitude), lng: Number(addr.longitude) } : null);
  const pickSavedAddress = (addr) => {
    const at = savedPoint(addr);
    setDeliveryLocation(addr.full_address, at);
    setSelectedAddr(addr);
    if (!at) geocodeAndSetDistance(addr.full_address);
  };

  const onChangeAddress = (text) => {
    setDeliveryLocation(text);
    if (text.trim()) {
      geocodeTimer.current = setTimeout(() => {
        geocodeTimer.current = null;
        geocodeAndSetDistance(text);
      }, 700);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {pendingPayment && (
        <PendingPaymentBanner
          pendingPayment={pendingPayment}
          loading={loading}
          onConfirm={confirmPendingPayment}
          onRecover={recoverPendingPayment}
        />
      )}
      <View style={[styles.container, { flex: 1 }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('checkout.title')}</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <DeliveryAddressCard
            navigation={navigation}
            addresses={addresses}
            selectedAddr={selectedAddr}
            address={address}
            locatingCurrent={locatingCurrent}
            onPickAddress={pickSavedAddress}
            onUseCurrentLocation={useCurrentLocation}
            onChangeAddress={onChangeAddress}
            receiverPhone={receiverPhone}
            onChangeReceiverPhone={(v) => setReceiverPhone(v.replace(/\D/g, '').slice(0, 10))}
            receiverName={receiverName}
            onChangeReceiverName={setReceiverName}
          />

          {outOfRange && (
            <View style={styles.outOfRangeBanner}>
              <Ionicons name="alert-circle" size={18} color="#dc2626" />
              <View style={{ flex: 1 }}>
                <Text style={styles.outOfRangeText}>
                  {t('checkout.outsideRange', { dist: calcDistance ? `${calcDistance} ${t('common.km')}` : t('checkout.tooFar') })}
                </Text>
                <TouchableOpacity
                  style={{ marginTop: 8, alignSelf: 'flex-start' }}
                  onPress={() => navigation.navigate('MapPicker', { isCheckout: true, onLocationSelected: null })}
                >
                  <Text style={{ color: '#1669ef', fontWeight: '700', fontSize: 13 }}>{t('checkout.changeLocation')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <OrderSummaryCard shop={shop} cartItems={cartItems} />

          <BillCard
            shop={shop}
            shopHasGST={shopHasGST}
            subtotal={subtotal}
            calcDistance={calcDistance}
            distance={distance}
            deliveryInfo={deliveryInfo}
            deliveryFeeGST={deliveryFeeGST}
            platformFeeGST={platformFeeGST}
            totalSavings={totalSavings}
            total={total}
            quote={v2}
            waiting={billWaiting}
          />

          {payment === 'online' && <WhenCard vendorId={shop?.id} value={scheduledFor} onChange={setScheduledFor} />}
          {v2 && <CouponCard meta={couponMeta} choice={couponChoice} setChoice={setCouponChoice} />}

          <PaymentMethodCard payment={payment} setPayment={setPayment} />

          <View style={styles.card}>
            <CardHead icon="create-outline" title={t('checkout.instructions')} optional={t('checkout.optional')} />
            <TextInput style={styles.noteInput} placeholder={t('checkout.instructionsPlaceholder')} placeholderTextColor="#5B6785" value={note} onChangeText={setNote} multiline numberOfLines={2} />
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        <View style={styles.footer}>
          <Button
            onPress={handlePlaceOrder}
            disabled={loading}
            loading={loading}
            icon={<Ionicons name={payment === 'online' ? 'card-outline' : 'bag-check-outline'} size={20} color="#fff" />}
            style={styles.placeOrderBtn}
          >
            {billWaiting ? t('checkout.payOnline') : payment === 'online' ? t('checkout.payBtn', { amount: v2 ? total.toFixed(2) : total.toFixed(0) }) : t('checkout.placeBtn', { amount: v2 ? total.toFixed(2) : total.toFixed(0) })}
          </Button>
          <BottomSpace have={24} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
