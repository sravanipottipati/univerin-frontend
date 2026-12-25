// Ask Cloudinary for a small, compressed copy of a photo instead of the
// full-size original (which can be several MB). Other URLs are unchanged.
//   thumb(url, 400) -> .../upload/f_auto,q_auto,w_400/...
import { isSlow } from './net';

export function thumb(url, width = 400) {
  // Instant app (25 Dec 2026): on slow internet, smaller and lighter photos.
  if (isSlow()) width = Math.max(120, width * 0.6);
  if (typeof url !== 'string' || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  const [head, tail] = url.split('/upload/');
  // Leave URLs that already carry a transformation alone.
  if (/^[a-z]{1,3}_[^/]*\//.test(tail) && !/^v\d+\//.test(tail)) return url;
  return `${head}/upload/f_auto,${isSlow() ? 'q_auto:low' : 'q_auto'},w_${Math.round(width)}/${tail}`;
}
