import { ChapterFormatting, ParagraphSpacingPreset, TextAlignment } from '../types';
import { getOptimizedImageKitUrl } from './imagekit';
import { getParagraphGapPx, normalizeChapterFormatting } from './richText';

export type ExportPageSize = 'a4' | 'letter' | 'trade-6x9' | 'digest-5x8';
export type ExportMarginPreset = 'narrow' | 'standard' | 'wide';
export type ExportCoverSize = 'full-bleed' | 'large' | 'medium' | 'compact';
export type ExportCoverFit = 'cover' | 'contain';
export type ExportFontFamilyOption = 'chapter-default' | 'serif' | 'sans' | 'mono';
export type ExportFontSizeOption = 'chapter-default' | 10 | 11 | 12 | 13 | 14;
export type ExportLineHeightOption = 'chapter-default' | 1.25 | 1.5 | 1.75 | 2.0 | 2.25;
export type ExportParagraphSpacingOption = 'chapter-default' | ParagraphSpacingPreset;
export type ExportTextAlignOption = 'chapter-default' | 'left' | 'justify';
export type ExportFirstLineIndentOption = 'chapter-default' | 'none' | 'small' | 'book';

export interface ExportCustomization {
  pageSize: ExportPageSize;
  marginPreset: ExportMarginPreset;
  coverSize: ExportCoverSize;
  coverFit: ExportCoverFit;
  fontFamily: ExportFontFamilyOption;
  fontSizePt: ExportFontSizeOption;
  lineHeight: ExportLineHeightOption;
  paragraphSpacing: ExportParagraphSpacingOption;
  textAlign: ExportTextAlignOption;
  firstLineIndent: ExportFirstLineIndentOption;
  showPageNumbers: boolean;
  chapterStartsNewPage: boolean;
}

export const DEFAULT_EXPORT_CUSTOMIZATION: ExportCustomization = {
  pageSize: 'a4',
  marginPreset: 'standard',
  coverSize: 'full-bleed',
  coverFit: 'cover',
  fontFamily: 'chapter-default',
  fontSizePt: 'chapter-default',
  lineHeight: 'chapter-default',
  paragraphSpacing: 'chapter-default',
  textAlign: 'chapter-default',
  firstLineIndent: 'chapter-default',
  showPageNumbers: true,
  chapterStartsNewPage: true,
};

export interface PageDimensionsMm {
  width: number;
  height: number;
  cssSize: string;
}

export const PAGE_SIZE_MAP: Record<ExportPageSize, PageDimensionsMm> = {
  a4: { width: 210, height: 297, cssSize: '210mm 297mm' },
  letter: { width: 215.9, height: 279.4, cssSize: '215.9mm 279.4mm' },
  'trade-6x9': { width: 152.4, height: 228.6, cssSize: '152.4mm 228.6mm' },
  'digest-5x8': { width: 127, height: 203.2, cssSize: '127mm 203.2mm' },
};

