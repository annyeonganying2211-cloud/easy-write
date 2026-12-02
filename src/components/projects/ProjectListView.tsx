import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ProgressBar } from '../common/ProgressBar';
import { StatusBadge } from '../common/StatusBadge';
import { ConfirmModal } from '../common/ConfirmModal';
import { calculateExactPercentage, formatPercentage } from '../../utils/completeness';
import { translateStatus, translateTemplate } from '../../utils/i18n';
import { getOptimizedImageKitUrl } from '../../utils/imagekit';
import { Project, ProjectStatus } from '../../types';
import {
  LayoutGrid,
  List,
  Search,
  Filter,
  Plus,
  Star,
  Copy,
  Archive,
  Trash2,
  BookOpen,
  ArrowUpDown,
  ArrowLeft,
  MoreVertical,
  SlidersHorizontal,
} from 'lucide-react';

export const ProjectListView: React.FC = () => {
  const {
    projects,
    setActivePage,
    setActiveProjectId,
    setActiveProjectTab,
    setIsNewProjectOpen,
    deleteProject,
    duplicateProject,
    archiveProject,
    toggleFavoriteProject,
    language,
    t,
  } = useApp();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'alpha' | 'progress_high' | 'progress_low'>('updated');
  const [includeArchived, setIncludeArchived] = useState(false);

  // Delete confirmation state
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  // Distinct genres
  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    projects.forEach(p => { if (p.genre) set.add(p.genre); });
    return Array.from(set);
  }, [projects]);

  // Filtered & sorted projects
  const filteredProjects = useMemo(() => {
    return projects
      .filter(p => {
        if (!includeArchived && p.isArchived) return false;
        if (includeArchived && !p.isArchived) return false;

        if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;
        if (selectedGenre !== 'all' && p.genre !== selectedGenre) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = p.title.toLowerCase().includes(q);
          const matchDesc = p.description.toLowerCase().includes(q);
          const matchTags = p.tags && p.tags.some(t => t.toLowerCase().includes(q));
          if (!matchTitle && !matchDesc && !matchTags) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Favorite projects always rise to top in default updated sort
        if (sortBy === 'updated') {
          if (a.isFavorite && !b.isFavorite) return -1;
          if (!a.isFavorite && b.isFavorite) return 1;
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }
        if (sortBy === 'created') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === 'alpha') {
          return a.title.localeCompare(b.title);
        }
        if (sortBy === 'progress_high') {
          return b.overallCompleteness - a.overallCompleteness;
        }
        if (sortBy === 'progress_low') {
          return a.overallCompleteness - b.overallCompleteness;
        }
        return 0;
      });
  }, [projects, includeArchived, selectedStatus, selectedGenre, searchQuery, sortBy]);

  const handleOpenProject = (id: string, tab: any = 'overview') => {
    setActiveProjectId(id);
    setActivePage('project-detail');
    setActiveProjectTab(tab);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Top Controls: Search, View Mode, New Project */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('proj.searchPlaceholder')}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Segmented View Mode Toggle */}
          <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-1 rounded-lg border border-neutral-200/80 dark:border-neutral-700/60">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'}`}
              title={t('proj.gridView')}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'}`}
              title={t('proj.listView')}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* New Project CTA */}
          <button
            onClick={() => setIsNewProjectOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors shadow-xs whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t('header.newProject')}</span>
          </button>
        </div>
      </div>

      {/* Filter and Sorting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">{t('proj.status')}</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md px-2 py-1 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
            >
              <option value="all">{t('proj.allStatuses')}</option>
              <option value="Idea">{translateStatus(language, 'Idea')}</option>
              <option value="Planning">{translateStatus(language, 'Planning')}</option>
              <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
              <option value="Revising">{translateStatus(language, 'Revising')}</option>
              <option value="Completed">{translateStatus(language, 'Completed')}</option>
              <option value="On Hold">{translateStatus(language, 'On Hold')}</option>
            </select>
          </div>

          {/* Genre Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">{t('proj.genre')}</span>
            <select
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md px-2 py-1 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
            >
              <option value="all">{t('proj.allGenres')}</option>
              {availableGenres.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          {/* Archive Toggle */}
          <button
            onClick={() => setIncludeArchived(!includeArchived)}
            className={`px-2.5 py-1 rounded-md transition-colors ${includeArchived ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 font-medium' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
          >
            {includeArchived ? t('proj.viewingArchived') : t('proj.showArchived')}
          </button>
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-neutral-400" />
          <span className="text-neutral-400">{t('proj.sort')}</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md px-2 py-1 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="updated">{t('proj.sortUpdated')}</option>
            <option value="created">{t('proj.sortCreated')}</option>
            <option value="alpha">{t('proj.sortAlpha')}</option>
            <option value="progress_high">{t('proj.sortHigh')}</option>
            <option value="progress_low">{t('proj.sortLow')}</option>
          </select>
        </div>
      </div>

      {/* Archived Mode Banner with Clear Exit */}
      {includeArchived && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs">
          <span className="font-medium text-amber-900 dark:text-amber-200">
            {t('proj.archivedBanner')}
          </span>
          <button
            type="button"
            onClick={() => setIncludeArchived(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1 font-medium text-amber-900 dark:text-amber-200 bg-white dark:bg-neutral-900 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('proj.backToActive')}</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {filteredProjects.length === 0 && (
        <div className="py-16 text-center rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
          <BookOpen className="w-10 h-10 mx-auto text-neutral-400 mb-3" />
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 mb-1">
            {t('proj.noMatchTitle')}
          </h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-5">
            {t('proj.noMatchDesc')}
          </p>
          <button
            onClick={() => { setSearchQuery(''); setSelectedStatus('all'); setSelectedGenre('all'); }}
            className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
          >
            {t('proj.resetFilters')}
          </button>
        </div>
      )}

      {/* Grid View */}
      {viewMode === 'grid' && filteredProjects.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className={`flex flex-col justify-between rounded-xl border shadow-xs transition-all overflow-hidden group ${
                project.isExample
                  ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/30 dark:bg-amber-950/15 hover:border-amber-400 dark:hover:border-amber-600 ring-1 ring-amber-200/70 dark:ring-amber-800/40'
                  : 'border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
              }`}
            >
              {/* Card Header with optional cover banner */}
              <div className="p-5 pb-3">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 overflow-hidden">
                    {project.coverImage ? (
                      <img
                        src={getOptimizedImageKitUrl(project.coverImage, {
                          width: 240,
                          quality: 82,
                          format: 'auto',
                        })}
                        alt={project.title}
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="w-12 aspect-[16/25] object-cover rounded shadow-xs shrink-0 cursor-pointer"
                        onClick={() => handleOpenProject(project.id)}
                      />
                    ) : (
                      <div
                        onClick={() => handleOpenProject(project.id)}
                        className="w-12 aspect-[16/25] rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-400 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <div className="flex items-center gap-2">
                        <h4
                          onClick={() => handleOpenProject(project.id)}
                          className="text-base font-semibold text-neutral-900 dark:text-neutral-50 hover:text-amber-600 dark:hover:text-amber-400 transition-colors line-clamp-1 cursor-pointer"
                        >
                          {project.title}
                        </h4>
                        {project.isExample && (
                          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700 shrink-0">
                            {t('example.badge')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5 truncate">
                        <span>{project.genre}</span>
                        <span className="mx-1" aria-hidden="true">·</span>
                        <span>{translateTemplate(language, project.template)}</span>
                      </div>
                      <div className="mt-1">
                        <StatusBadge status={project.status} size="sm" />
                      </div>
                    </div>
                  </div>

                  {/* Favorite Toggle Button */}
                  <button
                    onClick={() => toggleFavoriteProject(project.id)}
                    className="p-1 text-neutral-400 hover:text-amber-500 transition-colors"
                    title={project.isFavorite ? t('proj.removeFavorite') : t('proj.markFavorite')}
                  >
                    <Star
                      className={`w-4 h-4 ${project.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`}
                    />
                  </button>
                </div>

                <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed min-h-[2rem]">
                  {project.description || t('proj.noDescription')}
                </p>
              </div>

              {/* Progress & Metrics */}
              <div className="px-5 py-3 space-y-2.5 bg-neutral-50/50 dark:bg-neutral-800/20 border-t border-neutral-100 dark:border-neutral-800/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-500">{t('proj.overallCompleteness')}</span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {formatPercentage(project.overallCompleteness)}
                  </span>
                </div>
                <ProgressBar percentage={project.overallCompleteness} heightClass="h-2" />

                <div className="flex items-center justify-between text-xs text-neutral-500 pt-1 font-mono tabular-nums">
                  <span>
                    {project.currentWordCount.toLocaleString()} / {project.targetWordCount.toLocaleString()} {t('common.wordsShort')} ({formatPercentage(calculateExactPercentage(project.currentWordCount, project.targetWordCount))})
                  </span>
                  <span>{project.chapters?.length || 0} {t('proj.chsShort')} · {project.characters?.length || 0} {t('proj.charsShort')}</span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="px-5 py-2.5 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500">
                <span className="text-[11px]">
                  {t('proj.updated')} {new Date(project.updatedAt).toLocaleDateString(language === 'id' ? 'id-ID' : undefined)}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => duplicateProject(project.id)}
                    className="p-1 hover:text-neutral-900 dark:hover:text-neutral-200 transition-colors"
                    title={t('proj.duplicateProject')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => archiveProject(project.id)}
                    className="p-1 hover:text-neutral-900 dark:hover:text-neutral-200 transition-colors"
                    title={project.isArchived ? t('common.unarchive') : t('common.archive')}
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setProjectToDelete(project)}
                    className="p-1 hover:text-rose-600 transition-colors"
                    title={t('proj.deleteProject')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleOpenProject(project.id)}
                    className="ml-2 px-2.5 py-1 font-medium text-xs bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-md hover:bg-neutral-800 transition-colors"
                  >
                    {t('proj.open')}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && filteredProjects.length > 0 && (
        <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className={`flex items-center justify-between p-4 transition-colors group ${
                project.isExample
                  ? 'bg-amber-50/35 dark:bg-amber-950/15 hover:bg-amber-50/70 dark:hover:bg-amber-950/30'
                  : 'hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40'
              }`}
            >
              <div className="flex items-center gap-4 flex-1 min-w-0 pr-4">
                <button
                  onClick={() => toggleFavoriteProject(project.id)}
                  className="p-1 text-neutral-400 hover:text-amber-500 shrink-0"
                >
                  <Star className={`w-4 h-4 ${project.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
                </button>

                {project.coverImage ? (
                  <img
                    src={getOptimizedImageKitUrl(project.coverImage, {
                      width: 180,
                      quality: 82,
                      format: 'auto',
                    })}
                    alt={project.title}
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="w-9 aspect-[16/25] object-cover rounded shadow-xs shrink-0"
                  />
                ) : (
                  <div className="w-9 aspect-[16/25] rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4
                      onClick={() => handleOpenProject(project.id)}
                      className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors truncate cursor-pointer"
                    >
                      {project.title}
                    </h4>
                    {project.isExample && (
                      <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700 shrink-0">
                        {t('example.badge')}
                      </span>
                    )}
                    <StatusBadge status={project.status} size="sm" />
                  </div>
                  <p className="text-xs text-neutral-500 truncate mt-0.5">
                    {project.genre} · {project.currentWordCount.toLocaleString()} {t('dash.words')} · {project.chapters?.length || 0} {t('dash.chapters')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0">
                <div className="hidden md:block w-32">
                  <div className="flex justify-between text-xs font-mono tabular-nums text-neutral-600 dark:text-neutral-400 mb-1">
                    <span>{t('proj.progress')}</span>
                    <span>{formatPercentage(project.overallCompleteness)}</span>
                  </div>
                  <ProgressBar percentage={project.overallCompleteness} heightClass="h-1.5" />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => duplicateProject(project.id)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    title={t('common.duplicate')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => archiveProject(project.id)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    title={project.isArchived ? t('common.unarchive') : t('common.archive')}
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setProjectToDelete(project)}
                    className="p-1.5 text-neutral-400 hover:text-rose-600"
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleOpenProject(project.id)}
                    className="ml-2 px-3 py-1 text-xs font-medium bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors"
                  >
                    {t('proj.open')}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!projectToDelete}
        title={t('proj.deleteTitle')}
        message={
          language === 'id'
            ? `Apakah Anda yakin ingin menghapus "${projectToDelete?.title}" secara permanen? Semua bab, lembar karakter, dan catatan proyek ini akan ikut terhapus.`
            : `Are you sure you want to permanently delete "${projectToDelete?.title}"? All chapters, character sheets, and project notes will be removed.`
        }
        confirmLabel={t('proj.deleteConfirm')}
        isDestructive={true}
        onConfirm={() => {
          if (projectToDelete) {
            deleteProject(projectToDelete.id);
            setProjectToDelete(null);
          }
        }}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
};
