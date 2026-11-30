import React from 'react';
import { useApp } from '../../context/AppContext';
import { ProgressBar } from './ProgressBar';
import { calculateExactPercentage, formatPercentage } from '../../utils/completeness';
import { getLocaleForLanguage } from '../../utils/i18n';
import {
  Flame,
  LogIn,
  CheckCircle2,
  AlertCircle,
  Clock,
  Target,
  ArrowRight,
} from 'lucide-react';

interface StreakProgressPaneProps {
  compact?: boolean;
  onViewDetails?: () => void;
}

export const StreakProgressPane: React.FC<StreakProgressPaneProps> = ({
  compact = false,
  onViewDetails,
}) => {
  const { streakOverview, settings, language, t } = useApp();
  const { loginStreak, workingStreak, last7Days, todayWords } = streakOverview;

  const dateLocale = getLocaleForLanguage(language);
  const dailyGoal = Math.max(0, Number(settings.dailyGoal) || 0);
  const goalPercentage = dailyGoal > 0 ? calculateExactPercentage(todayWords, dailyGoal) : 0;

  const formatDays = (count: number) =>
    `${count} ${count === 1 ? t('dash.day') : t('dash.days')}`;

  return (
    <section className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500" />
            <span>{t('streak.paneTitle')}</span>
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('streak.paneSubtitle')}
          </p>
        </div>

        {onViewDetails && (
          <button
            type="button"
            onClick={onViewDetails}
            className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1 self-start sm:self-center shrink-0"
          >
            <span>{t('streak.viewDetails')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Actual Working Streak + Actual Login Streak Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Working Streak */}
        <div className="p-4 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>{t('streak.workingTitle')}</span>
            </span>

            {workingStreak.isActiveToday ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('streak.workedToday')}</span>
              </span>
            ) : workingStreak.atRiskToday ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{t('streak.writeToKeep')}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('streak.startToday')}</span>
              </span>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
              {formatDays(workingStreak.currentStreak)}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
              {t('streak.bestLabel')} {formatDays(workingStreak.bestStreak)}
            </span>
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
            {workingStreak.totalDays.toLocaleString(dateLocale)} {t('streak.totalWorkDays')}
          </div>
        </div>

        {/* Login Streak */}
        <div className="p-4 rounded-xl border border-sky-200/80 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
              <LogIn className="w-3.5 h-3.5 text-sky-500" />
              <span>{t('streak.loginTitle')}</span>
            </span>

            {loginStreak.isActiveToday ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('streak.loggedInToday')}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('streak.notLoggedInToday')}</span>
              </span>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-50">
              {formatDays(loginStreak.currentStreak)}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
              {t('streak.bestLabel')} {formatDays(loginStreak.bestStreak)}
            </span>
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
            {loginStreak.totalDays.toLocaleString(dateLocale)} {t('streak.totalLoginDays')}
          </div>
        </div>
      </div>

      {/* 7-Day Actual Login & Working Calendar Strip */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-neutral-700 dark:text-neutral-300">
            {t('streak.last7Days')}
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
              <span>{t('streak.legendWorked')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-400/80 inline-block" />
              <span>{t('streak.legendLoginOnly')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-neutral-200 dark:bg-neutral-700 inline-block" />
              <span>{t('streak.legendInactive')}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {last7Days.map((day) => {
            const [y, m, d] = day.dateKey.split('-').map(Number);
            const localDate = new Date(y, m - 1, d);
            const weekdayLabel = localDate.toLocaleDateString(dateLocale, { weekday: 'short' });
            const dayNumber = localDate.getDate();

            const statusLabel = day.worked
              ? t('streak.legendWorked')
              : day.loggedIn
              ? t('streak.legendLoginOnly')
              : t('streak.legendInactive');

            const tooltip = `${localDate.toLocaleDateString(dateLocale, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })} · ${statusLabel}${
              day.wordsAdded > 0
                ? ` · +${day.wordsAdded.toLocaleString(dateLocale)} ${t('common.words')}`
                : ''
            }`;

            const tileStyle = day.worked
              ? 'border-amber-400/90 dark:border-amber-500/80 bg-amber-500 text-white'
              : day.loggedIn
              ? 'border-sky-300 dark:border-sky-700 bg-sky-100/90 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200'
              : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 text-neutral-400 dark:text-neutral-500';

            return (
              <div
                key={day.dateKey}
                title={tooltip}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition-colors ${tileStyle} ${
                  day.isToday ? 'ring-2 ring-neutral-900/20 dark:ring-neutral-100/25' : ''
                }`}
              >
                <span className="text-[10px] font-medium uppercase tracking-wide opacity-85">
                  {weekdayLabel}
                </span>
                <span className="text-sm font-bold font-mono tabular-nums mt-0.5">
                  {dayNumber}
                </span>
                <div className="mt-1 h-3 flex items-center justify-center">
                  {day.worked ? (
                    <Flame className="w-3 h-3" />
                  ) : day.loggedIn ? (
                    <LogIn className="w-3 h-3" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-35" />
                  )}
                </div>
                {!compact && (
                  <span className="text-[10px] font-mono tabular-nums mt-0.5 opacity-90 truncate max-w-full">
                    {day.isToday
                      ? t('streak.today')
                      : day.wordsAdded > 0
                      ? `+${day.wordsAdded}`
                      : '—'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Today's Writing Goal Progress Bar */}
      {dailyGoal > 0 && (
        <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('streak.dailyGoalTitle')}</span>
              {goalPercentage >= 100 && (
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  · {t('streak.goalReached')}
                </span>
              )}
            </span>
            <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
              {todayWords.toLocaleString(dateLocale)} / {dailyGoal.toLocaleString(dateLocale)}{' '}
              {t('common.words')} ({formatPercentage(goalPercentage)})
            </span>
          </div>
          <ProgressBar percentage={goalPercentage} heightClass="h-2" />
        </div>
      )}
    </section>
  );
};
