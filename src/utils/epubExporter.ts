import JSZip from 'jszip';
import { Chapter, Project } from '../types';
import { calculateExactPercentage, formatPercentage } from './completeness';
import {
  DEFAULT_EXPORT_CUSTOMIZATION,
  ExportCustomization,
  dataUrlToUint8Array,
  getCoverSizeWidthFactor,
  loadImageForExport,
  resolveEffectiveExportFormatting,
} from './exportCustomization';
import {
  AppLanguage,
  TranslationKey,
  translateComponentName,
  translatePlotAct,
  translateRole,
  translateStatus,
  translateWorldCategory,
} from './i18n';
import { PdfExportMode, PdfExportSections } from './pdfExporter';
import {
  extractPlainTextFromHtml,
  plainTextToRichHtml,
  sanitizeRichHtml,
} from './richText';

export interface ExportProjectEpubOptions {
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

interface EpubChapterItem {
  id: string;
  href: string;
  title: string;
  xhtml: string;
  linear?: boolean;
}

interface EpubImageAsset {
  id: string;
  href: string;
  mediaType: 'image/jpeg' | 'image/png';
  bytes: Uint8Array;
  isCover?: boolean;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

function mapEpubFontStack(family: 'serif' | 'sans' | 'mono'): string {
  switch (family) {
    case 'sans':
      return '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    case 'mono':
      return '"JetBrains Mono", "Courier New", Courier, monospace';
    case 'serif':
    default:
      return 'Georgia, "Times New Roman", Cambria, serif';
  }
}

/**
 * Converts sanitized chapter HTML (or plain text) into strict, valid XHTML5 markup
 * suitable for EPUB 3 readers (Apple Books, Kindle, Kobo, Google Play Books, Calibre).
 */
function convertRichHtmlToXhtml(
  rawHtml: string | undefined,
  fallbackPlain: string,
  chapterFormatting: Chapter['formatting'],
  customization: ExportCustomization
): string {
  const fmt = resolveEffectiveExportFormatting(chapterFormatting, customization);
  const safeHtml =
    rawHtml && rawHtml.trim() ? sanitizeRichHtml(rawHtml) : plainTextToRichHtml(fallbackPlain);

  if (!safeHtml) return '';

  if (typeof DOMParser === 'undefined') {
    return fallbackPlain
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, idx) => {
        const cls = idx > 0 && fmt.firstLineIndentPx > 0 ? ' class="indented"' : '';
        return `<p${cls}>${escapeXml(p).replace(/\r?\n/g, '<br />')}</p>`;
      })
      .join('\n');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${safeHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  let paragraphIdx = 0;

  const serializeInline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeXml(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') return '<br />';

    const inner = Array.from(el.childNodes).map(serializeInline).join('');
    if (!inner) return '';

    if (tag === 'strong' || tag === 'b') return `<strong>${inner}</strong>`;
    if (tag === 'em' || tag === 'i') return `<em>${inner}</em>`;
    if (tag === 'u') return `<span class="u">${inner}</span>`;
    if (tag === 's' || tag === 'strike') return `<span class="s">${inner}</span>`;
    return inner;
  };

  const buildAlignClass = (el: HTMLElement): string => {
    if (fmt.hasAlignOverride) return '';
    const align = (el.style?.textAlign || el.getAttribute('align') || '').toLowerCase().trim();
    if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') {
      return `align-${align}`;
    }
    return '';
  };

  const blocks: string[] = [];

