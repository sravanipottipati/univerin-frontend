// Accept (cooking starts at once), food ready and reject, for the seller's Home and Orders screens.
import { useState } from 'react';
import Alert from '../components/AppAlert';
import client from '../api/client';
import { useLanguage } from '../i18n';
import { getAutoPrint, printOrderTicket } from '../utils/printOrder';
import { directPrint, printerErrorKey } from '../utils/printer';

export const DEFAULT_PREP = 10;

export default function useOrderActions(refresh) {
  const { t } = useLanguage();
  const [busyId, setBusyId] = useState(null);
  const [prep, setPrep] = useState({});
  // The seller's tap wins, then the slowest item's own time, then 10 minutes.
  const prepFor = (o) => prep[o.id] ?? o.suggested_prep_minutes ?? DEFAULT_PREP;
  const choosePrep = (o, minutes) => setPrep((p) => ({ ...p, [o.id]: minutes }));

  const send = async (o, body, failKey, path = 'status') => {
    setBusyId(o.id);
    try {
      await client.post(`/orders/${o.id}/${path}/`, body);
      await refresh();
      return true;
    } catch (e) {
      Alert.alert(t('vorder.error'), e.response?.data?.error || t(failKey));
      return false;
    } finally { setBusyId(null); }
  };

  const accept = async (o) => {
    const ok = await send(o, { status: 'accepted', prep_minutes: prepFor(o) }, 'vorder.updateFailed');
    if (ok && (await getAutoPrint())) {
      // The order is already accepted; a printer problem is only reported.
      printOrderTicket(o, undefined, { auto: true })
        .catch((e) => { if (directPrint && e?.code) Alert.alert(t('prn.title'), t(printerErrorKey(e))); });
    }
  };
  const foodReady = (o) => send(o, {}, 'vorder.updateFailed', 'food-ready');
  const reject = (o, reason) => send(o, { status: 'rejected', reason }, 'vorder.rejectFailed');

  return { busyId, prepFor, choosePrep, accept, foodReady, reject };
}
