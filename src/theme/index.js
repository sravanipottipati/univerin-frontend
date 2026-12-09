// UNIVERIN design system (Phase 1, approved by the founder on 8 Dec 2026).
// One set of colours, text sizes, corners and spacing for every screen.
export const colors = {
  brand600: '#1669EF', brand700: '#1257C7', brand100: '#DBEAFE', brand50: '#EFF6FF',
  surface: '#FFFFFF', page: '#F6F7F9',
  accent400: '#F2A86E', accent600: '#D45C7A', accent700: '#B83F62', accent50: '#FDF0F3',
  ink: '#111827', ink2: '#4B5563', muted: '#6B7280', disabled: '#9CA3AF',
  line: '#E5E7EB', lineStrong: '#D1D5DB',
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
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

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
