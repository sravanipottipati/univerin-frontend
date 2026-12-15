// Combo contents (founder, 15 Dec 2026): one name, several items, one price.
export const comboOf = (x) => {
  const list = x?.combo_items || x?.product_combo || x?.combo || [];
  return Array.isArray(list) ? list.filter((c) => c && c.name) : [];
};
export const comboLine = (c) => `${c.qty || 1} × ${c.name}`;
