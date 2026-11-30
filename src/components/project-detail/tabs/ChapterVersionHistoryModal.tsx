import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { Chapter, ChapterFormatting, ChapterSnapshot } from '../../../types';
import { subscribeToChapterSnapshots } from '../../../utils/firestoreRepository';
import { countWords } from '../../../utils/completeness';
import {
  getFontFamilyCss,
  getParagraphGapPx,
  normalizeChapterFormatting,
  plainTextToRichHtml,
  renderSanitizedHtmlToReact,
  sanitizeRichHtml,
} from '../../../utils/richText';
import { ConfirmModal } from '../../common/ConfirmModal';
import {
  History,
  X,
  RotateCcw,
  BookmarkPlus,
  Trash2,
  Eye,
  GitCompare,
  Clock,
  Loader2,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

interface ChapterVersionHistoryModalProps {
  projectId: string;
  chapter: Chapter;
  liveContent: string;
  liveHtml: string;
  liveFormatting: ChapterFormatting;
  onRestored: (restored: {
    content: string;
    contentHtml: string;
    formatting: ChapterFormatting;
  }) => void;
  onClose: () => void;
}

interface DiffLine {
  type: 'equal' | 'added' | 'removed';
  text: string;
}

/**
 * Paragraph-level LCS diff comparing the current live draft (old) against the selected snapshot (new)
 * so writers clearly see what will be restored vs replaced.
 */
function computeParagraphDiff(currentText: string, snapshotText: string): DiffLine[] {
  const splitParas = (raw: string) =>
    raw
      .replace(/\r\n/g, '\n')
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

  const a = splitParas(currentText);
  const b = splitParas(snapshotText);

  if (a.length === 0 && b.length === 0) return [];

  // Guard against very large paragraph counts for O(N*M) LCS performance
  const MAX_LCS = 160;
  if (a.length > MAX_LCS || b.length > MAX_LCS) {
    const out: DiffLine[] = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        if (a[i] !== undefined) out.push({ type: 'equal', text: a[i] });
      } else {
        if (a[i] !== undefined) out.push({ type: 'removed', text: a[i] });
        if (b[i] !== undefined) out.push({ type: 'added', text: b[i] });
      }
    }
    return out;
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'equal', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      result.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'removed', text: a[i++] });
  }
  while (j < n) {
    result.push({ type: 'added', text: b[j++] });
  }

  return result;
}

function getPreviewCssVars(fmt: ChapterFormatting): React.CSSProperties {
  const norm = normalizeChapterFormatting(fmt);
  return {
    '--print-font-family': getFontFamilyCss(norm.fontFamily),
    '--print-font-size': `${norm.fontSizePx}px`,
    '--print-line-height': String(norm.lineHeight),
    '--print-text-align': norm.textAlign,
    '--print-para-gap': `${getParagraphGapPx(norm.paragraphSpacing)}px`,
    '--print-indent': `${norm.firstLineIndentPx}px`,
  } as React.CSSProperties;
}

