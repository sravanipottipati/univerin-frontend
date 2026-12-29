import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import client from './src/api/client';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function registerForPushNotificationsAsync() {
  if (!Device.isDevice) return null;

  // Configure Android notification channel before requesting push token.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'UNIVERIN Notifications',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1669ef',
      sound: 'default',
    });
    // New orders and delivery offers ring with UNIVERIN's own sound (app 1.0.5). Android fixes a
    // channel's sound when it is first made: a different sound later needs a new channel id here
    // and in the backend's push worker.
    await Notifications.setNotificationChannelAsync('new-orders', {
      name: 'New orders',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lightColor: '#1669ef',
      sound: 'univerin_order.wav',
    });
  }
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    return tokenData.data;
  } catch (e) {
    console.log('Push token error:', e.message);
    return null;
  }
}
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import ErrorBoundary, { takePendingCode } from './src/components/ErrorBoundary';
import { installErrorHandler, flushReports, setScreen } from './src/utils/errorReport';

// Crash reports (founder, 22 Dec 2026): catch errors as early as possible.
installErrorHandler();
const navRef = createNavigationContainerRef();
const routeName = () => { try { return navRef.getCurrentRoute()?.name || ''; } catch { return ''; } };
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import BuyerTabNavigator from './src/navigation/BuyerTabNavigator';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { CartProvider } from './src/context/CartContext';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AlertHost } from './src/components/AppAlert';
import BrandScreen, { BRAND_MS } from './src/components/BrandScreen';
import * as SplashScreen from 'expo-splash-screen';

// Keep the Univerin opening screen up until the app knows who is signed in,
// so users never see a blank screen while it starts (Dec 2026, version 1.0.2).
SplashScreen.preventAutoHideAsync().catch(() => {});
try { SplashScreen.setOptions({ duration: 250, fade: true }); } catch (e) {}

import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import DPRegisterScreen from './src/screens/deliveryPartner/DPRegisterScreen';
import ForgotPasswordScreen from './src/screens/auth/ForgotPasswordScreen';

import HomeScreen from './src/screens/buyer/HomeScreen';
import ShopDetailScreen from './src/screens/buyer/ShopDetailScreen';
import CheckoutScreen from './src/screens/buyer/CheckoutScreen';
import MultiCheckoutScreen from './src/screens/buyer/MultiCheckoutScreen';
import MultiOrderScreen from './src/screens/buyer/MultiOrderScreen';
import MyOrdersScreen from './src/screens/buyer/MyOrdersScreen';
import OrderSuccessScreen from './src/screens/buyer/OrderSuccessScreen';
import ProfileScreen from './src/screens/buyer/ProfileScreen';
import EditProfileScreen from './src/screens/buyer/EditProfileScreen';
import NotificationsScreen from './src/screens/buyer/NotificationsScreen';
import WishlistScreen from './src/screens/buyer/WishlistScreen';
import AddressScreen from './src/screens/buyer/AddressScreen';
import FeedbackScreen from './src/screens/FeedbackScreen';
import HelpSupportScreen from './src/screens/buyer/HelpSupportScreen';
import SearchScreen from './src/screens/buyer/SearchScreen';
import OrderDetailScreen from './src/screens/buyer/OrderDetailScreen';
import TownSelectionScreen from './src/screens/buyer/TownSelectionScreen';
import CartScreen from './src/screens/buyer/CartScreen';
import PrivacyPolicyScreen from './src/screens/buyer/PrivacyPolicyScreen';
import { LanguageProvider } from './src/i18n';
import OrderAnnouncer from './src/components/OrderAnnouncer';
import AdminScreen from './src/screens/buyer/AdminScreen';
import AdminFSSAIScreen from './src/screens/buyer/AdminFSSAIScreen';
import AdminCategoriesScreen from './src/screens/buyer/AdminCategoriesScreen';
import TermsAndConditionsScreen from './src/screens/buyer/TermsAndConditionsScreen';
import RefundPolicyScreen from './src/screens/buyer/RefundPolicyScreen';
import ContactUsScreen from './src/screens/buyer/ContactUsScreen';
import RateOrderScreen from './src/screens/buyer/RateOrderScreen';
import MapPickerScreen from './src/screens/buyer/MapPickerScreen';
import VendorMapPickerScreen from './src/screens/vendor/VendorMapPickerScreen';
import ReturnOrderScreen from './src/screens/buyer/ReturnOrderScreen';

