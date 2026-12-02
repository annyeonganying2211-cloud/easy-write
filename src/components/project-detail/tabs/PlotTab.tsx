import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useApp } from '../../../context/AppContext';
import { PlotAct, PlotPoint, PlotStatus } from '../../../types';
import { ProgressBar } from '../../common/ProgressBar';
import { ConfirmModal } from '../../common/ConfirmModal';
import { PlotFlowGraph } from './PlotFlowGraph';
import {
  calculateExactPercentage,
  countWords,
  formatPercentage,
} from '../../../utils/completeness';
import { translatePlotAct, translatePlotStatus } from '../../../utils/i18n';
import {
  GitBranch,
  Plus,
  Edit2,
  Trash2,
  Link2,
  Unlink,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  BookOpen,
  FilePlus2,
  Save,
  Check,
  Loader2,
  X,
  AlertCircle,
  Compass,
  Network,
  List,
} from 'lucide-react';

const PLOT_ACTS: PlotAct[] = [
  'Act I — Setup',
  'Act II — Confrontation',
  'Midpoint',
  'Act III — Climax',
  'Resolution',
  'Subplot',
];

const PLOT_STATUSES: PlotStatus[] = ['Idea', 'Planned', 'Linked', 'Drafted', 'Complete'];

const ACT_BADGE_STYLES: Record<PlotAct, string> = {
  'Act I — Setup': 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60',
  'Act II — Confrontation': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  'Midpoint': 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60',
  'Act III — Climax': 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
  'Resolution': 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  'Subplot': 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700',
};

const STATUS_BADGE_STYLES: Record<PlotStatus, string> = {
  Idea: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
  Planned: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  Linked: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  Drafted: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
  Complete: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
};