  Array.from(root.childNodes).forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent || '').trim();
      if (!text) return;
      const idx = paragraphIdx++;
      const cls = idx > 0 && fmt.firstLineIndentPx > 0 ? ' class="indented"' : '';
      blocks.push(`<p${cls}>${escapeXml(text)}</p>`);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children)
        .filter((child) => child.tagName.toLowerCase() === 'li')
        .map((li) => {
          const inner = Array.from(li.childNodes).map(serializeInline).join('').trim();
          return inner ? `<li>${inner}</li>` : '';
        })
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push(`<${tag}>${items.join('')}</${tag}>`);
      }
      return;
    }

    if (tag === 'blockquote') {
      const inner = Array.from(el.childNodes).map(serializeInline).join('').trim();
      if (inner) {
        blocks.push(`<blockquote><p>${inner}</p></blockquote>`);
      }
      return;
    }

    if (tag === 'p' || tag === 'div') {
      const inner = Array.from(el.childNodes).map(serializeInline).join('').trim();
      if (!inner) return;
      const idx = paragraphIdx++;
      const classes: string[] = [];
      const alignCls = buildAlignClass(el);
      if (alignCls) classes.push(alignCls);

      const markedIndented = el.getAttribute('data-indented') === 'true';
      if (fmt.firstLineIndentPx > 0 && (idx > 0 || markedIndented)) {
        classes.push('indented');
      }

      const classAttr = classes.length > 0 ? ` class="${classes.join(' ')}"` : '';
      blocks.push(`<p${classAttr}>${inner}</p>`);
      return;
    }

    const inner = serializeInline(el).trim();
    if (inner) {
      const idx = paragraphIdx++;
      const cls = idx > 0 && fmt.firstLineIndentPx > 0 ? ' class="indented"' : '';
      blocks.push(`<p${cls}>${inner}</p>`);
    }
  });

  return blocks.join('\n');
}

function wrapXhtmlDocument(options: {
  title: string;
  lang: string;
  body: string;
  bodyClass?: string;
}): string {
  const { title, lang, body, bodyClass } = options;
  const classAttr = bodyClass ? ` class="${escapeXml(bodyClass)}"` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(lang)}" lang="${escapeXml(lang)}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css" />
</head>
<body${classAttr}>
${body}
</body>
</html>
`;
}

function buildBookStylesheet(customization: ExportCustomization, sampleFormatting?: Chapter['formatting']): string {
  const fmt = resolveEffectiveExportFormatting(sampleFormatting, customization);
  const fontStack = mapEpubFontStack(fmt.fontFamily);
  const coverWidthPct = Math.round(getCoverSizeWidthFactor(customization.coverSize) * 100);
  const isFullCover = customization.coverSize === 'full-bleed';
  const indentEm =
    fmt.firstLineIndentPx > 0
      ? `${Number((fmt.firstLineIndentPx / Math.max(12, fmt.fontSizePx)).toFixed(2))}em`
      : '0';
  const paraGapEm = `${Number((fmt.paragraphGapPx / Math.max(12, fmt.fontSizePx)).toFixed(2))}em`;
  const marginSide =
    customization.marginPreset === 'narrow'
      ? '3%'
      : customization.marginPreset === 'wide'
        ? '9%'
        : '6%';

  return `/* easywrite EPUB 3 Editorial Stylesheet */
@page {
  margin: 1.5em ${marginSide};
}

body {
  font-family: ${fontStack};
  font-size: ${fmt.fontSizePt}pt;
  line-height: ${fmt.lineHeight};
  color: #1a1a1a;
  margin: 0;
  padding: 0 ${marginSide};
  text-align: ${fmt.textAlign};
}

body.cover-body {
  margin: 0;
  padding: ${isFullCover ? '0' : '6% 4%'};
  text-align: center;
}

.cover-wrap {
  width: 100%;
  text-align: center;
  margin: 0 auto;
}

.cover-img {
  display: block;
  margin: 0 auto;
  width: ${isFullCover ? '100%' : `${coverWidthPct}%`};
  max-width: 100%;
  max-height: ${isFullCover ? '98vh' : '86vh'};
  height: auto;
  object-fit: ${customization.coverFit};
  ${isFullCover ? '' : 'border: 1px solid #d4d4d4;'}
}

.title-page {
  text-align: center;
  margin-top: 14%;
  page-break-after: always;
}

.title-genre {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 0.75em;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #737373;
  margin-bottom: 1.2em;
}

.title-main {
  font-size: 2.1em;
  line-height: 1.2;
  margin: 0 0 0.4em 0;
  font-weight: 700;
}

.title-sub {
  font-size: 1.1em;
  font-style: italic;
  color: #525252;
  margin: 0 0 1.4em 0;
}