export interface PageMarginsMm {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export function getPageMarginsMm(
  pageSize: ExportPageSize,
  preset: ExportMarginPreset
): PageMarginsMm {
  const isCompactBook = pageSize === 'trade-6x9' || pageSize === 'digest-5x8';

  if (preset === 'narrow') {
    return isCompactBook
      ? { top: 14, bottom: 15, left: 13, right: 13 }
      : { top: 16, bottom: 16, left: 15, right: 15 };
  }
  if (preset === 'wide') {
    return isCompactBook
      ? { top: 22, bottom: 22, left: 21, right: 21 }
      : { top: 30, bottom: 30, left: 32, right: 32 };
  }
  return isCompactBook
    ? { top: 18, bottom: 19, left: 17, right: 17 }
    : { top: 25, bottom: 24, left: 24, right: 24 };
}

export function getCoverSizeWidthFactor(coverSize: ExportCoverSize): number {
  switch (coverSize) {
    case 'compact':
      return 0.44;
    case 'medium':
      return 0.62;
    case 'large':
      return 0.82;
    case 'full-bleed':
    default:
      return 1;
  }
}

export function isExportCustomized(custom: ExportCustomization): boolean {
  return (
    custom.pageSize !== DEFAULT_EXPORT_CUSTOMIZATION.pageSize ||
    custom.marginPreset !== DEFAULT_EXPORT_CUSTOMIZATION.marginPreset ||
    custom.coverSize !== DEFAULT_EXPORT_CUSTOMIZATION.coverSize ||
    custom.coverFit !== DEFAULT_EXPORT_CUSTOMIZATION.coverFit ||
    custom.fontFamily !== DEFAULT_EXPORT_CUSTOMIZATION.fontFamily ||
    custom.fontSizePt !== DEFAULT_EXPORT_CUSTOMIZATION.fontSizePt ||
    custom.lineHeight !== DEFAULT_EXPORT_CUSTOMIZATION.lineHeight ||
    custom.paragraphSpacing !== DEFAULT_EXPORT_CUSTOMIZATION.paragraphSpacing ||
    custom.textAlign !== DEFAULT_EXPORT_CUSTOMIZATION.textAlign ||
    custom.firstLineIndent !== DEFAULT_EXPORT_CUSTOMIZATION.firstLineIndent ||
    custom.showPageNumbers !== DEFAULT_EXPORT_CUSTOMIZATION.showPageNumbers ||
    custom.chapterStartsNewPage !== DEFAULT_EXPORT_CUSTOMIZATION.chapterStartsNewPage
  );
}

export function countActiveCustomizations(custom: ExportCustomization): number {
  let count = 0;
  (Object.keys(DEFAULT_EXPORT_CUSTOMIZATION) as Array<keyof ExportCustomization>).forEach((key) => {
    if (custom[key] !== DEFAULT_EXPORT_CUSTOMIZATION[key]) {
      count++;
    }
  });
  return count;
}

export interface EffectiveExportFormatting extends Omit<ChapterFormatting, 'lineHeight'> {
  lineHeight: number;
  fontSizePt: number;
  paragraphGapPx: number;
  hasIndentOverride: boolean;
  hasAlignOverride: boolean;
}

/**
 * Merges chapter-level formatting with global Export Customization overrides
 * so Preview, Print, PDF, and EPUB produce identical typography.
 */
export function resolveEffectiveExportFormatting(
  rawFormatting: Partial<ChapterFormatting> | undefined,
  customization?: Partial<ExportCustomization>
): EffectiveExportFormatting {
  const base = normalizeChapterFormatting(rawFormatting);
  const custom: ExportCustomization = {
    ...DEFAULT_EXPORT_CUSTOMIZATION,
    ...(customization || {}),
  };

  const fontFamily =
    custom.fontFamily === 'chapter-default' ? base.fontFamily : custom.fontFamily;

  const fontSizePt =
    custom.fontSizePt === 'chapter-default'
      ? Math.min(16, Math.max(9.5, Number((base.fontSizePx * 0.75).toFixed(1))))
      : custom.fontSizePt;

  const fontSizePx =
    custom.fontSizePt === 'chapter-default'
      ? base.fontSizePx
      : Math.round(custom.fontSizePt * (4 / 3));

  const lineHeight =
    custom.lineHeight === 'chapter-default' ? base.lineHeight : custom.lineHeight;

  const paragraphSpacing =
    custom.paragraphSpacing === 'chapter-default'
      ? base.paragraphSpacing
      : custom.paragraphSpacing;

  const hasAlignOverride = custom.textAlign !== 'chapter-default';
  const textAlign: TextAlignment = hasAlignOverride
    ? (custom.textAlign as TextAlignment)
    : base.textAlign;

  const hasIndentOverride = custom.firstLineIndent !== 'chapter-default';
  let firstLineIndentPx = base.firstLineIndentPx;
  if (custom.firstLineIndent === 'none') {
    firstLineIndentPx = 0;
  } else if (custom.firstLineIndent === 'small') {
    firstLineIndentPx = 14;
  } else if (custom.firstLineIndent === 'book') {
    firstLineIndentPx = 24;
  }

  return {
    fontFamily,
    fontSizePx,
    fontSizePt,
    lineHeight,
    paragraphSpacing,
    paragraphGapPx: getParagraphGapPx(paragraphSpacing),
    textAlign,
    firstLineIndentPx,
    hasIndentOverride,
    hasAlignOverride,
  };
}

export interface LoadedExportImage {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
  width: number;
  height: number;
}

/**
 * Loads an image URL (ImageKit, HTTPS, or data URI) and converts it via an offscreen canvas
 * into a high-quality JPEG data URL that both jsPDF and EPUB readers support reliably.
 * Optionally center-crops to a target aspect ratio (e.g. 512/800 or page aspect).
 */
export async function loadImageForExport(
  src: string,
  cropAspectRatio?: number,
  maxDim = 1400
): Promise<LoadedExportImage | null> {
  if (!src) return null;

  const loadHtmlImage = (url: string, withCors: boolean): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      if (withCors) {
        img.crossOrigin = 'anonymous';
      }
      img.referrerPolicy = 'strict-origin-when-cross-origin';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = url;
    });

  const effectiveSrc = src.startsWith('data:')
    ? src
    : getOptimizedImageKitUrl(src, {
        width: maxDim,
        format: 'jpg',
        quality: 92,
      }) || src;

  let img: HTMLImageElement | null = null;
  let objectUrlToRevoke: string | null = null;

  try {
    if (effectiveSrc.startsWith('data:')) {
      img = await loadHtmlImage(effectiveSrc, false);
    } else {
      try {
        img = await loadHtmlImage(effectiveSrc, true);
      } catch {
        const resp = await fetch(effectiveSrc);
        if (!resp.ok) return null;
        const blob = await resp.blob();
        objectUrlToRevoke = URL.createObjectURL(blob);
        img = await loadHtmlImage(objectUrlToRevoke, false);
      }
    }

    if (!img || !img.naturalWidth || !img.naturalHeight) {
      return null;
    }

    const natW = img.naturalWidth;
    const natH = img.naturalHeight;

    let sx = 0;
    let sy = 0;
    let sw = natW;
    let sh = natH;

    if (cropAspectRatio && cropAspectRatio > 0) {
      const srcAspect = natW / natH;
      if (srcAspect > cropAspectRatio) {
        sw = Math.round(natH * cropAspectRatio);
        sx = Math.round((natW - sw) / 2);
      } else if (srcAspect < cropAspectRatio) {
        sh = Math.round(natW / cropAspectRatio);
        sy = Math.round((natH - sh) / 2);
      }
    }

    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    return { dataUrl, format: 'JPEG', width: outW, height: outH };
  } catch {
    return null;
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}

/** Convert a data URL (e.g. data:image/jpeg;base64,...) into raw bytes for ZIP/EPUB packaging. */
export function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const base64 = dataUrl.slice(commaIdx + 1);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}
