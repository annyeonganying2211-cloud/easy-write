import { jsPDF } from 'jspdf';
import { Chapter, ChapterFormatting, Project, TextAlignment } from '../types';
import { calculateExactPercentage, formatPercentage } from './completeness';
import {
  AppLanguage,
  TranslationKey,
  translateComponentName,
  translatePlotAct,
  translateRole,
  translateStatus,
  translateWorldCategory,
} from './i18n';
import {
  extractPlainTextFromHtml,
  plainTextToRichHtml,
  sanitizeRichHtml,
} from './richText';
import {
  DEFAULT_EXPORT_CUSTOMIZATION,
  EffectiveExportFormatting,
  ExportCustomization,
  getCoverSizeWidthFactor,
  getPageMarginsMm,
  loadImageForExport,
  PAGE_SIZE_MAP,
  resolveEffectiveExportFormatting,
} from './exportCustomization';

export type PdfExportMode = 'full' | 'draft-only';

export interface PdfExportSections {
  overview: boolean;
  plot: boolean;
  chapters: boolean;
  characters: boolean;
  worldbuilding: boolean;
  notes: boolean;
}

export interface ExportProjectPdfOptions {
  project: Project;
  authorByline: string;
  language: AppLanguage;
  mode: PdfExportMode;
  includeCoverPage: boolean;
  includeImages: boolean;
  sections: PdfExportSections;
  customization?: Partial<ExportCustomization>;
  t: (key: TranslationKey) => string;
}

const PT_TO_MM = 0.352778;
const PX_TO_MM = 0.264583;

type PdfBaseFont = 'times' | 'helvetica' | 'courier';
type PdfFontStyle = 'normal' | 'bold' | 'italic' | 'bolditalic';

interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  isBreak?: boolean;
}

interface ParsedBlock {
  kind: 'paragraph' | 'blockquote' | 'list-item';
  align: TextAlignment;
  firstLineIndentMm: number;
  marginLeftMm: number;
  listPrefix?: string;
  runs: TextRun[];
}

/**
 * Normalize text for jsPDF standard WinAnsi Type1 fonts so smart quotes,
 * dashes, spaces, and special characters render cleanly without garbling.
 */
function normalizePdfText(input: string): string {
  if (!input) return '';
  return input
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/\u2014/g, ' -- ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

function mapFontFamily(family: ChapterFormatting['fontFamily']): PdfBaseFont {
  switch (family) {
    case 'sans':
      return 'helvetica';
    case 'mono':
      return 'courier';
    case 'serif':
    default:
      return 'times';
  }
}

function getFontStyle(bold: boolean, italic: boolean): PdfFontStyle {
  if (bold && italic) return 'bolditalic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'normal';
}

function getChapterDraftSource(ch: Chapter): { html?: string; plain: string } {
  const htmlPlain = ch.contentHtml ? extractPlainTextFromHtml(ch.contentHtml) : '';
  if (htmlPlain.length > 0) {
    return { html: ch.contentHtml, plain: ch.content?.trim() ? ch.content : htmlPlain };
  }
  if (ch.content && ch.content.trim().length > 0) {
    return { html: undefined, plain: ch.content };
  }
  if (ch.notes && ch.notes.trim().length > 0) {
    return { html: undefined, plain: ch.notes };
  }
  return { html: undefined, plain: '' };
}

function parsePxValue(raw?: string | null): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d+(?:\.\d+)?)px$/i);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

function parseAlign(el: HTMLElement, fallback: TextAlignment): TextAlignment {
  const raw = (el.style?.textAlign || el.getAttribute('align') || '').toLowerCase().trim();
  if (raw === 'left' || raw === 'center' || raw === 'right' || raw === 'justify') {
    return raw;
  }
  return fallback;
}

/**
 * Parses sanitized rich HTML (or plain text) into structured paragraph/blockquote/list blocks
 * with inline bold, italic, underline, strikethrough runs and per-paragraph alignment/indentation.
 */
