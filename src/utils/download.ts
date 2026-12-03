/**
 * Cross-browser & Apple Safari-safe file download helpers.
 * Mounts the anchor element inside the DOM and delays URL.revokeObjectURL
 * so macOS Safari, iOS Safari, iPadOS Safari, Chrome, and Edge complete downloads reliably.
 */
export function downloadBlobFile(blob: Blob, filename: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const navAny = window.navigator as Navigator & {
    msSaveOrOpenBlob?: (b: Blob, defaultName?: string) => boolean;
  };
  if (typeof navAny.msSaveOrOpenBlob === 'function') {
    return navAny.msSaveOrOpenBlob(blob, filename);
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';

  const host = document.body || document.documentElement;
  host.appendChild(anchor);
  anchor.click();

  window.setTimeout(() => {
    try {
      anchor.remove();
    } catch {
      if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
    }
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore cleanup error
    }
  }, 1500);

  return true;
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'application/json;charset=utf-8'
): boolean {
  const blob = new Blob([content], { type: mimeType });
  return downloadBlobFile(blob, filename);
}