.title-rule {
  width: 4em;
  border: 0;
  border-top: 1px solid #a3a3a3;
  margin: 1.2em auto;
}

.title-author {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 0.85em;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #404040;
  margin-bottom: 1.8em;
}

.title-desc {
  font-size: 0.92em;
  line-height: 1.6;
  color: #525252;
  max-width: 34em;
  margin: 0 auto 2em auto;
  text-align: center;
}

.title-meta {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 0.72em;
  color: #737373;
  border-top: 1px solid #e5e5e5;
  padding-top: 1em;
  margin-top: 2.5em;
}

.chapter-header {
  text-align: center;
  margin: 1.5em 0 2em 0;
  page-break-after: avoid;
}

.chapter-num {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 0.75em;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #737373;
  margin: 0 0 0.5em 0;
}

.chapter-title {
  font-size: 1.6em;
  line-height: 1.25;
  margin: 0 0 0.8em 0;
  font-weight: 700;
}

.chapter-rule {
  width: 3em;
  border: 0;
  border-top: 1px solid #bcbcbc;
  margin: 0 auto;
}

.chapter-meta-box {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 0.8em;
  line-height: 1.5;
  background: #f8f8f8;
  border: 1px solid #e5e5e5;
  padding: 0.9em 1.1em;
  margin-bottom: 1.6em;
  text-align: left;
}

.chapter-meta-box p {
  margin: 0 0 0.45em 0;
  text-indent: 0;
}

.chapter-meta-box p:last-child {
  margin-bottom: 0;
}

.prose p {
  margin-top: 0;
  margin-bottom: ${paraGapEm};
  text-indent: 0;
  orphans: 2;
  widows: 2;
}

.prose p.indented {
  text-indent: ${indentEm};
}

.prose p.align-left { text-align: left; }
.prose p.align-center { text-align: center; text-indent: 0; }
.prose p.align-right { text-align: right; text-indent: 0; }
.prose p.align-justify { text-align: justify; }

.prose blockquote {
  margin: 1em 0 1em 1.2em;
  padding-left: 0.9em;
  border-left: 2px solid #a3a3a3;
  font-style: italic;
  color: #4a4a4a;
}

.prose ul, .prose ol {
  margin: 0 0 ${paraGapEm} 1.4em;
  padding: 0;
}

.prose li {
  margin-bottom: 0.3em;
}

.u { text-decoration: underline; }
.s { text-decoration: line-through; }

.section-heading {
  font-size: 1.35em;
  border-bottom: 1px solid #d4d4d4;
  padding-bottom: 0.3em;
  margin: 0 0 1em 0;
  text-align: left;
}

.card {
  border: 1px solid #e5e5e5;
  padding: 0.85em 1em;
  margin-bottom: 0.9em;
  text-align: left;
  page-break-inside: avoid;
}

.card-title {
  font-weight: 700;
  margin: 0 0 0.3em 0;
}

.card-sub {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 0.78em;
  color: #737373;
  margin: 0 0 0.45em 0;
}

.char-avatar {
  width: 64px;
  height: 64px;
  object-fit: cover;
  float: left;
  margin: 0 0.9em 0.5em 0;
  border: 1px solid #d4d4d4;
}

.clearfix::after {
  content: "";
  display: block;
  clear: both;
}

.muted {
  color: #737373;
  font-style: italic;
}

nav#toc ol {
  list-style-type: none;
  padding-left: 0;
  text-align: left;
}

nav#toc li {
  margin-bottom: 0.55em;
}

