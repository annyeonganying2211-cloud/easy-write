import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { StreakProgressPane } from '../common/StreakProgressPane';
import {
  getLocaleForLanguage,
  localizeActivityAction,
  localizeActivityDetails,
} from '../../utils/i18n';
import {
  Flame,
  TrendingUp,
  Calendar,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';

export const ActivityProgressView: React.FC = () => {
  const {
    activities,
    projects,
    streakOverview,
    undoActivity,
    setActiveProjectId,
    setActivePage,
    language,
    t,
  } = useApp();

  const dateLocale = getLocaleForLanguage(language);
  const { workingStreak, loginStreak, totalWordsLogged, dailyAverageWords } = streakOverview;
  const formatDays = (count: number) => `${count} ${count === 1 ? t('dash.day') : t('dash.days')}`;

  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'chapter' | 'character' | 'words'>('all');

  const filteredActivities = useMemo(() => {
    return activities.filter(a => {
      if (selectedProjectId !== 'all' && a.projectId !== selectedProjectId) return false;
      if (selectedFilter === 'chapter' && a.objectType !== 'chapter') return false;
      if (selectedFilter === 'character' && a.objectType !== 'character') return false;
      if (selectedFilter === 'words' && a.wordsAdded <= 0) return false;
      return true;
    });
  }, [activities, selectedProjectId, selectedFilter]);

  // Group activities by date
  const groupedByDate = useMemo(() => {
    const groups: Record<string, typeof activities> = {};
    filteredActivities.forEach(a => {
      const dateStr = new Date(a.timestamp).toLocaleDateString(dateLocale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(a);
    });
    return groups;
  }, [filteredActivities, dateLocale]);

  // Chart data: 7 local calendar days word counts from streakOverview
  const last7DaysData = useMemo(() => {
    return streakOverview.last7Days.map((day) => {
      const [y, m, d] = day.dateKey.split('-').map(Number);
      const localDate = new Date(y, m - 1, d);
      return {
        dateKey: day.dateKey,
        label: localDate.toLocaleDateString(dateLocale, { weekday: 'short' }),
        words: day.wordsAdded,
        isToday: day.isToday,
      };
    });
  }, [streakOverview.last7Days, dateLocale]);

  const maxWordsInChart = Math.max(100, ...last7DaysData.map(d => d.words));

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* Actual Login & Working Streak Progress Pane */}
      <StreakProgressPane />

      {/* Writing Progress Overview Header Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1">
            <Flame className="w-4 h-4 text-amber-500" />
            <span>{t('dash.writingStreak')}</span>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
            {formatDays(workingStreak.currentStreak)}
          </div>
          <p className="text-xs text-neutral-500 mt-1 font-mono tabular-nums">
            {t('activity.bestStreak')} {formatDays(workingStreak.bestStreak)} · {t('streak.loginShort')} {formatDays(loginStreak.currentStreak)}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <span>{t('activity.totalWordsPenned')}</span>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
            {totalWordsLogged.toLocaleString(dateLocale)}
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            {t('activity.sessionsPrefix')} {activities.length} {t('activity.sessionsSuffix')}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1">
            <Calendar className="w-4 h-4 text-sky-500" />
            <span>{t('activity.dailyAvg')}</span>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
            {dailyAverageWords.toLocaleString(dateLocale)} {t('activity.wPerDay')}
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            {dailyAverageWords > 0 ? t('activity.healthyRhythm') : t('activity.noWritingYet')}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1">
            <CheckCircle2 className="w-4 h-4 text-indigo-500" />
            <span>{t('activity.activeManuscripts')}</span>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
            {projects.filter(p => !p.isArchived).length}
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            {t('activity.inProgressRevising')}
          </p>
        </div>
      </div>

      {/* Lightweight Chart: Last 7 Days Word Progress */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('activity.velocityTitle')}
            </h3>
            <p className="text-xs text-neutral-500">
              {t('activity.velocityDesc')}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {last7DaysData.reduce((s, d) => s + d.words, 0).toLocaleString(dateLocale)} {t('activity.wordsTotal')}
          </span>
        </div>

        <div className="pt-6 pb-2">
          <div className="h-40 flex items-end justify-between gap-3 px-2">
            {last7DaysData.map((d) => {
              const heightPercent =
                d.words > 0 ? Math.max(8, Math.round((d.words / maxWordsInChart) * 100)) : 0;
              return (
                <div key={d.dateKey} className="flex-1 flex flex-col items-center gap-2 group">
                  <span className="text-[10px] font-mono tabular-nums text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-neutral-100 transition-colors">
                    {d.words > 0 ? `${d.words.toLocaleString(dateLocale)}${language === 'id' ? ' ' : ''}${t('common.wordsShort')}` : '—'}
                  </span>
                  <div className="w-full bg-neutral-100 dark:bg-neutral-800 rounded-t-md overflow-hidden h-32 flex items-end">
                    {heightPercent > 0 ? (
                      <div
                        className="w-full bg-amber-600 dark:bg-amber-500 rounded-t-md transition-all duration-500 group-hover:opacity-85"
                        style={{ height: `${heightPercent}%` }}
                      />
                    ) : (
                      <div className="w-full h-0.5 bg-neutral-200 dark:bg-neutral-700" />
                    )}
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      d.isToday
                        ? 'text-amber-700 dark:text-amber-400 font-semibold'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Activity Timeline Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-neutral-400">{t('char.story')}</span>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">{t('char.allStories')}</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ['all', t('activity.filterAll')],
              ['chapter', t('activity.filterChapter')],
              ['character', t('activity.filterCharacter')],
              ['words', t('activity.filterWords')],
            ] as const
          ).map(([f, label]) => (
            <button
              key={f}
              onClick={() => setSelectedFilter(f)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                selectedFilter === f
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                  : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Activity Timeline Groups */}
      <div className="space-y-6">
        {Object.entries(groupedByDate).map(([dateLabel, items]) => (
          <div key={dateLabel} className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                {dateLabel}
              </span>
              <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
            </div>

            <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden shadow-xs">
              {items.map((act) => {
                const localizedAction = localizeActivityAction(language, act.action);
                const localizedDetails = localizeActivityDetails(language, act.details);
                return (
                  <div
                    key={act.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/20 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                          {localizedAction}
                        </span>
                        {act.progressDelta > 0 && (
                          <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                            +{act.progressDelta}% {t('activity.overall')}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => {
                            setActiveProjectId(act.projectId);
                            setActivePage('project-detail');
                          }}
                          className="font-medium hover:underline text-neutral-700 dark:text-neutral-300"
                        >
                          {act.projectName}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(act.timestamp).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}</span>
                        {localizedDetails && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="italic">{localizedDetails}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
                      {act.wordsAdded > 0 && (
                        <span className="text-xs font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60">
                          +{act.wordsAdded.toLocaleString(dateLocale)} {t('dash.words')}
                        </span>
                      )}

                      {act.undoData && (
                        <button
                          onClick={() => undoActivity(act.id)}
                          className="text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 flex items-center gap-1 p-1"
                          title={t('activity.revertTooltip')}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('common.undo')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {filteredActivities.length === 0 && (
          <div className="py-12 text-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
            <p className="text-sm text-neutral-500">
              {t('activity.noActivityMatch')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
