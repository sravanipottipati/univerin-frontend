// Part of ShopDetailScreen (split out of ShopDetailScreen.js, no change in behaviour).
import { StyleSheet, Modal } from 'react-native';
import { radius, colors, type, lift } from '../../../theme';

export const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#F5F7FC' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  stickyTabs:          { backgroundColor: '#F5F7FC', paddingTop: 0 },
  stuckTabs:           { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#0A2472', zIndex: 20, elevation: 20 },
  shopSearch:          { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12, marginBottom: 6, paddingHorizontal: 14,
                         minHeight: 46, borderRadius: radius.md, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E6EAF2' },
  shopSearchInput:     { flex: 1, minWidth: 0, fontSize: 15, color: colors.ink, paddingVertical: 10 },
  categoryTabsWrapper: { backgroundColor: '#fff', boxShadow: '0px 5px 14px rgba(11,31,77,0.06)' },
  categoryTabs:        { paddingVertical: 12 },
  categoryTab:         { alignItems: 'center', justifyContent: 'center', minHeight: 38, paddingHorizontal: 16, marginRight: 8, borderRadius: 13, backgroundColor: '#EEF2F9' },
  categoryTabOn:       { backgroundColor: colors.deep },
  categoryTabEmoji:    { fontSize: 18 },
  subcatChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill,
    backgroundColor: '#F5F7FC', borderWidth: 1.5, borderColor: '#E6EAF2',
  },
  subcatChipText: { fontSize: 12, fontWeight: '600', color: '#42506F' },
  categoryTabText:     { fontSize: 14.5, color: colors.ink, fontWeight: '600' },
  productsList:        { flex: 1 },
  itemsCount:          { fontSize: 13.5, color: '#5B6785', fontWeight: '500', paddingBottom: 8 },

  // ── Grid ──
  gridRow:  { marginBottom: 12 },

  // ── Grid Card ──
  gridCard: {
    flexDirection: 'row-reverse', backgroundColor: colors.surface, borderRadius: radius.lg, ...lift, padding: 12, gap: 12,
  },
  gridImageCol: { width: 126 },
  gridImageBox: { width: 126, height: 112, borderRadius: 18, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', position: 'relative', backgroundColor: colors.page },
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

  gridInfo:     { flex: 1, justifyContent: 'center' },
  gridControl:  { alignItems: 'center', marginTop: -20 },
  gridNameRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 2 },
  gridName:     { ...type.bodyBold, color: colors.ink, flex: 1, fontSize: 17, lineHeight: 23, fontWeight: '700' },
  gridDesc:     { ...type.small, color: colors.muted, marginBottom: 4 },

  gridVariantPill:       { justifyContent: 'center', minHeight: 30, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  gridVariantPillActive: { backgroundColor: colors.brand50, borderColor: colors.brand600 },
  gridVariantText:       { fontSize: 12, fontWeight: '600', color: colors.ink2 },
  gridVariantTextActive: { color: colors.brand700 },

  gridBottomRow:  { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 4 },
  gridFrom:       { fontSize: 12, color: colors.muted, fontWeight: '600' },
  gridPrice:      { fontSize: 18, fontWeight: '800', color: colors.ink },
  gridMrp:        { fontSize: 14, color: colors.muted, textDecorationLine: 'line-through' },

  gridAddBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: '#fff', boxShadow: '0px 4px 14px rgba(11,31,77,0.2)', borderRadius: 14, paddingHorizontal: 16, minHeight: 40, minWidth: 96 },
  gridAddBtnText: { color: colors.brand600, fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  gridQtyControl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.brand600, borderRadius: 14, minHeight: 40, minWidth: 96 },
  gridQtyBtn:     { paddingHorizontal: 9, minHeight: 40, justifyContent: 'center' },
  gridQtyText:    { fontSize: 16, fontWeight: '800', color: '#fff', minWidth: 18, textAlign: 'center' },
  gridOOSBtn:     { borderRadius: 14, paddingHorizontal: 8, minHeight: 36, justifyContent: 'center', backgroundColor: '#EEF2F9' },
  gridOOSBtnText: { fontSize: 12, color: '#5B6785', fontWeight: '600' },

  emptyState:    { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyIconBox:  { width: 84, height: 84, borderRadius: radius.pill, backgroundColor: '#EEF2F9', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  emptyTitle:    { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 6 },
  emptySubtitle: { fontSize: 13, color: '#5B6785', textAlign: 'center' },

  // ── Variant Modal ──
  variantOverlay:     { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  variantModal:       { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, maxHeight: '70%' },
  variantModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  variantModalTitle:  { fontSize: 16, fontWeight: 'bold', color: '#111' },
  variantModalClose:  { fontSize: 18, color: '#5B6785' },
  variantModalSub:    { fontSize: 13, color: '#5B6785', marginBottom: 16 },
  variantOption:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: radius.md, backgroundColor: '#F5F7FC', marginBottom: 8, borderWidth: 1, borderColor: '#EEF2F9' },
  variantOptionActive:{ backgroundColor: '#EAF1FE', borderColor: '#bfdbfe' },
  variantOptionLeft:  { flex: 1 },
  variantOptionRight: { alignItems: 'flex-end' },
  variantOptionName:  { fontSize: 14, fontWeight: '600', color: '#111', marginBottom: 2 },
  variantOptionDesc:  { fontSize: 12, color: '#5B6785' },
  variantOptionPrice: { fontSize: 16, fontWeight: 'bold' },
  variantOptionMrp:   { fontSize: 12, color: '#5B6785', textDecorationLine: 'line-through' },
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
  bottomTab:    { flexDirection: 'row', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0px -6px 24px rgba(11,31,77,0.09)', paddingBottom: 24, paddingTop: 10, position: 'absolute', bottom: 0, left: 0, right: 0 },
  tabItem:      { flex: 1, alignItems: 'center', gap: 3 },
  tabBadge:     { position: 'absolute', top: -7, right: -10, backgroundColor: '#EF4444', borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#fff' },
  tabBadgeText: { color: '#fff', fontSize: 11, lineHeight: 13, fontWeight: '800', textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
  tabLabel:     { fontSize: 12, color: '#5B6785' },
});
