// Instant app (25 Dec 2026): how good is the internet right now?
// Slow (2G/3G or a weak connection) -> smaller photos and no menu pre-loading.
import NetInfo from '@react-native-community/netinfo';

let slow = false;
let online = true;
NetInfo.addEventListener((s) => {
  online = s.isConnected !== false;
  const gen = s.details && s.details.cellularGeneration;
  slow = s.type === 'cellular' && (gen === '2g' || gen === '3g');
});

export const isSlow = () => slow;
export const isOnline = () => online;
