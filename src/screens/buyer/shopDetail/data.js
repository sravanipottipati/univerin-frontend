// Part of ShopDetailScreen (split out of ShopDetailScreen.js, no change in behaviour).
// Fixed lists and helpers: category names, price and discount formatting, card width.
import { Dimensions } from 'react-native';
import { foodName, categoryEmoji } from '../../../i18n/foodNames';

export const DEFAULT_PRODUCT_IMG = require('../../../../assets/default_product.png');

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2;

export const CATEGORY_LABELS = {
  all:              { label: 'All Items',             emoji: '🍽' },
  supermarket:      { label: 'All Items',             emoji: '🛒' },
  groceries:        { label: 'Groceries & Staples',   emoji: '🌾' },
  staples:          { label: 'Groceries & Staples',   emoji: '🌾' },
  dal_pulses:       { label: 'Dal & Pulses',          emoji: '🫘' },
  oils:             { label: 'Oils & Ghee',           emoji: '🫙' },
  sugar_salt:       { label: 'Sugar & Salt',          emoji: '🧂' },
  spices:           { label: 'Spices',                emoji: '🌶' },
  flour:            { label: 'Flour & Grains',        emoji: '🌾' },
  rice_grains:      { label: 'Rice & Grains',         emoji: '🌾' },
  beverages:        { label: 'Beverages',             emoji: '🧃' },
  snacks:           { label: 'Snacks & Packaged',     emoji: '🍿' },
  packaged:         { label: 'Packaged Food',         emoji: '🥫' },
  dairy_eggs:       { label: 'Dairy & Eggs',          emoji: '🥛' },
  milk:             { label: 'Milk',                  emoji: '🥛' },
  curd:             { label: 'Curd & Yogurt',         emoji: '🥣' },
  butter:           { label: 'Butter & Cheese',       emoji: '🧈' },
  paneer:           { label: 'Paneer',                emoji: '🧀' },
  ghee:             { label: 'Ghee',                  emoji: '🫙' },
  dairy:            { label: 'Dairy',                 emoji: '🥛' },
  eggs:             { label: 'Eggs',                  emoji: '🥚' },
  personal_care:    { label: 'Personal Care',         emoji: '🧴' },
  cleaning:         { label: 'Household Cleaning',    emoji: '🧹' },
  baby_kids:        { label: 'Baby & Kids',           emoji: '👶' },
  stationery:       { label: 'Fancy & Stationery',    emoji: '✏️' },
  health_wellness:  { label: 'Health & Wellness',     emoji: '💊' },
  frozen:           { label: 'Frozen & Chilled',      emoji: '🧊' },
  grocery:          { label: 'Grocery',               emoji: '🛒' },
  chips:            { label: 'Chips',                 emoji: '🥔' },
  namkeen:          { label: 'Namkeen',               emoji: '🍿' },
  soft_drinks:      { label: 'Soft Drinks',           emoji: '🥤' },
  chocolates:       { label: 'Chocolates',            emoji: '🍫' },
  juices:           { label: 'Juices',                emoji: '🧃' },
  water:            { label: 'Water',                 emoji: '💧' },
  restaurant:       { label: 'All Items',             emoji: '🍽' },
  breakfast:        { label: 'Breakfast',             emoji: '🍳' },
  lunch:            { label: 'Lunch',                 emoji: '🍛' },
  dinner:           { label: 'Dinner',                emoji: '🌙' },
  vegetarian:       { label: 'Vegetarian',            emoji: '🥗' },
  non_vegetarian:   { label: 'Non-Veg',               emoji: '🍗' },
  tiffins_snacks:   { label: 'Tiffins & Snacks',      emoji: '🥙' },
  beverages_juices: { label: 'Beverages & Juices',    emoji: '🥤' },
  desserts_sweets:  { label: 'Desserts & Sweets',     emoji: '🍮' },
  combos:           { label: 'Combos & Meals',        emoji: '🍱' },
  main_course:      { label: 'Main Course',           emoji: '🍛' },
  biryani:          { label: 'Biryani',               emoji: '🍚' },
  rice:             { label: 'Rice',                  emoji: '🍚' },
  starters:         { label: 'Starters',              emoji: '🥗' },
  desserts:         { label: 'Desserts',              emoji: '🍮' },
  drinks:           { label: 'Drinks',                emoji: '🥤' },
  fast_food:        { label: 'All Items',             emoji: '🍔' },
  burgers:          { label: 'Burgers',               emoji: '🍔' },
  pizza:            { label: 'Pizza',                 emoji: '🍕' },
  fries_sides:      { label: 'Fries & Sides',         emoji: '🍟' },
  wraps_rolls:      { label: 'Wraps & Rolls',         emoji: '🌯' },
  fried_chicken:    { label: 'Fried Chicken',         emoji: '🍗' },
  hot_dogs:         { label: 'Hot Dogs & Sandwiches', emoji: '🌭' },
  chinese:          { label: 'All Items',             emoji: '🥡' },
  chinese_rice:     { label: 'Rice',                  emoji: '🍚' },
  noodles:          { label: 'Noodles',               emoji: '🍜' },
  manchurian:       { label: 'Manchurian & Starters', emoji: '🥢' },
  momos:            { label: 'Momos',                 emoji: '🥟' },
  soups:            { label: 'Soups',                 emoji: '🍲' },
  chilli_dishes:    { label: 'Chilli Dishes',         emoji: '🌶' },
  bakery:           { label: 'All Items',             emoji: '🎂' },
  cakes:            { label: 'Cakes',                 emoji: '🎂' },
  breads:           { label: 'Breads & Loaves',       emoji: '🍞' },
  puffs:            { label: 'Puffs & Savouries',     emoji: '🥐' },
  biscuits_cookies: { label: 'Biscuits & Cookies',    emoji: '🍪' },
  cookies:          { label: 'Cookies',               emoji: '🍪' },
  sweets_mithais:   { label: 'Sweets & Mithais',      emoji: '🍬' },
  hot_snacks:       { label: 'Hot Snacks',            emoji: '🍿' },
  rusks:            { label: 'Rusks & Toast',         emoji: '🍞' },
  pastries:         { label: 'Pastries & Tarts',      emoji: '🧁' },
  festival:         { label: 'Festival Specials',     emoji: '🎉' },
  buns:             { label: 'Buns',                  emoji: '🥐' },
  vegetables:       { label: 'All Vegetables',        emoji: '🥦' },
  leafy_greens:     { label: 'Leafy Vegetables',      emoji: '🥬' },
  root_vegetables:  { label: 'Root Vegetables',       emoji: '🥕' },
  gourds:           { label: 'Gourds & Squash',       emoji: '🥒' },
  beans_pods:       { label: 'Beans & Pods',          emoji: '🫘' },
  stem_flower:      { label: 'Stem & Flower',         emoji: '🥦' },
  tomatoes:         { label: 'Tomato & Capsicum',     emoji: '🍅' },
  exotic_veg:       { label: 'Exotic & Specialty',    emoji: '🍄' },
  herbs:            { label: 'Herbs & Aromatics',     emoji: '🌿' },
  onions:           { label: 'Onions',                emoji: '🧅' },
  potatoes:         { label: 'Potatoes',              emoji: '🥔' },
  carrots:          { label: 'Carrots',               emoji: '🥕' },
  cucumber:         { label: 'Cucumber',              emoji: '🥒' },
  brinjal:          { label: 'Brinjal',               emoji: '🍆' },
  chillies:         { label: 'Chillies',              emoji: '🌶' },
  ice_cream:        { label: 'All Items',             emoji: '🍦' },
  scoops:           { label: 'Ice Cream Scoops',      emoji: '🍨' },
  shakes:           { label: 'Shakes & Floats',       emoji: '🥤' },
  sundaes:          { label: 'Sundaes & Splits',      emoji: '🍧' },
  kulfi:            { label: 'Kulfi & Indian',        emoji: '🍡' },
  waffles:          { label: 'Waffles & Crepes',      emoji: '🧇' },
  dessert_cakes:    { label: 'Cakes & Dessert Jars',  emoji: '🎂' },
  bulk_packs:       { label: 'Bulk & Party Packs',    emoji: '📦' },
  fruits:           { label: 'All Fruits',            emoji: '🍎' },
  common_fruits:    { label: 'Common Indian Fruits',  emoji: '🍌' },
  citrus:           { label: 'Citrus Fruits',         emoji: '🍊' },
  tropical:         { label: 'Tropical Fruits',       emoji: '🍍' },
  temperate:        { label: 'Temperate Fruits',      emoji: '🍇' },
  berries:          { label: 'Berries & Small',       emoji: '🍓' },
  dry_fruits:       { label: 'Dry Fruits & Nuts',     emoji: '🥜' },
  exotic_fruits:    { label: 'Exotic & Imported',     emoji: '🥝' },
  seasonal:         { label: 'Seasonal Specials',     emoji: '🥭' },
  bananas:          { label: 'Bananas',               emoji: '🍌' },
  apples:           { label: 'Apples',                emoji: '🍎' },
  mangoes:          { label: 'Mangoes',               emoji: '🥭' },
  grapes:           { label: 'Grapes',                emoji: '🍇' },
  melons:           { label: 'Melons',                emoji: '🍉' },
  exotic:           { label: 'Exotic',                emoji: '🍍' },
  fresh_leafies:    { label: 'Fresh Leafies',         emoji: '🥬' },
  fresh_veggies:    { label: 'Fresh Veggies',         emoji: '🥕' },
  masala_powders:   { label: 'Masala & Spice Powders',emoji: '🌶' },
  other:            { label: 'Other',                 emoji: '📦' },
};

// Menu section tab: food categories (saved by name, e.g. "Biryani & Rice")
// get their Telugu name and food icon; older key-style categories keep
// their label; anything else shows as typed with a plate icon.
export const getCatLabel = (cat, lang, t) => {
  if (cat === 'all') return { label: t('shop.allItems'), emoji: '🍽️' };
  if (/[A-Z ]|&/.test(cat)) return { label: foodName(cat, lang), emoji: categoryEmoji(cat) };
  const info = CATEGORY_LABELS[cat];
  if (!info) return { label: cat.charAt(0).toUpperCase() + cat.slice(1).replace(/_/g, ' '), emoji: '🍽️' };
  return info;
};

export const getDiscount = (price, mrp) => {
  if (!mrp || !price) return null;
  const p = parseFloat(price);
  const m = parseFloat(mrp);
  if (m <= p) return null;
  return Math.round(((m - p) / m) * 100);
};

export const formatPrice = (price) => {
  const p = parseFloat(price);
  return p % 1 === 0 ? `₹${Math.round(p)}` : `₹${p.toFixed(2)}`;
};
