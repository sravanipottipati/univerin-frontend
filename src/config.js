// Single source for the backend address.
// EAS build profiles set EXPO_PUBLIC_API_URL (see eas.json):
//   production -> live API, preview/staging -> staging API.
// Falls back to the live API so existing builds behave exactly as before.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://api.univerin.in/api';
