// Part of ShopDetailScreen (split out of ShopDetailScreen.js, no change in behaviour).
import { StyleSheet, Modal } from 'react-native';
import { radius, colors, type } from '../../../theme';
import { CARD_WIDTH } from './data';

export const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#F6F7F9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  stickyTabs:          { backgroundColor: '#F6F7F9', paddingTop: 0 },
  categoryTabsWrapper: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  categoryTabs:        { paddingVertical: 4 },
  categoryTab:         { alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, marginRight: 4, borderBottomWidth: 2, borderBottomColor: 'transparent', gap: 4 },
  categoryTabEmoji:    { fontSize: 18 },
  subcatChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill,
    backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB',
  },
  subcatChipText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },
  categoryTabText:     { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  productsList:        { flex: 1 },
  itemsCount:          { fontSize: 12, color: '#6B7280', fontWeight: '500', paddingBottom: 8 },

  // ── Grid ──
  gridRow:  { flexDirection: 'row', gap: 16, marginBottom: 16 },

  // ── Grid Card ──
  gridCard: {
    width: CARD_WIDTH, backgroundColor: colors.surface, borderRadius: radius.lg,
    overflow: 'hidden', borderWidth: 1, borderColor: colors.line,
  },
  gridImageBox: { width: '100%', height: CARD_WIDTH * 0.8, justifyContent: 'center', alignItems: 'center', position: 'relative', backgroundColor: colors.page },
  gridImage:    { width: '100%', height: '100%' },
  gridEmoji:    { fontSize: 52 },

  gridHeartBtn: {
    position: 'absolute', top: 8, right: 8,
    width: 32, height: 32, borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.95)',
    justifyContent: 'center', alignItems: 'center',
  },
  gridDiscountBadge:  { position: 'absolute', top: 8, left: 8, backgroundColor: colors.success700, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 3 },
  gridDiscountText:   { fontSize: 12, color: '#fff', fontWeight: '800' },
  gridOOSOverlay:     { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center' },
  gridOOSOverlayText: { color: '#fff', fontSize: 12, fontWeight: '800', textAlign: 'center', lineHeight: 16 },
  gridVegDot:         { width: 14, height: 14, borderRadius: 3, borderWidth: 1.5, borderColor: '#16A34A', backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  gridNonVegDot:      { borderColor: '#dc2626' },
  gridVegInner:       { width: 6, height: 6, borderRadius: 3, backgroundColor: '#16A34A' },
  gridNonVegInner:    { backgroundColor: '#dc2626' },

  gridInfo:     { padding: 10, flex: 1 },
  gridNameRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 2 },
  gridName:     { ...type.bodyBold, color: colors.ink, flex: 1, fontSize: 14, lineHeight: 19 },
  gridDesc:     { ...type.small, color: colors.muted, marginBottom: 8 },

  gridVariantPill:       { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  gridVariantPillActive: { backgroundColor: colors.brand50, borderColor: colors.brand600 },
  gridVariantText:       { fontSize: 12, fontWeight: '600', color: colors.ink2 },
  gridVariantTextActive: { color: colors.brand700 },

  gridBottomRow:  { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6, marginTop: 'auto', paddingTop: 4 },
  gridFrom:       { fontSize: 12, color: colors.muted, fontWeight: '600' },
  gridPrice:      { fontSize: 16, fontWeight: '800', color: colors.ink },
  gridMrp:        { fontSize: 12, color: colors.muted, textDecorationLine: 'line-through' },

  gridAddBtn:     { flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1.5, borderColor: colors.brand600, backgroundColor: colors.brand50, borderRadius: radius.md, paddingHorizontal: 12, minHeight: 36 },
  gridAddBtnText: { color: colors.brand600, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  gridQtyControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brand600, borderRadius: radius.md, minHeight: 36 },
  gridQtyBtn:     { paddingHorizontal: 8, minHeight: 36, justifyContent: 'center' },
  gridQtyText:    { fontSize: 14, fontWeight: '800', color: '#fff', minWidth: 18, textAlign: 'center' },
  gridOOSBtn:     { borderRadius: radius.md, paddingHorizontal: 8, minHeight: 36, justifyContent: 'center', backgroundColor: '#F3F4F6' },
  gridOOSBtnText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },

  emptyState:    { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyIconBox:  { width: 84, height: 84, borderRadius: radius.pill, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  emptyTitle:    { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 6 },
  emptySubtitle: { fontSize: 13, color: '#6B7280', textAlign: 'center' },

  // ── Variant Modal ──
  variantOverlay:     { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  variantModal:       { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, maxHeight: '70%' },
  variantModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  variantModalTitle:  { fontSize: 16, fontWeight: 'bold', color: '#111' },
  variantModalClose:  { fontSize: 18, color: '#6B7280' },
  variantModalSub:    { fontSize: 13, color: '#6B7280', marginBottom: 16 },
  variantOption:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: radius.md, backgroundColor: '#F9FAFB', marginBottom: 8, borderWidth: 1, borderColor: '#F3F4F6' },
  variantOptionActive:{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' },
  variantOptionLeft:  { flex: 1 },
  variantOptionRight: { alignItems: 'flex-end' },
  variantOptionName:  { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 },
  variantOptionDesc:  { fontSize: 12, color: '#6B7280' },
  variantOptionPrice: { fontSize: 16, fontWeight: 'bold' },
  variantOptionMrp:   { fontSize: 12, color: '#6B7280', textDecorationLine: 'line-through' },
  modalOOSBadge:      { backgroundColor: '#FEE2E2', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  modalOOSText:       { fontSize: 12, color: '#EF4444', fontWeight: '700' },
  modalDiscountBadge: { backgroundColor: '#DCFCE7', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  modalDiscountText:  { fontSize: 12, color: '#15803D', fontWeight: '700' },

  // ── Cart Footer ──
  cartFooter:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 16, borderRadius: radius.lg, padding: 16, position: 'absolute', bottom: 74, left: 0, right: 0, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
  cartFooterLeft:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartCountBadge:  { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: radius.sm, width: 26, height: 26, justifyContent: 'center', alignItems: 'center' },
  cartCountText:   { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  cartFooterLabel: { color: '#fff', fontSize: 13, opacity: 0.9 },
  cartFooterShop:  { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  cartFooterTotal: { color: '#fff', fontSize: 15, fontWeight: 'bold' },

  // ── Bottom Tab ──
  bottomTab:    { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingBottom: 24, paddingTop: 10, position: 'absolute', bottom: 0, left: 0, right: 0 },
  tabItem:      { flex: 1, alignItems: 'center', gap: 3 },
  tabBadge:     { position: 'absolute', top: -7, right: -10, backgroundColor: '#EF4444', borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#fff' },
  tabBadgeText: { color: '#fff', fontSize: 11, lineHeight: 13, fontWeight: '800', textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
  tabLabel:     { fontSize: 12, color: '#6B7280' },
});
