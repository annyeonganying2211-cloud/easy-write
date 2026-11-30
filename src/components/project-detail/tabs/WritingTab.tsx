import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../../../context/AppContext';
import { Chapter, ChapterFormatting, ChapterStatus, Scene } from '../../../types';
import { StatusBadge } from '../../common/StatusBadge';
import { ProgressBar } from '../../common/ProgressBar';
import { ConfirmModal } from '../../common/ConfirmModal';
import { NumericInput } from '../../common/NumericInput';
import { RichDraftEditor } from './RichDraftEditor';
import { ChapterVersionHistoryModal } from './ChapterVersionHistoryModal';
import { fetchChapterSnapshotsFromFirestore } from '../../../utils/firestoreRepository';
import {
  countWords,
  calculateExactPercentage,
  formatPercentage,
} from '../../../utils/completeness';
import { translateStatus, translatePlotAct } from '../../../utils/i18n';
import {
  countParagraphsFromHtml,
  DEFAULT_CHAPTER_FORMATTING,
  extractPlainTextFromHtml,
  normalizeChapterFormatting,
  plainTextToRichHtml,
  sanitizeRichHtml,
} from '../../../utils/richText';
import {
  Plus,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  Sparkles,
  Save,
  X,
  PenTool,
  Check,
  Loader2,
  Maximize2,
  Minimize2,
  GitBranch,
  ArrowUpRight,
  History,
} from 'lucide-react';

