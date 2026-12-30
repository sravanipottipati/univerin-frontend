// Part of the Home screen (split out of HomeScreen.js, no change in behaviour).
// Fixed lists and helpers for the Home screen: shop types, categories, offers, town locations.

export const DEFAULT_RADIUS = 20;

export const TEAL       = '#1669ef';

export const GRAY       = '#9CA3AF';

export const DARK       = '#0B1F4D';

// Home page (Dec 2026, sir's design): the four food business types.
export const BUSINESS_TYPES = [
  { id: 'restaurant', label: 'Restaurants', sub: 'Meals, Biryani, Curries & More',   img: require('../../../../assets/categories/restaurant.webp'), emoji: '🍛', bg: '#FFF1E6' },
  { id: 'bakery',     label: 'Bakeries',    sub: 'Cakes, Breads, Puffs & More',      img: require('../../../../assets/categories/bakery.webp'), emoji: '🍰', bg: '#FDECF2' },
  { id: 'cafe',       label: 'Cafes',       sub: 'Coffee, Snacks, Burgers & More',   img: require('../../../../assets/categories/cafe.webp'), emoji: '☕', bg: '#EEEBFB' },
  { id: 'juice_shop', label: 'Juice Shops', sub: 'Fresh Juices, Milkshakes & More',  img: require('../../../../assets/categories/juice_shop.webp'), emoji: '🥤', bg: '#EAF7E6' },
];

// The big dish on top of Home: tiffins in the morning, biryani later, coffee in the evening.
export const heroDish = (hour = new Date().getHours()) =>
  (hour >= 4 && hour < 11 ? BUSINESS_TYPES[0].img : hour >= 16 && hour < 19 ? EXPLORE[4].img : EXPLORE[0].img);

// "Explore by Category": each opens search for that kind of food.
export const EXPLORE = [
  { label: 'home.explore.biryani', q: 'Biryani',   img: require('../../../../assets/categories/biryani.webp'), emoji: '🍗', bg: '#FFF1E6' },
  { label: 'home.explore.meals', q: 'Meals',     img: require('../../../../assets/categories/meals.webp'), emoji: '🍱', bg: '#FFF1E6' },
  { label: 'home.explore.fastFood', q: 'Fast Food', img: require('../../../../assets/categories/fast_food.webp'), emoji: '🍔', bg: '#FFF7E0' },
  { label: 'home.explore.cakes', q: 'Cakes',     img: require('../../../../assets/categories/cakes.webp'), emoji: '🎂', bg: '#FDECF2' },
  { label: 'home.explore.coffee', q: 'Coffee',    img: require('../../../../assets/categories/coffee.webp'), emoji: '☕', bg: '#EEEBFB' },
  { label: 'home.explore.juices', q: 'Juice',     img: require('../../../../assets/categories/juices.webp'), emoji: '🧃', bg: '#EAF7E6' },
];

export const CATEGORIES = [
  { id: 'all', label: 'All', icon: 'grid', color: '#1669ef', bg: '#EAF1FE' },
  { id: 'restaurant',  label: 'Restaurant',   icon: 'restaurant',  color: '#dc2626', bg: '#FEF2F2' },
  { id: 'bakery',      label: 'Bakery',       icon: 'cafe',        color: '#d97706', bg: '#FFFBEB' },
  { id: 'cafe',        label: 'Cafe',         icon: 'cafe-outline', color: '#92400E', bg: '#FFFBEB' },
  { id: 'juice_shop',  label: 'Juice Shop',   icon: 'beer-outline', color: '#15803D', bg: '#F0FDF4' },
];

export const TYPE_EMOJI = { restaurant: '🍛', bakery: '🍰', cafe: '☕', juice_shop: '🥤' };

// Up to three tags for a shop card: its cuisines, then its menu sections.
export const shopTags = (shop) => {
  if (Array.isArray(shop.tags) && shop.tags.length) return shop.tags.slice(0, 3);   // light home list (30 Dec 2026)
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
