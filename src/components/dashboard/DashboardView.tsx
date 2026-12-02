import React from 'react';
import { useApp } from '../../context/AppContext';
import { ProgressBar } from '../common/ProgressBar';
import { StatusBadge } from '../common/StatusBadge';
import { StreakProgressPane } from '../common/StreakProgressPane';
import {
  getNextStepRecommendation,
  calculateExactPercentage,
  formatPercentage,
} from '../../utils/completeness';
import {
  translateTemplate,
  getLocaleForLanguage,
  localizeActivityAction,
} from '../../utils/i18n';
import { getOptimizedImageKitUrl } from '../../utils/imagekit';
import {
  BookOpen,
  CheckCircle2,
  TrendingUp,
  Flame,
  ArrowRight,
  Clock,
  Sparkles,
  Calendar,
  PenTool,
  Plus,
  Compass,
} from 'lucide-react';

export const DashboardView: React.FC = () => {
  const {
    projects,
    activities,
    settings,
    streakOverview,
    setActivePage,
    setActiveProjectId,
    setActiveProjectTab,
    setIsNewProjectOpen,
    setIsAutoInputOpen,
    language,
    t,
  } = useApp();

  const dateLocale = getLocaleForLanguage(language);
  const activeProjects = projects.filter(p => !p.isArchived);
  const completedProjects = activeProjects.filter(p => p.status === 'Completed');
  const inProgressProjects = activeProjects.filter(p => p.status !== 'Completed');

  // Overall statistics
  const totalWords = activeProjects.reduce((sum, p) => sum + (p.currentWordCount || 0), 0);
  const avgCompleteness = activeProjects.length > 0
    ? Math.round(activeProjects.reduce((sum, p) => sum + (p.overallCompleteness || 0), 0) / activeProjects.length)
    : 0;

  // Words this week from actual local-calendar streak overview
  const wordsThisWeek = streakOverview.wordsLast7Days;
  const { workingStreak, loginStreak } = streakOverview;
  const formatDays = (count: number) => `${count} ${count === 1 ? t('dash.day') : t('dash.days')}`;

  // Recent projects sorted by updated
  const recentProjects = [...activeProjects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  // Top focus project for "Continue Writing"
  const topFocusProject = recentProjects.find(p => p.status !== 'Completed') || recentProjects[0];
  const nextStep = topFocusProject ? getNextStepRecommendation(topFocusProject, language) : null;

  const handleOpenProject = (id: string, tab: any = 'overview') => {
    setActiveProjectId(id);
    setActivePage('project-detail');
    setActiveProjectTab(tab);
  };

  if (activeProjects.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-center">
        <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <BookOpen className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-editorial font-bold text-neutral-900 dark:text-neutral-100 mb-2">
          {t('dash.emptyTitle')}
        </h2>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mb-8 leading-relaxed">
          {t('dash.emptyDesc')}
        </p>
        <button
          onClick={() => setIsNewProjectOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>{t('dash.createFirst')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* SECTION E: Continue Writing (Prominent Callout at the Top) */}
      {topFocusProject && nextStep && (
        <section className="relative overflow-hidden rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                <Compass className="w-4 h-4" />
                <span>{t('dash.nextMilestone')}</span>
                <span className="text-neutral-400" aria-hidden="true">·</span>
                <span className="text-neutral-600 dark:text-neutral-400">{topFocusProject.title}</span>
                {topFocusProject.isExample && (
                  <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700/80">
                    {t('example.badge')}
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-editorial font-bold text-neutral-900 dark:text-neutral-50">
                {nextStep.title}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {nextStep.description}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setIsAutoInputOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200/80 rounded-lg transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>{t('dash.quickLog')}</span>
              </button>
              <button
                onClick={() => handleOpenProject(topFocusProject.id, nextStep.tabTarget)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs"
              >
                <span>{nextStep.actionText}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SECTION A: Overall Writing Statistics */}
      {settings.dashboardWidgets.stats && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-1">{t('dash.totalStories')}</span>
            <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {activeProjects.length}
            </span>
            <span className="text-[11px] text-neutral-400 block mt-1">
              {completedProjects.length} {t('dash.completed')}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-1">{t('dash.activeStories')}</span>
            <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {inProgressProjects.length}
            </span>
            <span className="text-[11px] text-neutral-400 block mt-1">{t('dash.inActiveDrafting')}</span>
          </div>

          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-1">{t('dash.avgCompleteness')}</span>
            <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {avgCompleteness}%
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block mt-1">{t('dash.acrossAllArcs')}</span>
          </div>

          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-1">{t('dash.totalWords')}</span>
            <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {totalWords.toLocaleString()}
            </span>
            <span className="text-[11px] text-neutral-400 block mt-1">{t('dash.inManuscripts')}</span>
          </div>

          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-1">{t('dash.thisWeek')}</span>
            <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              +{wordsThisWeek.toLocaleString()}
            </span>
            <span className="text-[11px] text-neutral-400 block mt-1">{t('dash.wordsPenned')}</span>
          </div>

          <button
            type="button"
            onClick={() => { setActiveProjectId(null); setActivePage('progress'); }}
            className="text-left p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-amber-300 dark:hover:border-amber-700/70 transition-colors"
          >
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>{t('dash.writingStreak')}</span>
            </span>
            <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {formatDays(workingStreak.currentStreak)}
            </span>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-1 font-mono tabular-nums">
              {t('streak.loginShort')} {formatDays(loginStreak.currentStreak)}
            </span>
          </button>
        </section>
      )}

      {/* SECTION A2: Actual Login & Working Streak Progress Pane */}
      {settings.dashboardWidgets.streak && (
        <StreakProgressPane
          compact
          onViewDetails={() => {
            setActiveProjectId(null);
            setActivePage('progress');
          }}
        />
      )}

      {/* SECTION B: Project Completeness Breakdown */}
      {settings.dashboardWidgets.completeness && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              {t('dash.projectCompleteness')}
            </h3>
            <span className="text-xs text-neutral-400">
              {t('dash.derivedAuto')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentProjects.map((project) => (
              <div
                key={project.id}
                onClick={() => handleOpenProject(project.id)}
                className={`group relative flex flex-col justify-between p-5 rounded-xl border transition-all cursor-pointer shadow-xs ${
                  project.isExample
                    ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/35 dark:bg-amber-950/15 hover:border-amber-400 dark:hover:border-amber-600 ring-1 ring-amber-200/70 dark:ring-amber-800/40'
                    : 'border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-semibold text-neutral-900 dark:text-neutral-50 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors line-clamp-1">
                          {project.title}
                        </h4>
                        {project.isExample && (
                          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700 shrink-0">
                            {t('example.badge')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        <span>{project.genre}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{translateTemplate(language, project.template)}</span>
                      </div>
                    </div>
                    <StatusBadge status={project.status} size="sm" />
                  </div>

                  <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 mt-2 leading-relaxed mb-4">
                    {project.description || t('dash.noPremiseYet')}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-neutral-100 dark:border-neutral-800/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500">{t('dash.overallProgress')}</span>
                    <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                      {formatPercentage(project.overallCompleteness)}
                    </span>
                  </div>
                  <ProgressBar percentage={project.overallCompleteness} />

                  <div className="flex items-center justify-between text-xs text-neutral-400 pt-1 font-mono tabular-nums">
                    <span>
                      {project.currentWordCount.toLocaleString()} / {project.targetWordCount.toLocaleString()} {t('common.wordsShort')} ({formatPercentage(calculateExactPercentage(project.currentWordCount, project.targetWordCount))})
                    </span>
                    <span>{project.chapters?.length || 0} {t('dash.chapters')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2-Column Grid: Project Preview & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* SECTION C: Project List Preview (2 cols) */}
        {settings.dashboardWidgets.recentProjects && (
          <section className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                {t('dash.recentProjects')}
              </h3>
              <button
                onClick={() => { setActiveProjectId(null); setActivePage('projects'); }}
                className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1"
              >
                <span>{t('dash.viewAllProjects')} ({projects.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {recentProjects.slice(0, 4).map((project) => (
                <div
                  key={project.id}
                  onClick={() => handleOpenProject(project.id)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border transition-colors cursor-pointer group ${
                    project.isExample
                      ? 'border-amber-300/90 dark:border-amber-700/80 bg-amber-50/35 dark:bg-amber-950/15 hover:bg-amber-50/70 dark:hover:bg-amber-950/30'
                      : 'border-neutral-200/70 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3.5 overflow-hidden">
                    {project.coverImage ? (
                      <img
                        src={getOptimizedImageKitUrl(project.coverImage, {
                          width: 200,
                          quality: 82,
                          format: 'auto',
                        })}
                        alt={project.title}
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="w-10 aspect-[16/25] object-cover rounded shadow-xs shrink-0"
                      />
                    ) : (
                      <div className="w-10 aspect-[16/25] rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-400 flex items-center justify-center shrink-0">
                        <BookOpen className="w-5 h-5" />
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors truncate">
                          {project.title}
                        </span>
                        {project.isExample && (
                          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700 shrink-0">
                            {t('example.badge')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500 flex items-center gap-2 mt-0.5">
                        <span>{project.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{project.currentWordCount.toLocaleString()} {t('dash.words')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="hidden sm:block text-right">
                      <div className="text-xs font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                        {formatPercentage(project.overallCompleteness)}
                      </div>
                      <div className="w-20 mt-1">
                        <ProgressBar percentage={project.overallCompleteness} heightClass="h-1.5" />
                      </div>
                    </div>
                    <StatusBadge status={project.status} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECTION D: Recent Activity (1 col) */}
        {settings.dashboardWidgets.recentActivity && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                {t('dash.recentActivity')}
              </h3>
              <button
                onClick={() => { setActiveProjectId(null); setActivePage('progress'); }}
                className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
              >
                {t('dash.allHistory')}
              </button>
            </div>

            <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 divide-y divide-neutral-100 dark:divide-neutral-800/60">
              {activities.slice(0, 5).map((act) => (
                <div key={act.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100 leading-snug">
                      {localizeActivityAction(language, act.action)}
                    </p>
                    {act.wordsAdded > 0 && (
                      <span className="text-[11px] font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                        +{act.wordsAdded.toLocaleString(dateLocale)} {t('common.wordsShort')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                    <span className="truncate">{act.projectName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">
                      {new Date(act.timestamp).toLocaleDateString(dateLocale, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              ))}
              {activities.length === 0 && (
                <div className="py-6 text-center text-xs text-neutral-400">
                  {t('overview.noActivityYet')}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
