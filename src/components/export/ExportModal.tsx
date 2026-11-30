import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { CharacterAvatar } from '../common/CharacterAvatar';
import { calculateExactPercentage, formatPercentage } from '../../utils/completeness';
import {
  extractPlainTextFromHtml,
  getFontFamilyCss,
  getParagraphGapPx,
  normalizeChapterFormatting,
  renderSanitizedHtmlToReact,
} from '../../utils/richText';
import { Chapter } from '../../types';
import {
  translateStatus,
  translatePlotAct,
  translateRole,
  translateWorldCategory,
  translateComponentName,
} from '../../utils/i18n';
import { exportProjectToPdf } from '../../utils/pdfExporter';
import {
  Printer,
  FileDown,
  Upload,
  X,
  BookOpen,
  FileText,
  FileJson,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';

type ChapterExportMode = 'full' | 'draft-only';

/** Resolve a chapter's effective draft text and rich HTML (keeps saved draft unified). */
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

/** Build CSS custom properties so printed output matches the chapter's writing settings. */
function getChapterPrintStyle(ch: Chapter): React.CSSProperties {
  const fmt = normalizeChapterFormatting(ch.formatting);
  return {
    '--print-font-family': getFontFamilyCss(fmt.fontFamily),
    '--print-font-size': `${fmt.fontSizePx}px`,
    '--print-line-height': String(fmt.lineHeight),
    '--print-text-align': fmt.textAlign,
    '--print-para-gap': `${getParagraphGapPx(fmt.paragraphSpacing)}px`,
    '--print-indent': `${fmt.firstLineIndentPx}px`,
  } as React.CSSProperties;
}

export const ExportModal: React.FC = () => {
  const {
    isExportOpen,
    setIsExportOpen,
    exportTargetProject,
    projects,
    settings,
    exportWorkspaceData,
    importWorkspaceData,
    showToast,
    language,
    t,
  } = useApp();

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    exportTargetProject?.id || (projects[0]?.id ?? '')
  );

  // Choose whether to print/export full chapter info or draft prose only
  const [chapterExportMode, setChapterExportMode] = useState<ChapterExportMode>('full');
  // Use the project's book cover image as dedicated Page 1 printout cover
  const [includeCoverPage, setIncludeCoverPage] = useState<boolean>(true);
  // Character illustrations toggle (in full mode)
  const [includeImages, setIncludeImages] = useState<boolean>(true);

  const [exportSections, setExportSections] = useState({
    overview: true,
    plot: true,
    chapters: true,
    characters: true,
    worldbuilding: true,
    notes: false,
  });

  // Sync selected project whenever ExportModal opens or target changes
  useEffect(() => {
    if (!isExportOpen) return;
    if (exportTargetProject?.id) {
      setSelectedProjectId(exportTargetProject.id);
    } else if (!projects.some((p) => p.id === selectedProjectId) && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [isExportOpen, exportTargetProject?.id, projects, selectedProjectId]);

  const projectToExport =
    projects.find((p) => p.id === selectedProjectId) || exportTargetProject || projects[0];

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const isDraftOnly = chapterExportMode === 'draft-only';
  const authorByline = settings.penName || settings.authorName || t('export.author');
  const dateLocale = language === 'id' ? 'id-ID' : 'en-US';

  const handleSavePdf = async () => {
    if (!projectToExport || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      await exportProjectToPdf({
        project: projectToExport,
        authorByline,
        language,
        mode: chapterExportMode,
        includeCoverPage,
        includeImages,
        sections: exportSections,
        t,
      });
      showToast(t('export.pdfSaved'), 'success');
    } catch (err) {
      console.error('PDF export failed:', err);
      showToast(t('export.pdfFailed'), 'warning');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    if (!projectToExport) return;
    try {
      window.print();
    } catch {
      showToast(t('export.printFallbackHint'), 'info');
    }
  };

  const handleDownloadStoryJson = () => {
    if (!projectToExport) return;

    const chapters = projectToExport.chapters || [];
    const safeSlug = projectToExport.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'story';

    const payload = isDraftOnly
      ? {
          app: 'easywrite',
          exportMode: 'draft-only',
          exportedAt: new Date().toISOString(),
          title: projectToExport.title,
          subtitle: projectToExport.subtitle || '',
          author: authorByline,
          ...(includeCoverPage && projectToExport.coverImage
            ? {
                coverImage: projectToExport.coverImage,
                coverImageAlt: projectToExport.coverImageAlt || projectToExport.title,
              }
            : {}),
          chapters: chapters.map((ch) => {
            const draftSrc = getChapterDraftSource(ch);
            return {
              chapterNumber: ch.chapterNumber,
              title: ch.title,
              content: draftSrc.plain,
              ...(draftSrc.html ? { contentHtml: draftSrc.html } : {}),
              formatting: normalizeChapterFormatting(ch.formatting),
            };
          }),
        }
      : {
          app: 'easywrite',
          exportMode: 'full',
          exportedAt: new Date().toISOString(),
          project: {
            id: projectToExport.id,
            title: projectToExport.title,
            subtitle: projectToExport.subtitle || '',
            author: authorByline,
            genre: projectToExport.genre,
            template: projectToExport.template,
            status: projectToExport.status,
            description: projectToExport.description,
            tags: projectToExport.tags,
            currentWordCount: projectToExport.currentWordCount,
            targetWordCount: projectToExport.targetWordCount,
            overallCompleteness: projectToExport.overallCompleteness,
            ...(includeCoverPage && projectToExport.coverImage
              ? {
                  coverImage: projectToExport.coverImage,
                  coverImageAlt: projectToExport.coverImageAlt || projectToExport.title,
                }
              : {}),
            ...(exportSections.overview ? { components: projectToExport.components } : {}),
            ...(exportSections.plot
              ? {
                  plotOutline: projectToExport.plotOutline || '',
                  plotPoints: projectToExport.plotPoints || [],
                }
              : {}),
            ...(exportSections.chapters
              ? {
                  chapters: chapters.map((ch) => {
                    const draftSrc = getChapterDraftSource(ch);
                    return {
                      id: ch.id,
                      chapterNumber: ch.chapterNumber,
                      title: ch.title,
                      summary: ch.summary,
                      status: ch.status,
                      wordCount: ch.wordCount,
                      targetWordCount: ch.targetWordCount,
                      completionPercentage: calculateExactPercentage(
                        ch.wordCount,
                        ch.targetWordCount
                      ),
                      notes: ch.notes || '',
                      scenes: ch.scenes || [],
                      content: draftSrc.plain,
                      ...(draftSrc.html ? { contentHtml: draftSrc.html } : {}),
                      formatting: normalizeChapterFormatting(ch.formatting),
                    };
                  }),
                }
              : {}),
            ...(exportSections.characters ? { characters: projectToExport.characters || [] } : {}),
            ...(exportSections.worldbuilding
              ? { worldbuilding: projectToExport.worldbuilding || [] }
              : {}),
            ...(exportSections.notes ? { notes: projectToExport.notes || [] } : {}),
          },
        };

    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug}-${isDraftOnly ? 'draft-only' : 'full'}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('export.storyJsonDownloaded'), 'success');
  };

  const handleDownloadJsonBackup = () => {
    const jsonStr = exportWorkspaceData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `easywrite-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('export.backupDownloaded'), 'success');
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      const success = await importWorkspaceData(content);
      if (success) {
        showToast(
          language === 'id'
            ? 'Cadangan berhasil dipulihkan dan disinkronkan ke Firebase!'
            : 'Backup restored and synced to Firebase!',
          'success'
        );
      } else {
        showToast(
          language === 'id'
            ? 'Gagal memulihkan cadangan. Periksa format file JSON.'
            : 'Failed to import backup. Please check JSON format.',
          'warning'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (!isExportOpen) return null;

  const sortedChapters = [...(projectToExport?.chapters || [])].sort(
    (a, b) => a.chapterNumber - b.chapterNumber
  );

  return (
    <div
      onClick={() => setIsExportOpen(false)}
      className="print-export-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="print-export-dialog w-full max-w-4xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden my-8 max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={t('export.title')}
      >
        {/* Modal Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-300 shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {t('export.title')}
              </h3>
              <p className="text-xs text-neutral-500 truncate">{t('export.subtitle')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadStoryJson}
              disabled={!projectToExport || isGeneratingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{t('export.downloadStoryJson')}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!projectToExport || isGeneratingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
              title={t('export.printFallbackHint')}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('export.print')}</span>
            </button>
            <button
              type="button"
              onClick={handleSavePdf}
              disabled={!projectToExport || isGeneratingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-lg shadow-xs disabled:opacity-50"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{isGeneratingPdf ? t('export.generatingPdf') : t('export.savePdf')}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsExportOpen(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              aria-label={t('nav.close')}
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">{t('nav.close')}</span>
            </button>
          </div>
        </div>

        {/* Content Options & Print Preview */}
        <div className="print-export-scroll flex-1 overflow-y-auto p-6 space-y-6">
          {/* Options Bar (hidden when printing) */}
          <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/30 space-y-4 no-print">
            {/* Row 1: Target Story + Workspace Backup/Restore */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  {t('export.targetStory')}
                </span>
                <select
                  value={projectToExport?.id || ''}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="px-3 py-1 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium text-neutral-900 dark:text-neutral-100"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadJsonBackup}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{t('export.backupJson')}</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1 text-xs text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('export.restoreJson')}</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportJsonFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Row 2: Chapter Export Content Mode (Full Info vs Draft Only) */}
            <div className="pt-3 border-t border-neutral-200/70 dark:border-neutral-700/60 space-y-2">
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                {t('export.chapterContentMode')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setChapterExportMode('full')}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-all ${
                    !isDraftOnly
                      ? 'border-neutral-900 dark:border-neutral-100 bg-white dark:bg-neutral-900 shadow-2xs ring-1 ring-neutral-900/10 dark:ring-neutral-100/20'
                      : 'border-neutral-200 dark:border-neutral-700 bg-white/60 dark:bg-neutral-900/40 hover:border-neutral-300 dark:hover:border-neutral-600'
                  }`}
                >
                  <BookOpen
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      !isDraftOnly ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {t('export.modeFull')}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">
                      {t('export.modeFullDesc')}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setChapterExportMode('draft-only')}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-all ${
                    isDraftOnly
                      ? 'border-neutral-900 dark:border-neutral-100 bg-white dark:bg-neutral-900 shadow-2xs ring-1 ring-neutral-900/10 dark:ring-neutral-100/20'
                      : 'border-neutral-200 dark:border-neutral-700 bg-white/60 dark:bg-neutral-900/40 hover:border-neutral-300 dark:hover:border-neutral-600'
                  }`}
                >
                  <FileText
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isDraftOnly ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {t('export.modeDraftOnly')}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">
                      {t('export.modeDraftOnlyDesc')}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Row 3: Cover Page & Section Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-neutral-200/70 dark:border-neutral-700/60 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCoverPage}
                    onChange={(e) => setIncludeCoverPage(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {t('export.includeCoverPage')}
                  </span>
                </label>

                {!isDraftOnly && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeImages}
                      onChange={(e) => setIncludeImages(e.target.checked)}
                      className="rounded text-amber-600"
                    />
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      {t('export.includeImages')}
                    </span>
                  </label>
                )}
              </div>

              {!isDraftOnly && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-neutral-500 font-medium">{t('export.sections')}</span>
                  {(
                    [
                      ['overview', t('export.secOverview')],
                      ['plot', t('export.secPlot')],
                      ['chapters', t('export.secChapters')],
                      ['characters', t('export.secCharacters')],
                      ['worldbuilding', t('export.secWorldbuilding')],
                      ['notes', t('export.secNotes')],
                    ] as const
                  ).map(([secKey, secLabel]) => (
                    <label key={secKey} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exportSections[secKey]}
                        onChange={(e) =>
                          setExportSections((prev) => ({ ...prev, [secKey]: e.target.checked }))
                        }
                        className="rounded text-amber-600"
                      />
                      <span>{secLabel}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Empty State if user has no projects yet */}
          {!projectToExport && (
            <div className="p-10 text-center rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 text-sm text-neutral-500">
              {t('export.noStoryAvailable')}
            </div>
          )}

          {/* Printable Document Preview Area */}
          {projectToExport && (
            <div className="print-container bg-white dark:bg-neutral-950 px-8 py-10 sm:px-14 sm:py-14 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xs text-neutral-900 dark:text-neutral-100 space-y-12">
              {/* PAGE 1: DEDICATED PRINT COVER PAGE */}
              {includeCoverPage && (
                <section
                  className={
                    projectToExport.coverImage
                      ? 'print-cover-page print-cover-page-fullbleed flex flex-col items-center justify-center text-center py-6 sm:py-8 border-b border-neutral-200 dark:border-neutral-800'
                      : 'print-cover-page flex flex-col items-center justify-center text-center py-8 sm:py-12 border-b border-neutral-200 dark:border-neutral-800'
                  }
                >
                  <span className="no-print mb-5 text-[10px] font-mono uppercase tracking-widest px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                    {t('export.coverPageBadge')}
                  </span>

                  {projectToExport.coverImage ? (
                    <img
                      src={projectToExport.coverImage}
                      alt={projectToExport.coverImageAlt || projectToExport.title}
                      referrerPolicy="no-referrer"
                      className="print-cover-image-fullbleed w-full max-w-[440px] aspect-[210/297] object-cover rounded-lg shadow-xl border border-neutral-200/80 dark:border-neutral-800"
                    />
                  ) : (
                    <div
                      className="w-full max-w-[340px] aspect-[16/25] rounded-lg border border-neutral-300 dark:border-neutral-700 p-8 flex flex-col items-center justify-between text-center shadow-md"
                      style={{
                        backgroundColor: projectToExport.projectColor
                          ? `${projectToExport.projectColor}14`
                          : undefined,
                      }}
                    >
                      <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                        {projectToExport.genre}
                      </div>
                      <div className="space-y-3">
                        <h1 className="text-3xl font-editorial font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                          {projectToExport.title}
                        </h1>
                        {projectToExport.subtitle && (
                          <p className="text-sm font-editorial italic text-neutral-600 dark:text-neutral-400">
                            {projectToExport.subtitle}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="w-10 h-px bg-neutral-400 mx-auto mb-2" />
                        <p className="text-xs uppercase tracking-[0.2em] text-neutral-600 dark:text-neutral-400">
                          {authorByline}
                        </p>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* ================================================================= */}
              {/* MODE A: DRAFT-ONLY MANUSCRIPT (CLEAN BOOK READING LAYOUT)          */}
              {/* ================================================================= */}
              {isDraftOnly ? (
                <div className="max-w-[68ch] mx-auto space-y-12">
                  {/* PAGE 2: Dedicated Title, Slogan & Story Information Page when full-bleed cover is on Page 1 */}
                  {includeCoverPage && projectToExport.coverImage && (
                    <section className="print-title-page flex flex-col items-center justify-between text-center py-10 sm:py-16 min-h-[420px] border-b border-neutral-200 dark:border-neutral-800 space-y-10">
                      <span className="no-print text-[10px] font-mono uppercase tracking-widest px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                        {t('export.titlePageBadge')}
                      </span>

                      <div className="space-y-4 max-w-lg my-auto">
                        {projectToExport.genre && (
                          <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-neutral-400">
                            {projectToExport.genre}
                          </div>
                        )}
                        <h1 className="text-3xl sm:text-4xl font-editorial font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                          {projectToExport.title}
                        </h1>
                        {projectToExport.subtitle && (
                          <p className="text-base sm:text-lg font-editorial italic text-neutral-500 dark:text-neutral-400">
                            {projectToExport.subtitle}
                          </p>
                        )}
                        <div className="w-14 h-px bg-neutral-300 dark:bg-neutral-700 mx-auto my-3" />
                        <p className="text-xs uppercase tracking-[0.2em] text-neutral-600 dark:text-neutral-400">
                          {t('export.writtenBy')} {authorByline}
                        </p>
                        {projectToExport.description && (
                          <p className="text-sm font-editorial leading-relaxed text-neutral-600 dark:text-neutral-400 pt-3">
                            {projectToExport.description}
                          </p>
                        )}
                      </div>

                      <div className="w-full pt-5 border-t border-neutral-200/80 dark:border-neutral-800 text-[11px] font-mono text-neutral-500 space-y-1">
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <span>
                            {t('common.status')}: {translateStatus(language, projectToExport.status)}
                          </span>
                          <span>·</span>
                          <span>
                            {sortedChapters.length} {t('dash.chapters')}
                          </span>
                          <span>·</span>
                          <span>
                            {projectToExport.currentWordCount.toLocaleString()} {t('export.words')}
                          </span>
                          <span>·</span>
                          <span>
                            {t('export.generated')}: {new Date().toLocaleDateString(dateLocale)}
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-400">{t('export.footerCredit')}</div>
                      </div>
                    </section>
                  )}

                  {/* Compact Title Header if Cover Page is disabled */}
                  {!includeCoverPage && (
                    <header className="text-center pb-8 border-b border-neutral-200 dark:border-neutral-800 space-y-2">
                      <h1 className="text-3xl font-editorial font-bold text-neutral-900 dark:text-neutral-50">
                        {projectToExport.title}
                      </h1>
                      {projectToExport.subtitle && (
                        <p className="text-sm font-editorial italic text-neutral-500">
                          {projectToExport.subtitle}
                        </p>
                      )}
                      <p className="text-xs uppercase tracking-[0.18em] text-neutral-400 pt-1">
                        {t('export.writtenBy')} {authorByline}
                      </p>
                    </header>
                  )}

                  {sortedChapters.map((ch, idx) => {
                    const draftSrc = getChapterDraftSource(ch);
                    const fmt = normalizeChapterFormatting(ch.formatting);
                    const renderedDraft = draftSrc.plain
                      ? renderSanitizedHtmlToReact(draftSrc.html, draftSrc.plain, fmt)
                      : null;

                    return (
                      <article
                        key={ch.id}
                        className={idx > 0 ? 'print-chapter-break pt-4' : 'pt-2'}
                      >
                        <header className="print-chapter-heading text-center mb-8 space-y-1.5">
                          <div className="text-xs font-mono uppercase tracking-[0.22em] text-neutral-400">
                            {t('export.chapter')} {ch.chapterNumber}
                          </div>
                          <h2 className="text-2xl font-editorial font-bold text-neutral-900 dark:text-neutral-50">
                            {ch.title}
                          </h2>
                          <div className="w-12 h-px bg-neutral-300 dark:bg-neutral-700 mx-auto mt-3" />
                        </header>

                        {renderedDraft ? (
                          <div
                            className="print-prose text-neutral-800 dark:text-neutral-200"
                            style={getChapterPrintStyle(ch)}
                          >
                            {renderedDraft}
                          </div>
                        ) : (
                          <p className="text-center text-sm font-editorial italic text-neutral-400 py-4">
                            {t('export.noDraftYet')}
                          </p>
                        )}
                      </article>
                    );
                  })}

                  {sortedChapters.length === 0 && (
                    <p className="text-center text-sm font-editorial italic text-neutral-400 py-8">
                      {t('writing.noChaptersTitle')}
                    </p>
                  )}
                </div>
              ) : (
                /* ================================================================= */
                /* MODE B: FULL CHAPTER INFO & STORY REPORT                          */
                /* ================================================================= */
                <div className="max-w-[74ch] mx-auto space-y-10">
                  {includeCoverPage && projectToExport.coverImage && (
                    <div className="no-print flex justify-center">
                      <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                        {t('export.titlePageBadge')}
                      </span>
                    </div>
                  )}

                  {/* Document Header (Page 2 when full-bleed cover is on Page 1) */}
                  <div className="border-b border-neutral-300 dark:border-neutral-800 pb-6 space-y-2">
                    <div className="flex justify-between items-start gap-6">
                      <div>
                        <h1 className="text-3xl font-editorial font-bold text-neutral-900 dark:text-neutral-50">
                          {projectToExport.title}
                        </h1>
                        {projectToExport.subtitle && (
                          <p className="text-sm text-neutral-500 italic mt-1">
                            {projectToExport.subtitle}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-xs font-mono text-neutral-400 shrink-0">
                        <div>
                          {t('export.author')}: {authorByline}
                        </div>
                        <div>
                          {t('export.generated')}: {new Date().toLocaleDateString(dateLocale)}
                        </div>
                        <div>easywrite</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs font-mono pt-2 text-neutral-600 dark:text-neutral-400">
                      <span>{t('common.genre')}: {projectToExport.genre}</span>
                      <span>·</span>
                      <span>{t('common.status')}: {translateStatus(language, projectToExport.status)}</span>
                      <span>·</span>
                      <span>
                        {projectToExport.currentWordCount.toLocaleString()} /{' '}
                        {projectToExport.targetWordCount.toLocaleString()} {t('export.words')} (
                        {formatPercentage(
                          calculateExactPercentage(
                            projectToExport.currentWordCount,
                            projectToExport.targetWordCount
                          )
                        )}
                        )
                      </span>
                      <span>·</span>
                      <span>
                        {t('export.completeness')}:{' '}
                        {formatPercentage(projectToExport.overallCompleteness)}
                      </span>
                    </div>
                  </div>

                  {/* Section: Overview */}
                  {exportSections.overview && (
                    <section className="space-y-4">
                      <h2 className="text-lg font-editorial font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-1">
                        {t('export.storyPremiseTitle')}
                      </h2>
                      <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                        {projectToExport.description || t('proj.noDescription')}
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                        {projectToExport.components.map((c) => (
                          <div
                            key={c.id}
                            className="p-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg"
                          >
                            <div className="font-semibold">
                              {translateComponentName(language, c.key, c.name)}
                            </div>
                            <div className="text-neutral-500 font-mono mt-1">
                              {formatPercentage(c.completionPercentage)} ({t('export.weightShort')} {c.weight}%)
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section: Master Plot & Breakdown */}
                  {exportSections.plot &&
                    ((projectToExport.plotOutline && projectToExport.plotOutline.trim().length > 0) ||
                      (projectToExport.plotPoints && projectToExport.plotPoints.length > 0)) && (
                      <section className="space-y-4">
                        <h2 className="text-lg font-editorial font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-1">
                          {t('plot.exportPlotTitle')}
                        </h2>
                        {projectToExport.plotOutline && (
                          <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line">
                            {projectToExport.plotOutline}
                          </p>
                        )}
                        {projectToExport.plotPoints && projectToExport.plotPoints.length > 0 && (
                          <div className="space-y-2.5 pt-1">
                            {[...projectToExport.plotPoints]
                              .sort((a, b) => a.order - b.order)
                              .map((bp) => {
                                const linkedCh = sortedChapters.find(
                                  (c) => c.id === bp.linkedChapterId
                                );
                                return (
                                  <div
                                    key={bp.id}
                                    className="p-3.5 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs space-y-1"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                                      <span>
                                        #{bp.order} {bp.title}
                                      </span>
                                      <span className="font-mono text-neutral-500">
                                        {translatePlotAct(language, bp.act)}
                                        {linkedCh
                                          ? ` · ${t('export.chapter')} ${linkedCh.chapterNumber}: ${linkedCh.title}`
                                          : ''}
                                      </span>
                                    </div>
                                    {bp.summary && (
                                      <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                                        {bp.summary}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        )}
                      </section>
                    )}

                  {/* Section: Full Chapters & Manuscript Draft */}
                  {exportSections.chapters && (
                    <section className="space-y-8 print-page">
                      <h2 className="text-lg font-editorial font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-1">
                        {t('export.chaptersTitle')} ({sortedChapters.length})
                      </h2>

                      <div className="space-y-10">
                        {sortedChapters.map((ch, idx) => {
                          const draftSrc = getChapterDraftSource(ch);
                          const fmt = normalizeChapterFormatting(ch.formatting);
                          const renderedDraft = draftSrc.plain
                            ? renderSanitizedHtmlToReact(draftSrc.html, draftSrc.plain, fmt)
                            : null;
                          const chPct = calculateExactPercentage(ch.wordCount, ch.targetWordCount);

                          return (
                            <article
                              key={ch.id}
                              className={`space-y-4 ${
                                idx > 0 ? 'print-chapter-break pt-4 border-t border-neutral-200/80 dark:border-neutral-800' : ''
                              }`}
                            >
                              <div className="print-chapter-heading p-4 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50/70 dark:bg-neutral-900/60 space-y-2 text-xs">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <h3 className="text-base font-editorial font-bold text-neutral-900 dark:text-neutral-50">
                                    {t('export.chapter')} {ch.chapterNumber}: {ch.title}
                                  </h3>
                                  <span className="font-mono text-neutral-500">
                                    {translateStatus(language, ch.status)} · {ch.wordCount.toLocaleString()} /{' '}
                                    {ch.targetWordCount.toLocaleString()} {t('export.words')} (
                                    {formatPercentage(chPct)})
                                  </span>
                                </div>

                                {ch.summary && (
                                  <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                                    <span className="font-semibold">{t('export.summaryLabel')} </span>
                                    {ch.summary}
                                  </p>
                                )}

                                {ch.notes && ch.content && ch.content.trim().length > 0 && (
                                  <p className="text-neutral-600 dark:text-neutral-400 italic">
                                    <span className="font-semibold not-italic">
                                      {t('export.notesLabel')}{' '}
                                    </span>
                                    {ch.notes}
                                  </p>
                                )}

                                {ch.scenes && ch.scenes.length > 0 && (
                                  <div className="pt-2 pl-3 border-l-2 border-neutral-300 dark:border-neutral-700 space-y-1">
                                    <div className="font-semibold text-neutral-500">
                                      {t('export.scenesLabel')}
                                    </div>
                                    {ch.scenes.map((s, sIdx) => (
                                      <div key={s.id} className="text-neutral-600 dark:text-neutral-400">
                                        {sIdx + 1}. {s.title} ({s.wordCount.toLocaleString()}{' '}
                                        {t('export.words')})
                                        {s.summary ? ` — ${s.summary}` : ''}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Full Chapter Draft Prose honoring Writing Section paragraph & line settings */}
                              {renderedDraft ? (
                                <div
                                  className="print-prose text-neutral-800 dark:text-neutral-200 pt-1"
                                  style={getChapterPrintStyle(ch)}
                                >
                                  {renderedDraft}
                                </div>
                              ) : (
                                <p className="text-xs font-editorial italic text-neutral-400">
                                  {t('export.noDraftYet')}
                                </p>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Section: Character Profiles */}
                  {exportSections.characters && (projectToExport.characters?.length || 0) > 0 && (
                    <section className="space-y-4 print-page">
                      <h2 className="text-lg font-editorial font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-1">
                        {t('export.charactersTitle')} ({projectToExport.characters?.length || 0})
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {(projectToExport.characters || []).map((c) => (
                          <div
                            key={c.id}
                            className="p-4 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs flex items-start gap-3.5"
                          >
                            {includeImages && (
                              <CharacterAvatar
                                name={c.name}
                                avatarUrl={c.avatarUrl}
                                altText={c.illustrationAlt}
                                role={c.role}
                                size="md"
                              />
                            )}
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex justify-between font-semibold">
                                <span>
                                  {c.name} {c.nickname && `("${c.nickname}")`}
                                </span>
                                <span className="font-mono text-neutral-500">
                                  {translateRole(language, c.role)}
                                </span>
                              </div>
                              {c.occupation && (
                                <div className="text-[11px] text-neutral-400 font-mono">
                                  {c.occupation}
                                </div>
                              )}
                              {c.appearance && (
                                <div>
                                  <span className="font-medium">{t('char.look')}</span> {c.appearance}
                                </div>
                              )}
                              {c.story?.goals && (
                                <div>
                                  <span className="font-medium">{t('char.goal')}</span> {c.story.goals}
                                </div>
                              )}
                              {c.story?.conflict && (
                                <div>
                                  <span className="font-medium">{t('char.conflict')}</span> {c.story.conflict}
                                </div>
                              )}
                              {c.relationships && c.relationships.length > 0 && (
                                <div className="text-[11px] text-neutral-500 pt-1">
                                  {t('export.tiesLabel')}{' '}
                                  {c.relationships
                                    .map((r) => `${r.targetCharacterName} (${r.type})`)
                                    .join(', ')}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section: Worldbuilding Lore */}
                  {exportSections.worldbuilding &&
                    projectToExport.worldbuilding &&
                    projectToExport.worldbuilding.length > 0 && (
                      <section className="space-y-4 print-page">
                        <h2 className="text-lg font-editorial font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-1">
                          {t('export.worldbuildingTitle')}
                        </h2>
                        <div className="space-y-3">
                          {projectToExport.worldbuilding.map((w) => (
                            <div
                              key={w.id}
                              className="p-4 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs space-y-1"
                            >
                              <div className="flex justify-between font-semibold">
                                <span>{w.title}</span>
                                <span className="font-mono text-neutral-500">
                                  {translateWorldCategory(language, w.category)}
                                </span>
                              </div>
                              <p className="text-neutral-600 dark:text-neutral-400 whitespace-pre-line leading-relaxed">
                                {w.content}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                  {/* Section: Notes */}
                  {exportSections.notes &&
                    projectToExport.notes &&
                    projectToExport.notes.length > 0 && (
                      <section className="space-y-4 print-page">
                        <h2 className="text-lg font-editorial font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-1">
                          {t('export.notesTitle')}
                        </h2>
                        <div className="space-y-3">
                          {projectToExport.notes.map((n) => (
                            <div
                              key={n.id}
                              className="p-4 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs space-y-1"
                            >
                              <div className="flex justify-between font-semibold">
                                <span>{n.title}</span>
                                {n.tags && n.tags.length > 0 && (
                                  <span className="font-mono text-neutral-500">
                                    {n.tags.join(', ')}
                                  </span>
                                )}
                              </div>
                              <p className="text-neutral-600 dark:text-neutral-400 whitespace-pre-line leading-relaxed">
                                {n.content}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                  {/* Footer */}
                  <div className="border-t border-neutral-300 dark:border-neutral-800 pt-4 text-center text-xs font-mono text-neutral-400">
                    {t('export.footerCredit')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900 no-print">
          <span className="text-xs text-neutral-400">
            {t('export.pressEsc')}{' '}
            <kbd className="font-mono px-1.5 py-0.5 rounded bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-500">
              Esc
            </kbd>{' '}
            {t('export.toReturn')}
          </span>
          <button
            type="button"
            onClick={() => setIsExportOpen(false)}
            className="px-4 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
          >
            {t('nav.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