import VendorHomeScreen from './src/screens/vendor/VendorHomeScreen';
import DPHomeScreen from './src/screens/deliveryPartner/DPHomeScreen';
import DPVehicleDetailsScreen from './src/screens/deliveryPartner/DPVehicleDetailsScreen';
import DPDocumentUploadScreen from './src/screens/deliveryPartner/DPDocumentUploadScreen';
import DPPendingVerificationScreen from './src/screens/deliveryPartner/DPPendingVerificationScreen';
import DPOrderOfferScreen from './src/screens/deliveryPartner/DPOrderOfferScreen';
import DPActiveOrderScreen from './src/screens/deliveryPartner/DPActiveOrderScreen';
import DPDeliveryOtpScreen from './src/screens/deliveryPartner/DPDeliveryOtpScreen';
import DPPickupScreen from './src/screens/deliveryPartner/DPPickupScreen';
import DPProfileScreen from './src/screens/deliveryPartner/DPProfileScreen';
import DPHelpScreen from './src/screens/deliveryPartner/DPHelpScreen';
import DPWeekScreen from './src/screens/deliveryPartner/DPWeekScreen';
import DPEarningsScreen from './src/screens/deliveryPartner/DPEarningsScreen';
import DPAvailabilityScreen from './src/screens/deliveryPartner/DPAvailabilityScreen';
import DPPayoutScreen from './src/screens/deliveryPartner/DPPayoutScreen';
import DPTakeOverScreen from './src/screens/deliveryPartner/DPTakeOverScreen';
import DPDepositScreen from './src/screens/deliveryPartner/DPDepositScreen';
import DPReferralScreen from './src/screens/deliveryPartner/DPReferralScreen';
import VendorCouponsScreen from './src/screens/vendor/coupons/VendorCouponsScreen';
import VendorAgreementScreen from './src/screens/vendor/VendorAgreementScreen';
import VendorInsightsScreen from './src/screens/vendor/VendorInsightsScreen';
import VendorCouponFormScreen from './src/screens/vendor/coupons/VendorCouponFormScreen';
import VendorCouponScanScreen from './src/screens/vendor/coupons/VendorCouponScanScreen';
import MyCouponsScreen from './src/screens/buyer/coupons/MyCouponsScreen';
import RewardsScreen from './src/screens/buyer/rewards/RewardsScreen';
import DPNotificationsScreen from './src/screens/deliveryPartner/DPNotificationsScreen';
import VendorOrdersScreen from './src/screens/vendor/VendorOrdersScreen';
import VendorOrderDetailScreen from './src/screens/vendor/VendorOrderDetailScreen';
import VendorProductsScreen from './src/screens/vendor/VendorProductsScreen';
import VendorAddProductScreen from './src/screens/vendor/VendorAddProductScreen';
import VendorEditProductScreen from './src/screens/vendor/VendorEditProductScreen';
import VendorWalletScreen from './src/screens/vendor/VendorWalletScreen';
import VendorProfileScreen from './src/screens/vendor/VendorProfileScreen';
import VendorRegisterScreen from './src/screens/vendor/VendorRegisterScreen';
import VendorNotificationsScreen from './src/screens/vendor/VendorNotificationsScreen';
import VendorEditShopScreen from './src/screens/vendor/VendorEditShopScreen';
import VendorLoginNumberScreen from './src/screens/vendor/VendorLoginNumberScreen';
import VendorPrinterScreen from './src/screens/vendor/VendorPrinterScreen';
import VendorHelpScreen from './src/screens/vendor/VendorHelpScreen';
import wide from './src/components/wide';

