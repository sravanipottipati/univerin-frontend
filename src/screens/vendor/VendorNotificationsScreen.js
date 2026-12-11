// Seller notifications (redesign, Dec 2026): the same screen as the buyer's,
// opening seller order pages and showing the seller tab bar.
import React from 'react';
import NotificationsScreen from '../buyer/NotificationsScreen';

export default function VendorNotificationsScreen(props) {
  return <NotificationsScreen {...props} seller />;
}
