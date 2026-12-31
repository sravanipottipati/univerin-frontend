// Where to deliver: saved address, current location, map, or typed. For the multi-shop checkout.
// (CheckoutScreen.js keeps its own copy, so the one-shop checkout is not touched.)
import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '../../../components/AppAlert';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import client from '../../../api/client';
import { useLanguage } from '../../../i18n';
import { globalStore } from '../../../utils/globalStore';
import { describePosition, getDevicePosition } from '../../../utils/location';

const findCoords = async (text) => {
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(text)}&key=AIzaSyCS_YRu6O61LCZn_QlypzjcjSdeRqbQaDI`);
  const at = (await res.json()).results?.[0]?.geometry?.location;
  return at ? { lat: at.lat, lng: at.lng } : null;
};

export default function useDeliveryAddress() {
  const { t } = useLanguage();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddr, setSelectedAddr] = useState(null);
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(null);
  const [finding, setFinding] = useState(false);        // looking up a typed or saved address
  const [locatingCurrent, setLocatingCurrent] = useState(false);
  const request = useRef(0);       // only the newest choice may set the location
  const timer = useRef(null);

  useEffect(() => () => { clearTimeout(timer.current); request.current += 1; }, []);

  const choose = (text, at = null, saved = null) => {
    clearTimeout(timer.current);
    request.current += 1;
    setAddress(text); setCoords(at); setSelectedAddr(saved); setFinding(false);
    return request.current;
  };

  const lookUp = async (text, id) => {
    setFinding(true);
    let at = null;
    try { at = await findCoords(text); } catch { /* shown as "choose on the map" */ }
    if (id !== request.current) return;
    setCoords(at); setFinding(false);
  };

  const pickSaved = (addr) => {
    // The saved exact point first (31 Dec 2026); only an old address without one is looked up.
    const ok = addr && addr.latitude !== null && Number.isFinite(Number(addr.latitude)) && Number.isFinite(Number(addr.longitude));
    if (ok) { choose(addr.full_address, { lat: Number(addr.latitude), lng: Number(addr.longitude) }, addr); return; }
    lookUp(addr.full_address, choose(addr.full_address, null, addr));
  };

  const type = (text) => {
    const id = choose(text);
    if (!text.trim()) return;
    setFinding(true);
    timer.current = setTimeout(() => lookUp(text, id), 700);
  };

  const useCurrent = async () => {
    clearTimeout(timer.current);
    const id = ++request.current;
    setFinding(false); setLocatingCurrent(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const at = await getDevicePosition({ precise: true });
      if (!at) throw new Error('no position');
      const place = await describePosition(at.latitude, at.longitude);
      if (id === request.current) choose(place?.address || '', { lat: at.latitude, lng: at.longitude });
    } catch { Alert.alert(t('common.error'), t('checkout.noLocation')); } finally { setLocatingCurrent(false); }
  };

  useFocusEffect(useCallback(() => {
    // Coming back from the map.
    if (globalStore.checkoutAddress) {
      const text = globalStore.checkoutAddress, at = globalStore.checkoutCoords || null;
      globalStore.checkoutAddress = null;
      globalStore.checkoutCoords = null;
      const id = choose(text, at);
      if (!at) lookUp(text, id);
      return undefined;
    }
    let live = true;
    client.get('/users/addresses/').then((res) => {
      if (!live) return;
      const list = Array.isArray(res.data) ? res.data : [];
      setAddresses(list);
      if (request.current !== 0) return;      // the buyer already chose
      const usual = list.find((a) => a.is_default);
      const last = globalStore.lastPickedLocation;
      if (usual) pickSaved(usual);
      else if (last?.address) choose(last.address, last.lat && last.lng ? { lat: last.lat, lng: last.lng } : null);
    }).catch(() => {});
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));

  return { addresses, selectedAddr, address, coords, finding, locatingCurrent, pickSaved, type, useCurrent };
}
