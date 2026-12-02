import React from 'react';
import {
  ChapterFormatting,
  EditorFontFamily,
  LineSpacingPreset,
  ParagraphSpacingPreset,
  TextAlignment,
} from '../types';

export const DEFAULT_CHAPTER_FORMATTING: ChapterFormatting = {
  textAlign: 'left',
  lineHeight: 1.75,
  paragraphSpacing: 'normal',
  firstLineIndentPx: 6,
  fontSizePx: 16,
  fontFamily: 'serif',
};

const VALID_ALIGNS: TextAlignment[] = ['left', 'center', 'right', 'justify'];
const VALID_LINE_HEIGHTS: LineSpacingPreset[] = [1.15, 1.5, 1.75, 2.0];
const VALID_PARA_SPACINGS: ParagraphSpacingPreset[] = ['compact', 'normal', 'relaxed'];
const VALID_FONT_FAMILIES: EditorFontFamily[] = ['serif', 'sans', 'mono'];

export function normalizeChapterFormatting(
  formatting?: Partial<ChapterFormatting> | null
): ChapterFormatting {
  if (!formatting || typeof formatting !== 'object') {
    return { ...DEFAULT_CHAPTER_FORMATTING };
  }

  const textAlign = VALID_ALIGNS.includes(formatting.textAlign as TextAlignment)
    ? (formatting.textAlign as TextAlignment)
    : DEFAULT_CHAPTER_FORMATTING.textAlign;

  const lineHeight = VALID_LINE_HEIGHTS.includes(formatting.lineHeight as LineSpacingPreset)
    ? (formatting.lineHeight as LineSpacingPreset)
    : DEFAULT_CHAPTER_FORMATTING.lineHeight;

  const paragraphSpacing = VALID_PARA_SPACINGS.includes(
    formatting.paragraphSpacing as ParagraphSpacingPreset
  )
    ? (formatting.paragraphSpacing as ParagraphSpacingPreset)
    : DEFAULT_CHAPTER_FORMATTING.paragraphSpacing;

  const rawIndent = Number(formatting.firstLineIndentPx);
  const firstLineIndentPx = Number.isFinite(rawIndent)
    ? Math.max(0, Math.min(48, Math.round(rawIndent)))
    : DEFAULT_CHAPTER_FORMATTING.firstLineIndentPx;

  const rawFontSize = Number(formatting.fontSizePx);
  const fontSizePx = Number.isFinite(rawFontSize)
    ? Math.max(12, Math.min(24, Math.round(rawFontSize)))
    : DEFAULT_CHAPTER_FORMATTING.fontSizePx;

  const fontFamily = VALID_FONT_FAMILIES.includes(formatting.fontFamily as EditorFontFamily)
    ? (formatting.fontFamily as EditorFontFamily)
    : DEFAULT_CHAPTER_FORMATTING.fontFamily;

  return {
    textAlign,
    lineHeight,
    paragraphSpacing,
    firstLineIndentPx,
    fontSizePx,
    fontFamily,
  };
}

export function getParagraphGapPx(spacing: ParagraphSpacingPreset): number {
  switch (spacing) {
    case 'compact':
      return 6;
    case 'relaxed':
      return 18;
    case 'normal':
    default:
      return 12;
  }
}

export function getFontFamilyCss(family: EditorFontFamily): string {
  switch (family) {
    case 'sans':
      return 'var(--font-sans)';
    case 'mono':
      return 'var(--font-mono)';
    case 'serif':
    default:
      return 'var(--font-serif)';
  }
}

const ALLOWED_TAGS = new Set([
  'p',
  'div',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'blockquote',
  'ul',
  'ol',
  'li',
  'span',
]);

const DROP_ENTIRELY_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'noscript',
  'template',
  'svg',
  'math',
  'form',
  'input',
  'button',
  'textarea',
  'select',
]);

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function extractSafeAlign(el: HTMLElement): TextAlignment | null {
  const inlineAlign = el.style?.textAlign?.toLowerCase().trim();
  if (inlineAlign && VALID_ALIGNS.includes(inlineAlign as TextAlignment)) {
    return inlineAlign as TextAlignment;
  }
  const attrAlign = el.getAttribute('align')?.toLowerCase().trim();
  if (attrAlign && VALID_ALIGNS.includes(attrAlign as TextAlignment)) {
    return attrAlign as TextAlignment;
  }
  return null;
}

function extractSafeIndentPx(el: HTMLElement): number | null {
  const raw = el.style?.textIndent?.trim();
  if (!raw) return null;
  const match = raw.match(/^(\d+(?:\.\d+)?)px$/i);
  if (!match) return null;
  const px = Math.round(Number(match[1]));
  if (!Number.isFinite(px) || px < 0 || px > 64) return null;
  return px;
}