nav#toc a {
  color: #171717;
  text-decoration: none;
  border-bottom: 1px solid #d4d4d4;
}
`;
}

export async function exportProjectToEpub(options: ExportProjectEpubOptions): Promise<string> {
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
  const epubLang = language === 'id' ? 'id' : 'en';
  const dateLocale = language === 'id' ? 'id-ID' : 'en-US';
  const sortedChapters = [...(project.chapters || [])].sort(
    (a, b) => a.chapterNumber - b.chapterNumber
  );

  const zip = new JSZip();

  // EPUB OCF spec requirement: `mimetype` MUST be the first entry and MUST be uncompressed (STORE).
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>
`
  );

  const pages: EpubChapterItem[] = [];
  const images: EpubImageAsset[] = [];

  // 1. Optional Cover Page & Embedded Cover Image
  let coverImageId: string | null = null;
  if (includeCoverPage && project.coverImage) {
    const cropRatio = customization.coverFit === 'cover' ? 512 / 800 : undefined;
    const loadedCover = await loadImageForExport(project.coverImage, cropRatio, 1600);
    if (loadedCover) {
      const bytes = dataUrlToUint8Array(loadedCover.dataUrl);
      if (bytes) {
        coverImageId = 'cover-image';
        images.push({
          id: coverImageId,
          href: 'images/cover.jpg',
          mediaType: 'image/jpeg',
          bytes,
          isCover: true,
        });

        pages.push({
          id: 'cover',
          href: 'cover.xhtml',
          title: project.title,
          xhtml: wrapXhtmlDocument({
            title: project.title,
            lang: epubLang,
            bodyClass: 'cover-body',
            body: `<div class="cover-wrap">
  <img class="cover-img" src="images/cover.jpg" alt="${escapeXml(project.coverImageAlt || project.title)}" />
</div>`,
          }),
        });
      }
    }
  }

  // 2. Title & Story Information Page
  const metaParts = [
    `${t('common.status')}: ${translateStatus(language, project.status)}`,
    `${sortedChapters.length} ${t('dash.chapters')}`,
    `${project.currentWordCount.toLocaleString()} ${t('export.words')}`,
    `${t('export.generated')}: ${new Date().toLocaleDateString(dateLocale)}`,
  ];

  pages.push({
    id: 'titlepage',
    href: 'titlepage.xhtml',
    title: project.title,
    xhtml: wrapXhtmlDocument({
      title: project.title,
      lang: epubLang,
      body: `<section class="title-page">
  ${project.genre ? `<p class="title-genre">${escapeXml(project.genre)}</p>` : ''}
  <h1 class="title-main">${escapeXml(project.title)}</h1>
  ${project.subtitle ? `<p class="title-sub">${escapeXml(project.subtitle)}</p>` : ''}
  <hr class="title-rule" />
  <p class="title-author">${escapeXml(t('export.writtenBy'))} ${escapeXml(authorByline)}</p>
  ${project.description ? `<p class="title-desc">${escapeXml(project.description.trim())}</p>` : ''}
  <div class="title-meta">
    <p>${escapeXml(metaParts.join(' · '))}</p>
    <p>${escapeXml(t('export.footerCredit'))}</p>
  </div>
</section>`,
    }),
  });

  // 3. Full-Mode Optional Sections (Overview & Plot)
  if (!isDraftOnly && sections.overview) {
    const componentsHtml = (project.components || [])
      .map(
        (c) => `<div class="card">
  <p class="card-title">${escapeXml(translateComponentName(language, c.key, c.name))}</p>
  <p class="card-sub">${escapeXml(formatPercentage(c.completionPercentage))} (${escapeXml(t('export.weightShort'))} ${c.weight}%)</p>
</div>`
      )
      .join('\n');

    pages.push({
      id: 'overview',
      href: 'overview.xhtml',
      title: t('export.storyPremiseTitle'),
      xhtml: wrapXhtmlDocument({
        title: t('export.storyPremiseTitle'),
        lang: epubLang,
        body: `<section>
  <h1 class="section-heading">${escapeXml(t('export.storyPremiseTitle'))}</h1>
  <p>${escapeXml(project.description || t('proj.noDescription'))}</p>
  ${componentsHtml}
</section>`,
      }),
    });
  }

  if (
    !isDraftOnly &&
    sections.plot &&
    ((project.plotOutline && project.plotOutline.trim().length > 0) ||
      (project.plotPoints && project.plotPoints.length > 0))
  ) {
    const beatsHtml = [...(project.plotPoints || [])]
      .sort((a, b) => a.order - b.order)
      .map((bp) => {
        const linkedCh = sortedChapters.find((c) => c.id === bp.linkedChapterId);
        const sub = `${translatePlotAct(language, bp.act)}${
          linkedCh ? ` · ${t('export.chapter')} ${linkedCh.chapterNumber}: ${linkedCh.title}` : ''
        }`;
        return `<div class="card">
  <p class="card-title">#${bp.order} ${escapeXml(bp.title)}</p>
  <p class="card-sub">${escapeXml(sub)}</p>
  ${bp.summary ? `<p>${escapeXml(bp.summary)}</p>` : ''}
  ${bp.conflict ? `<p class="muted">${escapeXml(t('char.conflict'))} ${escapeXml(bp.conflict)}</p>` : ''}
</div>`;
      })
      .join('\n');

    pages.push({
      id: 'plot',
      href: 'plot.xhtml',
      title: t('plot.exportPlotTitle'),
      xhtml: wrapXhtmlDocument({
        title: t('plot.exportPlotTitle'),
        lang: epubLang,
        body: `<section>
  <h1 class="section-heading">${escapeXml(t('plot.exportPlotTitle'))}</h1>
  ${project.plotOutline ? `<p>${escapeXml(project.plotOutline).replace(/\r?\n/g, '<br />')}</p>` : ''}
  ${beatsHtml}
</section>`,
      }),
    });
  }

  // 4. Chapters (Draft-Only or Full Info)
  if (isDraftOnly || sections.chapters) {
    sortedChapters.forEach((ch, idx) => {
      const chNumStr = String(idx + 1).padStart(2, '0');
      const chTitleFull = `${t('export.chapter')} ${ch.chapterNumber}: ${ch.title}`;
      const draftSrc = getChapterDraftSource(ch);
      const proseXhtml = draftSrc.plain
        ? convertRichHtmlToXhtml(draftSrc.html, draftSrc.plain, ch.formatting, customization)
        : `<p class="muted">${escapeXml(t('export.noDraftYet'))}</p>`;

      let metaBox = '';
      if (!isDraftOnly) {
        const chPct = calculateExactPercentage(ch.wordCount, ch.targetWordCount);
        const scenesList =
          ch.scenes && ch.scenes.length > 0
            ? `<p><strong>${escapeXml(t('export.scenesLabel'))}</strong></p><ul>${ch.scenes
                .map(
                  (sc, sIdx) =>
                    `<li>${sIdx + 1}. ${escapeXml(sc.title)} (${sc.wordCount.toLocaleString()} ${escapeXml(t('export.words'))})${
                      sc.summary ? ` — ${escapeXml(sc.summary)}` : ''
                    }</li>`
                )
                .join('')}</ul>`
            : '';

        metaBox = `<div class="chapter-meta-box">
  <p><strong>${escapeXml(translateStatus(language, ch.status))}</strong> · ${ch.wordCount.toLocaleString()} / ${ch.targetWordCount.toLocaleString()} ${escapeXml(t('export.words'))} (${escapeXml(formatPercentage(chPct))})</p>
  ${ch.summary ? `<p><strong>${escapeXml(t('export.summaryLabel'))}</strong> ${escapeXml(ch.summary)}</p>` : ''}
  ${ch.notes && ch.content && ch.content.trim().length > 0 ? `<p class="muted"><strong>${escapeXml(t('export.notesLabel'))}</strong> ${escapeXml(ch.notes)}</p>` : ''}
  ${scenesList}
</div>`;
      }

      pages.push({
        id: `chapter-${chNumStr}`,
        href: `chapter-${chNumStr}.xhtml`,
        title: chTitleFull,
        xhtml: wrapXhtmlDocument({
          title: chTitleFull,
          lang: epubLang,
          body: `<section epub:type="chapter">
  <header class="chapter-header">
    <p class="chapter-num">${escapeXml(t('export.chapter'))} ${ch.chapterNumber}</p>
    <h1 class="chapter-title">${escapeXml(ch.title)}</h1>
    <hr class="chapter-rule" />
  </header>
  ${metaBox}
  <div class="prose">
    ${proseXhtml}
  </div>
</section>`,
        }),
      });
    });
  }

  // 5. Full-Mode Optional Sections (Characters, Worldbuilding, Notes)
  if (!isDraftOnly && sections.characters && (project.characters?.length || 0) > 0) {
    const charBlocks: string[] = [];
    let charIdx = 0;

    for (const c of project.characters || []) {
      charIdx++;
      let imgTag = '';
      if (includeImages && c.avatarUrl) {
        const loadedAvatar = await loadImageForExport(c.avatarUrl, 1, 480);
        if (loadedAvatar) {
          const bytes = dataUrlToUint8Array(loadedAvatar.dataUrl);
          if (bytes) {
            const imgId = `char-img-${charIdx}`;
            const imgHref = `images/char-${charIdx}.jpg`;
            images.push({
              id: imgId,
              href: imgHref,
              mediaType: 'image/jpeg',
              bytes,
            });
            imgTag = `<img class="char-avatar" src="${imgHref}" alt="${escapeXml(c.name)}" />`;
          }
        }
      }

      const displayName = `${c.name}${c.nickname ? ` ("${c.nickname}")` : ''}`;
      const ties =
        c.relationships && c.relationships.length > 0
          ? c.relationships.map((r) => `${r.targetCharacterName} (${r.type})`).join(', ')
          : '';

      charBlocks.push(`<div class="card clearfix">
  ${imgTag}
  <p class="card-title">${escapeXml(displayName)}</p>
  <p class="card-sub">${escapeXml(translateRole(language, c.role))}${c.occupation ? ` · ${escapeXml(c.occupation)}` : ''}</p>
  ${c.appearance ? `<p><strong>${escapeXml(t('char.look'))}</strong> ${escapeXml(c.appearance)}</p>` : ''}
  ${c.story?.goals ? `<p><strong>${escapeXml(t('char.goal'))}</strong> ${escapeXml(c.story.goals)}</p>` : ''}
  ${c.story?.conflict ? `<p><strong>${escapeXml(t('char.conflict'))}</strong> ${escapeXml(c.story.conflict)}</p>` : ''}
  ${ties ? `<p class="muted"><strong>${escapeXml(t('export.tiesLabel'))}</strong> ${escapeXml(ties)}</p>` : ''}
</div>`);
    }

    pages.push({
      id: 'characters',
      href: 'characters.xhtml',
      title: t('export.charactersTitle'),
      xhtml: wrapXhtmlDocument({
        title: t('export.charactersTitle'),
        lang: epubLang,
        body: `<section>
  <h1 class="section-heading">${escapeXml(t('export.charactersTitle'))} (${project.characters?.length || 0})</h1>
  ${charBlocks.join('\n')}
</section>`,
      }),
    });
  }

  if (!isDraftOnly && sections.worldbuilding && project.worldbuilding && project.worldbuilding.length > 0) {
    const worldHtml = project.worldbuilding
      .map(
        (w) => `<div class="card">
  <p class="card-title">${escapeXml(w.title)}</p>
  <p class="card-sub">${escapeXml(translateWorldCategory(language, w.category))}</p>
  <p>${escapeXml(w.content).replace(/\r?\n/g, '<br />')}</p>
</div>`
      )
      .join('\n');

    pages.push({
      id: 'worldbuilding',
      href: 'worldbuilding.xhtml',
      title: t('export.worldbuildingTitle'),
      xhtml: wrapXhtmlDocument({
        title: t('export.worldbuildingTitle'),
        lang: epubLang,
        body: `<section>
  <h1 class="section-heading">${escapeXml(t('export.worldbuildingTitle'))}</h1>
  ${worldHtml}
</section>`,
      }),
    });
  }

  if (!isDraftOnly && sections.notes && project.notes && project.notes.length > 0) {
    const notesHtml = project.notes
      .map(
        (n) => `<div class="card">
  <p class="card-title">${escapeXml(n.title)}</p>
  ${n.tags && n.tags.length > 0 ? `<p class="card-sub">${escapeXml(n.tags.join(', '))}</p>` : ''}
  <p>${escapeXml(n.content).replace(/\r?\n/g, '<br />')}</p>
</div>`
      )
      .join('\n');

    pages.push({
      id: 'notes',
      href: 'notes.xhtml',
      title: t('export.notesTitle'),
      xhtml: wrapXhtmlDocument({
        title: t('export.notesTitle'),
        lang: epubLang,
        body: `<section>
  <h1 class="section-heading">${escapeXml(t('export.notesTitle'))}</h1>
  ${notesHtml}
</section>`,
      }),
    });
  }

  // Write Stylesheet & Content XHTML Files
  const bookCss = buildBookStylesheet(customization, sortedChapters[0]?.formatting);
  zip.file('OEBPS/styles/book.css', bookCss);

  for (const img of images) {
    zip.file(`OEBPS/${img.href}`, img.bytes);
  }

  for (const page of pages) {
    zip.file(`OEBPS/${page.href}`, page.xhtml);
  }

  // Build EPUB 3 Navigation Document (nav.xhtml)
  const tocTitle = language === 'id' ? 'Daftar Isi' : 'Table of Contents';
  const tocPages = pages.filter((p) => p.id !== 'cover');
  const navXhtml = wrapXhtmlDocument({
    title: tocTitle,
    lang: epubLang,
    body: `<nav epub:type="toc" id="toc">
  <h1 class="section-heading">${escapeXml(tocTitle)}</h1>
  <ol>
${tocPages.map((p) => `    <li><a href="${escapeXml(p.href)}">${escapeXml(p.title)}</a></li>`).join('\n')}
  </ol>
</nav>`,
  });
  zip.file('OEBPS/nav.xhtml', navXhtml);

  // Build EPUB 2 NCX for legacy readers (toc.ncx)
  const bookUid = `urn:uuid:easywrite-${project.id || Date.now()}`;
  const ncxXml = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(bookUid)}" />
    <meta name="dtb:depth" content="1" />
    <meta name="dtb:totalPageCount" content="0" />
    <meta name="dtb:maxPageNumber" content="0" />
  </head>
  <docTitle><text>${escapeXml(project.title)}</text></docTitle>
  <navMap>