function parseRichContentToBlocks(
  rawHtml: string | undefined,
  fallbackPlain: string,
  fmt: EffectiveExportFormatting
): ParsedBlock[] {
  const safeHtml =
    rawHtml && rawHtml.trim() ? sanitizeRichHtml(rawHtml) : plainTextToRichHtml(fallbackPlain);

  if (!safeHtml) return [];

  if (typeof DOMParser === 'undefined') {
    return fallbackPlain
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, idx) => ({
        kind: 'paragraph' as const,
        align: fmt.textAlign,
        firstLineIndentMm: idx > 0 ? fmt.firstLineIndentPx * PX_TO_MM : 0,
        marginLeftMm: 0,
        runs: [
          {
            text: normalizePdfText(p),
            bold: false,
            italic: false,
            underline: false,
            strike: false,
          },
        ],
      }));
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${safeHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return [];

  const blocks: ParsedBlock[] = [];
  let paragraphCounter = 0;

  const collectRuns = (
    node: Node,
    style: { bold: boolean; italic: boolean; underline: boolean; strike: boolean },
    out: TextRun[]
  ) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = normalizePdfText(node.textContent || '');
      if (txt) {
        out.push({ text: txt, ...style });
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') {
      out.push({ text: '', ...style, isBreak: true });
      return;
    }

    const nextStyle = {
      bold: style.bold || tag === 'strong' || tag === 'b',
      italic: style.italic || tag === 'em' || tag === 'i',
      underline: style.underline || tag === 'u',
      strike: style.strike || tag === 's' || tag === 'strike',
    };

    Array.from(el.childNodes).forEach((child) => collectRuns(child, nextStyle, out));
  };

  const hasVisibleText = (runs: TextRun[]) =>
    runs.some((r) => !r.isBreak && r.text.trim().length > 0);

  const visitTopNode = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = normalizePdfText(node.textContent || '').trim();
      if (txt) {
        const idx = paragraphCounter++;
        blocks.push({
          kind: 'paragraph',
          align: fmt.textAlign,
          firstLineIndentMm: idx > 0 ? fmt.firstLineIndentPx * PX_TO_MM : 0,
          marginLeftMm: 0,
          runs: [{ text: txt, bold: false, italic: false, underline: false, strike: false }],
        });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      let itemIndex = 1;
      Array.from(el.children).forEach((child) => {
        if (child.tagName.toLowerCase() !== 'li') return;
        const liEl = child as HTMLElement;
        const runs: TextRun[] = [];
        collectRuns(liEl, { bold: false, italic: false, underline: false, strike: false }, runs);
        if (!hasVisibleText(runs)) return;
        const extraMarginPx = parsePxValue(liEl.style?.marginLeft) || 0;
        blocks.push({
          kind: 'list-item',
          align: parseAlign(liEl, fmt.textAlign),
          firstLineIndentMm: 0,
          marginLeftMm: 7 + extraMarginPx * PX_TO_MM,
          listPrefix: tag === 'ol' ? `${itemIndex}. ` : '- ',
          runs,
        });
        itemIndex++;
      });
      return;
    }

    if (tag === 'blockquote') {
      const runs: TextRun[] = [];
      collectRuns(el, { bold: false, italic: true, underline: false, strike: false }, runs);
      if (!hasVisibleText(runs)) return;
      const extraMarginPx = parsePxValue(el.style?.marginLeft) || 0;
      blocks.push({
        kind: 'blockquote',
        align: parseAlign(el, fmt.textAlign),
        firstLineIndentMm: 0,
        marginLeftMm: 6 + extraMarginPx * PX_TO_MM,
        runs,
      });
      return;
    }

    if (tag === 'p' || tag === 'div') {
      const runs: TextRun[] = [];
      collectRuns(el, { bold: false, italic: false, underline: false, strike: false }, runs);
      if (!hasVisibleText(runs)) return;

      const idx = paragraphCounter++;
      const explicitIndentPx = parsePxValue(el.style?.textIndent);
      const isMarkedIndented = el.getAttribute('data-indented') === 'true';
      const indentPx = fmt.hasIndentOverride
        ? idx > 0 || isMarkedIndented
          ? fmt.firstLineIndentPx
          : 0
        : explicitIndentPx !== null
          ? explicitIndentPx
          : isMarkedIndented || idx > 0
            ? fmt.firstLineIndentPx
            : 0;
      const marginLeftPx = parsePxValue(el.style?.marginLeft) || 0;

      blocks.push({
        kind: 'paragraph',
        align: fmt.hasAlignOverride ? fmt.textAlign : parseAlign(el, fmt.textAlign),
        firstLineIndentMm: indentPx * PX_TO_MM,
        marginLeftMm: marginLeftPx * PX_TO_MM,
        runs,
      });
      return;
    }

    // Any other inline wrapper at top level
    const runs: TextRun[] = [];
    collectRuns(el, { bold: false, italic: false, underline: false, strike: false }, runs);
    if (hasVisibleText(runs)) {
      const idx = paragraphCounter++;
      blocks.push({
        kind: 'paragraph',
        align: fmt.textAlign,
        firstLineIndentMm: idx > 0 ? fmt.firstLineIndentPx * PX_TO_MM : 0,
        marginLeftMm: 0,
        runs,
      });
    }
  };

  Array.from(root.childNodes).forEach(visitTopNode);
  return blocks;
}

interface StyledToken {
  text: string;
  isSpace: boolean;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  width: number;
}

interface WrappedLine {
  tokens: StyledToken[];
  isLastInParagraph: boolean;
  isFirstInParagraph: boolean;
}

/**
 * Helper class managing vertical cursor, pagination, headings, metadata blocks,
 * and rich prose rendering inside a jsPDF document.
 */
class PdfComposer {
  doc: jsPDF;
  y: number;
  hasCoverPage: boolean;
  customization: ExportCustomization;
  pageWidth: number;
  pageHeight: number;
  marginLeft: number;
  marginRight: number;
  marginTop: number;
  marginBottom: number;
  contentWidth: number;
  contentBottom: number;