function extractSafeMarginLeftPx(el: HTMLElement): number | null {
  const raw = el.style?.marginLeft?.trim() || el.style?.paddingLeft?.trim();
  if (!raw) return null;
  const match = raw.match(/^(\d+(?:\.\d+)?)px$/i);
  if (!match) return null;
  const px = Math.round(Number(match[1]));
  if (!Number.isFinite(px) || px <= 0 || px > 160) return null;
  return px;
}

/**
 * Strictly sanitizes rich HTML using an inert DOMParser document so only safe
 * editorial formatting tags and allowlisted paragraph styles survive.
 */
export function sanitizeRichHtml(rawHtml?: string): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return plainTextToRichHtml(rawHtml.replace(/<[^>]*>/g, ''));
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const serializeNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtmlText(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const el = node as HTMLElement;
    const rawTag = el.tagName.toLowerCase();

    if (DROP_ENTIRELY_TAGS.has(rawTag)) {
      return '';
    }

    const childrenHtml = Array.from(el.childNodes).map(serializeNode).join('');

    if (!ALLOWED_TAGS.has(rawTag)) {
      // Preserve readable text of unknown wrapper tags without keeping the tag itself
      return childrenHtml;
    }

    if (rawTag === 'br') {
      return '<br>';
    }

    // Normalize semantic tags
    let tag = rawTag;
    if (tag === 'b') tag = 'strong';
    if (tag === 'i') tag = 'em';
    if (tag === 'strike') tag = 's';
    if (tag === 'div') tag = 'p';

    // Handle inline span with safe formatting styles (common from contentEditable/Word paste)
    if (tag === 'span') {
      const weight = el.style?.fontWeight?.toLowerCase() || '';
      const fontStyle = el.style?.fontStyle?.toLowerCase() || '';
      const textDeco = el.style?.textDecoration?.toLowerCase() || '';

      let wrapped = childrenHtml;
      if (textDeco.includes('line-through')) wrapped = `<s>${wrapped}</s>`;
      if (textDeco.includes('underline')) wrapped = `<u>${wrapped}</u>`;
      if (fontStyle === 'italic') wrapped = `<em>${wrapped}</em>`;
      if (weight === 'bold' || Number(weight) >= 600) wrapped = `<strong>${wrapped}</strong>`;
      return wrapped;
    }

    const styleParts: string[] = [];
    if (tag === 'p' || tag === 'blockquote' || tag === 'li') {
      const safeAlign = extractSafeAlign(el);
      if (safeAlign) {
        styleParts.push(`text-align: ${safeAlign}`);
      }
      const safeIndent = extractSafeIndentPx(el);
      if (safeIndent !== null) {
        styleParts.push(`text-indent: ${safeIndent}px`);
      }
      const safeMarginLeft = extractSafeMarginLeftPx(el);
      if (safeMarginLeft !== null) {
        styleParts.push(`margin-left: ${safeMarginLeft}px`);
      }
    }

    const dataIndentAttr =
      tag === 'p' && el.getAttribute('data-indented') === 'true'
        ? ' data-indented="true"'
        : '';
    const styleAttr = styleParts.length > 0 ? ` style="${styleParts.join('; ')}"` : '';

    return `<${tag}${dataIndentAttr}${styleAttr}>${childrenHtml}</${tag}>`;
  };

  const result = Array.from(root.childNodes).map(serializeNode).join('').trim();
  if (!result) return '';

  // Ensure plain top-level text is wrapped in a paragraph block
  if (!/^<(p|ul|ol|blockquote)\b/i.test(result)) {
    return `<p>${result}</p>`;
  }
  return result;
}

/**
 * Converts plain-text chapter drafts into clean <p> rich HTML blocks.
 */
export function plainTextToRichHtml(text?: string): string {
  if (!text || !text.trim()) return '';
  const hasDoubleBreak = /\n\s*\n/.test(text);
  const rawParagraphs = hasDoubleBreak ? text.split(/\n\s*\n/) : text.split(/\n/);

  return rawParagraphs
    .map((p) => p.trim())
    .filter(Boolean)
    .map((para, idx) => {
      const escapedLines = para
        .split('\n')
        .map((line) => escapeHtmlText(line.trim()))
        .join('<br>');
      const indentAttr = idx > 0 ? ' data-indented="true"' : '';
      return `<p${indentAttr}>${escapedLines}</p>`;
    })
    .join('');
}

/**
 * Extracts clean plain text from rich HTML so word counts, completeness,
 * global search, and plain-text JSON stay accurate.
 */
