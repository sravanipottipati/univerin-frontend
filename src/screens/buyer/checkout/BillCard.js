// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '../../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../i18n';
import CardHead from '../../../components/CardHead';
import { styles } from './styles';

// Bill details: items, delivery fee, platform fee, savings and total.
export default function BillCard({
  shop, shopHasGST, subtotal, calcDistance, distance, deliveryInfo,
  deliveryFeeGST, platformFeeGST, totalSavings, total, quote, waiting,
}) {
  const { t } = useLanguage();
  if (quote) return <ServerBill quote={quote} calcDistance={calcDistance} distance={distance} />;
  // New billing, but the server's bill is not here yet: never show the old amounts meanwhile.
  if (waiting) {
    return (
      <View style={styles.card}>
        <CardHead icon="document-text-outline" title={t('checkout.bill')} />
        <Text style={styles.billLabel}>{t('checkout.billSoon')}</Text>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <CardHead icon="document-text-outline" title={t('checkout.bill')} />
      {shopHasGST && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
          <Ionicons name="checkmark-circle" size={14} color="#16A34A" />
          <Text style={{ fontSize: 12, color: '#15803D', fontWeight: '600', flexShrink: 1 }}>{t('checkout.gstShop', { gstin: shop.gstin })}</Text>
        </View>
      )}
      <View style={styles.billRow}>
        <Text style={styles.billLabel}>{t('checkout.itemsTotal')}{shopHasGST ? t('checkout.inclGst') : ''}</Text>
        <Text style={styles.billValue}>₹{subtotal % 1 === 0 ? subtotal.toFixed(0) : subtotal.toFixed(1)}</Text>
      </View>
      <View style={styles.billRow}>
        <View>
          <Text style={styles.billLabel}>{t('checkout.deliveryFee')}</Text>
          <Text style={styles.billLabelSub}>{calcDistance ? t('checkout.kmAway', { km: calcDistance }) : (distance ? t('checkout.kmAway', { km: distance }) : '')}</Text>
        </View>
        {deliveryInfo.isFree
          ? <Text style={styles.billValueFree}>{t('checkout.free')}</Text>
          : <Text style={styles.billValue}>₹{deliveryFeeGST}</Text>
        }
      </View>
      <View style={styles.billRow}>
        <Text style={styles.billLabel}>{t('checkout.platformFee')}</Text>
        <Text style={styles.billValue}>₹{platformFeeGST}</Text>
      </View>
      <View style={styles.divider} />
      {totalSavings > 0 && (
        <View style={styles.savingsBanner}>
          <Text style={styles.savingsText}>{t('checkout.saved', { amount: totalSavings })}</Text>
        </View>
      )}
      <View style={styles.billTotalRow}>
        <Text style={styles.billTotalLabel}>{t('checkout.totalAmount')}</Text>
        <Text style={styles.billTotalValue}>₹{total % 1 === 0 ? total.toFixed(0) : total.toFixed(1)}</Text>
      </View>
    </View>
  );
}

// Billing phase 1: the bill exactly as the server worked it out.
const rupees = (v) => `₹${Number(v).toFixed(2)}`;

export function ServerBill({ quote, calcDistance, distance, feeNote, style, children }) {
  const { t } = useLanguage();
  const km = calcDistance || distance;
  const [showTax, setShowTax] = useState(false);
  const taxes = Number(quote.restaurant_gst || 0) + Number(quote.delivery_gst || 0) + (feeNote ? 0 : Number(quote.platform_gst || 0));
  const Row = ({ label, sub, value, free }) => (
    <View style={styles.billRow}>
      <View>
        <Text style={styles.billLabel}>{label}</Text>
        {sub ? <Text style={styles.billLabelSub}>{sub}</Text> : null}
      </View>
      {free
        ? <Text style={styles.billValueFree}>{t('checkout.free')}</Text>
        : <Text style={styles.billValue}>{value}</Text>}
    </View>
  );
  return (
    <View style={[styles.card, style]}>
      <CardHead icon="document-text-outline" title={t('checkout.bill')} />
      <Row label={t('checkout.itemsTotal')} value={rupees(quote.food_value)} />
      {Number(quote.restaurant_discount) > 0 && (
        <Row label={t('checkout.discount')} value={`−${rupees(quote.restaurant_discount)}`} />
      )}
      <Row
        label={t('checkout.deliveryFeeV2')}
        sub={km ? t('checkout.kmAway', { km }) : ''}
        free={quote.free_delivery}
        value={rupees(quote.customer_delivery_fee)}
      />
      {feeNote ? <Text style={styles.billLabelSub}>{feeNote}</Text> : (
        Number(quote.platform_fee) > 0 && <Row label={t('checkout.platformFeeV2')} value={rupees(quote.platform_fee)} />
      )}
      {/* Founder, 30 Dec 2026: all GST in one line; tap to see each part. */}
      <TouchableOpacity onPress={() => setShowTax((x) => !x)} activeOpacity={0.7}>
        <View style={styles.billRow}>
          <View>
            <Text style={styles.billLabel}>{t('checkout.taxes')} <Ionicons name={showTax ? 'chevron-up' : 'chevron-down'} size={13} /></Text>
            {!showTax && <Text style={styles.billLabelSub}>{t('checkout.taxesSub')}</Text>}
          </View>
          <Text style={styles.billValue}>{rupees(taxes)}</Text>
        </View>
      </TouchableOpacity>
      {showTax && (
        <View style={{ paddingLeft: 12 }}>
          <Row label={withRate(t('checkout.foodGst'), quote.gst_rates?.food)} value={rupees(quote.restaurant_gst)} />
          {Number(quote.delivery_gst) > 0 && <Row label={withRate(t('checkout.deliveryGst'), quote.gst_rates?.delivery)} value={rupees(quote.delivery_gst)} />}
          {!feeNote && Number(quote.platform_gst) > 0 && <Row label={withRate(t('checkout.platformGst'), quote.gst_rates?.platform)} value={rupees(quote.platform_gst)} />}
        </View>
      )}
      {Number(quote.univerin_discount) > 0 && (
        <Row label={t('checkout.univerinOffer')} value={`−${rupees(quote.univerin_discount)}`} />
      )}
      <View style={styles.divider} />
      <View style={styles.billTotalRow}>
        <Text style={styles.billTotalLabel}>{t('checkout.totalAmount')}</Text>
        <Text style={styles.billTotalValue}>{rupees(quote.customer_total)}</Text>
      </View>
      {saved(quote) > 0 && (
        <View style={[styles.savingsBanner, { marginTop: 10, marginBottom: 0 }]}>
          <Text style={styles.savingsText}>{t('checkout.youSaved', { amount: rupees(saved(quote)).replace('.00', '') })}</Text>
        </View>
      )}
      {children}
    </View>
  );
}

// "You saved ₹X" (founder, 21 Dec 2026): offers, rewards and the delivery fee the buyer did not pay.
function saved(q) {
  const fee = q.free_delivery ? Number(q.band_delivery_fee || 0) * (1 + Number(q.gst_rates?.delivery || 0) / 100) : 0;
  return Math.round((Number(q.restaurant_discount || 0) + Number(q.univerin_discount || 0) + fee) * 100) / 100;
}

// "GST on food (5%)": the rate comes from the server's bill.
function withRate(label, rate) {
  return rate ? `${label} (${rate}%)` : label;
}
