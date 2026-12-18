// True when the phone is at the place (about 80 metres). The partner still confirms with the
// swipe, because a shop's or customer's map point can be a little wrong.
import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

const NEAR_M = 80;

export function metres(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
}

export default function useNear(key, lat, lng) {
  const [nearKey, setNearKey] = useState(null);
  useEffect(() => {
    if (!key || lat == null || lng == null) return undefined;
    let live = true;
    let watch = null;
    const place = { lat: Number(lat), lng: Number(lng) };
    (async () => {
      try {
        // Only with the permission already given; never ask here.
        const p = await Location.getForegroundPermissionsAsync();
        if (!live || p.status !== 'granted') return;
        const w = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 15, timeInterval: 5000 }, ({ coords }) => {
          if (!live || (coords.accuracy || 0) > 100) return;
          if (metres({ lat: coords.latitude, lng: coords.longitude }, place) <= NEAR_M) setNearKey(key);
        });
        if (live) watch = w; else w.remove();
      } catch { /* no GPS now: the partner swipes as before */ }
    })();
    return () => { live = false; watch?.remove(); };
  }, [key, lat, lng]);
  return !!key && nearKey === key;
}
