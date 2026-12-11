// Ask Cloudinary for a small, compressed copy of a photo instead of the
// full-size original (which can be several MB). Other URLs are unchanged.
//   thumb(url, 400) -> .../upload/f_auto,q_auto,w_400/...
export function thumb(url, width = 400) {
  if (typeof url !== 'string' || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  const [head, tail] = url.split('/upload/');
  // Leave URLs that already carry a transformation alone.
  if (/^[a-z]{1,3}_[^/]*\//.test(tail) && !/^v\d+\//.test(tail)) return url;
  return `${head}/upload/f_auto,q_auto,w_${Math.round(width)}/${tail}`;
}