export const ChapterVersionHistoryModal: React.FC<ChapterVersionHistoryModalProps> = ({
  projectId,
  chapter,
  liveContent,
  liveHtml,
  liveFormatting,
  onRestored,
  onClose,
}) => {
  const {
    firebaseUser,
    createChapterSnapshot,
    restoreChapterSnapshot,
    deleteChapterSnapshot,
    language,
    t,
  } = useApp();

  const [snapshots, setSnapshots] = useState<ChapterSnapshot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'preview' | 'compare'>('preview');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);

  const dateLocale = language === 'id' ? 'id-ID' : 'en-US';
  const liveWordCount = useMemo(() => countWords(liveContent), [liveContent]);

  useEffect(() => {
    if (!firebaseUser) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unsub = subscribeToChapterSnapshots(
      firebaseUser.uid,
      projectId,
      chapter.id,
      (nextSnapshots) => {
        setSnapshots(nextSnapshots);
        setIsLoading(false);
        setSelectedId((prev) => {
          if (prev && nextSnapshots.some((s) => s.id === prev)) return prev;
          return nextSnapshots[0]?.id ?? null;
        });
      },
      (err) => {
        console.error('Snapshot subscription failed:', err);
        setIsLoading(false);
      }
    );

    return () => unsub();
  }, [firebaseUser, projectId, chapter.id]);

  // Esc key closes modal when confirm dialog is closed
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showRestoreConfirm) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, showRestoreConfirm]);

  const selectedSnapshot = useMemo(
    () => snapshots.find((s) => s.id === selectedId) || snapshots[0] || null,
    [snapshots, selectedId]
  );

  const diffLines = useMemo(() => {
    if (!selectedSnapshot || viewMode !== 'compare') return [];
    return computeParagraphDiff(liveContent, selectedSnapshot.content);
  }, [selectedSnapshot, viewMode, liveContent]);

  const isSelectedIdentical = useMemo(() => {
    if (!selectedSnapshot) return false;
    return selectedSnapshot.content.trim() === liveContent.trim();
  }, [selectedSnapshot, liveContent]);

  const handleSaveManualSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSnapshot) return;
    setIsSavingSnapshot(true);
    try {
      const created = await createChapterSnapshot(projectId, chapter.id, {
        label: snapshotLabel.trim() || undefined,
        source: 'manual',
        overrideChapter: {
          title: chapter.title,
          content: liveContent,
          contentHtml: liveHtml,
          formatting: liveFormatting,
          wordCount: liveWordCount,
        },
      });
      if (created) {
        setSnapshotLabel('');
        setSelectedId(created.id);
      }
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!selectedSnapshot || isRestoring) return;
    setIsRestoring(true);
    try {
      const ok = await restoreChapterSnapshot(projectId, chapter.id, selectedSnapshot);
      if (ok) {
        const restoredHtml =
          selectedSnapshot.contentHtml && selectedSnapshot.contentHtml.trim().length > 0
            ? sanitizeRichHtml(selectedSnapshot.contentHtml)
            : plainTextToRichHtml(selectedSnapshot.content);
        const restoredFormatting = normalizeChapterFormatting(selectedSnapshot.formatting);

        onRestored({
          content: selectedSnapshot.content,
          contentHtml: restoredHtml,
          formatting: restoredFormatting,
        });
        setShowRestoreConfirm(false);
        onClose();
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const formatTimestamp = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString(dateLocale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderSourceBadge = (source: ChapterSnapshot['source']) => {
    if (source === 'manual') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
          <Sparkles className="w-2.5 h-2.5" />
          <span>{t('history.sourceManual')}</span>
        </span>
      );
    }
    if (source === 'restore-backup') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60">
          <ShieldCheck className="w-2.5 h-2.5" />
          <span>{t('history.sourceRestoreBackup')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
        <Clock className="w-2.5 h-2.5" />
        <span>{t('history.sourceAuto')}</span>
      </span>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[88vh] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={t('history.title')}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-neutral-200/80 dark:border-neutral-800 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0 mt-0.5">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('history.title')}
                </h3>
                <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 truncate max-w-[260px]">
                  {t('common.chapterShort')} {chapter.chapterNumber}: {chapter.title}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">{t('history.subtitle')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{t('common.close')}</span>
          </button>
        </div>

        {/* Quick Manual Checkpoint Bar */}
        <form
          onSubmit={handleSaveManualSnapshot}
          className="px-5 py-3 border-b border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/80 dark:bg-neutral-950/50 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0"
        >
          <input
            type="text"
            maxLength={120}
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            placeholder={t('history.labelPlaceholder')}
            className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
          />
          <button
            type="submit"
            disabled={isSavingSnapshot}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-lg transition-colors disabled:opacity-50 shrink-0"
          >
            {isSavingSnapshot ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <BookmarkPlus className="w-3.5 h-3.5" />
            )}
            <span>
              {isSavingSnapshot ? t('history.savingSnapshot') : t('history.saveSnapshot')}
            </span>
          </button>
        </form>

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Column: Snapshot Timeline List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-neutral-200/80 dark:border-neutral-800 flex flex-col min-h-0 max-h-[34vh] md:max-h-none bg-neutral-50/40 dark:bg-neutral-950/30">
            <div className="px-4 py-2.5 border-b border-neutral-200/70 dark:border-neutral-800 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-neutral-500 shrink-0">
              <span>
                {t('history.savedSnapshots')} ({snapshots.length})
              </span>
              <span className="font-mono normal-case font-medium text-neutral-500">
                {t('history.currentLive')}: {liveWordCount.toLocaleString()} {t('common.wordsShort')}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {isLoading ? (
                <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-neutral-500">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                  <span>{t('history.loading')}</span>
                </div>
              ) : snapshots.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2">
                  <History className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-700" />
                  <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    {t('history.noSnapshotsTitle')}
                  </p>
                  <p className="text-[11px] text-neutral-500 leading-relaxed">
                    {t('history.noSnapshotsDesc')}
                  </p>
                </div>
              ) : (
                snapshots.map((snap) => {
                  const isSelected = selectedSnapshot?.id === snap.id;
                  const delta = snap.wordCount - liveWordCount;
                  return (
                    <div
                      key={snap.id}
                      onClick={() => setSelectedId(snap.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(snap.id);
                        }
                      }}
                      className={`group p-3 rounded-lg border text-left cursor-pointer transition-all space-y-1.5 ${
                        isSelected
                          ? 'bg-white dark:bg-neutral-900 border-amber-500/80 dark:border-amber-500/70 shadow-xs ring-1 ring-amber-500/20'
                          : 'bg-white/70 dark:bg-neutral-900/50 border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {renderSourceBadge(snap.source)}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void deleteChapterSnapshot(snap.id);
                          }}
                          className="p-1 text-neutral-400 hover:text-rose-600 rounded opacity-70 group-hover:opacity-100 transition-colors"
                          title={t('history.deleteSnapshot')}
                          aria-label={t('history.deleteSnapshot')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {snap.label && (
                        <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 line-clamp-1">
                          {snap.label}
                        </div>
                      )}

                      <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                        {formatTimestamp(snap.savedAt)}
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                        <span className="text-neutral-700 dark:text-neutral-300 font-semibold">
                          {snap.wordCount.toLocaleString()} {t('common.words')}
                        </span>
                        <span
                          className={
                            delta === 0
                              ? 'text-neutral-400'
                              : delta > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {delta === 0
                            ? t('history.sameWords')
                            : `${delta > 0 ? '+' : ''}${delta.toLocaleString()} ${t('common.wordsShort')}`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Snapshot Preview / Diff Inspector */}
          <div className="md:col-span-8 flex flex-col min-h-0 bg-white dark:bg-neutral-900">
            {selectedSnapshot ? (
              <>
                {/* Inspector Toolbar */}
                <div className="px-5 py-3 border-b border-neutral-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-neutral-50/50 dark:bg-neutral-900/80">
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700">
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        viewMode === 'preview'
                          ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('history.previewTab')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('compare')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        viewMode === 'compare'
                          ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                      }`}
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>{t('history.compareTab')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowRestoreConfirm(true)}
                    disabled={isRestoring}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600 dark:text-neutral-950 rounded-lg shadow-xs transition-colors disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isRestoring ? t('history.restoring') : t('history.restoreBtn')}</span>
                  </button>
                </div>

                {/* Selected Snapshot Metadata Strip */}
                <div className="px-5 py-2.5 border-b border-neutral-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {renderSourceBadge(selectedSnapshot.source)}
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      {formatTimestamp(selectedSnapshot.savedAt)}
                    </span>
                    {selectedSnapshot.label && (
                      <span className="text-neutral-500">· {selectedSnapshot.label}</span>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                    {selectedSnapshot.wordCount.toLocaleString()} {t('common.words')}
                  </span>
                </div>

                {/* Inspector Content Body */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-7">
                  {viewMode === 'preview' ? (
                    selectedSnapshot.content.trim().length > 0 ? (
                      <div
                        className="print-prose text-neutral-800 dark:text-neutral-200 max-w-[68ch] mx-auto"
                        style={getPreviewCssVars(
                          normalizeChapterFormatting(selectedSnapshot.formatting)
                        )}
                      >
                        {renderSanitizedHtmlToReact(
                          selectedSnapshot.contentHtml,
                          selectedSnapshot.content,
                          normalizeChapterFormatting(selectedSnapshot.formatting)
                        )}
                      </div>
                    ) : (
                      <div className="py-12 text-center text-xs italic text-neutral-400">
                        {t('history.emptyDraftSnapshot')}
                      </div>
                    )
                  ) : (
                    <div className="max-w-[70ch] mx-auto space-y-4">
                      {isSelectedIdentical ? (
                        <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{t('history.diffIdentical')}</span>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-4 text-[11px] pb-2 border-b border-neutral-100 dark:border-neutral-800">
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/25 border border-emerald-500/60" />
                              <span>{t('history.diffAdded')}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500/25 border border-rose-500/60" />
                              <span>{t('history.diffRemoved')}</span>
                            </span>
                          </div>

                          <div className="space-y-2 text-sm font-editorial leading-relaxed">
                            {diffLines.map((line, idx) => {
                              if (line.type === 'added') {
                                return (
                                  <div
                                    key={idx}
                                    className="px-3 py-2 rounded-md bg-emerald-50/80 dark:bg-emerald-950/35 border-l-2 border-emerald-500 text-emerald-950 dark:text-emerald-100"
                                  >
                                    <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 mr-2 select-none">
                                      +
                                    </span>
                                    {line.text}
                                  </div>
                                );
                              }
                              if (line.type === 'removed') {
                                return (
                                  <div
                                    key={idx}
                                    className="px-3 py-2 rounded-md bg-rose-50/80 dark:bg-rose-950/35 border-l-2 border-rose-500 text-rose-950/85 dark:text-rose-200/85 line-through decoration-rose-400/70"
                                  >
                                    <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 mr-2 select-none no-underline inline-block">
                                      -
                                    </span>
                                    {line.text}
                                  </div>
                                );
                              }
                              return (
                                <p
                                  key={idx}
                                  className="px-3 py-1 text-neutral-600 dark:text-neutral-400"
                                >
                                  {line.text}
                                </p>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
                <History className="w-10 h-10 text-neutral-300 dark:text-neutral-700" />
                <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('history.noSnapshotsTitle')}
                </p>
                <p className="text-xs text-neutral-500 max-w-sm leading-relaxed">
                  {t('history.noSnapshotsDesc')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showRestoreConfirm}
        title={t('history.restoreConfirmTitle')}
        message={t('history.restoreConfirmMsg')}
        confirmLabel={t('history.restoreConfirmCta')}
        isDestructive={false}
        onConfirm={handleConfirmRestore}
        onCancel={() => setShowRestoreConfirm(false)}
      />
    </div>
  );
};