export function extractPlainTextFromHtml(html?: string): string {
  if (!html || !html.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return html
      .replace(/<\/(p|div|li|blockquote)>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const blocks: string[] = [];

  const collectText = (node: Node, acc: string[]) => {
    if (node.nodeType === Node.TEXT_NODE) {
      acc.push(node.textContent || '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = (node as HTMLElement).tagName.toLowerCase();
    if (DROP_ENTIRELY_TAGS.has(tag)) return;
    if (tag === 'br') {
      acc.push('\n');
      return;
    }
    if (tag === 'p' || tag === 'div' || tag === 'li' || tag === 'blockquote') {
      const local: string[] = [];
      Array.from(node.childNodes).forEach((child) => collectText(child, local));
      const text = local.join('').replace(/\u00A0/g, ' ').trim();
      if (text) blocks.push(text);
      return;
    }
    Array.from(node.childNodes).forEach((child) => collectText(child, acc));
  };

  const inlineAcc: string[] = [];
  Array.from(root.childNodes).forEach((child) => {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const tag = (child as HTMLElement).tagName.toLowerCase();
      if (tag === 'p' || tag === 'div' || tag === 'blockquote' || tag === 'ul' || tag === 'ol') {
        if (inlineAcc.length > 0) {
          const flushed = inlineAcc.join('').replace(/\u00A0/g, ' ').trim();
          if (flushed) blocks.push(flushed);
          inlineAcc.length = 0;
        }
        collectText(child, inlineAcc);
        return;
      }
    }
    collectText(child, inlineAcc);
  });

  if (inlineAcc.length > 0) {
    const flushed = inlineAcc.join('').replace(/\u00A0/g, ' ').trim();
    if (flushed) blocks.push(flushed);
  }

  return blocks.join('\n\n').trim();
}

export function countParagraphsFromHtml(html?: string, fallbackText?: string): number {
  const plain = html ? extractPlainTextFromHtml(html) : fallbackText || '';
  if (!plain.trim()) return 0;
  return plain.trim().split(/\n\s*\n/).filter(Boolean).length;
}

/**
 * Safely converts sanitized rich HTML into a React element tree using React.createElement
 * without dangerouslySetInnerHTML—preserving bold, italic, underline, strikethrough,
 * per-paragraph alignment, lists, blockquotes, and automatic first-line indentation.
 */
export function renderSanitizedHtmlToReact(
  rawHtml: string | undefined,
  fallbackPlainText: string | undefined,
  formatting: Omit<ChapterFormatting, 'lineHeight'> & { lineHeight: number }
): React.ReactNode {
  const safeHtml =
    rawHtml && rawHtml.trim()
      ? sanitizeRichHtml(rawHtml)
      : plainTextToRichHtml(fallbackPlainText);

  if (!safeHtml) return null;

  if (typeof DOMParser === 'undefined') {
    const paras = (fallbackPlainText || '').split(/\n\s*\n/).filter(Boolean);
    return paras.map((p, idx) =>
      React.createElement(
        'p',
        {
          key: `fb-${idx}`,
          style: idx > 0 && formatting.firstLineIndentPx > 0
            ? { textIndent: `${formatting.firstLineIndentPx}px` }
            : undefined,
        },
        p
      )
    );
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${safeHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return null;

  let paragraphCounter = 0;

  const toReactNode = (node: Node, key: string): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const rawTag = el.tagName.toLowerCase();
    if (DROP_ENTIRELY_TAGS.has(rawTag)) return null;

    const children = Array.from(el.childNodes).map((child, idx) =>
      toReactNode(child, `${key}-${idx}`)
    );

    if (rawTag === 'br') {
      return React.createElement('br', { key });
    }

    let tag = rawTag;
    if (tag === 'b') tag = 'strong';
    if (tag === 'i') tag = 'em';
    if (tag === 'strike') tag = 's';
    if (tag === 'div') tag = 'p';

    if (!ALLOWED_TAGS.has(tag)) {
      return React.createElement(React.Fragment, { key }, ...children);
    }

    const style: React.CSSProperties = {};
    if (tag === 'p' || tag === 'blockquote' || tag === 'li') {
      const safeAlign = extractSafeAlign(el);
      if (safeAlign) {
        style.textAlign = safeAlign;
      }
      const safeMarginLeft = extractSafeMarginLeftPx(el);
      if (safeMarginLeft !== null) {
        style.marginLeft = `${safeMarginLeft}px`;
      }

      if (tag === 'p') {
        const currentIdx = paragraphCounter++;
        const explicitIndent = extractSafeIndentPx(el);
        const isMarkedIndented = el.getAttribute('data-indented') === 'true';
        if (explicitIndent !== null) {
          style.textIndent = `${explicitIndent}px`;
        } else if ((isMarkedIndented || currentIdx > 0) && formatting.firstLineIndentPx > 0) {
          style.textIndent = `${formatting.firstLineIndentPx}px`;
        }
      }
    }

    return React.createElement(
      tag,
      {
        key,
        style: Object.keys(style).length > 0 ? style : undefined,
      },
      ...children
    );
  };

  return Array.from(root.childNodes).map((child, idx) => toReactNode(child, `rt-${idx}`));
}
