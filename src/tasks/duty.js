import AsyncStorage from '@react-native-async-storage/async-storage';

// What the partner last chose on this phone: 'on' or 'off'. Location sharing is never
// started again by itself after the partner went Offline or logged out.
const DUTY_KEY = 'dp_duty_choice';

export const saveDutyChoice = (choice) => AsyncStorage.setItem(DUTY_KEY, choice).catch(() => {});
export const readDutyChoice = () => AsyncStorage.getItem(DUTY_KEY).catch(() => null);

/**
 * The phone can stop the location task by itself (low memory, app restart), while the
 * server still has the partner Online. Decide what the home screen should do:
 * 'online' | 'resume' (Online, start location again) | 'stop' (Offline, stop location) | 'offline'
 */
export function dutyAction({ serverOnline, running, choice, activeDeliveries }) {
  if (serverOnline) {
    if (running) return 'online';
    return choice === 'off' ? 'offline' : 'resume';
  }
  if (!running) return 'offline';
  // Set Offline by the server or an admin. The buyer still follows a delivery in progress.
  return activeDeliveries > 0 ? 'online' : 'stop';
}
