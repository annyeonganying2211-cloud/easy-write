import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../../../context/AppContext';
import { Project, ProjectComponent, ProjectStatus } from '../../../types';
import { ConfirmModal } from '../../common/ConfirmModal';
import { ImageUpload } from '../../common/ImageUpload';
import { NumericInput } from '../../common/NumericInput';
import { formatPercentage } from '../../../utils/completeness';
import { translateStatus, translateComponentName } from '../../../utils/i18n';
import {
  Settings,
  Target,
  Sliders,
  AlertTriangle,
  Save,
  Archive,
  Copy,
  Trash2,
  CheckCircle2,
  Check,
  Loader2,
  RotateCw,
} from 'lucide-react';

export const SettingsTab: React.FC = () => {
  const {
    activeProject,
    updateProject,
    deleteProject,
    duplicateProject,
    archiveProject,
    saveStatus,
    retryLastSave,
    showToast,
    language,
    t,
  } = useApp();

  // General state
  const [title, setTitle] = useState(activeProject?.title ?? '');
  const [subtitle, setSubtitle] = useState(activeProject?.subtitle ?? '');
  const [description, setDescription] = useState(activeProject?.description ?? '');
  const [genre, setGenre] = useState(activeProject?.genre ?? 'Fiction');
  const [coverImage, setCoverImage] = useState(activeProject?.coverImage ?? '');
  const [coverImageId, setCoverImageId] = useState(activeProject?.coverImageId ?? '');
  const [coverImageAlt, setCoverImageAlt] = useState(activeProject?.coverImageAlt ?? '');
  const [projectColor, setProjectColor] = useState(activeProject?.projectColor ?? '#d97706');
  const [tagsInput, setTagsInput] = useState((activeProject?.tags || []).join(', '));

  // Writing Goals state
  const [targetWordCount, setTargetWordCount] = useState<number>(activeProject?.targetWordCount || 80000);
  const [targetChapterCount, setTargetChapterCount] = useState<number>(activeProject?.targetChapterCount || 20);
  const [dailyWritingGoal, setDailyWritingGoal] = useState<number>(activeProject?.dailyWritingGoal || 1000);
  const [targetDate, setTargetDate] = useState(activeProject?.targetCompletionDate ?? '');

  // Status
  const [status, setStatus] = useState<ProjectStatus>(activeProject?.status ?? 'Planning');

  // Components Structure state
  const [components, setComponents] = useState<ProjectComponent[]>(activeProject?.components || []);

  // Confirm delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Track dirty state & refs for debounced auto-save and flush-on-unmount
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const isDirtyRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeProjectRef = useRef<Project | null>(activeProject);
  activeProjectRef.current = activeProject;
  const loadedProjectIdRef = useRef<string>(activeProject?.id ?? '');

  // Keep local inputs synchronized if user switches to a different project
  useEffect(() => {
    if (!activeProject) return;
    if (loadedProjectIdRef.current !== activeProject.id) {
      loadedProjectIdRef.current = activeProject.id;
      setTitle(activeProject.title ?? '');
      setSubtitle(activeProject.subtitle || '');
      setDescription(activeProject.description ?? '');
      setGenre(activeProject.genre ?? 'Fiction');
      setCoverImage(activeProject.coverImage || '');
      setCoverImageId(activeProject.coverImageId || '');
      setCoverImageAlt(activeProject.coverImageAlt || '');
      setProjectColor(activeProject.projectColor || '#d97706');
      setTagsInput((activeProject.tags || []).join(', '));
      setTargetWordCount(activeProject.targetWordCount || 80000);
      setTargetChapterCount(activeProject.targetChapterCount || 20);
      setDailyWritingGoal(activeProject.dailyWritingGoal || 1000);
      setTargetDate(activeProject.targetCompletionDate || '');
      setStatus(activeProject.status ?? 'Planning');
      setComponents(activeProject.components || []);
      isDirtyRef.current = false;
      setHasUnsavedChanges(false);
    }
  }, [activeProject]);

  const buildUpdatedProject = useCallback((): Project | null => {
    const current = activeProjectRef.current;
    if (!current) return null;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return null;

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return {
      ...current,
      title: trimmedTitle,
      subtitle: subtitle.trim(),
      description: description.trim(),
      genre: genre.trim() || 'Fiction',
      status,
      targetWordCount: Math.max(0, Number(targetWordCount) || 0),
      targetChapterCount: Math.max(0, Number(targetChapterCount) || 0),
      dailyWritingGoal: Math.max(0, Number(dailyWritingGoal) || 0),
      targetCompletionDate: targetDate || undefined,
      coverImage: coverImage.trim() || undefined,
      coverImageId: coverImageId.trim() || undefined,
      coverImageAlt: coverImageAlt.trim() || undefined,
      projectColor,
      tags,
      components,
    };
  }, [
    title,
    subtitle,
    description,
    genre,
    status,
    targetWordCount,
    targetChapterCount,
    dailyWritingGoal,
    targetDate,
    coverImage,
    coverImageId,
    coverImageAlt,
    projectColor,
    tagsInput,
    components,
  ]);

  const buildUpdatedProjectRef = useRef(buildUpdatedProject);
  buildUpdatedProjectRef.current = buildUpdatedProject;

  const updateProjectRef = useRef(updateProject);
  updateProjectRef.current = updateProject;

  const flushPendingSave = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (!isDirtyRef.current) return;
    const nextProject = buildUpdatedProjectRef.current();
    if (!nextProject) return;
    isDirtyRef.current = false;
    setHasUnsavedChanges(false);
    await updateProjectRef.current(nextProject).catch(() => {
      isDirtyRef.current = true;
      setHasUnsavedChanges(true);
    });
  }, []);

  const markDirty = () => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
  };

  // Debounced auto-save (700ms after user stops typing/changing settings)
  useEffect(() => {
    if (!isDirtyRef.current || !activeProjectRef.current) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      flushPendingSave();
    }, 2000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    title,
    subtitle,
    description,
    genre,
    status,
    targetWordCount,
    targetChapterCount,
    dailyWritingGoal,
    targetDate,
    coverImage,
    coverImageId,
    coverImageAlt,
    projectColor,
    tagsInput,
    components,
    flushPendingSave,
  ]);

  // Flush any pending edits immediately when navigating away or unmounting
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (isDirtyRef.current) {
        const nextProject = buildUpdatedProjectRef.current();
        if (nextProject) {
          isDirtyRef.current = false;
          updateProjectRef.current(nextProject).catch(() => {});
        }
      }
    };
  }, []);

  if (!activeProject) return null;

  const totalWeights = components.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);

  const handleComponentWeightChange = (id: string, weight: number) => {
    markDirty();
    setComponents(prev => prev.map(c => c.id === id ? { ...c, weight: Number(weight) } : c));
  };

  const handleComponentProgressChange = (id: string, completionPercentage: number) => {
    markDirty();
    setComponents(prev => prev.map(c => c.id === id ? { ...c, completionPercentage: Number(completionPercentage) } : c));
  };

  const handleSaveAllSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = buildUpdatedProject();
    if (!updated) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    isDirtyRef.current = false;
    setHasUnsavedChanges(false);
    await updateProject(updated);
    showToast(t('projSettings.savedToast'), 'success');
  };

  return (
    <form onSubmit={handleSaveAllSettings} className="space-y-8 max-w-4xl pb-12">
      {/* Auto-Save Status Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs">
        <span className="text-neutral-500">
          {t('projSettings.autoSaveNotice')}
        </span>
        <div className="flex items-center gap-2">
          {saveStatus === 'saving' ? (
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t('status.saving')}</span>
            </span>
          ) : saveStatus === 'error' ? (
            <div className="inline-flex items-center gap-2 text-rose-600 dark:text-rose-400 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{t('status.unableToSave')}</span>
              <button
                type="button"
                onClick={retryLastSave}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 text-[11px]"
              >
                <RotateCw className="w-3 h-3" />
                <span>{t('common.retry')}</span>
              </button>
            </div>
          ) : hasUnsavedChanges ? (
            <span className="text-neutral-400 font-medium">{t('status.unsavedChanges')}</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <Check className="w-3.5 h-3.5" />
              <span>{t('status.saved')}</span>
            </span>
          )}
        </div>
      </div>

      {/* SECTION A: General Settings */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <Settings className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('projSettings.secA')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('projSettings.titleLabel')}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => { markDirty(); setTitle(e.target.value); }}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('projSettings.subtitleLabel')}
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => { markDirty(); setSubtitle(e.target.value); }}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
            {t('projSettings.premiseLabel')}
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => { markDirty(); setDescription(e.target.value); }}
            className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('common.genre')}
            </label>
            <input
              type="text"
              value={genre}
              onChange={(e) => { markDirty(); setGenre(e.target.value); }}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('common.tags')}
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => { markDirty(); setTagsInput(e.target.value); }}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block mb-1">
            {t('projSettings.coverLabel')}
          </label>
          <p className="text-[11px] text-neutral-500 mb-2">
            {t('projSettings.coverHint')}
          </p>
          <ImageUpload
            currentImageUrl={coverImage}
            currentImageId={coverImageId}
            entityType="project_cover"
            aspectRatioLabel={t('proj.bookCoverRatio')}
            enableCropping={true}
            onImageChange={(img) => {
              markDirty();
              setCoverImage(img?.url || '');
              setCoverImageId(img?.id || '');
              setCoverImageAlt(img?.altText || '');
            }}
          />
        </div>
      </section>

      {/* SECTION B: Writing Goals */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <Target className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('projSettings.secB')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('projSettings.targetWords')}
            </label>
            <NumericInput
              value={targetWordCount}
              onValueChange={(val) => { markDirty(); setTargetWordCount(val); }}
              placeholder={language === 'id' ? 'cth. 80000' : 'e.g. 80000'}
              className="w-full px-3 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('projSettings.targetChapters')}
            </label>
            <NumericInput
              value={targetChapterCount}
              onValueChange={(val) => { markDirty(); setTargetChapterCount(val); }}
              placeholder={language === 'id' ? 'cth. 20' : 'e.g. 20'}
              className="w-full px-3 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('projSettings.dailyGoal')}
            </label>
            <NumericInput
              value={dailyWritingGoal}
              onValueChange={(val) => { markDirty(); setDailyWritingGoal(val); }}
              placeholder={language === 'id' ? 'cth. 1000' : 'e.g. 1000'}
              className="w-full px-3 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('projSettings.completionDate')}
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => { markDirty(); setTargetDate(e.target.value); }}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
            />
          </div>
        </div>
      </section>

      {/* SECTION C: Project Status */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <CheckCircle2 className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('projSettings.secC')}
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          {(['Idea', 'Planning', 'Drafting', 'Revising', 'Completed', 'On Hold'] as ProjectStatus[]).map(st => (
            <button
              type="button"
              key={st}
              onClick={() => { markDirty(); setStatus(st); }}
              className={`py-2 px-3 text-xs font-medium rounded-lg border transition-all ${
                status === st
                  ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 shadow-xs'
                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {translateStatus(language, st)}
            </button>
          ))}
        </div>
      </section>

      {/* SECTION D: Project Structure & Completeness Weights (Section 8.D & 14) */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('projSettings.secD')}
            </h3>
          </div>
          <span className={`text-xs font-mono font-semibold ${totalWeights === 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
            {t('projSettings.totalWeight')} {totalWeights}% {totalWeights === 100 ? t('projSettings.balanced') : t('projSettings.recommended100')}
          </span>
        </div>

        <p className="text-xs text-neutral-500 leading-relaxed">
          {t('projSettings.weightsDesc')}
        </p>

        <div className="space-y-3">
          {components.map((comp) => (
            <div
              key={comp.id}
              className="p-3.5 rounded-lg border border-neutral-200/70 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="sm:w-1/3">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200 block">
                  {translateComponentName(language, comp.key, comp.name)}
                </span>
                <span className="text-[11px] text-neutral-500 font-mono">
                  {t('projSettings.currentCompletion')} {formatPercentage(comp.completionPercentage)}
                </span>
              </div>

              <div className="flex items-center gap-4 sm:w-2/3 justify-end">
                <div className="flex items-center gap-2">
                  <span className="text-neutral-500">{t('projSettings.weight')}</span>
                  <NumericInput
                    min={0}
                    max={100}
                    value={comp.weight}
                    onValueChange={(val) => handleComponentWeightChange(comp.id, val)}
                    placeholder="0"
                    className="w-16 px-2 py-1 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded text-right"
                  />
                  <span className="text-neutral-400">%</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-neutral-500">{t('projSettings.manualOverride')}</span>
                  <NumericInput
                    min={0}
                    max={100}
                    value={Math.round(comp.completionPercentage)}
                    onValueChange={(val) => handleComponentProgressChange(comp.id, val)}
                    placeholder="0"
                    className="w-16 px-2 py-1 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded text-right"
                  />
                  <span className="text-neutral-400">%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors shadow-xs"
        >
          <Save className="w-4 h-4" />
          <span>{t('projSettings.saveAll')}</span>
        </button>
      </div>

      {/* SECTION E: Danger Zone */}
      <section className="p-6 rounded-xl border border-rose-200 dark:border-rose-950/60 bg-rose-50/20 dark:bg-rose-950/10 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-rose-200/60 dark:border-rose-900/40 pb-3 text-rose-700 dark:text-rose-400">
          <AlertTriangle className="w-4 h-4" />
          <h3 className="text-sm font-semibold">
            {t('projSettings.secE')}
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 py-2 border-b border-rose-100 dark:border-rose-900/30">
          <div>
            <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              {t('projSettings.dupTitle')}
            </h4>
            <p className="text-[11px] text-neutral-500">
              {t('projSettings.dupDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => duplicateProject(activeProject.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-50"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{t('common.duplicate')}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 py-2 border-b border-rose-100 dark:border-rose-900/30">
          <div>
            <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              {activeProject.isArchived ? t('projSettings.unarchiveTitle') : t('projSettings.archiveTitle')}
            </h4>
            <p className="text-[11px] text-neutral-500">
              {t('projSettings.archiveDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => archiveProject(activeProject.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-50"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{activeProject.isArchived ? t('common.unarchive') : t('common.archive')}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 py-2">
          <div>
            <h4 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
              {t('projSettings.deleteTitle')}
            </h4>
            <p className="text-[11px] text-neutral-500">
              {t('projSettings.deleteDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('projSettings.deleteTitle')}</span>
          </button>
        </div>
      </section>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteModal}
        title={t('projSettings.deleteModalTitle')}
        message={
          language === 'id'
            ? `Apakah Anda yakin ingin menghapus "${activeProject.title}"? Seluruh bab, catatan dunia cerita, lembar karakter, dan catatan akan dihapus secara permanen.`
            : `Are you sure you want to delete "${activeProject.title}"? All chapters, worldbuilding lore, character sheets, and notes will be permanently removed.`
        }
        confirmLabel={t('projSettings.deleteModalConfirm')}
        isDestructive={true}
        onConfirm={() => {
          deleteProject(activeProject.id);
          setShowDeleteModal(false);
        }}
        onCancel={() => setShowDeleteModal(false)}
      />
    </form>
  );
};
