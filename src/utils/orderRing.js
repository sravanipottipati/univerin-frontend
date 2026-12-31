// Loud UNIVERIN order ring inside the app (founder, 31 Dec 2026: "same loud sound on every device").
// While the rider's app is open, a new offer rings with our own sound at full app volume, even in
// silent mode, without depending on the phone's notification settings. When the app is closed the
// push notification sound still comes as before.
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

let player = null;
const rung = new Set();

async function ready() {
  if (player) return player;
  try { await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' }); } catch {}
  player = createAudioPlayer(require('../../assets/sounds/univerin_order.wav'));
  player.volume = 1.0;
  return player;
}

/** Ring once for each offer id not rung yet. Returns true if it rang. */
export async function ringFor(ids) {
  const fresh = (ids || []).map(String).filter((id) => !rung.has(id));
  if (!fresh.length) return false;
  fresh.forEach((id) => rung.add(id));
  try {
    const p = await ready();
    p.seekTo(0);
    p.play();
    return true;
  } catch { return false; }
}