${tocPages
  .map(
    (p, idx) => `    <navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeXml(p.title)}</text></navLabel>
      <content src="${escapeXml(p.href)}" />
    </navPoint>`
  )
  .join('\n')}
  </navMap>
</ncx>
`;
  zip.file('OEBPS/toc.ncx', ncxXml);

  // Build OPF Package Document (content.opf)
  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const manifestItems = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml" />`,
    `<item id="css" href="styles/book.css" media-type="text/css" />`,
    ...images.map(
      (img) =>
        `<item id="${escapeXml(img.id)}" href="${escapeXml(img.href)}" media-type="${img.mediaType}"${
          img.isCover ? ' properties="cover-image"' : ''
        } />`
    ),
    ...pages.map(
      (p) =>
        `<item id="${escapeXml(p.id)}" href="${escapeXml(p.href)}" media-type="application/xhtml+xml" />`
    ),
  ];

  const spineItems = pages.map((p) => `    <itemref idref="${escapeXml(p.id)}" />`);

  const opfXml = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(bookUid)}</dc:identifier>
    <dc:title>${escapeXml(project.title)}</dc:title>
    <dc:creator>${escapeXml(authorByline)}</dc:creator>
    <dc:language>${escapeXml(epubLang)}</dc:language>
    ${project.description ? `<dc:description>${escapeXml(project.description.trim())}</dc:description>` : ''}
    ${project.genre ? `<dc:subject>${escapeXml(project.genre)}</dc:subject>` : ''}
    <dc:publisher>easywrite</dc:publisher>
    <meta property="dcterms:modified">${modifiedIso}</meta>
    ${coverImageId ? `<meta name="cover" content="${escapeXml(coverImageId)}" />` : ''}
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
${spineItems.join('\n')}
  </spine>
</package>
`;
  zip.file('OEBPS/content.opf', opfXml);

  const epubBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/epub+zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const safeSlug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'story';
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${safeSlug}-${isDraftOnly ? 'draft-only' : 'full'}-${dateStamp}.epub`;

  const blobUrl = URL.createObjectURL(epubBlob);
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
