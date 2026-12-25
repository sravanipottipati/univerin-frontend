// Simple words for a closed shop (founder, 25 Dec 2026: "terms simple ga artham ayyela").
// The server decides open or closed and why (vendors/hours.py); here we only choose the words.
const DAYS = ['Tomorrow', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// "Tomorrow 9:00 AM" / "Monday 9:00 AM" in the app's language.
export function whenLabel(text, t) {
  const s = String(text || '');
  const d = DAYS.find((x) => s.startsWith(`${x} `));
  return d ? `${t(`day.${d}`)} ${s.slice(d.length + 1)}` : s;
}

export function closedLabel(shop, t) {
  if (!shop || shop.is_open !== false) return t('search.open');
  const at = whenLabel(shop.opens_at, t);
  switch (shop.closed_reason) {
    case 'break': return at ? t('st.break', { time: at }) : t('st.breakNow');
    case 'before_opening': return at ? t('st.opensToday', { time: at }) : t('home.closed');
    case 'after_closing': return at ? t('st.doneToday', { time: at }) : t('st.doneTodayNow');
    case 'holiday': return at ? t('st.holiday', { time: at }) : t('st.holidayNow');
    case 'switched_off': return t('st.off');
    default: return at ? t('shop.closedOpens', { time: at }) : t('home.closed');
  }
}
