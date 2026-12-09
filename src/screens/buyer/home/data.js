// Part of the Home screen (split out of HomeScreen.js, no change in behaviour).
// Fixed lists and helpers for the Home screen: shop types, categories, offers, town locations.

export const DEFAULT_RADIUS = 20;

export const TEAL       = '#1669ef';

export const GRAY       = '#9CA3AF';

export const DARK       = '#111827';

// Home page (Dec 2026, sir's design): the four food business types.
export const BUSINESS_TYPES = [
  { id: 'restaurant', label: 'Restaurants', sub: 'Meals, Biryani, Curries & More',   emoji: '🍛', bg: '#FFF1E6' },
  { id: 'bakery',     label: 'Bakeries',    sub: 'Cakes, Breads, Puffs & More',      emoji: '🍰', bg: '#FDECF2' },
  { id: 'cafe',       label: 'Cafes',       sub: 'Coffee, Snacks, Burgers & More',   emoji: '☕', bg: '#EEEBFB' },
  { id: 'juice_shop', label: 'Juice Shops', sub: 'Fresh Juices, Milkshakes & More',  emoji: '🥤', bg: '#EAF7E6' },
];

// "Explore by Category": each opens search for that kind of food.
export const EXPLORE = [
  { label: 'home.explore.biryani', q: 'Biryani',   emoji: '🍗', bg: '#FFF1E6' },
  { label: 'home.explore.meals', q: 'Meals',     emoji: '🍱', bg: '#FFF1E6' },
  { label: 'home.explore.fastFood', q: 'Fast Food', emoji: '🍔', bg: '#FFF7E0' },
  { label: 'home.explore.cakes', q: 'Cakes',     emoji: '🎂', bg: '#FDECF2' },
  { label: 'home.explore.coffee', q: 'Coffee',    emoji: '☕', bg: '#EEEBFB' },
  { label: 'home.explore.juices', q: 'Juice',     emoji: '🧃', bg: '#EAF7E6' },
];

export const CATEGORIES = [
  { id: 'all', label: 'All', icon: 'grid', color: '#1669ef', bg: '#eff6ff' },
  { id: 'restaurant',  label: 'Restaurant',   icon: 'restaurant',  color: '#dc2626', bg: '#FEF2F2' },
  { id: 'bakery',      label: 'Bakery',       icon: 'cafe',        color: '#d97706', bg: '#FFFBEB' },
  { id: 'cafe',        label: 'Cafe',         icon: 'cafe-outline', color: '#92400E', bg: '#FFFBEB' },
  { id: 'juice_shop',  label: 'Juice Shop',   icon: 'beer-outline', color: '#15803D', bg: '#F0FDF4' },
];

export const TYPE_EMOJI = { restaurant: '🍛', bakery: '🍰', cafe: '☕', juice_shop: '🥤' };

// Up to three tags for a shop card: its cuisines, then its menu sections.
export const shopTags = (shop) => {
  const tags = [];
  const add = (t) => { if (t && !tags.includes(t) && tags.length < 3) tags.push(t); };
  for (const p of shop.products || []) if (p.cuisine) add(p.cuisine);
  for (const p of shop.products || []) if (p.category && !/^[a-z_]+$/.test(p.category)) add(p.category);
  if (!tags.length) add(CATEGORIES.find(c => c.id === shop.category)?.label || shop.category);
  return tags;
};

export const TOWN_COORDS = {
  'nellore':   { lat: 14.4426, lng: 79.9865 },
  'warangal':  { lat: 17.9784, lng: 79.5941 },
  'hyderabad': { lat: 17.3850, lng: 78.4867 },
  'vizag':     { lat: 17.6868, lng: 83.2185 },
  'tirupati':  { lat: 13.6288, lng: 79.4192 },
  'guntur':    { lat: 16.3067, lng: 80.4365 },
  'kadapa':    { lat: 14.4674, lng: 78.8241 },
  'default':   { lat: 14.4426, lng: 79.9865 },
};

export const getTownCoords = (townName) => {
  const key = (townName || '').toLowerCase();
  return TOWN_COORDS[key] || TOWN_COORDS['default'];
};

export const isCoordInIndia = (lat, lng) =>
  lat >= 6.0 && lat <= 37.0 && lng >= 68.0 && lng <= 97.0;
