// UNIVERIN design system (Phase 1, approved by the founder on 8 Dec 2026).
// One set of colours, text sizes, corners and spacing for every screen.
export const colors = {
  brand600: '#1669EF', brand700: '#1257C7', brand100: '#D6E4FD', brand50: '#EAF1FE',
  surface: '#FFFFFF', page: '#F5F7FC',
  accent400: '#F2A86E', accent600: '#D45C7A', accent700: '#B83F62', accent50: '#FDF0F3',
  ink: '#0B1F4D', ink2: '#42506F', muted: '#5B6785', disabled: '#9CA3AF',
  line: '#E6EAF2', lineStrong: '#CBD3E3',
  // Website colours (premium look): deep blue tops, sunset for money, sand for the OTP.
  deep: '#0A2472', sun: '#FFB648', sand: '#FFD9A6', rose: '#B5305A',
  success700: '#15803D', success50: '#F0FDF4',
  warning700: '#B45309', warning50: '#FFF7ED',
  danger600: '#DC2626', danger50: '#FEF2F2',
};

// Seven text sizes; nothing smaller than 12.
export const type = {
  caption:  { fontSize: 12, lineHeight: 16 },
  small:    { fontSize: 13, lineHeight: 18 },
  body:     { fontSize: 15, lineHeight: 21 },
  bodyBold: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  title:    { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  heading:  { fontSize: 20, lineHeight: 26, fontWeight: '800' },
  display:  { fontSize: 26, lineHeight: 32, fontWeight: '800' },
};

// Four corner sizes plus fully round (pill also makes circles). Use only these.
// One exception: veg / non-veg marks stay square (borderRadius: 3), as the FSSAI symbol must be a square.
export const radius = { sm: 10, md: 15, lg: 22, pill: 999 };

// Soft shadow for cards, in place of a grey border.
export const lift = { boxShadow: '0px 6px 20px rgba(11,31,77,0.07)' };

// Colour blends from the website. Phones that cannot draw a blend show the plain deep blue.
export const blend = (css, plain) => ({ backgroundColor: plain, experimental_backgroundImage: css });
export const sunset = blend('linear-gradient(125deg, #0A2472 38%, #4A2A6B 78%, #B5305A 118%)', '#0A2472');

export const space = { xs: 4, sm: 10, md: 15, lg: 22, xl: 24 };

// Order status colours, the same on every screen.
export const statusColors = {
  placed:     { text: colors.warning700, bg: colors.warning50 },
  accepted:   { text: colors.brand700,   bg: colors.brand50 },
  preparing:  { text: colors.warning700, bg: colors.warning50 },
  dispatched: { text: colors.brand700,   bg: colors.brand50 },
  delivered:  { text: colors.success700, bg: colors.success50 },
  cancelled:  { text: colors.danger600,  bg: colors.danger50 },
  rejected:   { text: colors.danger600,  bg: colors.danger50 },
};
