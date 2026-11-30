import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../../context/AppContext';
import { ProgressBar, ProgressRing } from '../../common/ProgressBar';
import { StatusBadge } from '../../common/StatusBadge';
import { ProjectCover } from '../../common/ProjectCover';
import { ImageUpload } from '../../common/ImageUpload';
import { CharacterAvatar } from '../../common/CharacterAvatar';
import {
  getNextStepRecommendation,
  calculateExactPercentage,
  formatPercentage,
} from '../../../utils/completeness';
import {
  translateTemplate,
  translateRole,
  translateComponentName,
  translateStatus,
  getLocaleForLanguage,
  localizeActivityAction,
  localizeActivityDetails,
} from '../../../utils/i18n';
import {
  FileText,
  Users,
  Compass,
  ArrowRight,
  Sparkles,
  Calendar,
  Layers,
  CheckCircle2,
  Camera,
  X,
  Plus,
  Check,
  Loader2,
} from 'lucide-react';

export const OverviewTab: React.FC = () => {
  const {
    activeProject,
    updateProject,
    activities,
    setActiveProjectTab,
    setIsAutoInputOpen,
    setSelectedCharacterId,
    saveStatus,
    showToast,
    language,
    t,
  } = useApp();

  const [isCoverModalOpen, setIsCoverModalOpen] = useState(false);

  useEffect(() => {
    if (!isCoverModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCoverModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCoverModalOpen]);

  const [premiseDraft, setPremiseDraft] = useState(activeProject?.description || '');
  const isPremiseDirtyRef = useRef(false);
  const premiseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;
  const premiseDraftRef = useRef(premiseDraft);
  premiseDraftRef.current = premiseDraft;
  const updateProjectRef = useRef(updateProject);
  updateProjectRef.current = updateProject;

  useEffect(() => {
    if (!isPremiseDirtyRef.current && activeProject) {
      setPremiseDraft(activeProject.description || '');
    }
  }, [activeProject?.id, activeProject?.description]);

  useEffect(() => {
    if (!isPremiseDirtyRef.current || !activeProject) return;
    if (premiseTimerRef.current) clearTimeout(premiseTimerRef.current);
    premiseTimerRef.current = setTimeout(() => {
      if (activeProjectRef.current && isPremiseDirtyRef.current) {
        isPremiseDirtyRef.current = false;
        updateProjectRef.current({
          ...activeProjectRef.current,
          description: premiseDraftRef.current.trim(),
        }).catch(() => {
          isPremiseDirtyRef.current = true;
        });
      }
    }, 700);
    return () => {
      if (premiseTimerRef.current) clearTimeout(premiseTimerRef.current);
    };
  }, [premiseDraft, activeProject]);

  useEffect(() => {
    return () => {
      if (premiseTimerRef.current) clearTimeout(premiseTimerRef.current);
      if (isPremiseDirtyRef.current && activeProjectRef.current) {
        isPremiseDirtyRef.current = false;
        updateProjectRef.current({
          ...activeProjectRef.current,
          description: premiseDraftRef.current.trim(),
        }).catch(() => {});
      }
    };
  }, []);

  if (!activeProject) return null;

  const dateLocale = getLocaleForLanguage(language);
  const projectActivities = activities.filter(a => a.projectId === activeProject.id);
  const nextStep = getNextStepRecommendation(activeProject, language);
  const characters = activeProject.characters || [];
  const wordGoalPct = calculateExactPercentage(
    activeProject.currentWordCount,
    activeProject.targetWordCount
  );

  return (
    <div className="space-y-8">
      {/* Top Banner: Progress Overview & Next Recommended Action */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Overall Completeness Card */}
        <div className="lg:col-span-1 p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between shadow-xs">
          <div>
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-2">
              {t('overview.overallTitle')}
            </span>
            <div className="flex items-center gap-4 my-2">
              <ProgressRing
                percentage={activeProject.overallCompleteness}
                size={68}
                strokeWidth={5}
                colorClass="text-amber-600 dark:text-amber-500"
              />
              <div>
                <div className="text-2xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
                  {formatPercentage(activeProject.overallCompleteness)}
                </div>
                <div className="text-xs text-neutral-500">
                  {t('overview.calculatedFrom')} {activeProject.components?.length || 0} {t('overview.storyComponents')}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800/80 space-y-2.5 text-xs font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
            <div className="space-y-1">
              <div className="flex justify-between gap-2">
                <span>{t('overview.manuscriptWords')}</span>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {(activeProject.currentWordCount || 0).toLocaleString()} / {(activeProject.targetWordCount || 0).toLocaleString()} ({formatPercentage(wordGoalPct)})
                </span>
              </div>
              <ProgressBar percentage={wordGoalPct} heightClass="h-1.5" />
            </div>
            <div className="flex justify-between">
              <span>{t('overview.chaptersTracked')}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                {activeProject.chapters?.length || 0} / {activeProject.targetChapterCount}
              </span>
            </div>
            <div className="flex justify-between">
              <span>{t('overview.charactersMapped')}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                {activeProject.characters?.length || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Next Step Recommendation Callout */}
        <div className="lg:col-span-2 p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
              <Compass className="w-4 h-4" />
              <span>{t('overview.recommendedNext')}</span>
            </div>
            <h3 className="text-xl font-editorial font-bold text-neutral-900 dark:text-neutral-50">
              {nextStep.title}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-xl">
              {nextStep.description}
            </p>
          </div>

          <div className="flex items-center gap-3 pt-6 border-t border-neutral-100 dark:border-neutral-800/80">
            <button
              onClick={() => setActiveProjectTab(nextStep.tabTarget)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors shadow-xs"
            >
              <span>{nextStep.actionText}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsAutoInputOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 rounded-lg transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('overview.logQuickUpdate')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Story Cover & Manuscript Brief Spotlight (Requirement 1.1) */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start gap-6">
          <div className="relative group shrink-0">
            <ProjectCover
              title={activeProject.title}
              coverImage={activeProject.coverImage}
              coverImageAlt={activeProject.coverImageAlt}
              projectColor={activeProject.projectColor}
              size="lg"
              className="rounded-lg shadow-md cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setIsCoverModalOpen(true)}
              className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded-lg flex flex-col items-center justify-center text-white text-xs font-semibold transition-opacity gap-1"
            >
              <Camera className="w-4 h-4" />
              <span>{t('overview.changeCover')}</span>
            </button>
          </div>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                  {t('overview.premiseArt')}
                </span>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 mt-0.5">
                  {activeProject.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCoverModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-amber-600" />
                <span>{activeProject.coverImage ? t('overview.replaceCover') : t('overview.uploadCover')}</span>
              </button>
            </div>

            <div className="space-y-1">
              <textarea
                rows={3}
                value={premiseDraft}
                onChange={(e) => {
                  isPremiseDirtyRef.current = true;
                  setPremiseDraft(e.target.value);
                }}
                onBlur={() => {
                  if (isPremiseDirtyRef.current && activeProjectRef.current) {
                    if (premiseTimerRef.current) clearTimeout(premiseTimerRef.current);
                    isPremiseDirtyRef.current = false;
                    updateProjectRef.current({
                      ...activeProjectRef.current,
                      description: premiseDraftRef.current.trim(),
                    }).catch(() => {
                      isPremiseDirtyRef.current = true;
                    });
                  }
                }}
                placeholder={t('overview.premisePlaceholder')}
                className="w-full px-3 py-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 bg-neutral-50/70 dark:bg-neutral-800/40 hover:bg-neutral-50 dark:hover:bg-neutral-800/70 focus:bg-white dark:focus:bg-neutral-900 border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 focus:border-amber-500/60 rounded-lg leading-relaxed resize-none focus:outline-hidden transition-colors"
              />
              <div className="flex justify-end h-4 text-[11px]">
                {saveStatus === 'saving' ? (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{t('status.saving')}</span>
                  </span>
                ) : saveStatus === 'saved' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Check className="w-3 h-3" />
                    <span>{t('status.saved')}</span>
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-neutral-500">
              <span className="font-medium text-neutral-800 dark:text-neutral-200">{activeProject.genre}</span>
              <span>·</span>
              <span>{translateTemplate(language, activeProject.template)}</span>
              <span>·</span>
              <span>{t('overview.targetLabel')} {activeProject.targetWordCount.toLocaleString()} {t('dash.words')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Project Character Cast Overview (Requirement 1.2) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-600" />
              <span>{t('overview.keyCharacters')} ({characters.length})</span>
            </h3>
            <p className="text-xs text-neutral-500">
              {t('overview.keyCharactersDesc')}
            </p>
          </div>
          <button
            onClick={() => setActiveProjectTab('characters')}
            className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
          >
            {t('overview.manageCast')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {characters.slice(0, 6).map((char) => (
            <div
              key={char.id}
              onClick={() => {
                setSelectedCharacterId(char.id);
                setActiveProjectTab('characters');
              }}
              className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all cursor-pointer flex items-center gap-3.5 group shadow-xs"
            >
              <CharacterAvatar
                name={char.name}
                avatarUrl={char.avatarUrl}
                role={char.role}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors truncate">
                    {char.name}
                  </h4>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 shrink-0">
                    {translateRole(language, char.role)}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 line-clamp-1 mt-0.5">
                  {char.story?.goals || char.appearance || char.occupation || t('overview.noNotes')}
                </p>
              </div>
            </div>
          ))}
          {characters.length === 0 && (
            <div className="col-span-full p-6 text-center text-xs text-neutral-400 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
              {t('overview.noCharactersYet')}
            </div>
          )}
        </div>
      </section>

      {/* Component Completeness Breakdown (Section 14) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {t('overview.componentBreakdown')}
            </h3>
            <p className="text-xs text-neutral-500">
              {t('overview.componentBreakdownDesc')}
            </p>
          </div>
          <button
            onClick={() => setActiveProjectTab('settings')}
            className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
          >
            {t('overview.adjustWeights')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(activeProject.components || []).map((comp) => (
            <div
              key={comp.id}
              className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {translateComponentName(language, comp.key, comp.name)}
                  </span>
                  <span className="text-[10px] text-neutral-400 font-mono">
                    ({comp.weight}% {t('overview.weightLabel')})
                  </span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  {formatPercentage(comp.completionPercentage)}
                </span>
              </div>
              <ProgressBar percentage={comp.completionPercentage} heightClass="h-2" />
              <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-0.5">
                <span>{t('common.status')}: {translateStatus(language, comp.status)}</span>
                {comp.notes && <span className="italic truncate max-w-xs">{comp.notes}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2-Column: Recent Project Chapters & Recent Project Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Chapters Preview */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {t('overview.chaptersTracked')} ({activeProject.chapters?.length || 0})
            </h3>
            <button
              onClick={() => setActiveProjectTab('writing')}
              className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
            >
              {t('overview.openTracker')}
            </button>
          </div>

          <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 divide-y divide-neutral-100 dark:divide-neutral-800/60 overflow-hidden">
            {(activeProject.chapters || []).slice(0, 5).map((ch) => (
              <div
                key={ch.id}
                onClick={() => setActiveProjectTab('writing')}
                className="p-3.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors cursor-pointer flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    {t('export.chapter')} {ch.chapterNumber}: {ch.title}
                  </div>
                  <div className="text-[11px] text-neutral-500 font-mono tabular-nums mt-0.5">
                    {(ch.wordCount || 0).toLocaleString()} / {(ch.targetWordCount || 0).toLocaleString()} {t('dash.words')} · {formatPercentage(calculateExactPercentage(ch.wordCount || 0, ch.targetWordCount || 0))}
                  </div>
                </div>
                <StatusBadge status={ch.status} size="sm" />
              </div>
            ))}
            {(activeProject.chapters || []).length === 0 && (
              <div className="p-6 text-center text-xs text-neutral-400">
                {t('writing.noChaptersTitle')}
              </div>
            )}
          </div>
        </section>

        {/* Project Activity Log */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {t('overview.storyActivity')}
            </h3>
            <span className="text-xs text-neutral-400">
              {projectActivities.length} {t('overview.updatesRecorded')}
            </span>
          </div>

          <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 divide-y divide-neutral-100 dark:divide-neutral-800/60 overflow-hidden">
            {projectActivities.slice(0, 5).map((act) => {
              const localizedAction = localizeActivityAction(language, act.action);
              const localizedDetails = localizeActivityDetails(language, act.details);
              return (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                      {localizedAction}
                    </span>
                    {act.wordsAdded > 0 && (
                      <span className="text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                        +{act.wordsAdded.toLocaleString(dateLocale)} {t('common.wordsShort')}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-neutral-400 flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">
                      {new Date(act.timestamp).toLocaleString(dateLocale, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {localizedDetails && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="italic truncate">{localizedDetails}</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {projectActivities.length === 0 && (
              <div className="py-6 text-center text-xs text-neutral-400">
                {t('overview.noActivityYet')}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick Cover Modal */}
      {isCoverModalOpen && (
        <div
          onClick={() => setIsCoverModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={t('overview.coverModalTitle')}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800 mb-4">
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('overview.coverModalTitle')}
                </h3>
                <p className="text-xs text-neutral-500">
                  {language === 'id'
                    ? `Unggah, ganti, potong, atau atur posisi gambar sampul untuk "${activeProject.title}".`
                    : `Upload, replace, crop, or reposition the cover image for "${activeProject.title}".`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCoverModalOpen(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
                <span>{t('common.close')}</span>
              </button>
            </div>

            <ImageUpload
              currentImageUrl={activeProject.coverImage}
              currentImageId={activeProject.coverImageId}
              entityType="project_cover"
              aspectRatioLabel={t('proj.bookCoverRatio')}
              enableCropping={true}
              onImageChange={async (img) => {
                await updateProject({
                  ...activeProject,
                  coverImage: img?.url || undefined,
                  coverImageId: img?.id || undefined,
                  coverImageAlt: img?.altText || undefined,
                });
                showToast(img ? t('proj.coverUpdated') : t('proj.coverRemoved'), 'success');
              }}
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCoverModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                {t('common.close')}
              </button>
              <button
                type="button"
                onClick={() => setIsCoverModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
              >
                {t('common.done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
