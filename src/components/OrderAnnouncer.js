// Reads new orders aloud anywhere in the seller app (not only on the Orders screen), 13 Dec 2026.
// Runs while the app is open in the foreground; a closed or background app gets the push notification sound.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n';
import { announce, canSpeak, getAnnounce } from '../utils/announceOrders';

const EVERY_MS = 15000;

export default function OrderAnnouncer() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const seen = useRef(new Set());
  const primed = useRef(false);
  const langRef = useRef(lang);
  langRef.current = lang;
  const isVendor = user?.user_type === 'vendor';

  useEffect(() => {
    if (!isVendor || !canSpeak()) return undefined;
    seen.current = new Set();
    primed.current = false;
    let busy = false;
    const check = async () => {
      if (busy || AppState.currentState !== 'active') return;
      busy = true;
      try {
        const res = await client.get('/orders/vendor/');
        const list = Array.isArray(res.data) ? res.data : res.data?.orders || [];
        const fresh = list.filter((o) => o.status === 'placed' && !seen.current.has(o.id));
        list.forEach((o) => seen.current.add(o.id));
        if (primed.current && fresh.length && (await getAnnounce())) await announce(fresh, langRef.current);
        primed.current = true;
      } catch (e) {
        // try again next time
      } finally { busy = false; }
    };
    check();
    const timer = setInterval(check, EVERY_MS);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [isVendor, user?.id]);

  return null;
}
