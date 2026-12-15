// Seller screens on a tablet (founder, 15 Dec 2026): side menu in landscape, cards in columns.
import { useWindowDimensions } from 'react-native';

export const RAIL_WIDTH = 92;

export default function useTablet() {
  const { width, height } = useWindowDimensions();
  const rail = width >= 840 && width > height;
  const room = width - (rail ? RAIL_WIDTH : 0);
  return { rail, railPad: rail ? RAIL_WIDTH : 0, columns: room >= 1000 ? 3 : room >= 640 ? 2 : 1 };
}
