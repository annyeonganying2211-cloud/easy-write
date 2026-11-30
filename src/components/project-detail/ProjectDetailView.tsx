import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { OverviewTab } from './tabs/OverviewTab';
import { PlotTab } from './tabs/PlotTab';
import { WritingTab } from './tabs/WritingTab';
import { CharactersTab } from './tabs/CharactersTab';
import { WorldbuildingTab } from './tabs/WorldbuildingTab';
import { NotesTab } from './tabs/NotesTab';
import { SettingsTab } from './tabs/SettingsTab';
import { ProgressBar } from '../common/ProgressBar';
import { StatusBadge } from '../common/StatusBadge';
import { ProjectCover } from '../common/ProjectCover';
import { ImageUpload } from '../common/ImageUpload';
import { calculateExactPercentage, formatPercentage } from '../../utils/completeness';
import { translateTemplate } from '../../utils/i18n';
import {
  LayoutDashboard,
  GitBranch,
  FileText,
  Users,
  Globe,
  StickyNote,
  Settings,
  Sparkles,
  Printer,
  Star,
  ArrowLeft,
  Camera,
  X,
  Check,
  Loader2,
  AlertTriangle,
  RotateCw,
} from 'lucide-react';

export const ProjectDetailView: React.FC = () => {
  const {
    activeProject,
    updateProject,
    setActivePage,
    setActiveProjectId,
    activeProjectTab,
    setActiveProjectTab,
    toggleFavoriteProject,
    setIsAutoInputOpen,
    setIsExportOpen,
    setExportTargetProject,
    saveStatus,
    retryLastSave,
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

  if (!activeProject) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-neutral-500 mb-4">{t('proj.noSelected')}</p>
        <button
          onClick={() => setActivePage('projects')}
          className="px-4 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-lg"
        >
          {t('dash.viewAllProjects')}
        </button>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: t('tab.overview'), icon: LayoutDashboard },
    { id: 'plot', label: `${t('tab.plot')} (${activeProject.plotPoints?.length || 0})`, icon: GitBranch },
    { id: 'writing', label: `${t('tab.chapters')} (${activeProject.chapters?.length || 0})`, icon: FileText },
    { id: 'characters', label: `${t('tab.characters')} (${activeProject.characters?.length || 0})`, icon: Users },
    { id: 'worldbuilding', label: `${t('tab.worldbuilding')} (${activeProject.worldbuilding?.length || 0})`, icon: Globe },
    { id: 'notes', label: `${t('tab.notes')} (${activeProject.notes?.length || 0})`, icon: StickyNote },
    { id: 'settings', label: t('tab.settings'), icon: Settings },
  ] as const;

  const handlePrint = () => {
    setExportTargetProject(activeProject);
    setIsExportOpen(true);
  };

  const wordGoalPct = calculateExactPercentage(
    activeProject.currentWordCount,
    activeProject.targetWordCount
  );

  return (
    <div
      className={`${
        activeProjectTab === 'writing'
          ? 'max-w-[1800px] w-full'
          : activeProjectTab === 'plot'
            ? 'max-w-[1520px] w-full'
            : 'max-w-6xl'
      } mx-auto space-y-6 pb-20 transition-[max-width] duration-200`}
    >
      {/* Top Back Navigation Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveProjectId(null);
            setActivePage('projects');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('nav.backToProjects')}</span>
        </button>

        {activeProjectTab !== 'overview' && (
          <button
            type="button"
            onClick={() => setActiveProjectTab('overview')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('nav.backToOverview')}</span>
          </button>
        )}
      </div>

      {/* Project Workspace Header Banner */}
      <div className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div
              className="relative group cursor-pointer"
              onClick={() => setIsCoverModalOpen(true)}
              title={t('proj.updateCoverHint')}
            >
              <ProjectCover
                title={activeProject.title}
                coverImage={activeProject.coverImage}
                coverImageAlt={activeProject.coverImageAlt}
                projectColor={activeProject.projectColor}
                size="md"
                className="w-16 aspect-[16/25] rounded-lg shadow-sm"
              />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded-lg flex flex-col items-center justify-center text-white text-[10px] font-medium transition-opacity">
                <Camera className="w-4 h-4 mb-0.5" />
                <span>{t('common.change')}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl sm:text-2xl font-editorial font-bold text-neutral-900 dark:text-neutral-50">
                  {activeProject.title}
                </h2>
                {activeProject.isExample && (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded-md bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700/80">
                    {t('example.badge')}
                  </span>
                )}
                <button
                  onClick={() => toggleFavoriteProject(activeProject.id)}
                  className="p-1 text-neutral-400 hover:text-amber-500 transition-colors"
                  title={activeProject.isFavorite ? t('proj.removeFavorite') : t('proj.markFavorite')}
                >
                  <Star className={`w-4 h-4 ${activeProject.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
                </button>
              </div>

              {activeProject.subtitle && (
                <p className="text-xs text-neutral-500 italic">
                  {activeProject.subtitle}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 pt-1">
                <span>{activeProject.genre}</span>
                <span aria-hidden="true">·</span>
                <span>{translateTemplate(language, activeProject.template)}</span>
                <span aria-hidden="true">·</span>
                <StatusBadge status={activeProject.status} size="sm" />
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {(activeProject.currentWordCount || 0).toLocaleString()} / {(activeProject.targetWordCount || 0).toLocaleString()} {t('dash.words')} ({formatPercentage(wordGoalPct)})
                </span>
              </div>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2 self-start md:self-center">
            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 mr-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t('status.saving')}</span>
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mr-1">
                <Check className="w-3.5 h-3.5" />
                <span>{t('status.saved')}</span>
              </span>
            )}
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={retryLastSave}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-md hover:bg-rose-100 mr-1"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>{t('status.retrySave')}</span>
                <RotateCw className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={handlePrint}
              className="p-2 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 transition-colors"
              title={t('header.exportPrint')}
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsAutoInputOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 rounded-lg border border-amber-200 dark:border-amber-800/60 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('header.autoInput')}</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation Segmented Bar */}
        <div className="flex items-center gap-1 overflow-x-auto pt-6 mt-6 border-t border-neutral-100 dark:border-neutral-800 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeProjectTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveProjectTab(tab.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Contents */}
      <div>
        {activeProjectTab === 'overview' && <OverviewTab />}
        {activeProjectTab === 'plot' && <PlotTab />}
        {activeProjectTab === 'writing' && <WritingTab />}
        {activeProjectTab === 'characters' && <CharactersTab />}
        {activeProjectTab === 'worldbuilding' && <WorldbuildingTab />}
        {activeProjectTab === 'notes' && <NotesTab />}
        {activeProjectTab === 'settings' && <SettingsTab />}
      </div>

      {/* Quick Cover Image Modal */}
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
            aria-label={t('proj.updateCoverTitle')}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800 mb-4">
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('proj.updateCoverTitle')}
                </h3>
                <p className="text-xs text-neutral-500">
                  {language === 'id'
                    ? `Unggah, ganti, potong, atau hapus gambar sampul untuk "${activeProject.title}".`
                    : `Upload, replace, crop, or remove the cover image for "${activeProject.title}".`}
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
