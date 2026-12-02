export const IMAGEKIT_URL_ENDPOINT = (
  import.meta.env.VITE_IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/easywrite'
).replace(/\/+$/, '');

export const IMAGEKIT_PUBLIC_KEY =
  import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY || 'public_qStKm22RtawLmQJn0z9NU4DskEY=';

export interface ImageKitTransformOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'auto' | 'jpg' | 'png' | 'webp';
  cropMode?: 'at_max' | 'maintain_ratio' | 'force';
}

/**
 * Checks whether a URL belongs to ImageKit.io (either the configured endpoint
 * or a standard https://ik.imagekit.io/<imagekit_id>/... URL).
 */
export function isImageKitUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;

    // Standard ImageKit CDN endpoint: https://ik.imagekit.io/<account_id>/<path>
    if (parsed.hostname.toLowerCase() === 'ik.imagekit.io') {
      const segments = parsed.pathname.split('/').filter(Boolean);
      return segments.length >= 2;
    }

    const endpoint = new URL(IMAGEKIT_URL_ENDPOINT);
    if (parsed.origin !== endpoint.origin) return false;
    const basePath = endpoint.pathname.replace(/\/+$/, '');
    if (!basePath) return parsed.pathname.length > 1;
    return parsed.pathname === basePath || parsed.pathname.startsWith(`${basePath}/`);
  } catch {
    return false;
  }
}

/**
 * Appends ImageKit.io URL transformation query parameters (tr=...) for fast,
 * responsive CDN delivery while leaving non-ImageKit URLs unchanged.
 */
export function getOptimizedImageKitUrl(
  url?: string,
  options: ImageKitTransformOptions = {}
): string | undefined {
  if (!url) return undefined;
  if (!isImageKitUrl(url)) return url;

  const transforms: string[] = [];
  if (options.width && Number.isFinite(options.width) && options.width > 0) {
    transforms.push(`w-${Math.round(options.width)}`);
  }
  if (options.height && Number.isFinite(options.height) && options.height > 0) {
    transforms.push(`h-${Math.round(options.height)}`);
  }
  if (options.cropMode) {
    transforms.push(`c-${options.cropMode}`);
  }
  if (options.format) {
    transforms.push(`f-${options.format}`);
  }
  if (options.quality && Number.isFinite(options.quality)) {
    const clamped = Math.min(100, Math.max(10, Math.round(options.quality)));
    transforms.push(`q-${clamped}`);
  }

  if (transforms.length === 0) return url;

  try {
    const parsed = new URL(url);
    parsed.searchParams.set('tr', transforms.join(','));
    return parsed.toString();
  } catch {
    return url;
  }
}
