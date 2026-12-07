import { useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { getDevicePosition, describePosition } from '../utils/location';

// Straight-line distance between two points in metres.
export function distanceMetres(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Keeps the buyer's location fresh, the way delivery apps do:
 *  - when the screen opens,
 *  - when the app comes back to the foreground,
 *  - every `intervalMs` while the screen stays open.
 * Calls onMove({ lat, lng, address, town }) only on the first fix and
 * when the buyer has moved more than `minMoveMetres`, so the shop list
 * does not reload while they sit still.
 */
export function useAutoLocation({
  enabled,
  onMove,
  intervalMs = 60 * 1000,
  minMoveMetres = 300,
}) {
  const lastAppliedRef = useRef(null);
  const busyRef = useRef(false);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const check = useCallback(async ({ force = false } = {}) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const asked = await Location.requestForegroundPermissionsAsync();
        status = asked.status;
      }
      if (status !== 'granted') return;
      if (!(await Location.hasServicesEnabledAsync())) return;

      const pos = await getDevicePosition();
      if (!pos) return;
      const here = { lat: pos.latitude, lng: pos.longitude };

      if (!force && distanceMetres(lastAppliedRef.current, here) < minMoveMetres) {
        return;
      }
      const { town, address } = await describePosition(here.lat, here.lng);
      lastAppliedRef.current = here;
      onMoveRef.current?.({ ...here, town, address });
    } catch (e) {
      console.log('Auto location check failed:', e.message);
    } finally {
      busyRef.current = false;
    }
  }, [minMoveMetres]);

  useEffect(() => {
    if (!enabled) return undefined;
    check();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') check();
    }, intervalMs);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled, intervalMs, check]);

  return { recheck: () => check({ force: true }) };
}
