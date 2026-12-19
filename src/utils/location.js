import * as Location from 'expo-location';
import { townOf } from './townArea';

// The location prompt is shown at most once per app session. Android shows
// it again whenever the app asks while permission is not granted (for
// example after "Only this time" or "Don't allow"), so screens that load
// on their own must not ask repeatedly. Buttons the buyer taps ("Use my
// location") may still ask; they pass { ask: true, force: true }.
let askedThisSession = false;

/**
 * Returns 'granted' | 'denied' | 'undetermined'.
 *  ask:   may show the system prompt (once per session unless force)
 *  force: the buyer tapped a location button, so asking is expected
 */
export async function locationPermission({ ask = false, force = false } = {}) {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    if (current.status === 'granted') return 'granted';
    if (!ask || !current.canAskAgain) return current.status;
    if (askedThisSession && !force) return current.status;
    askedThisSession = true;
    const asked = await Location.requestForegroundPermissionsAsync();
    return asked.status;
  } catch (e) {
    return 'denied';
  }
}

// Reject a promise that takes too long (GPS can hang indoors).
const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Location timeout')), ms)
    ),
  ]);

/**
 * Best-effort device position. Tries, in order:
 *  1. a recent cached fix (instant, works indoors),
 *  2. a fresh GPS + network fix (time-limited),
 *  3. a quick network-only fix,
 *  4. any older cached fix.
 * Returns { latitude, longitude } or null. Never throws.
 * Callers must have location permission already.
 *
 * precise: true is for delivery addresses and pins. It accepts only a
 * fix within about 100 m and skips the rough network-only and old-cache
 * steps, so a delivery never goes to a location kilometres away.
 */
export async function getDevicePosition({ timeoutMs = 12000, precise = false } = {}) {
  try {
    const recent = await Location.getLastKnownPositionAsync(
      precise
        ? { maxAge: 2 * 60 * 1000, requiredAccuracy: 100 }
        : { maxAge: 5 * 60 * 1000, requiredAccuracy: 3000 }
    );
    if (recent?.coords) return recent.coords;
  } catch (e) {}

  try {
    const fresh = await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced,
      }),
      precise ? Math.max(timeoutMs, 15000) : timeoutMs
    );
    if (fresh?.coords) return fresh.coords;
  } catch (e) {
    console.log('Fresh location failed:', e.message);
  }

  if (precise) {
    // One more try without GPS-only accuracy, but never a rough or old fix.
    try {
      const balanced = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        10000
      );
      if (balanced?.coords) return balanced.coords;
    } catch (e) {}
    return null;
  }

  try {
    const quick = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }),
      6000
    );
    if (quick?.coords) return quick.coords;
  } catch (e) {}

  try {
    const older = await Location.getLastKnownPositionAsync();
    if (older?.coords) return older.coords;
  } catch (e) {}

  return null;
}

/**
 * Town and address for a position. Some Android phones return nothing
 * from the geocoder; then town and address are empty strings and the
 * caller still uses the coordinates. Never throws.
 */
export async function describePosition(latitude, longitude) {
  // `area` is the UNIVERIN town of this place; it goes before the village name the phone gives.
  const [place, area] = await Promise.all([phonePlace(latitude, longitude), townOf(latitude, longitude)]);
  return { ...place, town: area || place.town, area };
}

async function phonePlace(latitude, longitude) {
  try {
    const results = await withTimeout(
      Location.reverseGeocodeAsync({ latitude, longitude }),
      6000
    );
    const place = results && results[0];
    if (place) {
      const town =
        place.city || place.district || place.subregion || place.region || '';
      // Prefer the phone's full address line ("4-59, Govindampalle,
      // Andhra Pradesh 516110, India"): it names the village after the
      // door number, the way people know their address. The separate
      // fields often give the mandal instead of the village.
      const formatted = (place.formattedAddress || '')
        .replace(/,?\s*India\s*$/i, '')
        .trim();
      if (formatted) return { town, address: formatted };

      const parts = [place.name, place.street, place.district, place.city, place.region]
        .filter(Boolean)
        .filter((value, index, all) => all.indexOf(value) === index);
      return { town, address: parts.join(', ') || town };
    }
  } catch (e) {
    console.log('Reverse geocode failed:', e.message);
  }
  return { town: '', address: '' };
}