export const PlotTab: React.FC = () => {
  const {
    activeProject,
    updateProject,
    addPlotPoint,
    updatePlotPoint,
    deletePlotPoint,
    reorderPlotPoint,
    createChapterFromPlotPoint,
    setActiveProjectTab,
    setSelectedChapterId,
    saveStatus,
    language,
    t,
  } = useApp();

  // Master plot outline auto-save state
  const [plotDraft, setPlotDraft] = useState(activeProject?.plotOutline || '');
  const [isPlotDirty, setIsPlotDirty] = useState(false);
  const [isPlotSaving, setIsPlotSaving] = useState(false);

  const plotDraftRef = useRef(plotDraft);
  plotDraftRef.current = plotDraft;
  const isPlotDirtyRef = useRef(isPlotDirty);
  isPlotDirtyRef.current = isPlotDirty;
  const plotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;
  const updateProjectRef = useRef(updateProject);
  updateProjectRef.current = updateProject;

  // View mode & Filters
  const [viewMode, setViewMode] = useState<'flow' | 'list'>('flow');
  const [selectedAct, setSelectedAct] = useState<string>('all');
  const [linkFilter, setLinkFilter] = useState<'all' | 'linked' | 'unlinked'>('all');

  // Add / Edit / Delete state
  const [isAddingBeat, setIsAddingBeat] = useState(false);
  const [editingBeatId, setEditingBeatId] = useState<string | null>(null);
  const [beatToDelete, setBeatToDelete] = useState<PlotPoint | null>(null);

  // Add beat form fields
  const [newTitle, setNewTitle] = useState('');
  const [newAct, setNewAct] = useState<PlotAct>('Act I — Setup');
  const [newStatus, setNewStatus] = useState<PlotStatus>('Planned');
  const [newLinkedChapterId, setNewLinkedChapterId] = useState<string>('');
  const [newSummary, setNewSummary] = useState('');
  const [newConflict, setNewConflict] = useState('');
  const [newOutcome, setNewOutcome] = useState('');

  // Edit beat form fields
  const [editTitle, setEditTitle] = useState('');
  const [editAct, setEditAct] = useState<PlotAct>('Act I — Setup');
  const [editStatus, setEditStatus] = useState<PlotStatus>('Planned');
  const [editLinkedChapterId, setEditLinkedChapterId] = useState<string>('');
  const [editSummary, setEditSummary] = useState('');
  const [editConflict, setEditConflict] = useState('');
  const [editOutcome, setEditOutcome] = useState('');

  // Sync master plot outline when switching projects or receiving remote updates
  useEffect(() => {
    if (!activeProject) return;
    if (!isPlotDirtyRef.current) {
      setPlotDraft(activeProject.plotOutline || '');
    }
  }, [activeProject?.id, activeProject?.plotOutline]);

  const flushPlotOutline = useCallback(async () => {
    if (plotTimerRef.current) {
      clearTimeout(plotTimerRef.current);
      plotTimerRef.current = null;
    }
    if (!isPlotDirtyRef.current || !activeProjectRef.current) return;

    const latestOutline = plotDraftRef.current;
    isPlotDirtyRef.current = false;
    setIsPlotDirty(false);
    setIsPlotSaving(true);

    try {
      await updateProjectRef.current({
        ...activeProjectRef.current,
        plotOutline: latestOutline,
      });
    } catch {
      isPlotDirtyRef.current = true;
      setIsPlotDirty(true);
    } finally {
      setIsPlotSaving(false);
    }
  }, []);

  const handlePlotOutlineChange = (val: string) => {
    setPlotDraft(val);
    isPlotDirtyRef.current = true;
    setIsPlotDirty(true);

    if (plotTimerRef.current) {
      clearTimeout(plotTimerRef.current);
    }
    plotTimerRef.current = setTimeout(() => {
      flushPlotOutline();
    }, 2000);
  };

  // Flush dirty master plot on unmount
  useEffect(() => {
    return () => {
      if (plotTimerRef.current) {
        clearTimeout(plotTimerRef.current);
        plotTimerRef.current = null;
      }
      if (isPlotDirtyRef.current && activeProjectRef.current) {
        isPlotDirtyRef.current = false;
        updateProjectRef
          .current({
            ...activeProjectRef.current,
            plotOutline: plotDraftRef.current,
          })
          .catch(() => {});
      }
    };
  }, []);

  // Escape key closes active drawers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || beatToDelete) return;
      if (editingBeatId) setEditingBeatId(null);
      else if (isAddingBeat) setIsAddingBeat(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingBeatId, isAddingBeat, beatToDelete]);

  const chapters = useMemo(
    () =>
      [...(activeProject?.chapters || [])].sort(
        (a, b) => a.chapterNumber - b.chapterNumber
      ),
    [activeProject?.chapters]
  );

  const chapterMap = useMemo(() => {
    const map = new Map<string, (typeof chapters)[number]>();
    chapters.forEach((ch) => map.set(ch.id, ch));
    return map;
  }, [chapters]);

  const sortedPlotPoints = useMemo(
    () => [...(activeProject?.plotPoints || [])].sort((a, b) => a.order - b.order),
    [activeProject?.plotPoints]
  );

  const filteredPlotPoints = useMemo(() => {
    return sortedPlotPoints.filter((bp) => {
      if (selectedAct !== 'all' && bp.act !== selectedAct) return false;
      const isLinked = Boolean(bp.linkedChapterId && chapterMap.has(bp.linkedChapterId));
      if (linkFilter === 'linked' && !isLinked) return false;
      if (linkFilter === 'unlinked' && isLinked) return false;
      return true;
    });
  }, [sortedPlotPoints, selectedAct, linkFilter, chapterMap]);

  if (!activeProject) return null;

  const linkedCount = sortedPlotPoints.filter(
    (bp) => bp.linkedChapterId && chapterMap.has(bp.linkedChapterId)
  ).length;
  const unlinkedCount = sortedPlotPoints.length - linkedCount;
  const linkedPct = calculateExactPercentage(linkedCount, sortedPlotPoints.length, {
    capAt100: true,
  });
  const masterPlotWords = countWords(plotDraft);

  const handleOpenAddBeat = () => {
    setNewTitle('');
    setNewAct('Act I — Setup');
    setNewStatus('Planned');
    setNewLinkedChapterId('');
    setNewSummary('');
    setNewConflict('');
    setNewOutcome('');
    setEditingBeatId(null);
    setIsAddingBeat(true);
  };

  const handleSaveNewBeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    await addPlotPoint(activeProject.id, {
      title: newTitle.trim(),
      act: newAct,
      status: newLinkedChapterId && newStatus === 'Planned' ? 'Linked' : newStatus,
      linkedChapterId: newLinkedChapterId || undefined,
      summary: newSummary.trim(),
      conflict: newConflict.trim(),
      outcome: newOutcome.trim(),
    });
    setIsAddingBeat(false);
  };

  const handleStartEditBeat = (beat: PlotPoint) => {
    setIsAddingBeat(false);
    setEditingBeatId(beat.id);
    setEditTitle(beat.title);
    setEditAct(beat.act);
    setEditStatus(beat.status);
    setEditLinkedChapterId(beat.linkedChapterId || '');
    setEditSummary(beat.summary || '');
    setEditConflict(beat.conflict || '');
    setEditOutcome(beat.outcome || '');
  };

  const handleSaveEditBeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBeatId || !editTitle.trim()) return;

    await updatePlotPoint(activeProject.id, editingBeatId, {
      title: editTitle.trim(),
      act: editAct,
      status: editStatus,
      linkedChapterId: editLinkedChapterId || undefined,
      summary: editSummary.trim(),
      conflict: editConflict.trim(),
      outcome: editOutcome.trim(),
    });
    setEditingBeatId(null);
  };

  const handleJumpToChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    setActiveProjectTab('writing');
  };

  const handleCreateAndLinkChapter = async (beatId: string) => {
    await createChapterFromPlotPoint(activeProject.id, beatId);
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: MASTER STORY PLOT EDITOR */}
      <section className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {t('plot.masterPlotTitle')}
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                {t('plot.masterPlotDesc')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-center">
            <span className="text-xs font-mono tabular-nums text-neutral-500">
              {masterPlotWords.toLocaleString()} {t('dash.words')}
            </span>

            {isPlotSaving || saveStatus === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{t('status.saving')}</span>
              </span>
            ) : isPlotDirty ? (
              <span className="text-[11px] font-medium text-neutral-400">
                {t('writing.autoSaving')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="w-3 h-3" />
                <span>{t('status.saved')}</span>
              </span>
            )}

            <button
              type="button"
              onClick={flushPlotOutline}
              disabled={!isPlotDirty}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 disabled:opacity-40 transition-colors"
            >
              <Save className="w-3 h-3" />
              <span>{t('writing.save')}</span>
            </button>
          </div>
        </div>

        <div className="p-5">
          <textarea
            value={plotDraft}
            onChange={(e) => handlePlotOutlineChange(e.target.value)}
            onBlur={flushPlotOutline}
            rows={7}
            placeholder={t('plot.masterPlotPlaceholder')}
            aria-label={t('plot.masterPlotTitle')}
            className="w-full px-4 py-3 text-sm leading-relaxed font-editorial bg-neutral-50/60 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden focus:border-amber-500 resize-y"
          />
        </div>
      </section>

      {/* SECTION 2: PLOT BREAKDOWN HEADER & LINKING METRICS */}
      <section className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-amber-600" />
              <span>{t('plot.breakdownTitle')}</span>
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {t('plot.breakdownSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {/* Flow Diagram / List View Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Plot breakdown view mode"
              className="inline-flex items-center p-0.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/70"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'flow'}
                onClick={() => setViewMode('flow')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'flow'
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <Network className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>{t('plot.viewFlow')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{t('plot.viewList')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleOpenAddBeat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('plot.addBeat')}</span>
            </button>
          </div>
        </div>

        {sortedPlotPoints.length > 0 && (
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/60 dark:border-neutral-700/50">
                <span className="text-neutral-500 block">{t('plot.totalBeats')}</span>
                <span className="text-lg font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                  {sortedPlotPoints.length}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
                <span className="text-emerald-700 dark:text-emerald-400 block">{t('plot.linkedBeats')}</span>
                <span className="text-lg font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                  {linkedCount}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40">
                <span className="text-amber-700 dark:text-amber-400 block">{t('plot.unlinkedBeats')}</span>
                <span className="text-lg font-mono font-semibold text-amber-800 dark:text-amber-300">
                  {unlinkedCount}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-neutral-500">
                <span>{t('plot.linkedBeats')}</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {linkedCount} / {sortedPlotPoints.length} ({formatPercentage(linkedPct)})
                </span>
              </div>
              <ProgressBar percentage={linkedPct} heightClass="h-1.5" />
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedAct('all')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                    selectedAct === 'all'
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                      : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {t('plot.allActs')}
                </button>
                {PLOT_ACTS.map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setSelectedAct(act)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                      selectedAct === act
                        ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                        : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    {translatePlotAct(language, act)}
                  </button>
                ))}
              </div>

              <select
                value={linkFilter}
                onChange={(e) => setLinkFilter(e.target.value as 'all' | 'linked' | 'unlinked')}
                className="px-2.5 py-1 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
              >
                <option value="all">{t('plot.filterAll')}</option>
                <option value="linked">{t('plot.filterLinked')}</option>
                <option value="unlinked">{t('plot.filterUnlinked')}</option>
              </select>
            </div>
          </div>
        )}
      </section>

      {/* ADD PLOT BEAT FORM DRAWER */}
      {isAddingBeat && (
        <form
          onSubmit={handleSaveNewBeat}
          className="p-5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 space-y-4 animate-in fade-in"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('plot.newBeatTitle')}
            </h4>
            <button
              type="button"
              onClick={() => setIsAddingBeat(false)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-md transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('nav.close')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('plot.beatTitle')}
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t('plot.beatTitlePlaceholder')}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('plot.actLabel')}
              </label>
              <select
                value={newAct}
                onChange={(e) => setNewAct(e.target.value as PlotAct)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
              >
                {PLOT_ACTS.map((act) => (
                  <option key={act} value={act}>
                    {translatePlotAct(language, act)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('plot.linkChapterLabel')}
              </label>
              <select
                value={newLinkedChapterId}
                onChange={(e) => setNewLinkedChapterId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
              >
                <option value="">{t('plot.unlinkedOption')}</option>
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {t('common.chapterShort')} {ch.chapterNumber}: {ch.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('plot.summaryLabel')}
            </label>
            <textarea
              rows={2}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder={t('plot.summaryPlaceholder')}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('plot.conflictLabel')}
              </label>
              <input
                type="text"
                value={newConflict}
                onChange={(e) => setNewConflict(e.target.value)}
                placeholder={t('plot.conflictPlaceholder')}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('plot.outcomeLabel')}
              </label>
              <input
                type="text"
                value={newOutcome}
                onChange={(e) => setNewOutcome(e.target.value)}
                placeholder={t('plot.outcomePlaceholder')}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                {t('plot.statusLabel')}:
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as PlotStatus)}
                className="px-2.5 py-1 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
              >
                {PLOT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {translatePlotStatus(language, st)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsAddingBeat(false)}
                className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md"
              >
                {t('writing.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800"
              >
                {t('plot.saveBeat')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* EDIT PLOT BEAT DRAWER WHEN IN FLOW DIAGRAM VIEW */}
      {viewMode === 'flow' && editingBeatId && (
        <form
          onSubmit={handleSaveEditBeat}
          className="p-5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 space-y-3 animate-in fade-in"
        >
          <div className="flex items-center justify-between pb-2 border-b border-neutral-200/70 dark:border-neutral-700/60">
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              {t('plot.flowEditBeat')} — {editTitle}
            </span>
            <button
              type="button"
              onClick={() => setEditingBeatId(null)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('nav.close')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                {t('plot.beatTitle')}
              </label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-neutral-100"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                {t('plot.actLabel')}
              </label>
              <select
                value={editAct}
                onChange={(e) => setEditAct(e.target.value as PlotAct)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-neutral-100"
              >
                {PLOT_ACTS.map((act) => (
                  <option key={act} value={act}>
                    {translatePlotAct(language, act)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                {t('plot.statusLabel')}
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as PlotStatus)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-neutral-100"
              >
                {PLOT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {translatePlotStatus(language, st)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                {t('plot.linkChapterLabel')}
              </label>
              <select
                value={editLinkedChapterId}
                onChange={(e) => setEditLinkedChapterId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-neutral-100"
              >
                <option value="">{t('plot.unlinkedOption')}</option>
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {t('common.chapterShort')} {ch.chapterNumber}: {ch.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                {t('plot.summaryLabel')}
              </label>
              <input
                type="text"
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-neutral-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingBeatId(null)}
              className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md"
            >
              {t('writing.cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800"
            >
              {t('writing.saveChanges')}
            </button>
          </div>
        </form>
      )}

      {/* VISUAL FLOW DIAGRAM VIEW */}
      {viewMode === 'flow' && (
        <>
          {sortedPlotPoints.length > 0 && filteredPlotPoints.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
              <AlertCircle className="w-6 h-6 mx-auto text-neutral-400 mb-2" />
              <p className="text-xs text-neutral-500 mb-3">
                {t('plot.noMatchFilter')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedAct('all');
                  setLinkFilter('all');
                }}
                className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
              >
                {t('proj.resetFilters')}
              </button>
            </div>
          ) : (
            <PlotFlowGraph
              projectId={activeProject.id}
              plotPoints={filteredPlotPoints}
              chapters={chapters}
              onLinkPlotToChapter={(plotPointId, chapterId) =>
                updatePlotPoint(activeProject.id, plotPointId, {
                  linkedChapterId: chapterId,
                })
              }
              onCreateChapterFromBeat={handleCreateAndLinkChapter}
              onOpenChapter={handleJumpToChapter}
              onEditBeat={handleStartEditBeat}
              onAddBeat={handleOpenAddBeat}
              onGoToChapters={() => setActiveProjectTab('writing')}
              language={language}
              t={t}
            />
          )}
        </>
      )}

      {/* PLOT BREAKDOWN CARDS LIST */}
      {viewMode === 'list' && (
      <div className="space-y-3">
        {filteredPlotPoints.map((beat, idx) => {
          const isEditing = editingBeatId === beat.id;
          const linkedChapter = beat.linkedChapterId
            ? chapterMap.get(beat.linkedChapterId)
            : undefined;
          const globalIndex = sortedPlotPoints.findIndex((p) => p.id === beat.id);

          return (
            <div
              key={beat.id}
              className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs overflow-hidden"
            >
              {isEditing ? (
                <form
                  onSubmit={handleSaveEditBeat}
                  className="p-5 bg-neutral-50/80 dark:bg-neutral-800/40 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-200/70 dark:border-neutral-700/60">
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      #{beat.order} — {beat.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingBeatId(null)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t('nav.close')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('plot.beatTitle')}
                      </label>
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('plot.actLabel')}
                      </label>
                      <select
                        value={editAct}
                        onChange={(e) => setEditAct(e.target.value as PlotAct)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      >
                        {PLOT_ACTS.map((act) => (
                          <option key={act} value={act}>
                            {translatePlotAct(language, act)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('plot.statusLabel')}
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as PlotStatus)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      >
                        {PLOT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {translatePlotStatus(language, st)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                      {t('plot.linkChapterLabel')}
                    </label>
                    <select
                      value={editLinkedChapterId}
                      onChange={(e) => setEditLinkedChapterId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                    >
                      <option value="">{t('plot.unlinkedOption')}</option>
                      {chapters.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {t('common.chapterShort')} {ch.chapterNumber}: {ch.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                      {t('plot.summaryLabel')}
                    </label>
                    <textarea
                      rows={2}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('plot.conflictLabel')}
                      </label>
                      <input
                        type="text"
                        value={editConflict}
                        onChange={(e) => setEditConflict(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400 block mb-1">
                        {t('plot.outcomeLabel')}
                      </label>
                      <input
                        type="text"
                        value={editOutcome}
                        onChange={(e) => setEditOutcome(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingBeatId(null)}
                      className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md"
                    >
                      {t('writing.cancel')}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800"
                    >
                      {t('writing.saveChanges')}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-4 sm:p-5 space-y-3.5">
                  {/* Beat Header Row */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-neutral-400">
                          #{globalIndex + 1}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                            ACT_BADGE_STYLES[beat.act] || ACT_BADGE_STYLES['Subplot']
                          }`}
                        >
                          {translatePlotAct(language, beat.act)}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                            STATUS_BADGE_STYLES[beat.status] || STATUS_BADGE_STYLES.Planned
                          }`}
                        >
                          {translatePlotStatus(language, beat.status)}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100">
                        {beat.title}
                      </h4>
                    </div>

                    {/* Reorder & Action Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={globalIndex <= 0}
                        onClick={() => reorderPlotPoint(activeProject.id, beat.id, 'up')}
                        className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 rounded transition-colors"
                        title={t('plot.moveUp')}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={globalIndex >= sortedPlotPoints.length - 1}
                        onClick={() => reorderPlotPoint(activeProject.id, beat.id, 'down')}
                        className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 rounded transition-colors"
                        title={t('plot.moveDown')}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEditBeat(beat)}
                        className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded transition-colors"
                        title={t('plot.editBeatTitle')}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBeatToDelete(beat)}
                        className="p-1.5 text-neutral-400 hover:text-rose-600 rounded transition-colors"
                        title={t('plot.deleteBeatConfirm')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Beat Narrative Details */}
                  {beat.summary && (
                    <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {beat.summary}
                    </p>
                  )}

                  {(beat.conflict || beat.outcome) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {beat.conflict && (
                        <div className="p-2.5 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-800/40 text-neutral-700 dark:text-neutral-300">
                          <span className="font-semibold text-rose-700 dark:text-rose-400 block mb-0.5">
                            {t('plot.conflictLabel').replace(/\s*\(.*\)/, '')}
                          </span>
                          {beat.conflict}
                        </div>
                      )}
                      {beat.outcome && (
                        <div className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-800/40 text-neutral-700 dark:text-neutral-300">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400 block mb-0.5">
                            {t('plot.outcomeLabel').replace(/\s*\(.*\)/, '')}
                          </span>
                          {beat.outcome}
                        </div>
                      )}
                    </div>
                  )}

                  {/* CHAPTER LINK BAR */}
                  <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                        {linkedChapter ? (
                          <Link2 className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Unlink className="w-3.5 h-3.5 text-neutral-400" />
                        )}
                        <span>{t('plot.linkChapterLabel')}:</span>
                      </span>

                      <select
                        value={linkedChapter ? linkedChapter.id : ''}
                        onChange={(e) =>
                          updatePlotPoint(activeProject.id, beat.id, {
                            linkedChapterId: e.target.value || undefined,
                          })
                        }
                        aria-label={`Link "${beat.title}" to chapter`}
                        className="px-2.5 py-1 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-800 dark:text-neutral-200 focus:outline-hidden focus:border-amber-500 max-w-xs"
                      >
                        <option value="">{t('plot.unlinkedOption')}</option>
                        {chapters.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {t('common.chapterShort')} {ch.chapterNumber}: {ch.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {linkedChapter ? (
                        <button
                          type="button"
                          onClick={() => handleJumpToChapter(linkedChapter.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>
                            {t('plot.openChapter')} {linkedChapter.chapterNumber}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCreateAndLinkChapter(beat.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700 rounded-lg transition-colors"
                        >
                          <FilePlus2 className="w-3.5 h-3.5 text-amber-600" />
                          <span>{t('plot.createChapter')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {sortedPlotPoints.length === 0 && !isAddingBeat && (
          <div className="py-12 text-center rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50/40 dark:bg-neutral-800/20 p-6">
            <GitBranch className="w-8 h-8 mx-auto text-neutral-400 mb-2" />
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-1">
              {t('plot.noBeatsTitle')}
            </h4>
            <p className="text-xs text-neutral-500 max-w-md mx-auto mb-4">
              {t('plot.noBeatsDesc')}
            </p>
            <button
              type="button"
              onClick={handleOpenAddBeat}
              className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg"
            >
              {t('plot.addFirstBeat')}
            </button>
          </div>
        )}

        {sortedPlotPoints.length > 0 && filteredPlotPoints.length === 0 && (
          <div className="py-8 text-center rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
            <AlertCircle className="w-6 h-6 mx-auto text-neutral-400 mb-2" />
            <p className="text-xs text-neutral-500 mb-3">
              {t('plot.noMatchFilter')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedAct('all');
                setLinkFilter('all');
              }}
              className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
            >
              {t('proj.resetFilters')}
            </button>
          </div>
        )}
      </div>
      )}

      {/* Delete Plot Beat Confirmation */}
      <ConfirmModal
        isOpen={!!beatToDelete}
        title={t('plot.deleteBeatTitle')}
        message={
          language === 'id'
            ? `Hapus poin plot "${beatToDelete?.title}"? Bab yang terhubung tidak akan ikut terhapus.`
            : `Remove plot beat "${beatToDelete?.title}"? Linked chapters will remain untouched.`
        }
        confirmLabel={t('plot.deleteBeatConfirm')}
        isDestructive={true}
        onConfirm={() => {
          if (beatToDelete) {
            deletePlotPoint(activeProject.id, beatToDelete.id);
            setBeatToDelete(null);
          }
        }}
        onCancel={() => setBeatToDelete(null)}
      />
    </div>
  );
};