  constructor(hasCoverPage: boolean, customization: ExportCustomization) {
    this.customization = customization;
    const dims = PAGE_SIZE_MAP[customization.pageSize] || PAGE_SIZE_MAP.a4;
    const margins = getPageMarginsMm(customization.pageSize, customization.marginPreset);

    this.pageWidth = dims.width;
    this.pageHeight = dims.height;
    this.marginLeft = margins.left;
    this.marginRight = margins.right;
    this.marginTop = margins.top;
    this.marginBottom = margins.bottom;
    this.contentWidth = this.pageWidth - this.marginLeft - this.marginRight;
    this.contentBottom = this.pageHeight - this.marginBottom;

    this.doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [this.pageWidth, this.pageHeight],
      compress: true,
    });
    this.y = this.marginTop;
    this.hasCoverPage = hasCoverPage;
  }

  newPage() {
    this.doc.addPage([this.pageWidth, this.pageHeight], 'portrait');
    this.y = this.marginTop;
  }

  ensureSpace(neededMm: number) {
    if (this.y + neededMm > this.contentBottom) {
      this.newPage();
    }
  }

  drawHorizontalRule(
    color: [number, number, number] = [212, 212, 212],
    widthMm = this.contentWidth,
    centered = false
  ) {
    const x1 = centered ? (this.pageWidth - widthMm) / 2 : this.marginLeft;
    this.doc.setDrawColor(color[0], color[1], color[2]);
    this.doc.setLineWidth(0.25);
    this.doc.line(x1, this.y, x1 + widthMm, this.y);
  }

  drawPlainWrapped(
    text: string,
    options: {
      font?: PdfBaseFont;
      style?: PdfFontStyle;
      sizePt?: number;
      lineHeight?: number;
      color?: [number, number, number];
      x?: number;
      maxWidth?: number;
      align?: 'left' | 'center' | 'right';
      spaceAfterMm?: number;
    } = {}
  ) {
    const clean = normalizePdfText(text);
    if (!clean.trim()) return;

    const font = options.font ?? 'helvetica';
    const style = options.style ?? 'normal';
    const sizePt = options.sizePt ?? 10;
    const lineHeight = options.lineHeight ?? 1.45;
    const color = options.color ?? [38, 38, 38];
    const x = options.x ?? this.marginLeft;
    const maxWidth = options.maxWidth ?? this.contentWidth;
    const align = options.align ?? 'left';
    const lineStep = sizePt * PT_TO_MM * lineHeight;

    this.doc.setFont(font, style);
    this.doc.setFontSize(sizePt);
    this.doc.setTextColor(color[0], color[1], color[2]);

    const paragraphs = clean.split(/\r?\n/);
    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx];
      if (!para.trim()) {
        this.y += lineStep * 0.55;
        continue;
      }
      const lines = this.doc.splitTextToSize(para, maxWidth) as string[];
      for (const line of lines) {
        this.ensureSpace(lineStep);
        const drawX =
          align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
        this.doc.text(line, drawX, this.y + sizePt * PT_TO_MM * 0.78, { align });
        this.y += lineStep;
      }
    }

    if (options.spaceAfterMm) {
      this.y += options.spaceAfterMm;
    }
  }

  drawSectionTitle(title: string) {
    this.ensureSpace(16);
    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(15);
    this.doc.setTextColor(23, 23, 23);
    this.doc.text(normalizePdfText(title), this.marginLeft, this.y + 4.5);
    this.y += 6.5;
    this.drawHorizontalRule([205, 205, 205]);
    this.y += 5;
  }

  /**
   * Renders rich formatted chapter prose respecting exact font family, size,
   * line spacing, paragraph spacing, alignment, first-line indent, bold/italic/underline/strike,
   * blockquotes, and lists — merged with user's Customize Menu overrides.
   */
  renderChapterProse(
    rawHtml: string | undefined,
    fallbackPlain: string,
    rawFormatting?: Partial<ChapterFormatting>
  ) {
    const fmt = resolveEffectiveExportFormatting(rawFormatting, this.customization);
    const blocks = parseRichContentToBlocks(rawHtml, fallbackPlain, fmt);
    if (blocks.length === 0) return;

    const baseFont = mapFontFamily(fmt.fontFamily);
    const fontSizePt = fmt.fontSizePt;
    const ascentMm = fontSizePt * PT_TO_MM * 0.78;
    const lineStepMm = fontSizePt * PT_TO_MM * fmt.lineHeight;
    const paraGapMm = Math.max(1.5, fmt.paragraphGapPx * PX_TO_MM);

    const measureToken = (token: Omit<StyledToken, 'width'>): number => {
      this.doc.setFont(baseFont, getFontStyle(token.bold, token.italic));
      this.doc.setFontSize(fontSizePt);
      return this.doc.getTextWidth(token.text);
    };

    const splitOversizedWord = (
      token: Omit<StyledToken, 'width'>,
      maxW: number
    ): StyledToken[] => {
      const pieces: StyledToken[] = [];
      let remaining = token.text;
      while (remaining.length > 0) {
        let low = 1;
        let high = remaining.length;
        let fit = 1;
        while (low <= high) {
          const mid = Math.floor((low + high) / 2);
          const candidate = { ...token, text: remaining.slice(0, mid) };
          if (measureToken(candidate) <= maxW) {
            fit = mid;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }
        const chunkText = remaining.slice(0, fit);
        pieces.push({
          ...token,
          text: chunkText,
          width: measureToken({ ...token, text: chunkText }),
        });
        remaining = remaining.slice(fit);
      }
      return pieces;
    };

    for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
      const block = blocks[bIdx];
      const blockLeft = this.marginLeft + Math.min(block.marginLeftMm, this.contentWidth * 0.45);
      const blockWidth = Math.max(36, this.pageWidth - this.marginRight - blockLeft);
      const firstLineIndent =
        block.kind === 'paragraph'
          ? Math.min(block.firstLineIndentMm, blockWidth * 0.35)
          : 0;

      // Tokenize runs into words, spaces, and hard breaks
      const segments: Array<StyledToken | { isBreak: true }> = [];
      for (const run of block.runs) {
        if (run.isBreak) {
          segments.push({ isBreak: true });
          continue;
        }
        const parts = run.text.split(/(\s+)/);
        for (const part of parts) {
          if (!part) continue;
          const isSpace = /^\s+$/.test(part);
          const normalized = isSpace ? ' ' : part;
          const baseToken = {
            text: normalized,
            isSpace,
            bold: run.bold,
            italic: run.italic,
            underline: run.underline,
            strike: run.strike,
          };
          segments.push({
            ...baseToken,
            width: measureToken(baseToken),
          });
        }
      }

      // Wrap tokens into visual lines
      const lines: WrappedLine[] = [];
      let currentTokens: StyledToken[] = [];
      let currentWidth = 0;
      let isFirstLine = true;

      const getLineMaxWidth = (first: boolean) =>
        Math.max(30, blockWidth - (first ? firstLineIndent : 0));

      const flushLine = (isLastInParagraph: boolean) => {
        // Trim trailing whitespace tokens
        while (currentTokens.length > 0 && currentTokens[currentTokens.length - 1].isSpace) {
          currentTokens.pop();
        }
        lines.push({
          tokens: currentTokens,
          isLastInParagraph,
          isFirstInParagraph: isFirstLine,
        });
        currentTokens = [];
        currentWidth = 0;
        isFirstLine = false;
      };

      for (const seg of segments) {
        if ('isBreak' in seg) {
          flushLine(true);
          continue;
        }

        // Skip leading whitespace at the start of a wrapped line
        if (currentTokens.length === 0 && seg.isSpace) {
          continue;
        }

        const maxW = getLineMaxWidth(isFirstLine);

        if (currentWidth + seg.width <= maxW) {
          currentTokens.push(seg);
          currentWidth += seg.width;
          continue;
        }

        if (seg.isSpace) {
          // Space pushed us past width -> end line cleanly
          flushLine(false);
          continue;
        }

        if (currentTokens.length > 0) {
          flushLine(false);
        }

        const nextMaxW = getLineMaxWidth(isFirstLine);
        if (seg.width > nextMaxW) {
          const chunks = splitOversizedWord(seg, nextMaxW);
          for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
            const chunk = chunks[cIdx];
            if (currentWidth + chunk.width > getLineMaxWidth(isFirstLine) && currentTokens.length > 0) {
              flushLine(false);
            }
            currentTokens.push(chunk);
            currentWidth += chunk.width;
          }
        } else {
          currentTokens.push(seg);
          currentWidth += seg.width;
        }
      }

      if (currentTokens.length > 0) {
        flushLine(true);
      }

      if (lines.length === 0) continue;

      // Render each wrapped line with proper alignment, justify spacing, and decorations
      const textColor: [number, number, number] =
        block.kind === 'blockquote' ? [82, 82, 82] : [26, 26, 26];

      for (let lIdx = 0; lIdx < lines.length; lIdx++) {
        const line = lines[lIdx];
        this.ensureSpace(lineStepMm);

        const lineTopY = this.y;
        const baselineY = lineTopY + ascentMm;
        const indentForLine = line.isFirstInParagraph ? firstLineIndent : 0;
        const availableWidth = blockWidth - indentForLine;

        // Draw blockquote left accent bar on each rendered line
        if (block.kind === 'blockquote') {
          this.doc.setDrawColor(163, 163, 163);
          this.doc.setLineWidth(0.5);
          this.doc.line(blockLeft - 3.2, lineTopY + 0.5, blockLeft - 3.2, lineTopY + lineStepMm - 0.5);
        }

        // Draw list bullet/number on first line of list item
        if (block.kind === 'list-item' && line.isFirstInParagraph && block.listPrefix) {
          this.doc.setFont(baseFont, 'normal');
          this.doc.setFontSize(fontSizePt);
          this.doc.setTextColor(textColor[0], textColor[1], textColor[2]);
          const prefixW = this.doc.getTextWidth(block.listPrefix);
          this.doc.text(block.listPrefix, blockLeft - Math.max(4, prefixW + 1), baselineY);
        }

        const totalTokenWidth = line.tokens.reduce((sum, tok) => sum + tok.width, 0);
        const spaceCount = line.tokens.filter((tok) => tok.isSpace).length;

        let cursorX = blockLeft + indentForLine;
        let extraSpacePerGap = 0;

        if (block.align === 'center') {
          cursorX = blockLeft + indentForLine + Math.max(0, (availableWidth - totalTokenWidth) / 2);
        } else if (block.align === 'right') {
          cursorX = blockLeft + indentForLine + Math.max(0, availableWidth - totalTokenWidth);
        } else if (
          block.align === 'justify' &&
          !line.isLastInParagraph &&
          spaceCount > 0 &&
          totalTokenWidth > availableWidth * 0.55
        ) {
          extraSpacePerGap = Math.min(4.5, (availableWidth - totalTokenWidth) / spaceCount);
        }

        this.doc.setTextColor(textColor[0], textColor[1], textColor[2]);

        for (const tok of line.tokens) {
          if (tok.isSpace) {
            cursorX += tok.width + extraSpacePerGap;
            continue;
          }

          this.doc.setFont(baseFont, getFontStyle(tok.bold, tok.italic));
          this.doc.setFontSize(fontSizePt);
          this.doc.text(tok.text, cursorX, baselineY);

          if (tok.underline) {
            this.doc.setDrawColor(textColor[0], textColor[1], textColor[2]);
            this.doc.setLineWidth(0.2);
            this.doc.line(cursorX, baselineY + 0.7, cursorX + tok.width, baselineY + 0.7);
          }

          if (tok.strike) {
            this.doc.setDrawColor(textColor[0], textColor[1], textColor[2]);
            this.doc.setLineWidth(0.2);
            const strikeY = baselineY - fontSizePt * PT_TO_MM * 0.28;
            this.doc.line(cursorX, strikeY, cursorX + tok.width, strikeY);
          }

          cursorX += tok.width;
        }

        this.y += lineStepMm;
      }

      if (bIdx < blocks.length - 1) {
        this.y += paraGapMm;
      }
    }
  }

  addPageNumbers(skipLeadingPages = this.hasCoverPage ? 1 : 0) {
    const totalPages = this.doc.getNumberOfPages();
    const startPage = Math.max(1, skipLeadingPages + 1);
    let displayNumber = 1;

    for (let page = startPage; page <= totalPages; page++) {
      this.doc.setPage(page);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(145, 145, 145);
      this.doc.text(
        String(displayNumber),
        this.pageWidth / 2,
        this.pageHeight - Math.max(9, this.marginBottom * 0.5),
        {
          align: 'center',
        }
      );
      displayNumber++;
    }
  }
}

