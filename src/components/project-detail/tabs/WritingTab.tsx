import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useApp } from '../../../context/AppContext';
import { Chapter, ChapterFormatting, ChapterStatus, Scene } from '../../../types';
import { StatusBadge } from '../../common/StatusBadge';
import { ProgressBar } from '../../common/ProgressBar';
import { ConfirmModal } from '../../common/ConfirmModal';
import { NumericInput } from '../../common/NumericInput';
import { RichDraftEditor, RichDraftEditorHandle } from './RichDraftEditor';
import { ChapterVersionHistoryModal } from './ChapterVersionHistoryModal';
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
  clearTempChapterDraft,
  listTempChapterDraftsForProject,
  loadTempChapterDraft,
  saveTempChapterDraft,
} from '../../../utils/draftStorage';
import {
  analyzeTextProofreading,
  ProofreadLanguagePref,
  ProofreadSuggestion,
  resolveProofreadingLanguage,
} from '../../../utils/editorAssist';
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
  CheckCircle2,
  Loader2,
  Maximize2,
  Minimize2,
  GitBranch,
  ArrowUpRight,
  History,
  RotateCcw,
  SpellCheck,
  BookPlus,
  EyeOff,
  Type,
  AlertCircle,
} from 'lucide-react';

export const WritingTab: React.FC = () => {
  const {
    authUser,
    activeProject,
    settings,
    updateSettings,
    addChapter,
    updateChapter,
    deleteChapter,
    createChapterSnapshot,
    setIsAutoInputOpen,
    setActiveProjectTab,
    selectedChapterId,
    setSelectedChapterId,
    saveStatus,
    showToast,
    language,
    t,
  } = useApp();

  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);
  const [isAddingChapter, setIsAddingChapter] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapterToDelete, setChapterToDelete] = useState<Chapter | null>(null);
  const [historyChapterId, setHistoryChapterId] = useState<string | null>(null);
  const [isTallDraftEditor, setIsTallDraftEditor] = useState(false);

  // Temporary local draft state (browser-only until explicit Save Chapter or Finish Chapter)
  const [draftsById, setDraftsById] = useState<Record<string, string>>({});
  const [draftHtmlById, setDraftHtmlById] = useState<Record<string, string>>({});
  const [formattingById, setFormattingById] = useState<Record<string, ChapterFormatting>>({});
  const [migratedFromNotesIds, setMigratedFromNotesIds] = useState<Record<string, boolean>>({});
  const [dirtyChapterIds, setDirtyChapterIds] = useState<Record<string, boolean>>({});
  const [recoveredTempIds, setRecoveredTempIds] = useState<Record<string, boolean>>({});
  const [savingChapterId, setSavingChapterId] = useState<string | null>(null);

  // Proofreading suggestions panel state (on-demand + live inspect when open)
  const [proofPanelChapterId, setProofPanelChapterId] = useState<string | null>(null);
  const [ignoredSuggestionKeys, setIgnoredSuggestionKeys] = useState<Record<string, boolean>>({});

  const richEditorRefs = useRef<Record<string, RichDraftEditorHandle | null>>({});
  const draftsRef = useRef<Record<string, string>>(draftsById);
  draftsRef.current = draftsById;
  const draftHtmlRef = useRef<Record<string, string>>(draftHtmlById);
  draftHtmlRef.current = draftHtmlById;
  const formattingRef = useRef<Record<string, ChapterFormatting>>(formattingById);
  formattingRef.current = formattingById;
  const dirtyRef = useRef<Record<string, boolean>>(dirtyChapterIds);
  dirtyRef.current = dirtyChapterIds;
  const tempSaveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;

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

  const autoCapEnabled = settings.autoCapitalizeEnabled ?? true;
  const proofreadingEnabled = settings.proofreadingEnabled ?? true;
  const proofLangPref: ProofreadLanguagePref = settings.proofreadingLanguage || 'auto';

  const protectedProperNouns = useMemo(() => {
    if (!activeProject) return [] as string[];
    const nouns: string[] = [];
    for (const char of activeProject.characters || []) {
      if (char.name) nouns.push(char.name);
      if (char.nickname) nouns.push(char.nickname);
    }
    for (const entry of activeProject.worldbuilding || []) {
      if (entry.title) nouns.push(entry.title);
    }
    if (settings.authorName) nouns.push(settings.authorName);
    if (settings.penName) nouns.push(settings.penName);
    return nouns;
  }, [activeProject, settings.authorName, settings.penName]);

  const resolveChapterSavedDraft = useCallback(
    (ch: Chapter): { html: string; text: string; fromNotes: boolean } => {
      if (ch.contentHtml && extractPlainTextFromHtml(ch.contentHtml).length > 0) {
        const safeHtml = sanitizeRichHtml(ch.contentHtml);
        return {
          html: safeHtml,
          text:
            ch.content && ch.content.trim()
              ? ch.content
              : extractPlainTextFromHtml(safeHtml),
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
      if (ch.notes && ch.notes.trim().length > 0) {
        return {
          html: plainTextToRichHtml(ch.notes),
          text: ch.notes,
          fromNotes: true,
        };
      }
      return { html: '', text: '', fromNotes: false };
    },
    []
  );

  // Sync non-dirty chapters from D1 AND automatically recover any unsaved local temp drafts
  useEffect(() => {
    if (!activeProject) return;
    const uid = authUser?.uid;
    const tempMap = listTempChapterDraftsForProject(uid, activeProject.id);

    const nextText: Record<string, string> = {};
    const nextHtml: Record<string, string> = {};
    const nextFmt: Record<string, ChapterFormatting> = {};
    const nextMigrated: Record<string, boolean> = {};
    const nextDirty: Record<string, boolean> = {};
    const nextRecovered: Record<string, boolean> = {};

    for (const ch of activeProject.chapters || []) {
      if (dirtyRef.current[ch.id]) {
        continue;
      }

      const saved = resolveChapterSavedDraft(ch);
      const savedFmt = normalizeChapterFormatting(ch.formatting);
      const temp = tempMap[ch.id] || loadTempChapterDraft(uid, activeProject.id, ch.id);

      const tempDiffersFromSaved =
        Boolean(temp) &&
        (temp!.content !== saved.text ||
          temp!.contentHtml !== saved.html ||
          JSON.stringify(normalizeChapterFormatting(temp!.formatting)) !==
            JSON.stringify(savedFmt));

      if (temp && tempDiffersFromSaved) {
        nextText[ch.id] = temp.content;
        nextHtml[ch.id] = temp.contentHtml || plainTextToRichHtml(temp.content);
        nextFmt[ch.id] = normalizeChapterFormatting(temp.formatting || savedFmt);
        nextDirty[ch.id] = true;
        nextRecovered[ch.id] = true;
        if (saved.fromNotes) nextMigrated[ch.id] = true;
      } else {
        if (temp && !tempDiffersFromSaved) {
          clearTempChapterDraft(uid, activeProject.id, ch.id);
        }
        nextText[ch.id] = saved.text;
        nextHtml[ch.id] = saved.html;
        nextFmt[ch.id] = savedFmt;
        if (saved.fromNotes) nextMigrated[ch.id] = true;
      }
    }

    setDraftsById((prev) => ({ ...prev, ...nextText }));
    setDraftHtmlById((prev) => ({ ...prev, ...nextHtml }));
    setFormattingById((prev) => ({ ...prev, ...nextFmt }));
    setMigratedFromNotesIds((prev) => ({ ...prev, ...nextMigrated }));
    if (Object.keys(nextDirty).length > 0) {
      dirtyRef.current = { ...dirtyRef.current, ...nextDirty };
      setDirtyChapterIds((prev) => ({ ...prev, ...nextDirty }));
    }
    if (Object.keys(nextRecovered).length > 0) {
      setRecoveredTempIds((prev) => ({ ...prev, ...nextRecovered }));
    }
  }, [activeProject?.id, activeProject?.chapters, authUser?.uid, resolveChapterSavedDraft]);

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

  // Write temporary active-session draft ONLY to browser storage (never writes D1 per keystroke)
  const flushTempStorageSync = useCallback((chapterId: string) => {
    const timer = tempSaveTimersRef.current[chapterId];
    if (timer) {
      clearTimeout(timer);
      delete tempSaveTimersRef.current[chapterId];
    }
    const proj = activeProjectRef.current;
    if (!proj || !dirtyRef.current[chapterId]) return;

    const existingCh = (proj.chapters || []).find((c) => c.id === chapterId);
    saveTempChapterDraft(authUserRef.current?.uid, {
      projectId: proj.id,
      chapterId,
      content: draftsRef.current[chapterId] ?? '',
      contentHtml: sanitizeRichHtml(draftHtmlRef.current[chapterId] ?? ''),
      formatting: normalizeChapterFormatting(formattingRef.current[chapterId]),
      baseSavedAt: existingCh?.lastSavedAt || existingCh?.lastUpdated,
    });
  }, []);

  const scheduleTempDraftSave = useCallback(
    (chapterId: string) => {
      dirtyRef.current = { ...dirtyRef.current, [chapterId]: true };
      setDirtyChapterIds((prev) => (prev[chapterId] ? prev : { ...prev, [chapterId]: true }));

      if (tempSaveTimersRef.current[chapterId]) {
        clearTimeout(tempSaveTimersRef.current[chapterId]);
      }

      tempSaveTimersRef.current[chapterId] = setTimeout(() => {
        flushTempStorageSync(chapterId);
      }, 220);
    },
    [flushTempStorageSync]
  );

  // Flush temporary browser storage on pagehide / visibilitychange / unmount (never calls D1)
  useEffect(() => {
    const flushAllTemp = () => {
      Object.values(tempSaveTimersRef.current).forEach((timer) => clearTimeout(timer));
      tempSaveTimersRef.current = {};
      const proj = activeProjectRef.current;
      if (!proj) return;
      for (const chId of Object.keys(dirtyRef.current)) {
        if (!dirtyRef.current[chId]) continue;
        const existingCh = (proj.chapters || []).find((c) => c.id === chId);
        saveTempChapterDraft(authUserRef.current?.uid, {
          projectId: proj.id,
          chapterId: chId,
          content: draftsRef.current[chId] ?? '',
          contentHtml: sanitizeRichHtml(draftHtmlRef.current[chId] ?? ''),
          formatting: normalizeChapterFormatting(formattingRef.current[chId]),
          baseSavedAt: existingCh?.lastSavedAt || existingCh?.lastUpdated,
        });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushAllTemp();
      }
    };

    window.addEventListener('pagehide', flushAllTemp);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushAllTemp);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushAllTemp();
    };
  }, []);

  // Explicit D1 save / Finish Chapter workflow
  const commitChapterToD1 = useCallback(
    async (chapterId: string, options?: { finishChapter?: boolean }) => {
      const proj = activeProjectRef.current;
      if (!proj) return;
      const chapter = (proj.chapters || []).find((c) => c.id === chapterId);
      if (!chapter) return;

      const timer = tempSaveTimersRef.current[chapterId];
      if (timer) {
        clearTimeout(timer);
        delete tempSaveTimersRef.current[chapterId];
      }

      const latestContent = draftsRef.current[chapterId] ?? resolveChapterSavedDraft(chapter).text;
      const latestHtml = sanitizeRichHtml(
        draftHtmlRef.current[chapterId] ?? resolveChapterSavedDraft(chapter).html
      );
      const latestFormatting = normalizeChapterFormatting(
        formattingRef.current[chapterId] ?? chapter.formatting
      );
      const savedWordCount = countWords(latestContent);
      const shouldClearMigratedNotes = Boolean(migratedFromNotesIds[chapterId]);
      const isFinishing = Boolean(options?.finishChapter);
      const nextStatus: ChapterStatus = isFinishing
        ? chapter.status === 'Final'
          ? 'Final'
          : 'Draft complete'
        : chapter.status;

      setSavingChapterId(chapterId);
      try {
        await updateChapter(
          proj.id,
          chapterId,
          {
            content: latestContent,
            contentHtml: latestHtml,
            formatting: latestFormatting,
            wordCount: savedWordCount,
            savedWordCount,
            lastSavedAt: new Date().toISOString(),
            ...(isFinishing ? { status: nextStatus } : {}),
            ...(shouldClearMigratedNotes ? { notes: '' } : {}),
          },
          { saveSource: isFinishing ? 'finish-chapter' : 'explicit-save' }
        );

        clearTempChapterDraft(authUserRef.current?.uid, proj.id, chapterId);
        dirtyRef.current = { ...dirtyRef.current, [chapterId]: false };
        setDirtyChapterIds((prev) => ({ ...prev, [chapterId]: false }));
        setRecoveredTempIds((prev) => ({ ...prev, [chapterId]: false }));
        if (shouldClearMigratedNotes) {
          setMigratedFromNotesIds((prev) => ({ ...prev, [chapterId]: false }));
        }

        // Create one clean milestone snapshot ONLY when finishing a chapter
        if (isFinishing && latestContent.trim().length > 0) {
          void createChapterSnapshot(proj.id, chapterId, {
            source: 'manual',
            silent: true,
            label:
              language === 'id'
                ? `Bab ${chapter.chapterNumber} Selesai (${savedWordCount.toLocaleString('id-ID')} kata)`
                : `Completed Chapter ${chapter.chapterNumber} (${savedWordCount.toLocaleString()} words)`,
            overrideChapter: {
              title: chapter.title,
              content: latestContent,
              contentHtml: latestHtml,
              formatting: latestFormatting,
              wordCount: savedWordCount,
            },
          });
        }

        const formattedWords = savedWordCount.toLocaleString(
          language === 'id' ? 'id-ID' : 'en-US'
        );
        showToast(
          isFinishing
            ? `${t('writing.chapterFinishedToast')} (${formattedWords} ${t('common.words')})`
            : `${t('writing.chapterSavedToast')} (${formattedWords} ${t('common.words')})`,
          'success'
        );
      } catch {
        // Re-persist to temp local storage so nothing is ever lost on network error
        flushTempStorageSync(chapterId);
      } finally {
        setSavingChapterId((curr) => (curr === chapterId ? null : curr));
      }
    },
    [
      createChapterSnapshot,
      flushTempStorageSync,
      language,
      migratedFromNotesIds,
      resolveChapterSavedDraft,
      showToast,
      t,
      updateChapter,
    ]
  );

  const handleDiscardUnsavedDraft = useCallback(
    (chapter: Chapter) => {
      if (!activeProject) return;
      const timer = tempSaveTimersRef.current[chapter.id];
      if (timer) {
        clearTimeout(timer);
        delete tempSaveTimersRef.current[chapter.id];
      }
      clearTempChapterDraft(authUser?.uid, activeProject.id, chapter.id);

      const saved = resolveChapterSavedDraft(chapter);
      const savedFmt = normalizeChapterFormatting(chapter.formatting);

      dirtyRef.current = { ...dirtyRef.current, [chapter.id]: false };
      setDirtyChapterIds((prev) => ({ ...prev, [chapter.id]: false }));
      setRecoveredTempIds((prev) => ({ ...prev, [chapter.id]: false }));

      draftsRef.current = { ...draftsRef.current, [chapter.id]: saved.text };
      draftHtmlRef.current = { ...draftHtmlRef.current, [chapter.id]: saved.html };
      formattingRef.current = { ...formattingRef.current, [chapter.id]: savedFmt };
      setDraftsById((prev) => ({ ...prev, [chapter.id]: saved.text }));
      setDraftHtmlById((prev) => ({ ...prev, [chapter.id]: saved.html }));
      setFormattingById((prev) => ({ ...prev, [chapter.id]: savedFmt }));
    },
    [activeProject, authUser?.uid, resolveChapterSavedDraft]
  );

  const handleRichDraftChange = (
    chapter: Chapter,
    next: { html: string; text: string }
  ) => {
    draftsRef.current = { ...draftsRef.current, [chapter.id]: next.text };
    draftHtmlRef.current = { ...draftHtmlRef.current, [chapter.id]: next.html };
    setDraftsById((prev) => ({ ...prev, [chapter.id]: next.text }));
    setDraftHtmlById((prev) => ({ ...prev, [chapter.id]: next.html }));
    scheduleTempDraftSave(chapter.id);
  };

  const handleChapterFormattingChange = (
    chapter: Chapter,
    nextFormatting: ChapterFormatting
  ) => {
    const normalized = normalizeChapterFormatting(nextFormatting);
    formattingRef.current = { ...formattingRef.current, [chapter.id]: normalized };
    setFormattingById((prev) => ({ ...prev, [chapter.id]: normalized }));
    scheduleTempDraftSave(chapter.id);
  };

  // Cmd/Ctrl + S inside an expanded chapter saves that chapter to D1 cleanly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && expandedChapterId) {
        e.preventDefault();
        void commitChapterToD1(expandedChapterId, { finishChapter: false });
        return;
      }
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
  }, [
    addingSceneChapterId,
    editingChapterId,
    isAddingChapter,
    chapterToDelete,
    historyChapterId,
    expandedChapterId,
    commitChapterToD1,
  ]);

  if (!activeProject) return null;

  const chapters = activeProject.chapters || [];

  const getDraftText = (ch: Chapter) => {
    if (draftsById[ch.id] !== undefined) return draftsById[ch.id];
    return resolveChapterSavedDraft(ch).text;
  };

  const getDraftHtml = (ch: Chapter) => {
    if (draftHtmlById[ch.id] !== undefined) return draftHtmlById[ch.id];
    return resolveChapterSavedDraft(ch).html;
  };

  const getChapterFormatting = (ch: Chapter): ChapterFormatting => {
    if (formattingById[ch.id]) return formattingById[ch.id];
    return normalizeChapterFormatting(ch.formatting || DEFAULT_CHAPTER_FORMATTING);
  };

  // Saved chapter word count strictly reflects persisted D1 state
  const getSavedChapterWordCount = (ch: Chapter) => {
    if (typeof ch.savedWordCount === 'number' && Number.isFinite(ch.savedWordCount)) {
      return ch.savedWordCount;
    }
    const saved = resolveChapterSavedDraft(ch);
    if (saved.text.trim().length > 0) {
      return countWords(saved.text);
    }
    return ch.wordCount || 0;
  };

  // Live temporary draft word count strictly reflects active editor buffer
  const getDraftWordCount = (ch: Chapter) => {
    const text = getDraftText(ch);
    if (dirtyChapterIds[ch.id] || text.trim().length > 0) {
      return countWords(text);
    }
    return getSavedChapterWordCount(ch);
  };

  const totalSavedWords = chapters.reduce(
    (sum, ch) => sum + getSavedChapterWordCount(ch),
    0
  );
  const totalUnsavedDraftWordsDelta = chapters.reduce((sum, ch) => {
    if (!dirtyChapterIds[ch.id]) return sum;
    return sum + (getDraftWordCount(ch) - getSavedChapterWordCount(ch));
  }, 0);
  const hasAnyUnsavedDrafts = chapters.some((ch) => dirtyChapterIds[ch.id]);
  const totalChapterTarget = chapters.reduce(
    (sum, ch) => sum + (ch.targetWordCount || 0),
    0
  );
  const totalSavedGoalPct = calculateExactPercentage(
    totalSavedWords,
    totalChapterTarget || activeProject.targetWordCount
  );

  const handleToggleExpandChapter = (chapterId: string) => {
    if (expandedChapterId && expandedChapterId !== chapterId && dirtyRef.current[expandedChapterId]) {
      flushTempStorageSync(expandedChapterId);
    }
    setExpandedChapterId((prev) => (prev === chapterId ? null : chapterId));
  };

  const handleOpenDraftEditor = (chapter: Chapter) => {
    if (expandedChapterId && expandedChapterId !== chapter.id && dirtyRef.current[expandedChapterId]) {
      flushTempStorageSync(expandedChapterId);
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
      savedWordCount: 0,
      completionPercentage: 0,
    });

    setIsAddingChapter(false);
  };

  const handleStartEditChapter = (ch: Chapter) => {
    if (dirtyRef.current[ch.id]) {
      flushTempStorageSync(ch.id);
    }
    setEditingChapterId(ch.id);
    setEditTitle(ch.title);
    setEditSummary(ch.summary || '');
    setEditWords(getSavedChapterWordCount(ch));
    setEditTargetWords(ch.targetWordCount || 0);
    setEditStatus(ch.status);
    setEditNotes(ch.notes || '');
  };

  const handleSaveEditChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChapterId) return;

    const targetChapter = chapters.find((c) => c.id === editingChapterId);
    const hasSavedProse =
      targetChapter && resolveChapterSavedDraft(targetChapter).text.trim().length > 0;

    await updateChapter(
      activeProject.id,
      editingChapterId,
      {
        title: editTitle.trim(),
        summary: editSummary.trim(),
        ...(hasSavedProse ? {} : { wordCount: Number(editWords) || 0 }),
        targetWordCount: Number(editTargetWords) || 0,
        status: editStatus,
        notes: editNotes.trim(),
      },
      { saveSource: 'meta' }
    );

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
    const hasSavedProse = resolveChapterSavedDraft(chapter).text.trim().length > 0;

    await updateChapter(
      activeProject.id,
      chapter.id,
      {
        scenes: updatedScenes,
        ...(hasSavedProse
          ? {}
          : { wordCount: (chapter.wordCount || 0) + newScene.wordCount }),
      },
      { saveSource: 'meta' }
    );

    setAddingSceneChapterId(null);
    setSceneTitle('');
    setSceneSummary('');
    setSceneWords(0);
  };

  const handleAddWordToDictionary = (word: string) => {
    const clean = word.trim().toLowerCase();
    if (!clean) return;
    const current = settings.proofreadingIgnoredWords || [];
    if (current.some((w) => w.toLowerCase() === clean)) return;
    void updateSettings({
      proofreadingIgnoredWords: [...current, word.trim()],
    });
  };

  return (
    <div className="space-y-6 w-full">
      {/* Chapter Tracker Header & Saved Manuscript Summary */}
      <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {t('writing.title')}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">{t('writing.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                {t('writing.totalSavedWordsLabel')} ({t('writing.combinedProgress')})
              </span>
              <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                <span
                  data-testid="total-saved-manuscript-words"
                  className="text-neutral-800 dark:text-neutral-200 font-semibold"
                >
                  {totalSavedWords.toLocaleString()} /{' '}
                  {(totalChapterTarget || activeProject.targetWordCount).toLocaleString()}{' '}
                  {t('dash.words')}
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {formatPercentage(totalSavedGoalPct)}
                </span>
                {hasAnyUnsavedDrafts && (
                  <span className="font-sans text-[11px] px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                    {totalUnsavedDraftWordsDelta >= 0 ? '+' : ''}
                    {totalUnsavedDraftWordsDelta.toLocaleString()}{' '}
                    {language === 'id' ? 'draf belum disimpan' : 'unsaved draft w'}
                  </span>
                )}
              </div>
            </div>
            <ProgressBar percentage={totalSavedGoalPct} heightClass="h-2" />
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
                className="w-full px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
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
                className="w-full px-3 py-1.5 text-base sm:text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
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
              className="w-full px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden resize-none"
            />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mr-2">
                {t('proj.status')}
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ChapterStatus)}
                className="px-2 py-1 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-800 dark:text-neutral-200"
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
          const draftText = getDraftText(chapter);
          const draftHtml = getDraftHtml(chapter);
          const chapterFormatting = getChapterFormatting(chapter);
          const draftWords = getDraftWordCount(chapter);
          const savedWords = getSavedChapterWordCount(chapter);
          const savedPct = calculateExactPercentage(savedWords, chapter.targetWordCount);
          const draftPct = calculateExactPercentage(draftWords, chapter.targetWordCount);
          const charCount = draftText.length;
          const paragraphCount = countParagraphsFromHtml(draftHtml, draftText);
          const isChapterDirty = Boolean(dirtyChapterIds[chapter.id]);
          const isRecoveredDraft = Boolean(recoveredTempIds[chapter.id]);
          const isChapterSaving = savingChapterId === chapter.id;
          const hasSavedProse = resolveChapterSavedDraft(chapter).text.trim().length > 0;
          const linkedPlotBeats = (activeProject.plotPoints || [])
            .filter((bp) => bp.linkedChapterId === chapter.id)
            .sort((a, b) => a.order - b.order);

          const effectiveProofLang = resolveProofreadingLanguage(
            draftText,
            proofLangPref,
            language === 'id' ? 'id' : 'en'
          );

          const isProofPanelOpen = proofPanelChapterId === chapter.id;
          const allSuggestions: ProofreadSuggestion[] =
            isExpanded && proofreadingEnabled
              ? analyzeTextProofreading(draftText, {
                  language: proofLangPref,
                  uiLanguage: language === 'id' ? 'id' : 'en',
                  ignoredWords: settings.proofreadingIgnoredWords || [],
                  protectedProperNouns,
                })
              : [];

          const visibleSuggestions = allSuggestions.filter(
            (s) => !ignoredSuggestionKeys[`${chapter.id}:${s.id}:${s.original}`]
          );

          return (
            <div
              key={chapter.id}
              data-testid={`chapter-card-${chapter.id}`}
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
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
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
                      {isChapterDirty && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                          {t('writing.unsavedDraftBadge')}
                        </span>
                      )}
                      {linkedPlotBeats.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200/80 dark:border-neutral-700/60">
                          <GitBranch className="w-3 h-3" />
                          <span>
                            {linkedPlotBeats.length} {t('plot.totalBeats')}
                          </span>
                        </span>
                      )}
                    </div>
                    {chapter.summary && (
                      <p className="text-xs text-neutral-500 line-clamp-1">{chapter.summary}</p>
                    )}
                  </div>
                </div>

                {/* Right side saved metrics + actions */}
                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pl-7 lg:pl-0 shrink-0">
                  <div className="min-w-[175px] sm:min-w-[210px]">
                    <div className="flex items-center justify-between gap-3 text-xs font-mono tabular-nums">
                      <span
                        data-testid={`chapter-saved-words-${chapter.id}`}
                        className="font-semibold text-neutral-800 dark:text-neutral-200"
                      >
                        {savedWords.toLocaleString()} / {chapter.targetWordCount.toLocaleString()}{' '}
                        {t('common.wordsShort')}
                      </span>
                      <span
                        className={`font-semibold ${
                          savedPct >= 100
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatPercentage(savedPct)}
                      </span>
                    </div>
                    <div className="mt-1">
                      <ProgressBar percentage={savedPct} heightClass="h-1.5" />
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
                      <span>
                        {isExpanded && !isEditing ? t('writing.hideDraft') : t('writing.writeDraft')}
                      </span>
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

              {/* Editing Chapter Metadata Form Inline */}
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
                        className="w-full px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('common.status')}
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ChapterStatus)}
                        className="w-full px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      >
                        <option value="Planned">{translateStatus(language, 'Planned')}</option>
                        <option value="Outlined">{translateStatus(language, 'Outlined')}</option>
                        <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
                        <option value="Draft complete">
                          {translateStatus(language, 'Draft complete')}
                        </option>
                        <option value="Revising">{translateStatus(language, 'Revising')}</option>
                        <option value="Final">{translateStatus(language, 'Final')}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('writing.savedChapterWordsLabel')} {hasSavedProse && t('writing.autoCountedHint')}
                      </label>
                      {hasSavedProse ? (
                        <div className="w-full px-3 py-1.5 text-xs font-mono bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-300">
                          {savedWords.toLocaleString()} {t('common.words')}
                        </div>
                      ) : (
                        <NumericInput
                          value={editWords}
                          onValueChange={setEditWords}
                          placeholder="1200"
                          className="w-full px-3 py-1.5 text-base sm:text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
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
                        className="w-full px-3 py-1.5 text-base sm:text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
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
                      className="w-full px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md resize-none"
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
                      className="w-full px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md resize-none"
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

              {/* Expanded Chapter Workspace */}
              {isExpanded && !isEditing && (
                <div className="p-4 sm:p-6 border-t border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/40 dark:bg-neutral-800/20 space-y-6 w-full">
                  {/* Recovered Temporary Session Draft Banner */}
                  {isRecoveredDraft && (
                    <div
                      data-testid={`draft-recovery-banner-${chapter.id}`}
                      className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        <div className="space-y-0.5">
                          <div className="font-semibold text-amber-950 dark:text-amber-100">
                            {t('writing.recoverTitle')} ({draftWords.toLocaleString()} {t('common.words')})
                          </div>
                          <p className="text-amber-800 dark:text-amber-300">
                            {t('writing.recoverDesc')}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRecoveredTempIds((prev) => ({ ...prev, [chapter.id]: false }))
                          }
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-900 text-white dark:bg-amber-200 dark:text-amber-950 hover:opacity-90"
                        >
                          {t('writing.recoverKeep')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDiscardUnsavedDraft(chapter)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 border border-amber-300/80 dark:border-amber-800 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          {t('writing.recoverDiscard')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ULTRA-WIDE CHAPTER DRAFT WRITING ROW */}
                  <div className="w-full rounded-xl border border-neutral-200/90 dark:border-neutral-700/80 bg-white dark:bg-neutral-950/80 shadow-xs overflow-hidden">
                    {/* Chapter Draft Header & Action Bar */}
                    <div className="px-4 sm:px-6 py-3 bg-neutral-50/90 dark:bg-neutral-900/90 border-b border-neutral-200/80 dark:border-neutral-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                            <PenTool className="w-3.5 h-3.5 text-amber-600" />
                            <span>
                              {t('writing.chapterDraft')} {chapter.chapterNumber} ·{' '}
                              {t('writing.draftLabel')}
                            </span>
                          </span>

                          <select
                            value={chapter.status}
                            onChange={(e) =>
                              void updateChapter(
                                activeProject.id,
                                chapter.id,
                                { status: e.target.value as ChapterStatus },
                                { saveSource: 'meta' }
                              )
                            }
                            aria-label="Chapter status"
                            className="px-2 py-1 text-[11px] font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
                          >
                            <option value="Planned">{translateStatus(language, 'Planned')}</option>
                            <option value="Outlined">{translateStatus(language, 'Outlined')}</option>
                            <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
                            <option value="Draft complete">
                              {translateStatus(language, 'Draft complete')}
                            </option>
                            <option value="Revising">{translateStatus(language, 'Revising')}</option>
                            <option value="Final">{translateStatus(language, 'Final')}</option>
                          </select>

                          {isChapterSaving || saveStatus === 'saving' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>{t('status.saving')}</span>
                            </span>
                          ) : isChapterDirty ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              <span>{t('writing.unsavedDraftBadge')}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <Check className="w-3 h-3" />
                              <span>{t('status.saved')}</span>
                            </span>
                          )}
                        </div>

                        {/* Clear Word-Count Separation + Editor & Chapter Actions */}
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                          <span
                            data-testid={`editor-draft-words-${chapter.id}`}
                            className="px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-semibold"
                          >
                            {t('writing.draftWordLabel')}: {draftWords.toLocaleString()} {t('common.wordsShort')}
                          </span>
                          <span
                            data-testid={`editor-saved-words-${chapter.id}`}
                            className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold border border-emerald-200/70 dark:border-emerald-900/50"
                          >
                            {t('writing.savedChapterWordsLabel')}: {savedWords.toLocaleString()} /{' '}
                            {chapter.targetWordCount.toLocaleString()} ({formatPercentage(savedPct)})
                          </span>
                          <span className="hidden xl:inline text-[11px] text-neutral-400">
                            {charCount.toLocaleString()} {t('writing.chars')} · {paragraphCount}{' '}
                            {paragraphCount === 1 ? t('writing.para') : t('writing.paras')}
                          </span>
                        </div>
                      </div>

                      {/* Second Row: Writing Assistance + Chapter Save / Finish Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void updateSettings({ autoCapitalizeEnabled: !autoCapEnabled })
                            }
                            aria-pressed={autoCapEnabled}
                            title={t('editor.autoCapDesc')}
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                              autoCapEnabled
                                ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                                : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                            }`}
                          >
                            <Type className="w-3 h-3" />
                            <span>{t('editor.autoCap')}</span>
                          </button>

                          <select
                            value={proofLangPref}
                            onChange={(e) =>
                              void updateSettings({
                                proofreadingLanguage: e.target.value as ProofreadLanguagePref,
                              })
                            }
                            aria-label={t('settings.proofLangLabel')}
                            className="h-6.5 px-2 text-[11px] font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200"
                          >
                            <option value="auto">
                              {t('editor.proofreading')}: {t('editor.proofLangAuto')} (
                              {effectiveProofLang.toUpperCase()})
                            </option>
                            <option value="id">
                              {t('editor.proofreading')}: {t('editor.proofLangId')}
                            </option>
                            <option value="en">
                              {t('editor.proofreading')}: {t('editor.proofLangEn')}
                            </option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              setProofPanelChapterId((curr) =>
                                curr === chapter.id ? null : chapter.id
                              )
                            }
                            disabled={!proofreadingEnabled}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors disabled:opacity-45 ${
                              isProofPanelOpen
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                                : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                            }`}
                          >
                            <SpellCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>{t('editor.checkWriting')}</span>
                            {proofreadingEnabled && (
                              <span className="font-mono px-1 rounded bg-neutral-100 dark:bg-neutral-700 text-[10px]">
                                {visibleSuggestions.length}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setHistoryChapterId(chapter.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 dark:hover:bg-amber-950/40 dark:hover:text-amber-300 dark:hover:border-amber-800 rounded-md transition-colors"
                            title={t('history.title')}
                          >
                            <History className="w-3 h-3" />
                            <span className="hidden sm:inline">{t('history.button')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsTallDraftEditor((v) => !v)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-md transition-colors"
                            title={
                              isTallDraftEditor
                                ? t('writing.standardHeight')
                                : t('writing.expandHeight')
                            }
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
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {isChapterDirty && (
                            <button
                              type="button"
                              onClick={() => handleDiscardUnsavedDraft(chapter)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 rounded-md transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{t('writing.discardDraft')}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid={`save-chapter-btn-${chapter.id}`}
                            onClick={() =>
                              void commitChapterToD1(chapter.id, { finishChapter: false })
                            }
                            disabled={isChapterSaving}
                            className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800 disabled:opacity-45 transition-colors"
                          >
                            <Save className="w-3 h-3" />
                            <span>{t('writing.saveChapterAction')}</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`finish-chapter-btn-${chapter.id}`}
                            onClick={() =>
                              void commitChapterToD1(chapter.id, { finishChapter: true })
                            }
                            disabled={isChapterSaving}
                            className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-neutral-950 rounded-md disabled:opacity-45 transition-colors"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t('writing.finishChapter')}</span>
                          </button>
                        </div>
                      </div>

                      {/* Full-width Chapter Progress Bar (Draft % shown subtly if unsaved, Saved % anchored) */}
                      <ProgressBar
                        percentage={isChapterDirty ? draftPct : savedPct}
                        heightClass="h-1.5"
                      />
                      {isChapterDirty && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300/90">
                          {t('writing.unsavedDiffHint')}
                        </p>
                      )}
                    </div>

                    {/* Non-Destructive Bilingual Proofreading Drawer */}
                    {isProofPanelOpen && proofreadingEnabled && (
                      <div
                        data-testid={`proofread-panel-${chapter.id}`}
                        className="px-4 sm:px-6 py-3 bg-amber-50/50 dark:bg-amber-950/20 border-b border-amber-200/70 dark:border-amber-900/50 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                            <SpellCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            <span>
                              {t('proof.title')} ({effectiveProofLang.toUpperCase()} ·{' '}
                              {visibleSuggestions.length})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setProofPanelChapterId(null)}
                            className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 rounded"
                            aria-label={t('common.close')}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {visibleSuggestions.length === 0 ? (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400 py-1">
                            {t('proof.empty')}
                          </p>
                        ) : (
                          <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                            {visibleSuggestions.slice(0, 25).map((s) => {
                              const singleWordToken =
                                /^[A-Za-zÀ-ÖØ-öø-ÿ'-]{2,}$/.test(s.original.trim())
                                  ? s.original.trim()
                                  : null;
                              return (
                                <div
                                  key={s.id}
                                  className="p-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
                                        {s.category}
                                      </span>
                                      <span className="font-mono text-rose-700 dark:text-rose-400 line-through">
                                        {s.original}
                                      </span>
                                      {s.canApply && (
                                        <>
                                          <span className="text-neutral-400">→</span>
                                          <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                                            {s.suggestion}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                                      {language === 'id' ? s.reasonId : s.reasonEn}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    {s.canApply ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const applied = richEditorRefs.current[
                                            chapter.id
                                          ]?.applySuggestionReplacement({
                                            start: s.start,
                                            end: s.end,
                                            expectedOriginal: s.original,
                                            replacement: s.suggestion,
                                          });
                                          if (!applied) {
                                            setIgnoredSuggestionKeys((prev) => ({
                                              ...prev,
                                              [`${chapter.id}:${s.id}:${s.original}`]: true,
                                            }));
                                          }
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded hover:opacity-90"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>{t('proof.accept')}</span>
                                      </button>
                                    ) : (
                                      <span className="text-[10px] text-neutral-400 px-1.5">
                                        {t('proof.reviewOnly')}
                                      </span>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setIgnoredSuggestionKeys((prev) => ({
                                          ...prev,
                                          [`${chapter.id}:${s.id}:${s.original}`]: true,
                                        }))
                                      }
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded"
                                    >
                                      <EyeOff className="w-3 h-3" />
                                      <span>{t('proof.ignore')}</span>
                                    </button>

                                    {singleWordToken && s.category !== 'punctuation' && (
                                      <button
                                        type="button"
                                        onClick={() => handleAddWordToDictionary(singleWordToken)}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 hover:bg-amber-100 rounded"
                                      >
                                        <BookPlus className="w-3 h-3" />
                                        <span>{t('proof.addDict')}</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Ultra-Wide Rich Writing Editor */}
                    <RichDraftEditor
                      ref={(instance) => {
                        richEditorRefs.current[chapter.id] = instance;
                      }}
                      chapterId={chapter.id}
                      initialHtml={draftHtml}
                      formatting={chapterFormatting}
                      autoCapitalizeEnabled={autoCapEnabled}
                      proofreadingEnabled={proofreadingEnabled}
                      effectiveProofLang={effectiveProofLang}
                      languagePref={proofLangPref}
                      uiLanguage={language === 'id' ? 'id' : 'en'}
                      placeholder={
                        language === 'id'
                          ? `Mulai menulis Bab ${chapter.chapterNumber}: ${chapter.title}...\n\nTulisan Anda disimpan sementara di browser saat mengetik. Tekan Simpan Bab atau Selesaikan Bab untuk menyimpannya permanen ke Cloudflare D1.`
                          : `Begin writing Chapter ${chapter.chapterNumber}: ${chapter.title}...\n\nActive edits are buffered locally as a temporary draft. Click Save Chapter or Finish Chapter when ready to save to Cloudflare D1.`
                      }
                      ariaLabel={`${t('export.chapter')} ${chapter.chapterNumber}`}
                      isTall={isTallDraftEditor}
                      onContentChange={(next) => handleRichDraftChange(chapter, next)}
                      onFormattingChange={(nextFmt) =>
                        handleChapterFormattingChange(chapter, nextFmt)
                      }
                      onBlur={() => flushTempStorageSync(chapter.id)}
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

                  {/* Scenes List */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>
                          {t('writing.scenes')} ({chapter.scenes?.length || 0})
                        </span>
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
                            <span>
                              {scene.wordCount.toLocaleString()} {t('common.wordsShort')}
                            </span>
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
                          className="sm:col-span-2 px-2.5 py-1 text-base sm:text-xs border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-800"
                        />
                        <NumericInput
                          placeholder={t('writing.sceneWordsPlaceholder')}
                          value={sceneWords}
                          onValueChange={setSceneWords}
                          className="px-2.5 py-1 text-base sm:text-xs font-mono border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-800"
                        />
                      </div>
                      <textarea
                        rows={1}
                        placeholder={t('writing.sceneSummaryPlaceholder')}
                        value={sceneSummary}
                        onChange={(e) => setSceneSummary(e.target.value)}
                        className="w-full px-2.5 py-1 text-base sm:text-xs border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-800 resize-none"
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
                        if (dirtyRef.current[chapter.id]) {
                          flushTempStorageSync(chapter.id);
                        }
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
      {historyChapterId &&
        (() => {
          const targetHistoryChapter = chapters.find((c) => c.id === historyChapterId);
          if (!targetHistoryChapter) return null;
          return (
            <ChapterVersionHistoryModal
              projectId={activeProject.id}
              chapter={targetHistoryChapter}
              liveContent={getDraftText(targetHistoryChapter)}
              liveHtml={getDraftHtml(targetHistoryChapter)}
              liveFormatting={getChapterFormatting(targetHistoryChapter)}
              onRestored={(restored) => {
                const chId = targetHistoryChapter.id;
                const pendingTimer = tempSaveTimersRef.current[chId];
                if (pendingTimer) {
                  clearTimeout(pendingTimer);
                  delete tempSaveTimersRef.current[chId];
                }
                clearTempChapterDraft(authUser?.uid, activeProject.id, chId);

                dirtyRef.current = { ...dirtyRef.current, [chId]: false };
                setDirtyChapterIds((prev) => ({ ...prev, [chId]: false }));
                setRecoveredTempIds((prev) => ({ ...prev, [chId]: false }));

                draftsRef.current = { ...draftsRef.current, [chId]: restored.content };
                draftHtmlRef.current = {
                  ...draftHtmlRef.current,
                  [chId]: restored.contentHtml,
                };
                formattingRef.current = {
                  ...formattingRef.current,
                  [chId]: restored.formatting,
                };
                setDraftsById((prev) => ({ ...prev, [chId]: restored.content }));
                setDraftHtmlById((prev) => ({ ...prev, [chId]: restored.contentHtml }));
                setFormattingById((prev) => ({ ...prev, [chId]: restored.formatting }));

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
            clearTempChapterDraft(authUser?.uid, activeProject.id, chapterToDelete.id);
            deleteChapter(activeProject.id, chapterToDelete.id);
            setChapterToDelete(null);
          }
        }}
        onCancel={() => setChapterToDelete(null)}
      />
    </div>
  );
};
