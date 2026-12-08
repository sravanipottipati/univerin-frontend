// Buyer customisation helpers (Dec 2026). The server checks every choice and
// sets the price; these only shape data for display and for sending back.

// Stored lines -> selection the server accepts (cart "+", reorder).
export const selectionFromLines = (lines) =>
  (lines || []).map(l => (l.choices
    ? { group: l.group, choices: l.choices }
    : { group: l.group, text: l.text ?? l.value ?? '' }));

// One readable line per group: "Egg choice: Eggless (+₹50)".
export const customisationRows = (lines) =>
  (lines || []).filter(l => l && l.value).map(l => {
    const extra = parseFloat(l.price) || 0;
    return `${l.group}: ${l.value}${extra > 0 ? ` (+₹${extra % 1 ? extra.toFixed(2) : extra})` : ''}`;
  });

export const extraPrice = (definition, picks) => {
  let total = 0;
  for (const g of definition || []) {
    if (g.type !== 'single' && g.type !== 'multi') continue;
    const chosen = picks[g.name] || [];
    for (const o of g.options || []) {
      if (chosen.includes(o.name)) total += parseFloat(o.price) || 0;
    }
  }
  return total;
};

// Templates from sir's Food & Beverage Category Master. Size, cake weight
// and glass size are variants (each with its own price), not options here.
// Prices start at 0 for the seller to fill in.
const opt = (...names) => names.map(name => ({ name, price: '0' }));
export const CUSTOMISATION_TEMPLATES = {
  bakery: [
    { name: 'Flavour', type: 'single', required: true, options: opt('Chocolate', 'Vanilla', 'Butterscotch', 'Pineapple', 'Black Forest') },
    { name: 'Egg choice', type: 'single', required: true, options: opt('With egg', 'Eggless') },
    { name: 'Message on cake', type: 'text', required: false, max_length: 30 },
    { name: 'Delivery date & time', type: 'schedule', required: true },
  ],
  cafe: [
    { name: 'Serving temperature', type: 'single', required: true, options: opt('Hot', 'Cold') },
    { name: 'Milk choice', type: 'single', required: false, options: opt('Regular milk', 'Skimmed milk', 'Oat milk') },
    { name: 'Sugar level', type: 'single', required: true, options: opt('No sugar', 'Less sugar', 'Normal', 'Extra sugar') },
    { name: 'Extra shots', type: 'multi', required: false, options: opt('Extra espresso shot') },
    { name: 'Toppings & add-ons', type: 'multi', required: false, options: opt('Whipped cream', 'Chocolate syrup', 'Caramel') },
  ],
  juice_shop: [
    { name: 'Sugar level', type: 'single', required: true, options: opt('No sugar', 'Less sugar', 'Normal') },
    { name: 'Ice preference', type: 'single', required: true, options: opt('No ice', 'Less ice', 'Normal ice') },
    { name: 'Extra fruits', type: 'multi', required: false, options: opt('Extra fruit pieces') },
    { name: 'Toppings', type: 'multi', required: false, options: opt('Dry fruits', 'Ice cream scoop', 'Honey') },
  ],
};

export const TEMPLATE_LABEL = { bakery: 'Bakery', cafe: 'Cafe', juice_shop: 'Juice Shop' };

// Delivery date & time choices: today + next 6 days, 2-hour slots.
export const scheduleDays = () => {
  const out = [];
  const fmt = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    out.push(i === 0 ? `Today (${fmt(d)})` : i === 1 ? `Tomorrow (${fmt(d)})` : fmt(d));
  }
  return out;
};
export const SCHEDULE_SLOTS = ['8–10 AM', '10 AM–12 PM', '12–2 PM', '2–4 PM', '4–6 PM', '6–8 PM', '8–10 PM'];
