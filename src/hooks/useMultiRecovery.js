// If the app closed during a multi-shop payment, finds the paid orders when the buyer comes back.
import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { checkLastPayment } from '../utils/multiShop';

export default function useMultiRecovery(navigation) {
  const { user } = useAuth();
  const { clearShopCart } = useCart();
  useFocusEffect(useCallback(() => {
    let live = true;
    if (user?.user_type === 'buyer') {
      checkLastPayment(user.id).then((r) => {
        if (r.state !== 'paid') return;
        r.vendorIds.forEach((id) => clearShopCart(id));
        if (live) navigation.navigate('MultiOrder', { checkoutId: r.checkout.checkout_id, fresh: true });
      }).catch(() => {});
    }
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]));
}