// Seller forms and pages: centred on tablets.
const Wide = {
  Coupons: wide(VendorCouponsScreen),
  Agreement: wide(VendorAgreementScreen),
  Insights: wide(VendorInsightsScreen),
  CouponForm: wide(VendorCouponFormScreen),
  OrderDetail: wide(VendorOrderDetailScreen),
  AddProduct: wide(VendorAddProductScreen),
  EditProduct: wide(VendorEditProductScreen),
  Register: wide(VendorRegisterScreen),
  Notifications: wide(VendorNotificationsScreen),
  Help: wide(VendorHelpScreen),
  Feedback: wide(FeedbackScreen),
  EditShop: wide(VendorEditShopScreen),
  Printer: wide(VendorPrinterScreen),
  LoginNumber: wide(VendorLoginNumberScreen),
};

const Stack = createNativeStackNavigator();

function AppNavigator() {
  const { user, loading, sessionKey, firstOpen } = useAuth();
  const [brandDone, setBrandDone] = useState(false);

  // The phone's own splash (white U on blue) hands over to BrandScreen, where the sun
  // drops into the U and the name shows. It stays a little over a second.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    const timer = setTimeout(() => setBrandDone(true), BRAND_MS);
    return () => clearTimeout(timer);
  }, []);
  console.log('[NAV] Current user:', user?.user_type ?? 'GUEST');

  useEffect(() => {
    if (!user) return;
    registerForPushNotificationsAsync().then(token => {
      if (token) {
        client.post('/users/save-push-token/', { push_token: token, order_sound: true })
          .catch(e => console.log('Save push token error:', e.message));
      }
    });
  }, [user?.id]);

  if (loading || !brandDone) return <BrandScreen />;

  const getInitialRoute = () => {
    if (!user) return firstOpen ? 'Register' : 'Login';   // new phone: Create account first
    if (user.user_type === 'vendor') return 'VendorHome';
    if (user.user_type === 'delivery_partner') return 'DPHome';
    if (user.user_type === 'buyer' && !user.town) return 'TownSelection';
    return 'BuyerTabs';
  };

  return (
    <NavigationContainer key={`session-${sessionKey}`} ref={navRef}
      onReady={() => {
        setScreen(routeName());
        flushReports();                                   // reports saved before the app closed
        const code = takePendingCode();                   // "Tell us" on the error screen
        if (code && user) setTimeout(() => { try { navRef.navigate('Feedback', { errorCode: code }); } catch { /* fine */ } }, 300);
      }}
      onStateChange={() => setScreen(routeName())}>
      <Stack.Navigator
        initialRouteName={getInitialRoute()}
        screenOptions={{ headerShown: false, animation: 'fade' }}
      >
        {/* ── Auth ── */}
        <Stack.Screen name="Login"          component={LoginScreen} />
        <Stack.Screen name="Register"       component={RegisterScreen} />
        <Stack.Screen name="DPRegister"     component={DPRegisterScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

        {/* ── Buyer ── */}
        <Stack.Screen name="BuyerTabs" component={BuyerTabNavigator} options={{ animation: "none" }} />
        <Stack.Screen name="ShopDetail"    component={ShopDetailScreen} />
        <Stack.Screen name="Checkout"      component={CheckoutScreen} />
        <Stack.Screen name="MultiCheckout" component={MultiCheckoutScreen} />
        <Stack.Screen name="MultiOrder"    component={MultiOrderScreen} />
        <Stack.Screen name="OrderSuccess"  component={OrderSuccessScreen} />
        <Stack.Screen name="EditProfile"   component={EditProfileScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Wishlist"      component={WishlistScreen} />
        <Stack.Screen name="MyCoupons"     component={MyCouponsScreen} />
        <Stack.Screen name="Rewards"       component={RewardsScreen} />
        <Stack.Screen name="Address"       component={AddressScreen} options={{ animation: "slide_from_right", tabBarVisible: false }} />
        <Stack.Screen name="Feedback"      component={Wide.Feedback} />
        <Stack.Screen name="HelpSupport"   component={HelpSupportScreen} />
      <Stack.Screen name="Search"        component={SearchScreen} />
        <Stack.Screen name="OrderDetail"   component={OrderDetailScreen} />
        <Stack.Screen name="TownSelection" component={TownSelectionScreen} />
        <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
        <Stack.Screen name="Admin" component={AdminScreen} />
        <Stack.Screen name="AdminFSSAI" component={AdminFSSAIScreen} />
        <Stack.Screen name="AdminCategories" component={AdminCategoriesScreen} />
        <Stack.Screen name="TermsAndConditions" component={TermsAndConditionsScreen} />
        <Stack.Screen name="VendorMapPicker" component={VendorMapPickerScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MapPicker" component={MapPickerScreen} options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="RateOrder"        component={RateOrderScreen} />
        <Stack.Screen name="ReturnOrder"      component={ReturnOrderScreen} />
        <Stack.Screen name="RefundPolicy" component={RefundPolicyScreen} />
        <Stack.Screen name="ContactUs" component={ContactUsScreen} />

        {/* ── Vendor ── */}
        <Stack.Screen name="VendorHome"          component={VendorHomeScreen} />
        <Stack.Screen name="DPHome"               component={DPHomeScreen} />
        <Stack.Screen name="DPVehicleDetails"      component={DPVehicleDetailsScreen} />
        <Stack.Screen name="DPDocumentUpload"      component={DPDocumentUploadScreen} />
        <Stack.Screen name="DPPendingVerification" component={DPPendingVerificationScreen} />
        <Stack.Screen name="DPOrderOffer"  component={DPOrderOfferScreen} />
        <Stack.Screen name="DPActiveOrder" component={DPActiveOrderScreen} />
        <Stack.Screen name="DPDeliveryOtp" component={DPDeliveryOtpScreen} />
        <Stack.Screen name="DPPickup" component={DPPickupScreen} />
        <Stack.Screen name="DPProfile" component={DPProfileScreen} />
        <Stack.Screen name="DPHelp"    component={DPHelpScreen} />
        <Stack.Screen name="DPWeek" component={DPWeekScreen} />
        <Stack.Screen name="DPEarnings" component={DPEarningsScreen} />
        <Stack.Screen name="DPAvailability" component={DPAvailabilityScreen} />
        <Stack.Screen name="DPPayout" component={DPPayoutScreen} />
        <Stack.Screen name="DPTakeOver" component={DPTakeOverScreen} />
        <Stack.Screen name="DPDeposit" component={DPDepositScreen} />
        <Stack.Screen name="DPReferral" component={DPReferralScreen} />
        <Stack.Screen name="DPNotifications" component={DPNotificationsScreen} />
        <Stack.Screen name="VendorOrders"        component={VendorOrdersScreen} />
        <Stack.Screen name="VendorCoupons"       component={Wide.Coupons} />
        <Stack.Screen name="VendorAgreement"     component={Wide.Agreement} />
        <Stack.Screen name="VendorInsights"      component={Wide.Insights} />
        <Stack.Screen name="VendorCouponForm"    component={Wide.CouponForm} />
        <Stack.Screen name="VendorCouponScan"    component={VendorCouponScanScreen} />
        <Stack.Screen name="VendorOrderDetail"   component={Wide.OrderDetail} />
        <Stack.Screen name="VendorProducts"      component={VendorProductsScreen} />
        <Stack.Screen name="VendorAddProduct"    component={Wide.AddProduct} />
        <Stack.Screen name="VendorEditProduct"   component={Wide.EditProduct} />
        <Stack.Screen name="VendorWallet"        component={VendorWalletScreen} />
        <Stack.Screen name="VendorProfile"       component={VendorProfileScreen} />
        <Stack.Screen name="VendorRegister"      component={Wide.Register} />
        <Stack.Screen name="VendorNotifications" component={Wide.Notifications} />
        <Stack.Screen name="VendorHelp"          component={Wide.Help} />
        <Stack.Screen name="VendorEditShop"      component={Wide.EditShop} />
        <Stack.Screen name="VendorLoginNumber"   component={Wide.LoginNumber} />
        <Stack.Screen name="VendorPrinter"       component={Wide.Printer} />

      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
      <LanguageProvider>
      <ErrorBoundary>
      <CartProvider>
        <AppNavigator />
        <OrderAnnouncer />
        <AlertHost />
      </CartProvider>
      </ErrorBoundary>
      </LanguageProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}