/**
 * Renders Page 1 Cover honoring user's coverSize & coverFit customization:
 * - 'full-bleed': fills entire Page 1 edge-to-edge (or centered full-page fit if coverFit='contain')
 * - 'large' / 'medium' / 'compact': centered framed book cover sized to the selected percentage
 * Returns true if an uploaded cover image was rendered on Page 1.
 */
async function renderCoverPage(
  composer: PdfComposer,
  project: Project,
  authorByline: string
): Promise<boolean> {
  const { doc, pageWidth, pageHeight, contentWidth, marginTop, marginBottom, customization } =
    composer;
  const { coverSize, coverFit } = customization;

  if (project.coverImage) {
    if (coverSize === 'full-bleed') {
      const loadedCover = await loadImageForExport(
        project.coverImage,
        coverFit === 'cover' ? pageWidth / pageHeight : undefined,
        1800
      );
      if (loadedCover) {
        if (coverFit === 'cover') {
          doc.addImage(loadedCover.dataUrl, loadedCover.format, 0, 0, pageWidth, pageHeight);
        } else {
          const imgAspect = loadedCover.width / loadedCover.height;
          const pageAspect = pageWidth / pageHeight;
          let drawW = pageWidth;
          let drawH = pageHeight;
          if (imgAspect > pageAspect) {
            drawH = pageWidth / imgAspect;
          } else {
            drawW = pageHeight * imgAspect;
          }
          const drawX = (pageWidth - drawW) / 2;
          const drawY = (pageHeight - drawH) / 2;
          doc.addImage(loadedCover.dataUrl, loadedCover.format, drawX, drawY, drawW, drawH);
        }
        return true;
      }
    } else {
      const widthFactor = getCoverSizeWidthFactor(coverSize);
      const maxBoxW = contentWidth * widthFactor;
      const maxBoxH = (pageHeight - marginTop - marginBottom) * 0.88;
      const targetBookAspect = 512 / 800;

      const loadedCover = await loadImageForExport(
        project.coverImage,
        coverFit === 'cover' ? targetBookAspect : undefined,
        1600
      );

      if (loadedCover) {
        const aspect = coverFit === 'cover' ? targetBookAspect : loadedCover.width / loadedCover.height;
        let drawW = maxBoxW;
        let drawH = drawW / aspect;
        if (drawH > maxBoxH) {
          drawH = maxBoxH;
          drawW = drawH * aspect;
        }
        const drawX = (pageWidth - drawW) / 2;
        const drawY = (pageHeight - drawH) / 2;

        doc.addImage(loadedCover.dataUrl, loadedCover.format, drawX, drawY, drawW, drawH);
        doc.setDrawColor(215, 215, 215);
        doc.setLineWidth(0.3);
        doc.rect(drawX, drawY, drawW, drawH);
        return true;
      }
    }
  }

  // Fallback framed typographic cover when no cover image has been uploaded
  const sizeScale =
    coverSize === 'compact' ? 0.65 : coverSize === 'medium' ? 0.8 : coverSize === 'large' ? 0.92 : 1;
  const maxFrameH = (pageHeight - marginTop - marginBottom) * 0.82 * sizeScale;
  const maxFrameW = contentWidth * 0.88 * sizeScale;
  let frameH = Math.min(190, maxFrameH);
  let frameW = frameH * (512 / 800);
  if (frameW > maxFrameW) {
    frameW = maxFrameW;
    frameH = frameW / (512 / 800);
  }
  const frameX = (pageWidth - frameW) / 2;
  const frameY = (pageHeight - frameH) / 2;

  doc.setFillColor(250, 249, 246);
  doc.setDrawColor(195, 195, 195);
  doc.setLineWidth(0.4);
  doc.rect(frameX, frameY, frameW, frameH, 'FD');

  doc.setDrawColor(225, 225, 225);
  doc.setLineWidth(0.2);
  doc.rect(frameX + 4, frameY + 4, frameW - 8, frameH - 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(135, 135, 135);
  doc.text(normalizePdfText(project.genre || '').toUpperCase(), pageWidth / 2, frameY + Math.min(22, frameH * 0.14), {
    align: 'center',
  });

  composer.y = frameY + frameH * 0.38;
  composer.drawPlainWrapped(project.title, {
    font: 'times',
    style: 'bold',
    sizePt: Math.max(15, Math.min(24, Math.round(frameW * 0.18))),
    lineHeight: 1.25,
    color: [23, 23, 23],
    x: frameX + 10,
    maxWidth: Math.max(30, frameW - 20),
    align: 'center',
    spaceAfterMm: 4,
  });

  if (project.subtitle) {
    composer.drawPlainWrapped(project.subtitle, {
      font: 'times',
      style: 'italic',
      sizePt: Math.max(9.5, Math.min(11.5, Math.round(frameW * 0.095))),
      lineHeight: 1.45,
      color: [100, 100, 100],
      x: frameX + 12,
      maxWidth: Math.max(30, frameW - 24),
      align: 'center',
    });
  }

  doc.setDrawColor(175, 175, 175);
  doc.setLineWidth(0.25);
  const ruleHalf = Math.min(12, frameW * 0.12);
  doc.line(pageWidth / 2 - ruleHalf, frameY + frameH - 26, pageWidth / 2 + ruleHalf, frameY + frameH - 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 82);
  doc.text(normalizePdfText(authorByline).toUpperCase(), pageWidth / 2, frameY + frameH - 18, {
    align: 'center',
  });

  return false;
}

/**
 * Renders Page 2 dedicated Title & Story Information page (used after a cover image
 * on Page 1 in Draft-Only mode so title, slogan, author, and metadata sit cleanly on Page 2).
 */
function renderDraftTitleInfoPage(
  composer: PdfComposer,
  project: Project,
  authorByline: string,
  language: AppLanguage,
  chapterCount: number,
  t: (key: TranslationKey) => string
) {
  const dateLocale = language === 'id' ? 'id-ID' : 'en-US';
  const { doc, pageWidth, pageHeight, marginLeft, marginRight, marginBottom, contentWidth } =
    composer;

  composer.y = Math.max(composer.marginTop + 16, pageHeight * 0.25);

  if (project.genre) {
    composer.drawPlainWrapped(project.genre.toUpperCase(), {
      font: 'helvetica',
      style: 'normal',
      sizePt: 9.5,
      lineHeight: 1.4,
      color: [130, 130, 130],
      align: 'center',
      spaceAfterMm: 6,
    });
  }

  composer.drawPlainWrapped(project.title, {
    font: 'times',
    style: 'bold',
    sizePt: pageWidth < 160 ? 22 : 27,
    lineHeight: 1.22,
    color: [23, 23, 23],
    align: 'center',
    spaceAfterMm: 5,
  });

  if (project.subtitle) {
    const pad = Math.min(10, contentWidth * 0.08);
    composer.drawPlainWrapped(project.subtitle, {
      font: 'times',
      style: 'italic',
      sizePt: pageWidth < 160 ? 11.5 : 13.5,
      lineHeight: 1.45,
      color: [96, 96, 96],
      x: marginLeft + pad,
      maxWidth: contentWidth - pad * 2,
      align: 'center',
      spaceAfterMm: 7,
    });
  }

  composer.y += 2;
  composer.drawHorizontalRule([185, 185, 185], Math.min(28, contentWidth * 0.25), true);
  composer.y += 9;

  composer.drawPlainWrapped(`${t('export.writtenBy')} ${authorByline}`.toUpperCase(), {
    font: 'helvetica',
    style: 'normal',
    sizePt: 10,
    lineHeight: 1.4,
    color: [68, 68, 68],
    align: 'center',
    spaceAfterMm: 12,
  });

  if (project.description && project.description.trim().length > 0) {
    const descPad = Math.min(14, contentWidth * 0.1);
    composer.drawPlainWrapped(project.description.trim(), {
      font: 'times',
      style: 'normal',
      sizePt: 10.5,
      lineHeight: 1.65,
      color: [82, 82, 82],
      x: marginLeft + descPad,
      maxWidth: contentWidth - descPad * 2,
      align: 'center',
    });
  }

  const footerY = pageHeight - marginBottom - 20;
  const lineInset = Math.min(20, contentWidth * 0.12);
  doc.setDrawColor(215, 215, 215);
  doc.setLineWidth(0.25);
  doc.line(marginLeft + lineInset, footerY, pageWidth - marginRight - lineInset, footerY);

  const infoParts = [
    `${t('common.status')}: ${translateStatus(language, project.status)}`,
    `${chapterCount} ${t('dash.chapters')}`,
    `${project.currentWordCount.toLocaleString()} ${t('export.words')}`,
    `${t('export.generated')}: ${new Date().toLocaleDateString(dateLocale)}`,
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(normalizePdfText(infoParts.join('  |  ')), pageWidth / 2, footerY + 6.5, {
    align: 'center',
    maxWidth: contentWidth,
  });

  doc.setFontSize(7.8);
  doc.setTextColor(150, 150, 150);
  doc.text(normalizePdfText(t('export.footerCredit')), pageWidth / 2, footerY + 13, {
    align: 'center',
  });
}

export async function exportProjectToPdf(options: ExportProjectPdfOptions): Promise<string> {
  const {
    project,
    authorByline,
    language,
    mode,
    includeCoverPage,
    includeImages,
    sections,
    t,
  } = options;

  const customization: ExportCustomization = {
    ...DEFAULT_EXPORT_CUSTOMIZATION,
    ...(options.customization || {}),
  };

  const isDraftOnly = mode === 'draft-only';
  const dateLocale = language === 'id' ? 'id-ID' : 'en-US';
  const sortedChapters = [...(project.chapters || [])].sort(
    (a, b) => a.chapterNumber - b.chapterNumber
  );

  const composer = new PdfComposer(includeCoverPage, customization);
  let hasUploadedCoverImage = false;

  // Page 1: Dedicated Cover Page
  if (includeCoverPage) {
    hasUploadedCoverImage = await renderCoverPage(composer, project, authorByline);
    composer.newPage();
  }

  if (isDraftOnly) {
    // =========================================================================
    // MODE A: DRAFT-ONLY MANUSCRIPT (CLEAN BOOK READING LAYOUT)
    // =========================================================================
    if (includeCoverPage && hasUploadedCoverImage) {
      renderDraftTitleInfoPage(
        composer,
        project,
        authorByline,
        language,
        sortedChapters.length,
        t
      );
      composer.newPage();
    } else if (!includeCoverPage) {
      composer.drawPlainWrapped(project.title, {
        font: 'times',
        style: 'bold',
        sizePt: 22,
        lineHeight: 1.25,
        color: [23, 23, 23],
        align: 'center',
        spaceAfterMm: 2,
      });
      if (project.subtitle) {
        composer.drawPlainWrapped(project.subtitle, {
          font: 'times',
          style: 'italic',
          sizePt: 11.5,
          color: [115, 115, 115],
          align: 'center',
          spaceAfterMm: 3,
        });
      }
      composer.drawPlainWrapped(`${t('export.writtenBy')} ${authorByline}`.toUpperCase(), {
        font: 'helvetica',
        sizePt: 8.5,
        color: [135, 135, 135],
        align: 'center',
        spaceAfterMm: 6,
      });
      composer.drawHorizontalRule([212, 212, 212]);
      composer.y += 10;
    }

    if (sortedChapters.length === 0) {
      composer.drawPlainWrapped(t('writing.noChaptersTitle'), {
        font: 'times',
        style: 'italic',
        sizePt: 11,
        color: [145, 145, 145],
        align: 'center',
      });
    } else {
      sortedChapters.forEach((ch, idx) => {
        if (idx > 0) {
          if (customization.chapterStartsNewPage) {
            composer.newPage();
          } else {
            composer.y += 10;
            composer.ensureSpace(34);
            composer.drawHorizontalRule([220, 220, 220], Math.min(32, composer.contentWidth * 0.3), true);
            composer.y += 8;
          }
        } else {
          composer.ensureSpace(28);
        }

        // Centered Book Chapter Heading
        composer.y += idx === 0 && includeCoverPage ? 6 : 2;
        composer.drawPlainWrapped(`${t('export.chapter')} ${ch.chapterNumber}`.toUpperCase(), {
          font: 'helvetica',
          sizePt: 9,
          color: [135, 135, 135],
          align: 'center',
          spaceAfterMm: 2,
        });
        composer.drawPlainWrapped(ch.title, {
          font: 'times',
          style: 'bold',
          sizePt: 18,
          lineHeight: 1.25,
          color: [23, 23, 23],
          align: 'center',
          spaceAfterMm: 4,
        });
        composer.drawHorizontalRule([195, 195, 195], 22, true);
        composer.y += 9;

        const draftSrc = getChapterDraftSource(ch);
        if (draftSrc.plain) {
          composer.renderChapterProse(draftSrc.html, draftSrc.plain, ch.formatting);
        } else {
          composer.drawPlainWrapped(t('export.noDraftYet'), {
            font: 'times',
            style: 'italic',
            sizePt: 11,
            color: [145, 145, 145],
            align: 'center',
          });
        }
      });
    }
  } else {
    // =========================================================================
    // MODE B: FULL CHAPTER INFO & STORY REPORT
    // =========================================================================
    const exactWordPct = formatPercentage(
      calculateExactPercentage(project.currentWordCount, project.targetWordCount)
    );

    // Document Header
    composer.drawPlainWrapped(project.title, {
      font: 'times',
      style: 'bold',
      sizePt: 21,
      lineHeight: 1.2,
      color: [23, 23, 23],
      spaceAfterMm: 1.5,
    });

    if (project.subtitle) {
      composer.drawPlainWrapped(project.subtitle, {
        font: 'times',
        style: 'italic',
        sizePt: 11,
        color: [105, 105, 105],
        spaceAfterMm: 3,
      });
    }

    const metaLine1 = `${t('export.author')}: ${authorByline}   |   ${t('export.generated')}: ${new Date().toLocaleDateString(dateLocale)}   |   easywrite`;
    const metaLine2 = `${t('common.genre')}: ${project.genre}   |   ${t('common.status')}: ${translateStatus(language, project.status)}   |   ${project.currentWordCount.toLocaleString()} / ${project.targetWordCount.toLocaleString()} ${t('export.words')} (${exactWordPct})   |   ${t('export.completeness')}: ${formatPercentage(project.overallCompleteness)}`;

    composer.drawPlainWrapped(metaLine1, {
      font: 'helvetica',
      sizePt: 8.5,
      color: [115, 115, 115],
      spaceAfterMm: 1.5,
    });
    composer.drawPlainWrapped(metaLine2, {
      font: 'helvetica',
      sizePt: 8.5,
      color: [82, 82, 82],
      spaceAfterMm: 4,
    });
    composer.drawHorizontalRule([195, 195, 195]);
    composer.y += 8;

    // 1. Overview & Components
    if (sections.overview) {
      composer.drawSectionTitle(t('export.storyPremiseTitle'));
      composer.drawPlainWrapped(project.description || t('proj.noDescription'), {
        font: 'helvetica',
        sizePt: 10,
        lineHeight: 1.55,
        color: [52, 52, 52],
        spaceAfterMm: 5,
      });

      const components = project.components || [];
      if (components.length > 0) {
        const colGap = 4;
        const colW = (composer.contentWidth - colGap) / 2;
        const cardH = 13.5;

        for (let i = 0; i < components.length; i += 2) {
          composer.ensureSpace(cardH + 3);
          const rowY = composer.y;

          for (let col = 0; col < 2; col++) {
            const comp = components[i + col];
            if (!comp) continue;
            const cardX = composer.marginLeft + col * (colW + colGap);

            composer.doc.setFillColor(248, 248, 248);
            composer.doc.setDrawColor(225, 225, 225);
            composer.doc.setLineWidth(0.25);
            composer.doc.roundedRect(cardX, rowY, colW, cardH, 1.5, 1.5, 'FD');

            composer.doc.setFont('helvetica', 'bold');
            composer.doc.setFontSize(8.8);
            composer.doc.setTextColor(32, 32, 32);
            const compLabel = normalizePdfText(
              translateComponentName(language, comp.key, comp.name)
            );
            composer.doc.text(compLabel, cardX + 3, rowY + 5.3, { maxWidth: colW - 6 });

            composer.doc.setFont('helvetica', 'normal');
            composer.doc.setFontSize(8);
            composer.doc.setTextColor(115, 115, 115);
            const compSub = normalizePdfText(
              `${formatPercentage(comp.completionPercentage)} (${t('export.weightShort')} ${comp.weight}%)`
            );
            composer.doc.text(compSub, cardX + 3, rowY + 10.2, { maxWidth: colW - 6 });
          }

          composer.y = rowY + cardH + 3;
        }
        composer.y += 4;
      }
    }

    // 1B. Master Plot & Plot Breakdown
    if (
      sections.plot &&
      ((project.plotOutline && project.plotOutline.trim().length > 0) ||
        (project.plotPoints && project.plotPoints.length > 0))
    ) {
      composer.drawSectionTitle(t('plot.exportPlotTitle'));

      if (project.plotOutline && project.plotOutline.trim().length > 0) {
        composer.drawPlainWrapped(project.plotOutline, {
          font: 'helvetica',
          sizePt: 9.8,
          lineHeight: 1.55,
          color: [52, 52, 52],
          spaceAfterMm: 5,
        });
      }

      const sortedBeats = [...(project.plotPoints || [])].sort((a, b) => a.order - b.order);
      for (const bp of sortedBeats) {
        const linkedCh = sortedChapters.find((c) => c.id === bp.linkedChapterId);
        const metaRight = `${translatePlotAct(language, bp.act)}${
          linkedCh ? ` | ${t('export.chapter')} ${linkedCh.chapterNumber}: ${linkedCh.title}` : ''
        }`;

        composer.ensureSpace(18);
        composer.drawPlainWrapped(`#${bp.order} ${bp.title}`, {
          font: 'helvetica',
          style: 'bold',
          sizePt: 9.8,
          color: [23, 23, 23],
          spaceAfterMm: 0.8,
        });
        composer.drawPlainWrapped(metaRight, {
          font: 'helvetica',
          sizePt: 8.2,
          color: [120, 120, 120],
          spaceAfterMm: 1.5,
        });
        if (bp.summary) {
          composer.drawPlainWrapped(bp.summary, {
            font: 'helvetica',
            sizePt: 9.2,
            lineHeight: 1.48,
            color: [64, 64, 64],
            x: composer.marginLeft + 3,
            maxWidth: composer.contentWidth - 3,
            spaceAfterMm: 1.5,
          });
        }
        if (bp.conflict) {
          composer.drawPlainWrapped(`${t('char.conflict')} ${bp.conflict}`, {
            font: 'helvetica',
            style: 'italic',
            sizePt: 8.8,
            lineHeight: 1.42,
            color: [95, 95, 95],
            x: composer.marginLeft + 3,
            maxWidth: composer.contentWidth - 3,
            spaceAfterMm: 1,
          });
        }
        composer.y += 2.5;
      }
      composer.y += 3;
    }

    // 2. Chapters & Manuscript Draft
    if (sections.chapters) {
      if (composer.y > composer.marginTop + 20) {
        composer.newPage();
      }
      composer.drawSectionTitle(`${t('export.chaptersTitle')} (${sortedChapters.length})`);

      sortedChapters.forEach((ch, idx) => {
        if (idx > 0) {
          if (customization.chapterStartsNewPage) {
            composer.newPage();
          } else {
            composer.y += 8;
            composer.ensureSpace(34);
            composer.drawHorizontalRule([220, 220, 220]);
            composer.y += 6;
          }
        } else {
          composer.ensureSpace(32);
        }

        const chPct = calculateExactPercentage(ch.wordCount, ch.targetWordCount);
        const draftSrc = getChapterDraftSource(ch);

        const boxStartY = composer.y;
        composer.y += 3.5;

        composer.drawPlainWrapped(`${t('export.chapter')} ${ch.chapterNumber}: ${ch.title}`, {
          font: 'times',
          style: 'bold',
          sizePt: 13.5,
          lineHeight: 1.25,
          color: [23, 23, 23],
          x: composer.marginLeft + 4,
          maxWidth: composer.contentWidth - 8,
          spaceAfterMm: 1.2,
        });

        composer.drawPlainWrapped(
          `${translateStatus(language, ch.status)}  |  ${ch.wordCount.toLocaleString()} / ${ch.targetWordCount.toLocaleString()} ${t('export.words')} (${formatPercentage(chPct)})`,
          {
            font: 'helvetica',
            sizePt: 8.5,
            color: [110, 110, 110],
            x: composer.marginLeft + 4,
            maxWidth: composer.contentWidth - 8,
            spaceAfterMm: 2,
          }
        );

        if (ch.summary) {
          composer.drawPlainWrapped(`${t('export.summaryLabel')} ${ch.summary}`, {
            font: 'helvetica',
            sizePt: 9.2,
            lineHeight: 1.45,
            color: [52, 52, 52],
            x: composer.marginLeft + 4,
            maxWidth: composer.contentWidth - 8,
            spaceAfterMm: 1.8,
          });
        }

        if (ch.notes && ch.content && ch.content.trim().length > 0) {
          composer.drawPlainWrapped(`${t('export.notesLabel')} ${ch.notes}`, {
            font: 'helvetica',
            style: 'italic',
            sizePt: 8.8,
            lineHeight: 1.45,
            color: [90, 90, 90],
            x: composer.marginLeft + 4,
            maxWidth: composer.contentWidth - 8,
            spaceAfterMm: 1.8,
          });
        }

        if (ch.scenes && ch.scenes.length > 0) {
          composer.drawPlainWrapped(t('export.scenesLabel'), {
            font: 'helvetica',
            style: 'bold',
            sizePt: 8.5,
            color: [90, 90, 90],
            x: composer.marginLeft + 4,
            maxWidth: composer.contentWidth - 8,
            spaceAfterMm: 0.8,
          });
          ch.scenes.forEach((sc, sIdx) => {
            const scText = `${sIdx + 1}. ${sc.title} (${sc.wordCount.toLocaleString()} ${t('export.words')})${
              sc.summary ? ` -- ${sc.summary}` : ''
            }`;
            composer.drawPlainWrapped(scText, {
              font: 'helvetica',
              sizePt: 8.5,
              lineHeight: 1.4,
              color: [82, 82, 82],
              x: composer.marginLeft + 7,
              maxWidth: composer.contentWidth - 11,
              spaceAfterMm: 0.8,
            });
          });
        }

        composer.y += 2;
        const boxEndY = composer.y;
        if (boxEndY > boxStartY) {
          composer.doc.setDrawColor(200, 200, 200);
          composer.doc.setLineWidth(0.6);
          composer.doc.line(composer.marginLeft, boxStartY, composer.marginLeft, boxEndY);
        }

        composer.y += 5;

        if (draftSrc.plain) {
          composer.renderChapterProse(draftSrc.html, draftSrc.plain, ch.formatting);
        } else {
          composer.drawPlainWrapped(t('export.noDraftYet'), {
            font: 'times',
            style: 'italic',
            sizePt: 10.5,
            color: [145, 145, 145],
          });
        }
      });
    }

    // 3. Cast of Characters
    if (sections.characters && (project.characters?.length || 0) > 0) {
      composer.newPage();
      composer.drawSectionTitle(
        `${t('export.charactersTitle')} (${project.characters?.length || 0})`
      );

      for (const c of project.characters || []) {
        composer.ensureSpace(26);
        const startY = composer.y;
        let textX = composer.marginLeft;
        let textMaxW = composer.contentWidth;
        let avatarBottomY = startY;

        if (includeImages && c.avatarUrl) {
          const portrait = await loadImageForExport(c.avatarUrl, 1, 600);
          if (portrait) {
            const sizeMm = 18;
            composer.doc.addImage(
              portrait.dataUrl,
              portrait.format,
              composer.marginLeft,
              startY,
              sizeMm,
              sizeMm
            );
            composer.doc.setDrawColor(215, 215, 215);
            composer.doc.setLineWidth(0.25);
            composer.doc.rect(composer.marginLeft, startY, sizeMm, sizeMm);
            textX = composer.marginLeft + sizeMm + 4.5;
            textMaxW = composer.contentWidth - sizeMm - 4.5;
            avatarBottomY = startY + sizeMm;
          }
        }

        const displayName = `${c.name}${c.nickname ? ` ("${c.nickname}")` : ''}  |  ${translateRole(language, c.role)}`;
        composer.drawPlainWrapped(displayName, {
          font: 'helvetica',
          style: 'bold',
          sizePt: 10,
          color: [23, 23, 23],
          x: textX,
          maxWidth: textMaxW,
          spaceAfterMm: 0.8,
        });

        if (c.occupation) {
          composer.drawPlainWrapped(c.occupation, {
            font: 'helvetica',
            sizePt: 8.5,
            color: [120, 120, 120],
            x: textX,
            maxWidth: textMaxW,
            spaceAfterMm: 1.2,
          });
        }

        if (c.appearance) {
          composer.drawPlainWrapped(`${t('char.look')} ${c.appearance}`, {
            font: 'helvetica',
            sizePt: 9,
            lineHeight: 1.45,
            color: [60, 60, 60],
            x: textX,
            maxWidth: textMaxW,
            spaceAfterMm: 1,
          });
        }

        if (c.story?.goals) {
          composer.drawPlainWrapped(`${t('char.goal')} ${c.story.goals}`, {
            font: 'helvetica',
            sizePt: 9,
            lineHeight: 1.45,
            color: [60, 60, 60],
            x: textX,
            maxWidth: textMaxW,
            spaceAfterMm: 1,
          });
        }

        if (c.story?.conflict) {
          composer.drawPlainWrapped(`${t('char.conflict')} ${c.story.conflict}`, {
            font: 'helvetica',
            sizePt: 9,
            lineHeight: 1.45,
            color: [60, 60, 60],
            x: textX,
            maxWidth: textMaxW,
            spaceAfterMm: 1,
          });
        }

        if (c.relationships && c.relationships.length > 0) {
          const ties = c.relationships
            .map((r) => `${r.targetCharacterName} (${r.type})`)
            .join(', ');
          composer.drawPlainWrapped(`${t('export.tiesLabel')} ${ties}`, {
            font: 'helvetica',
            style: 'italic',
            sizePt: 8.5,
            color: [105, 105, 105],
            x: textX,
            maxWidth: textMaxW,
            spaceAfterMm: 1,
          });
        }

        composer.y = Math.max(composer.y, avatarBottomY) + 3;
        composer.drawHorizontalRule([235, 235, 235]);
        composer.y += 4;
      }
    }

    // 4. Worldbuilding Codex
    if (sections.worldbuilding && project.worldbuilding && project.worldbuilding.length > 0) {
      composer.newPage();
      composer.drawSectionTitle(t('export.worldbuildingTitle'));

      for (const w of project.worldbuilding) {
        composer.ensureSpace(16);
        composer.drawPlainWrapped(
          `${w.title}  |  ${translateWorldCategory(language, w.category)}`,
          {
            font: 'helvetica',
            style: 'bold',
            sizePt: 10,
            color: [23, 23, 23],
            spaceAfterMm: 1.2,
          }
        );
        composer.drawPlainWrapped(w.content, {
          font: 'helvetica',
          sizePt: 9.2,
          lineHeight: 1.5,
          color: [60, 60, 60],
          spaceAfterMm: 4,
        });
      }
    }

    // 5. Author Notes
    if (sections.notes && project.notes && project.notes.length > 0) {
      composer.newPage();
      composer.drawSectionTitle(t('export.notesTitle'));

      for (const n of project.notes) {
        composer.ensureSpace(16);
        const noteHeading =
          n.tags && n.tags.length > 0 ? `${n.title}  |  ${n.tags.join(', ')}` : n.title;
        composer.drawPlainWrapped(noteHeading, {
          font: 'helvetica',
          style: 'bold',
          sizePt: 10,
          color: [23, 23, 23],
          spaceAfterMm: 1.2,
        });
        composer.drawPlainWrapped(n.content, {
          font: 'helvetica',
          sizePt: 9.2,
          lineHeight: 1.5,
          color: [60, 60, 60],
          spaceAfterMm: 4,
        });
      }
    }

    // Document Credit Footer
    composer.ensureSpace(12);
    composer.y += 4;
    composer.drawHorizontalRule([215, 215, 215]);
    composer.y += 4;
    composer.drawPlainWrapped(t('export.footerCredit'), {
      font: 'helvetica',
      sizePt: 8,
      color: [145, 145, 145],
      align: 'center',
    });
  }

  if (customization.showPageNumbers) {
    const skipPagesCount =
      includeCoverPage && isDraftOnly && hasUploadedCoverImage
        ? 2
        : includeCoverPage
          ? 1
          : 0;
    composer.addPageNumbers(skipPagesCount);
  }

  const safeSlug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'story';
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${safeSlug}-${isDraftOnly ? 'draft-only' : 'full'}-${dateStamp}.pdf`;

  const pdfBlob = composer.doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);

  return filename;
}
