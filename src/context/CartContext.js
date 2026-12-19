import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import Alert from '../components/AppAlert';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../api/client';
import CustomiseSheet from '../components/CustomiseSheet';
import { translate } from '../i18n';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  // carts = { vendorId: { shop: { id, shop_name }, items: { productId: qty }, products: [] } }
  const [carts, setCarts]   = useState({});
  const [loading, setLoading] = useState(false);
  // Item waiting for the buyer's customisation choices.
  const [customising, setCustomising] = useState(null);
  const inFlightRequest = useRef(null);
  const lastFetchTime = useRef(0);

  useEffect(() => { fetchCartFromDb(); }, []);

  const getHeaders = async () => {
    const token = await AsyncStorage.getItem('access_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // Serialize cart operations to avoid overlapping mutations and stale reads.
  const queue = useRef(Promise.resolve());

  const enqueue = (operation) => {
    const result = queue.current.catch(() => {}).then(operation);
    queue.current = result.catch(() => {});
    return result;
  };

  const loadCart = async () => {
    const headers = await getHeaders();
    if (!headers.Authorization) return;

    const res = await client.get('/orders/cart/', { headers });
    const grouped = {};

    for (const item of (res.data.items || [])) {
      const vid = item.vendor_id;
      if (!grouped[vid]) {
        grouped[vid] = {
          shop: {
            id: vid,
            shop_name: item.vendor_name,
            min_order_value: item.vendor_mov || 0,
            billing: item.vendor_billing || null,      // new billing: GST on food and the platform fee
            latitude: item.vendor_lat,
            longitude: item.vendor_lng,
            gstin: item.vendor_gstin,
          },
          items: {},
          products: [],
          dbItems: [],
        };
      }

      const baseKey = item.variant_id
        ? `${item.product_id}_${item.variant_id}`
        : item.product_id;
      // Differently customised lines of one item are separate cart lines.
      const key = item.custom_key ? `${baseKey}~${item.custom_key}` : baseKey;

      grouped[vid].items[key] = item.quantity;
      grouped[vid].dbItems.push(item);
      grouped[vid].products.push({
        id: key,
        name: item.product_name,
        price: item.product_price,
        mrp: item.product_mrp || null,
        image: item.product_image,
        gst_percentage: item.product_gst || 0,
        gst_pricing_mode: item.product_gst_pricing_mode || 'exclusive',
        variant_id: item.variant_id || null,
        base_product_id: item.product_id,
        customisation: item.customisation || [],
        selection: item.custom_key ? (item.selection || []) : null,
        custom_key: item.custom_key || '',
      });
    }

    setCarts(grouped);
  };

  const fetchCartFromDb = () => enqueue(async () => {
    setLoading(true);
    try {
      await loadCart();
    } catch (err) {
      console.log('fetchCartFromDb error:', err?.response?.data || err.message);
    } finally {
      setLoading(false);
    }
  });

  const askForChoices = (product, shopData, definition, basePrice, title) => setCustomising({
    product, shopData, definition, basePrice,
    title: title || product.name,
    subtitle: shopData?.shop_name || '',
  });

  const addToCart = (product, shopData, selection) => {
    // Customisable item with no choices yet: ask the buyer first.
    const chosen = selection || product.selection;
    if (!chosen && Array.isArray(product.customisations) && product.customisations.length) {
      askForChoices(product, shopData, product.customisations, product.price);
      return Promise.resolve();
    }
    return enqueue(async () => {
      try {
        const headers = await getHeaders();
        if (!headers.Authorization) return;

        await client.post('/orders/cart/add/', {
          product_id: product.base_product_id || product.id,
          variant_id: product.variant_id || null,
          vendor_id: shopData.id,
          quantity: 1,
          price: product.price,
          ...(chosen ? { customisation: chosen } : {}),
        }, { headers });

        await loadCart();
      } catch (err) {
        const data = err?.response?.data;
        console.log('addToCart error:', data || err.message);
        if (data?.needs_customisation) {
          askForChoices(product, shopData, data.customisations, data.base_price, data.product_name);
        } else if (data?.error) {
          Alert.alert(translate('cart.addFailed'), String(data.error));
        }
        await loadCart().catch(() => {});
      }
    });
  };

  const removeFromCart = (product, vendorId) => enqueue(async () => {
    try {
      const headers = await getHeaders();
      if (!headers.Authorization) return;

      // Fetch current DB cart to obtain the authoritative item UUID.
      const res = await client.get('/orders/cart/', { headers });
      const baseId = String(product.base_product_id || product.id).split('~')[0];
      const variantId = product.variant_id ? String(product.variant_id) : null;
      const vid = vendorId ? String(vendorId) : null;
      const customKey = typeof product.custom_key === 'string' ? product.custom_key : null;

      const matches = (res.data.items || []).filter(i => {
        const key = i.variant_id
          ? `${i.product_id}_${i.variant_id}`
          : String(i.product_id);

        return (
          (String(i.product_id) === baseId || key === String(product.id)) &&
          (!vid || String(i.vendor_id) === vid) &&
          (variantId === null || String(i.variant_id) === variantId) &&
          (customKey === null || (i.custom_key || '') === customKey)
        );
      });
      // Prefer the plain line when the caller didn't say which one.
      const item = matches.find(i => !i.custom_key) || matches[0];

      if (!item) {
        await loadCart();
        return;
      }

      if (Number(item.quantity) <= 1) {
        await client.delete(`/orders/cart/remove/${item.id}/`, { headers });
      } else {
        await client.patch(
          `/orders/cart/update/${item.id}/`,
          { quantity: Number(item.quantity) - 1 },
          { headers }
        );
      }

      await loadCart();
    } catch (err) {
      console.log('removeFromCart error:', err?.response?.data || err.message);
      await loadCart().catch(() => {});
    }
  });

  const clearShopCart = (vendorId) => enqueue(async () => {
    try {
      const headers = await getHeaders();
      if (!headers.Authorization) return;
      await client.delete(
        `/orders/cart/clear/?vendor_id=${encodeURIComponent(vendorId)}`,
        { headers }
      );
      await loadCart();
    } catch (err) {
      console.log('clearShopCart error:', err?.response?.data || err.message);
      await loadCart().catch(() => {});
    }
  });

  const clearCart = () => enqueue(async () => {
    try {
      const headers = await getHeaders();
      if (!headers.Authorization) return;
      await client.delete('/orders/cart/clear/', { headers });
      await loadCart();
    } catch (err) {
      console.log('clearCart error:', err?.response?.data || err.message);
      await loadCart().catch(() => {});
    }
  });

  // ── Computed values ───────────────────────────────────────────────────────
  const cartCount = Object.values(carts).reduce((total, shopCart) => {
    return total + Object.values(shopCart.items).reduce((a, b) => a + b, 0);
  }, 0);

  const shopCount = Object.keys(carts).length;

  const cartTotal = Object.values(carts).reduce((total, shopCart) => {
    return total + shopCart.products.reduce((sum, p) => {
      return sum + (shopCart.items[p.id] || 0) * parseFloat(p.price);
    }, 0);
  }, 0);

  // Legacy support — single shop
  const shop     = Object.values(carts)[0]?.shop || null;
  const cart     = Object.values(carts)[0]?.items || {};
  const products = Object.values(carts)[0]?.products || [];

  return (
    <CartContext.Provider value={{
      carts,
      cart,
      shop,
      products,
      loading,
      addToCart,
      removeFromCart,
      clearShopCart,
      clearCart,
      fetchCartFromDb,
      cartCount,
      cartTotal,
      shopCount,
    }}>
      {children}
      <CustomiseSheet
        visible={!!customising}
        title={customising?.title}
        subtitle={customising?.subtitle}
        definition={customising?.definition || []}
        basePrice={customising?.basePrice}
        onClose={() => setCustomising(null)}
        onConfirm={(sel) => {
          const c = customising;
          setCustomising(null);
          if (c) addToCart(c.product, c.shopData, sel);
        }}
      />
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);