export const WritingTab: React.FC = () => {
  const {
    firebaseUser,
    activeProject,
    addChapter,
    updateChapter,
    deleteChapter,
    createChapterSnapshot,
    setIsAutoInputOpen,
    setActiveProjectTab,
    selectedChapterId,
    setSelectedChapterId,
    saveStatus,
    language,
    t,
  } = useApp();

  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);
  const [isAddingChapter, setIsAddingChapter] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapterToDelete, setChapterToDelete] = useState<Chapter | null>(null);
  const [historyChapterId, setHistoryChapterId] = useState<string | null>(null);
  const [isTallDraftEditor, setIsTallDraftEditor] = useState(false);

  // Live chapter drafts (plain text, sanitized HTML, and formatting settings)
  const [draftsById, setDraftsById] = useState<Record<string, string>>({});
  const [draftHtmlById, setDraftHtmlById] = useState<Record<string, string>>({});
  const [formattingById, setFormattingById] = useState<Record<string, ChapterFormatting>>({});
  const [migratedFromNotesIds, setMigratedFromNotesIds] = useState<Record<string, boolean>>({});
  const [dirtyChapterIds, setDirtyChapterIds] = useState<Record<string, boolean>>({});
  const [savingChapterId, setSavingChapterId] = useState<string | null>(null);

  const draftsRef = useRef<Record<string, string>>(draftsById);
  draftsRef.current = draftsById;
  const draftHtmlRef = useRef<Record<string, string>>(draftHtmlById);
  draftHtmlRef.current = draftHtmlById;
  const formattingRef = useRef<Record<string, ChapterFormatting>>(formattingById);
  formattingRef.current = formattingById;
  const migratedNotesRef = useRef<Record<string, boolean>>(migratedFromNotesIds);
  migratedNotesRef.current = migratedFromNotesIds;
  const dirtyRef = useRef<Record<string, boolean>>(dirtyChapterIds);
  dirtyRef.current = dirtyChapterIds;
  const draftTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;
  const updateChapterRef = useRef(updateChapter);
  updateChapterRef.current = updateChapter;
  const createChapterSnapshotRef = useRef(createChapterSnapshot);
  createChapterSnapshotRef.current = createChapterSnapshot;
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const sessionSnapshotTrackerRef = useRef<
    Record<
      string,
      {
        capturedBaseline: boolean;
        lastAutoAt: number;
        lastAutoWords: number;
        lastAutoContent: string;
      }
    >
  >({});

  // New chapter form state
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newStatus, setNewStatus] = useState<ChapterStatus>('Planned');
  const [newTargetWords, setNewTargetWords] = useState<number>(3500);

  // Edit chapter form state
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editWords, setEditWords] = useState<number>(0);
  const [editTargetWords, setEditTargetWords] = useState<number>(3500);
  const [editStatus, setEditStatus] = useState<ChapterStatus>('Drafting');
  const [editNotes, setEditNotes] = useState('');

  // Add scene state
  const [addingSceneChapterId, setAddingSceneChapterId] = useState<string | null>(null);
  const [sceneTitle, setSceneTitle] = useState('');
  const [sceneSummary, setSceneSummary] = useState('');
  const [sceneWords, setSceneWords] = useState<number>(0);

  const resolveChapterInitialHtml = useCallback((ch: Chapter): { html: string; text: string; fromNotes: boolean } => {
    if (ch.contentHtml && extractPlainTextFromHtml(ch.contentHtml).length > 0) {
      const safeHtml = sanitizeRichHtml(ch.contentHtml);
      return {
        html: safeHtml,
        text: ch.content && ch.content.trim() ? ch.content : extractPlainTextFromHtml(safeHtml),
        fromNotes: false,
      };
    }
    if (ch.content && ch.content.trim().length > 0) {
      return {
        html: plainTextToRichHtml(ch.content),
        text: ch.content,
        fromNotes: false,
      };
    }
    // If a saved draft was previously stored in chapter.notes while content was empty,
    // keep it directly inside the writing section instead of separated as an author note.
    if (ch.notes && ch.notes.trim().length > 0) {
      return {
        html: plainTextToRichHtml(ch.notes),
        text: ch.notes,
        fromNotes: true,
      };
    }
    return { html: '', text: '', fromNotes: false };
  }, []);

  // Keep non-dirty drafts & formatting synced with latest Firestore project chapters
  useEffect(() => {
    if (!activeProject) return;
    const nextText: Record<string, string> = {};
    const nextHtml: Record<string, string> = {};
    const nextFmt: Record<string, ChapterFormatting> = {};
    const nextMigrated: Record<string, boolean> = {};

    for (const ch of activeProject.chapters || []) {
      if (!dirtyRef.current[ch.id]) {
        const resolved = resolveChapterInitialHtml(ch);
        nextText[ch.id] = resolved.text;
        nextHtml[ch.id] = resolved.html;
        nextFmt[ch.id] = normalizeChapterFormatting(ch.formatting);
        if (resolved.fromNotes) {
          nextMigrated[ch.id] = true;
        }
      }
    }

    setDraftsById((prev) => ({ ...prev, ...nextText }));
    setDraftHtmlById((prev) => ({ ...prev, ...nextHtml }));
    setFormattingById((prev) => ({ ...prev, ...nextFmt }));
    setMigratedFromNotesIds((prev) => ({ ...prev, ...nextMigrated }));
  }, [activeProject?.id, activeProject?.chapters, resolveChapterInitialHtml]);

  // Auto-expand chapter when jumped here from a linked plot beat
  useEffect(() => {
    if (!selectedChapterId || !activeProject) return;
    const exists = (activeProject.chapters || []).some((ch) => ch.id === selectedChapterId);
    if (exists) {
      setEditingChapterId(null);
      setExpandedChapterId(selectedChapterId);
      setSelectedChapterId(null);
    }
  }, [selectedChapterId, activeProject, setSelectedChapterId]);

  const flushChapterDraft = useCallback(async (chapterId: string) => {
    const timer = draftTimersRef.current[chapterId];
    if (timer) {
      clearTimeout(timer);
      delete draftTimersRef.current[chapterId];
    }

    if (!dirtyRef.current[chapterId] || !activeProjectRef.current) return;

    const projectId = activeProjectRef.current.id;
    const existingChapter = (activeProjectRef.current.chapters || []).find(
      (c) => c.id === chapterId
    );
    const previousSavedContent = existingChapter?.content?.trim()
      ? existingChapter.content
      : existingChapter?.notes?.trim()
      ? existingChapter.notes
      : '';
    const previousSavedHtml = existingChapter?.contentHtml || '';
    const previousSavedFormatting = normalizeChapterFormatting(existingChapter?.formatting);
    const previousSavedAt = existingChapter?.lastUpdated;
    const chapterTitle = existingChapter?.title;

    const latestContent = draftsRef.current[chapterId] ?? '';
    const latestHtml = sanitizeRichHtml(draftHtmlRef.current[chapterId] ?? '');
    const latestFormatting = normalizeChapterFormatting(formattingRef.current[chapterId]);
    const shouldClearMigratedNotes = !!migratedNotesRef.current[chapterId];
    const autoWords = countWords(latestContent);

    dirtyRef.current = { ...dirtyRef.current, [chapterId]: false };
    setDirtyChapterIds((prev) => ({ ...prev, [chapterId]: false }));
    setSavingChapterId(chapterId);

    try {
      await updateChapterRef.current(projectId, chapterId, {
        content: latestContent,
        contentHtml: latestHtml,
        formatting: latestFormatting,
        wordCount: autoWords,
        ...(shouldClearMigratedNotes ? { notes: '' } : {}),
      });
      if (shouldClearMigratedNotes) {
        migratedNotesRef.current = { ...migratedNotesRef.current, [chapterId]: false };
        setMigratedFromNotesIds((prev) => ({ ...prev, [chapterId]: false }));
      }

      // Automatic session version snapshotting (non-blocking)
      const uid = firebaseUserRef.current?.uid;
      if (uid) {
        void (async () => {
          const trackerKey = `${projectId}:${chapterId}`;
          const tracker =
            sessionSnapshotTrackerRef.current[trackerKey] || {
              capturedBaseline: false,
              lastAutoAt: 0,
              lastAutoWords: countWords(previousSavedContent),
              lastAutoContent: previousSavedContent,
            };

          let savedPreviousBaseline = false;
          if (!tracker.capturedBaseline) {
            tracker.capturedBaseline = true;
            sessionSnapshotTrackerRef.current[trackerKey] = tracker;

            // Preserve the previous session's version before it is overwritten in this session
            if (
              previousSavedContent.trim().length > 0 &&
              previousSavedContent !== latestContent
            ) {
              try {
                const recent = await fetchChapterSnapshotsFromFirestore(
                  uid,
                  projectId,
                  chapterId
                );
                const latestExisting = recent[0];
                if (!latestExisting || latestExisting.content !== previousSavedContent) {
                  await createChapterSnapshotRef.current(projectId, chapterId, {
                    source: 'auto',
                    silent: true,
                    overrideChapter: {
                      title: chapterTitle,
                      content: previousSavedContent,
                      contentHtml:
                        previousSavedHtml.trim().length > 0
                          ? previousSavedHtml
                          : plainTextToRichHtml(previousSavedContent),
                      formatting: previousSavedFormatting,
                      wordCount: countWords(previousSavedContent),
                      savedAt: previousSavedAt || new Date().toISOString(),
                    },
                  });
                  savedPreviousBaseline = true;
                }
              } catch (err) {
                console.error('Auto-snapshot baseline check failed:', err);
              }
            }
          }

          const now = Date.now();
          const elapsedMs = now - tracker.lastAutoAt;
          const wordsChanged = Math.abs(autoWords - tracker.lastAutoWords);
          const shouldTakeSessionSnapshot =
            latestContent.trim().length > 0 &&
            latestContent !== tracker.lastAutoContent &&
            ((!savedPreviousBaseline && tracker.lastAutoAt === 0 && autoWords >= 5) ||
              elapsedMs >= 5 * 60 * 1000 ||
              wordsChanged >= 50);

          if (shouldTakeSessionSnapshot) {
            tracker.lastAutoAt = now;
            tracker.lastAutoWords = autoWords;
            tracker.lastAutoContent = latestContent;
            sessionSnapshotTrackerRef.current[trackerKey] = tracker;

            await createChapterSnapshotRef.current(projectId, chapterId, {
              source: 'auto',
              silent: true,
              overrideChapter: {
                title: chapterTitle,
                content: latestContent,
                contentHtml: latestHtml,
                formatting: latestFormatting,
                wordCount: autoWords,
              },
            });
          } else {
            sessionSnapshotTrackerRef.current[trackerKey] = tracker;
          }
        })();
      }
    } catch {
      dirtyRef.current = { ...dirtyRef.current, [chapterId]: true };
      setDirtyChapterIds((prev) => ({ ...prev, [chapterId]: true }));
    } finally {
      setSavingChapterId((curr) => (curr === chapterId ? null : curr));
    }
  }, []);

  const scheduleDraftSave = useCallback(
    (chapterId: string) => {
      dirtyRef.current = { ...dirtyRef.current, [chapterId]: true };
      setDirtyChapterIds((prev) => ({ ...prev, [chapterId]: true }));

      if (draftTimersRef.current[chapterId]) {
        clearTimeout(draftTimersRef.current[chapterId]);
      }

      draftTimersRef.current[chapterId] = setTimeout(() => {
        flushChapterDraft(chapterId);
      }, 650);
    },
    [flushChapterDraft]
  );

  const handleRichDraftChange = (
    chapter: Chapter,
    next: { html: string; text: string }
  ) => {
    setDraftsById((prev) => ({ ...prev, [chapter.id]: next.text }));
    setDraftHtmlById((prev) => ({ ...prev, [chapter.id]: next.html }));
    draftsRef.current = { ...draftsRef.current, [chapter.id]: next.text };
    draftHtmlRef.current = { ...draftHtmlRef.current, [chapter.id]: next.html };
    scheduleDraftSave(chapter.id);
  };

  const handleChapterFormattingChange = (
    chapter: Chapter,
    nextFormatting: ChapterFormatting
  ) => {
    const normalized = normalizeChapterFormatting(nextFormatting);
    setFormattingById((prev) => ({ ...prev, [chapter.id]: normalized }));
    formattingRef.current = { ...formattingRef.current, [chapter.id]: normalized };
    scheduleDraftSave(chapter.id);
  };

  // Flush all dirty chapter drafts on unmount
  useEffect(() => {
    return () => {
      Object.values(draftTimersRef.current).forEach((t) => clearTimeout(t));
      draftTimersRef.current = {};
      if (!activeProjectRef.current) return;
      const projectId = activeProjectRef.current.id;
      Object.keys(dirtyRef.current).forEach((chId) => {
        if (dirtyRef.current[chId]) {
          dirtyRef.current[chId] = false;
          const content = draftsRef.current[chId] ?? '';
          const contentHtml = sanitizeRichHtml(draftHtmlRef.current[chId] ?? '');
          const formatting = normalizeChapterFormatting(formattingRef.current[chId]);
          const shouldClearNotes = !!migratedNotesRef.current[chId];
          updateChapterRef.current(projectId, chId, {
            content,
            contentHtml,
            formatting,
            wordCount: countWords(content),
            ...(shouldClearNotes ? { notes: '' } : {}),
          }).catch(() => {});
        }
      });
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || chapterToDelete || historyChapterId) return;
      if (addingSceneChapterId) {
        setAddingSceneChapterId(null);
      } else if (editingChapterId) {
        setEditingChapterId(null);
      } else if (isAddingChapter) {
        setIsAddingChapter(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addingSceneChapterId, editingChapterId, isAddingChapter, chapterToDelete, historyChapterId]);

  if (!activeProject) return null;

  const chapters = activeProject.chapters || [];

  const getLiveChapterContent = (ch: Chapter) => {
    if (draftsById[ch.id] !== undefined) return draftsById[ch.id];
    return resolveChapterInitialHtml(ch).text;
  };

  const getLiveChapterHtml = (ch: Chapter) => {
    if (draftHtmlById[ch.id] !== undefined) return draftHtmlById[ch.id];
    return resolveChapterInitialHtml(ch).html;
  };

  const getLiveChapterFormatting = (ch: Chapter): ChapterFormatting => {
    if (formattingById[ch.id]) return formattingById[ch.id];
    return normalizeChapterFormatting(ch.formatting || DEFAULT_CHAPTER_FORMATTING);
  };

  const getLiveChapterWordCount = (ch: Chapter) => {
    const draftText = getLiveChapterContent(ch);
    const hasDraftInState =
      dirtyChapterIds[ch.id] || (draftText && draftText.trim().length > 0);
    if (hasDraftInState) {
      return countWords(draftText);
    }
    return ch.wordCount || 0;
  };

  const totalChapterWords = chapters.reduce(
    (sum, ch) => sum + getLiveChapterWordCount(ch),
    0
  );
  const totalChapterTarget = chapters.reduce(
    (sum, ch) => sum + (ch.targetWordCount || 0),
    0
  );
  const totalGoalPct = calculateExactPercentage(
    totalChapterWords,
    totalChapterTarget || activeProject.targetWordCount
  );

  const handleToggleExpandChapter = (chapterId: string) => {
    if (expandedChapterId && expandedChapterId !== chapterId) {
      flushChapterDraft(expandedChapterId);
    }
    setExpandedChapterId((prev) => (prev === chapterId ? null : chapterId));
  };

  const handleOpenDraftEditor = (chapter: Chapter) => {
    if (expandedChapterId && expandedChapterId !== chapter.id) {
      flushChapterDraft(expandedChapterId);
    }
    setEditingChapterId(null);
    setExpandedChapterId(chapter.id);
  };

  const handleStartAddChapter = () => {
    setNewTitle(`${t('export.chapter')} ${chapters.length + 1}`);
    setNewSummary('');
    setNewStatus('Planned');
    setNewTargetWords(3500);
    setIsAddingChapter(true);
  };

  const handleSaveNewChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    await addChapter(activeProject.id, {
      chapterNumber: chapters.length + 1,
      title: newTitle.trim(),
      summary: newSummary.trim(),
      content: '',
      contentHtml: '',
      formatting: { ...DEFAULT_CHAPTER_FORMATTING },
      status: newStatus,
      targetWordCount: Number(newTargetWords) || 3500,
      wordCount: 0,
      completionPercentage: 0,
    });

    setIsAddingChapter(false);
  };

  const handleStartEditChapter = (ch: Chapter) => {
    flushChapterDraft(ch.id);
    setEditingChapterId(ch.id);
    setEditTitle(ch.title);
    setEditSummary(ch.summary || '');
    setEditWords(getLiveChapterWordCount(ch));
    setEditTargetWords(ch.targetWordCount || 0);
    setEditStatus(ch.status);
    setEditNotes(ch.notes || '');
  };

  const handleSaveEditChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChapterId) return;

    const targetChapter = chapters.find((c) => c.id === editingChapterId);
    const hasDraftProse =
      targetChapter && getLiveChapterContent(targetChapter).trim().length > 0;

    await updateChapter(activeProject.id, editingChapterId, {
      title: editTitle.trim(),
      summary: editSummary.trim(),
      ...(hasDraftProse ? {} : { wordCount: Number(editWords) || 0 }),
      targetWordCount: Number(editTargetWords) || 0,
      status: editStatus,
      notes: editNotes.trim(),
    });

    setEditingChapterId(null);
  };

  const handleAddScene = async (chapter: Chapter) => {
    if (!sceneTitle.trim()) return;

    const newScene: Scene = {
      id: `sc-${Date.now()}`,
      chapterId: chapter.id,
      title: sceneTitle.trim(),
      summary: sceneSummary.trim(),
      wordCount: Number(sceneWords) || 0,
      status: 'Planned',
      order: (chapter.scenes?.length || 0) + 1,
    };

    const updatedScenes = [...(chapter.scenes || []), newScene];
    const hasDraftProse = getLiveChapterContent(chapter).trim().length > 0;

    await updateChapter(activeProject.id, chapter.id, {
      scenes: updatedScenes,
      ...(hasDraftProse
        ? {}
        : { wordCount: (chapter.wordCount || 0) + newScene.wordCount }),
    });

    setAddingSceneChapterId(null);
    setSceneTitle('');
    setSceneSummary('');
    setSceneWords(0);
  };

  return (
    <div className="space-y-6 w-full">
      {/* Chapter Tracker Header & Live Goal Summary */}
      <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {t('writing.title')}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {t('writing.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsAutoInputOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 rounded-lg transition-colors border border-amber-200 dark:border-amber-800/60"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('header.autoInput')}</span>
            </button>
            <button
              onClick={handleStartAddChapter}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('writing.addChapter')}</span>
            </button>
          </div>
        </div>

        {chapters.length > 0 && (
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-neutral-600 dark:text-neutral-400">
                {t('writing.combinedProgress')}
              </span>
              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="text-neutral-700 dark:text-neutral-300">
                  {totalChapterWords.toLocaleString()} / {(totalChapterTarget || activeProject.targetWordCount).toLocaleString()} {t('dash.words')}
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {formatPercentage(totalGoalPct)}
                </span>
              </div>
            </div>
            <ProgressBar percentage={totalGoalPct} heightClass="h-2" />
          </div>
        )}
      </div>

      {/* Add Chapter Form Drawer */}
      {isAddingChapter && (
        <form
          onSubmit={handleSaveNewChapter}
          className="p-5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 space-y-4 animate-in fade-in"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('writing.newChapter')}
            </h4>
            <button
              type="button"
              onClick={() => setIsAddingChapter(false)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-md transition-colors"
              aria-label={t('nav.close')}
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('nav.close')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('writing.chapterTitle')}
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t('writing.chapterTitlePlaceholder')}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('writing.targetWordCount')}
              </label>
              <NumericInput
                value={newTargetWords}
                onValueChange={setNewTargetWords}
                placeholder="3500"
                className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('writing.chapterSummary')}
            </label>
            <textarea
              rows={2}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder={t('writing.chapterSummaryPlaceholder')}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden resize-none"
            />
          </div>

          <div className="flex justify-between items-center pt-2">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mr-2">
                {t('proj.status')}
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ChapterStatus)}
                className="px-2 py-1 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-800 dark:text-neutral-200"
              >
                <option value="Planned">{translateStatus(language, 'Planned')}</option>
                <option value="Outlined">{translateStatus(language, 'Outlined')}</option>
                <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
                <option value="Draft complete">{translateStatus(language, 'Draft complete')}</option>
                <option value="Revising">{translateStatus(language, 'Revising')}</option>
                <option value="Final">{translateStatus(language, 'Final')}</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsAddingChapter(false)}
                className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 rounded-md"
              >
                {t('writing.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800"
              >
                {t('writing.saveChapter')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Chapters Accordion List */}
      <div className="space-y-3 w-full">
        {chapters.map((chapter) => {
          const isExpanded = expandedChapterId === chapter.id;
          const isEditing = editingChapterId === chapter.id;
          const draftText = getLiveChapterContent(chapter);
          const draftHtml = getLiveChapterHtml(chapter);
          const chapterFormatting = getLiveChapterFormatting(chapter);
          const liveWords = getLiveChapterWordCount(chapter);
          const livePct = calculateExactPercentage(liveWords, chapter.targetWordCount);
          const charCount = draftText.length;
          const paragraphCount = countParagraphsFromHtml(draftHtml, draftText);
          const isChapterDirty = !!dirtyChapterIds[chapter.id];
          const isChapterSaving = savingChapterId === chapter.id;
          const hasDraftProse = draftText.trim().length > 0;
          const linkedPlotBeats = (activeProject.plotPoints || [])
            .filter((bp) => bp.linkedChapterId === chapter.id)
            .sort((a, b) => a.order - b.order);

          return (
            <div
              key={chapter.id}
              className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-xs w-full"
            >
              {/* Chapter Header Row */}
              <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-neutral-50/40 dark:hover:bg-neutral-800/30 transition-colors">
                <div
                  onClick={() => handleToggleExpandChapter(chapter.id)}
                  className="flex items-start sm:items-center gap-3 flex-1 cursor-pointer select-none min-w-0"
                >
                  <button
                    type="button"
                    className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 shrink-0 mt-0.5 sm:mt-0"
                    aria-label={isExpanded ? 'Collapse chapter' : 'Expand chapter'}
                  >
                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-neutral-500">
                        {t('common.chapterShort')} {chapter.chapterNumber}
                      </span>
                      <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {chapter.title}
                      </h4>
                      <StatusBadge status={chapter.status} size="sm" />
                      {linkedPlotBeats.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                          <GitBranch className="w-3 h-3" />
                          <span>{linkedPlotBeats.length} {t('plot.totalBeats')}</span>
                        </span>
                      )}
                    </div>
                    {chapter.summary && (
                      <p className="text-xs text-neutral-500 line-clamp-1">
                        {chapter.summary}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right side live metrics, exact percentage bar, and actions */}
                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pl-7 lg:pl-0 shrink-0">
                  <div className="min-w-[170px] sm:min-w-[200px]">
                    <div className="flex items-center justify-between gap-3 text-xs font-mono tabular-nums">
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {liveWords.toLocaleString()} / {chapter.targetWordCount.toLocaleString()} {t('common.wordsShort')}
                      </span>
                      <span
                        className={`font-semibold ${
                          livePct >= 100
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatPercentage(livePct)}
                      </span>
                    </div>
                    <div className="mt-1">
                      <ProgressBar percentage={livePct} heightClass="h-1.5" />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        isExpanded && !isEditing
                          ? handleToggleExpandChapter(chapter.id)
                          : handleOpenDraftEditor(chapter)
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        isExpanded && !isEditing
                          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                          : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                      }`}
                      title={t('writing.writeDraft')}
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>{isExpanded && !isEditing ? t('writing.hideDraft') : t('writing.writeDraft')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryChapterId(chapter.id)}
                      className="p-1.5 text-neutral-400 hover:text-amber-600 dark:hover:text-amber-400 rounded transition-colors"
                      title={t('history.title')}
                      aria-label={t('history.title')}
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEditChapter(chapter)}
                      className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded transition-colors"
                      title={t('writing.editMetaTitle')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setChapterToDelete(chapter)}
                      className="p-1.5 text-neutral-400 hover:text-rose-600 rounded transition-colors"
                      title={t('writing.deleteChapterConfirm')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Editing Chapter Form Inline */}
              {isEditing && (
                <form
                  onSubmit={handleSaveEditChapter}
                  className="p-5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-800/50 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-200/70 dark:border-neutral-700/60">
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      {t('writing.editingChapter')} {chapter.chapterNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingChapterId(null)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-md transition-colors"
                      aria-label={t('common.close')}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t('common.close')}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('common.title')}
                      </label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('common.status')}
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ChapterStatus)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      >
                        <option value="Planned">{translateStatus(language, 'Planned')}</option>
                        <option value="Outlined">{translateStatus(language, 'Outlined')}</option>
                        <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
                        <option value="Draft complete">{translateStatus(language, 'Draft complete')}</option>
                        <option value="Revising">{translateStatus(language, 'Revising')}</option>
                        <option value="Final">{translateStatus(language, 'Final')}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('writing.currentWordCount')} {hasDraftProse && t('writing.autoCountedHint')}
                      </label>
                      {hasDraftProse ? (
                        <div className="w-full px-3 py-1.5 text-xs font-mono bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-300">
                          {liveWords.toLocaleString()} {t('writing.syncedLiveDraft')}
                        </div>
                      ) : (
                        <NumericInput
                          value={editWords}
                          onValueChange={setEditWords}
                          placeholder="1200"
                          className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                        />
                      )}
                    </div>
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('writing.targetWordCount')}
                      </label>
                      <NumericInput
                        value={editTargetWords}
                        onValueChange={setEditTargetWords}
                        placeholder="3500"
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                      {t('common.summary')}
                    </label>
                    <textarea
                      rows={2}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md resize-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                      {t('editor.revisionMemo')}
                    </label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder={t('writing.revisionMemoPlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md resize-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingChapterId(null)}
                      className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800"
                    >
                      {t('common.saveChanges')}
                    </button>
                  </div>
                </form>
              )}

              {/* Expanded Chapter Workspace: Ultra-Wide Chapter Draft Row + Scenes & Notes */}
              {isExpanded && !isEditing && (
                <div className="p-4 sm:p-6 border-t border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/40 dark:bg-neutral-800/20 space-y-6 w-full">
                  {/* ULTRA-WIDE CHAPTER DRAFT WRITING ROW */}
                  <div className="w-full rounded-xl border border-neutral-200/90 dark:border-neutral-700/80 bg-white dark:bg-neutral-950/80 shadow-xs overflow-hidden">
                    {/* Draft Toolbar */}
                    <div className="px-4 sm:px-6 py-3 bg-neutral-50/90 dark:bg-neutral-900/90 border-b border-neutral-200/80 dark:border-neutral-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                            <PenTool className="w-3.5 h-3.5 text-amber-600" />
                            <span>{t('writing.chapterDraft')} {chapter.chapterNumber} · {t('writing.draftLabel')}</span>
                          </span>

                          <select
                            value={chapter.status}
                            onChange={(e) =>
                              updateChapter(activeProject.id, chapter.id, {
                                status: e.target.value as ChapterStatus,
                              })
                            }
                            aria-label="Chapter status"
                            className="px-2 py-1 text-[11px] font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
                          >
                            <option value="Planned">{translateStatus(language, 'Planned')}</option>
                            <option value="Outlined">{translateStatus(language, 'Outlined')}</option>
                            <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
                            <option value="Draft complete">{translateStatus(language, 'Draft complete')}</option>
                            <option value="Revising">{translateStatus(language, 'Revising')}</option>
                            <option value="Final">{translateStatus(language, 'Final')}</option>
                          </select>

                          {isChapterSaving || saveStatus === 'saving' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>{t('status.saving')}</span>
                            </span>
                          ) : isChapterDirty ? (
                            <span className="text-[11px] font-medium text-neutral-400">
                              {t('writing.autoSaving')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <Check className="w-3 h-3" />
                              <span>{t('status.saved')}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                          <span className="px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-semibold">
                            {liveWords.toLocaleString()} / {chapter.targetWordCount.toLocaleString()} {t('dash.words')}
                          </span>
                          <span
                            className={`px-2 py-1 rounded-md font-semibold ${
                              livePct >= 100
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {formatPercentage(livePct)} {t('writing.achieved')}
                          </span>
                          <span className="hidden md:inline text-[11px] text-neutral-400">
                            {charCount.toLocaleString()} {t('writing.chars')} · {paragraphCount} {paragraphCount === 1 ? t('writing.para') : t('writing.paras')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setHistoryChapterId(chapter.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 dark:hover:bg-amber-950/40 dark:hover:text-amber-300 dark:hover:border-amber-800 rounded-md transition-colors"
                            title={t('history.title')}
                          >
                            <History className="w-3 h-3" />
                            <span className="hidden sm:inline">{t('history.button')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsTallDraftEditor((v) => !v)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-md transition-colors"
                            title={isTallDraftEditor ? t('writing.standardHeight') : t('writing.expandHeight')}
                          >
                            {isTallDraftEditor ? (
                              <>
                                <Minimize2 className="w-3 h-3" />
                                <span className="hidden sm:inline">{t('writing.standardHeight')}</span>
                              </>
                            ) : (
                              <>
                                <Maximize2 className="w-3 h-3" />
                                <span className="hidden sm:inline">{t('writing.expandHeight')}</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => flushChapterDraft(chapter.id)}
                            disabled={!isChapterDirty}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-sans font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800 disabled:opacity-40 transition-colors"
                          >
                            <Save className="w-3 h-3" />
                            <span>{t('writing.save')}</span>
                          </button>
                        </div>
                      </div>

                      {/* Full-width Exact Goal Progress Bar */}
                      <ProgressBar percentage={livePct} heightClass="h-2" />
                    </div>

                    {/* Ultra-Wide Rich Writing Editor (Word-inspired formatting + auto 6px Enter indent) */}
                    <RichDraftEditor
                      chapterId={chapter.id}
                      initialHtml={draftHtml}
                      formatting={chapterFormatting}
                      placeholder={
                        language === 'id'
                          ? `Mulai menulis Bab ${chapter.chapterNumber}: ${chapter.title}...\n\n${t('writing.draftPlaceholderSuffix')}`
                          : `Begin writing Chapter ${chapter.chapterNumber}: ${chapter.title}...\n\n${t('writing.draftPlaceholderSuffix')}`
                      }
                      ariaLabel={`${t('export.chapter')} ${chapter.chapterNumber}`}
                      isTall={isTallDraftEditor}
                      onContentChange={(next) => handleRichDraftChange(chapter, next)}
                      onFormattingChange={(nextFmt) =>
                        handleChapterFormattingChange(chapter, nextFmt)
                      }
                      onBlur={() => flushChapterDraft(chapter.id)}
                      t={t}
                    />
                  </div>

                  {/* Linked Plot Beats Panel */}
                  <div className="p-3.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                        <GitBranch className="w-3.5 h-3.5 text-amber-600" />
                        <span>
                          {t('plot.linkedPlotBeats')} ({linkedPlotBeats.length})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveProjectTab('plot')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                      >
                        <span>{t('plot.manageInPlot')}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {linkedPlotBeats.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {linkedPlotBeats.map((beat) => (
                          <div
                            key={beat.id}
                            className="p-2.5 rounded-lg bg-amber-50/45 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                                #{beat.order} {beat.title}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/80 dark:bg-neutral-900/70 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
                                {translatePlotAct(language, beat.act)}
                              </span>
                            </div>
                            {beat.summary && (
                              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                                {beat.summary}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-400 italic">
                        {t('plot.noLinkedPlotBeats')}
                      </p>
                    )}
                  </div>

                  {/* Saved drafts stay strictly inside the writing editor above — no separated Author Notes highlight box */}

                  {/* Scenes List */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>{t('writing.scenes')} ({chapter.scenes?.length || 0})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSceneTitle('');
                          setSceneSummary('');
                          setSceneWords(0);
                          setAddingSceneChapterId(chapter.id);
                        }}
                        className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('writing.addScene')}</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      {(chapter.scenes || []).map((scene, idx) => (
                        <div
                          key={scene.id}
                          className="p-3 rounded-lg border border-neutral-200/70 dark:border-neutral-700/60 bg-white dark:bg-neutral-900 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                              {t('writing.scene')} {idx + 1}: {scene.title}
                            </span>
                            {scene.summary && (
                              <p className="text-neutral-500 mt-0.5">{scene.summary}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-neutral-500">
                            <span>{scene.wordCount.toLocaleString()} {t('common.wordsShort')}</span>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                              {translateStatus(language, scene.status)}
                            </span>
                          </div>
                        </div>
                      ))}

                      {(!chapter.scenes || chapter.scenes.length === 0) && (
                        <p className="text-xs text-neutral-400 italic py-1">
                          {t('writing.noScenes')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Add Scene Drawer */}
                  {addingSceneChapterId === chapter.id && (
                    <div className="p-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 space-y-2 mt-2">
                      <div className="flex justify-between items-center text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                        <span>{t('writing.newSceneBeat')}</span>
                        <button
                          type="button"
                          onClick={() => setAddingSceneChapterId(null)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded transition-colors"
                          aria-label={t('common.close')}
                        >
                          <X className="w-3 h-3" />
                          <span>{t('common.close')}</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder={t('writing.sceneTitlePlaceholder')}
                          value={sceneTitle}
                          onChange={(e) => setSceneTitle(e.target.value)}
                          className="sm:col-span-2 px-2.5 py-1 text-xs border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-800"
                        />
                        <NumericInput
                          placeholder={t('writing.sceneWordsPlaceholder')}
                          value={sceneWords}
                          onValueChange={setSceneWords}
                          className="px-2.5 py-1 text-xs font-mono border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-800"
                        />
                      </div>
                      <textarea
                        rows={1}
                        placeholder={t('writing.sceneSummaryPlaceholder')}
                        value={sceneSummary}
                        onChange={(e) => setSceneSummary(e.target.value)}
                        className="w-full px-2.5 py-1 text-xs border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-800 resize-none"
                      />
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setAddingSceneChapterId(null)}
                          className="px-2.5 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded transition-colors"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddScene(chapter)}
                          className="px-3 py-1 text-xs font-medium bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 rounded"
                        >
                          {t('writing.addScene')}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-2 border-t border-neutral-200/60 dark:border-neutral-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        flushChapterDraft(chapter.id);
                        setExpandedChapterId(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-md transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t('writing.closeWorkspace')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {chapters.length === 0 && (
          <div className="py-12 text-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
            <FileText className="w-10 h-10 mx-auto text-neutral-400 mb-2" />
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('writing.noChaptersTitle')}
            </h4>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
              {t('writing.noChaptersDesc')}
            </p>
            <button
              onClick={handleStartAddChapter}
              className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
            >
              {t('writing.addFirstChapter')}
            </button>
          </div>
        )}
      </div>

      {/* Chapter Version History Modal */}
      {historyChapterId && (() => {
        const targetHistoryChapter = chapters.find((c) => c.id === historyChapterId);
        if (!targetHistoryChapter) return null;
        return (
          <ChapterVersionHistoryModal
            projectId={activeProject.id}
            chapter={targetHistoryChapter}
            liveContent={getLiveChapterContent(targetHistoryChapter)}
            liveHtml={getLiveChapterHtml(targetHistoryChapter)}
            liveFormatting={getLiveChapterFormatting(targetHistoryChapter)}
            onRestored={(restored) => {
              const chId = targetHistoryChapter.id;
              const pendingTimer = draftTimersRef.current[chId];
              if (pendingTimer) {
                clearTimeout(pendingTimer);
                delete draftTimersRef.current[chId];
              }
              dirtyRef.current = { ...dirtyRef.current, [chId]: false };
              setDirtyChapterIds((prev) => ({ ...prev, [chId]: false }));

              draftsRef.current = { ...draftsRef.current, [chId]: restored.content };
              draftHtmlRef.current = { ...draftHtmlRef.current, [chId]: restored.contentHtml };
              formattingRef.current = { ...formattingRef.current, [chId]: restored.formatting };
              setDraftsById((prev) => ({ ...prev, [chId]: restored.content }));
              setDraftHtmlById((prev) => ({ ...prev, [chId]: restored.contentHtml }));
              setFormattingById((prev) => ({ ...prev, [chId]: restored.formatting }));

              sessionSnapshotTrackerRef.current[`${activeProject.id}:${chId}`] = {
                capturedBaseline: true,
                lastAutoAt: Date.now(),
                lastAutoWords: countWords(restored.content),
                lastAutoContent: restored.content,
              };

              setEditingChapterId(null);
              setExpandedChapterId(chId);
            }}
            onClose={() => setHistoryChapterId(null)}
          />
        );
      })()}

      {/* Delete Chapter Confirm Modal */}
      <ConfirmModal
        isOpen={!!chapterToDelete}
        title={t('writing.deleteChapterTitle')}
        message={
          language === 'id'
            ? `Apakah Anda yakin ingin menghapus Bab ${chapterToDelete?.chapterNumber}: "${chapterToDelete?.title}"? Jumlah kata, teks draf, dan daftar adegan pada bab ini akan ikut dihapus.`
            : `Are you sure you want to delete Chapter ${chapterToDelete?.chapterNumber}: "${chapterToDelete?.title}"? Word count, draft text, and scenes in this chapter will be deducted.`
        }
        confirmLabel={t('writing.deleteChapterConfirm')}
        isDestructive={true}
        onConfirm={() => {
          if (chapterToDelete) {
            deleteChapter(activeProject.id, chapterToDelete.id);
            setChapterToDelete(null);
          }
        }}
        onCancel={() => setChapterToDelete(null)}
      />
    </div>
  );
};
