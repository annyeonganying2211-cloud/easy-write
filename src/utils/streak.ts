import { Activity, UserSettings } from '../types';

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_TRACKED_DATES = 366;

export interface SingleStreakMetrics {
  currentStreak: number;
  bestStreak: number;
  isActiveToday: boolean;
  atRiskToday: boolean; // Active yesterday, not yet active today
  totalDays: number;
  lastActiveDate: string | null;
  dates: string[];
}

export interface StreakDayPoint {
  dateKey: string;
  isToday: boolean;
  loggedIn: boolean;
  worked: boolean;
  wordsAdded: number;
}

export interface StreakOverview {
  todayKey: string;
  loginStreak: SingleStreakMetrics;
  workingStreak: SingleStreakMetrics;
  last7Days: StreakDayPoint[];
  todayWords: number;
  wordsLast7Days: number;
  totalWordsLogged: number;
  dailyAverageWords: number;
  activeWritingDaysLast7: number;
}

/**
 * Formats a Date or ISO timestamp into a local calendar date key (YYYY-MM-DD).
 * Using local calendar dates ensures streaks roll over at the author's local midnight.
 */
export function toLocalDateKey(input: Date | string | number = new Date()): string {
  if (typeof input === 'string' && DATE_KEY_PATTERN.test(input.trim())) {
    return input.trim();
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return formatLocalYMD(now);
  }
  return formatLocalYMD(d);
}

function formatLocalYMD(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Safely shifts a YYYY-MM-DD local date key by deltaDays without DST or UTC drift.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  if (!DATE_KEY_PATTERN.test(dateKey)) {
    return toLocalDateKey();
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(y, m - 1, d + deltaDays);
  return formatLocalYMD(shifted);
}

/**
 * Validates, deduplicates, sorts ascending, and caps a list of YYYY-MM-DD date keys.
 */
export function normalizeDateKeys(
  rawDates: unknown,
  maxItems: number = MAX_TRACKED_DATES
): string[] {
  if (!Array.isArray(rawDates)) return [];
  const unique = new Set<string>();
  for (const item of rawDates) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (DATE_KEY_PATTERN.test(trimmed)) {
        unique.add(trimmed);
      }
    }
  }
  const sorted = Array.from(unique).sort();
  if (sorted.length <= maxItems) return sorted;
  return sorted.slice(sorted.length - maxItems);
}

/**
 * Appends a single YYYY-MM-DD date key to an existing list and returns the normalized array.
 */
export function appendDateKey(
  existing: string[] | undefined,
  dateKey: string,
  maxItems: number = MAX_TRACKED_DATES
): string[] {
  const base = Array.isArray(existing) ? existing : [];
  return normalizeDateKeys([...base, dateKey], maxItems);
}

/**
 * Computes current streak, all-time best streak, today's status, and at-risk status
 * from a set of real YYYY-MM-DD local calendar dates.
 */
export function computeSingleStreak(
  rawDates: string[],
  storedBest = 0,
  todayKey: string = toLocalDateKey()
): SingleStreakMetrics {
  const dates = normalizeDateKeys(rawDates, MAX_TRACKED_DATES * 4);
  const dateSet = new Set(dates);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  const isActiveToday = dateSet.has(todayKey);
  const hasYesterday = dateSet.has(yesterdayKey);

  // Current streak is alive if active today OR yesterday (at risk until completed today)
  let currentStreak = 0;
  let cursor = isActiveToday ? todayKey : hasYesterday ? yesterdayKey : null;
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  const atRiskToday = !isActiveToday && hasYesterday && currentStreak > 0;

  // Compute longest consecutive calendar run across all recorded dates
  let longestRun = 0;
  let running = 0;
  let prev: string | null = null;
  for (const d of dates) {
    if (prev && shiftDateKey(prev, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestRun) longestRun = running;
    prev = d;
  }

  const safeStoredBest = Number.isFinite(Number(storedBest)) ? Math.max(0, Math.floor(Number(storedBest))) : 0;
  const bestStreak = Math.max(longestRun, safeStoredBest, currentStreak);

  return {
    currentStreak,
    bestStreak,
    isActiveToday,
    atRiskToday,
    totalDays: dates.length,
    lastActiveDate: dates.length > 0 ? dates[dates.length - 1] : null,
    dates,
  };
}

/**
 * Computes full actual login streak, working streak, 7-day breakdown, and real writing averages.
 */
export function computeStreakOverview(
  settings: UserSettings,
  activities: Activity[],
  todayKey: string = toLocalDateKey()
): StreakOverview {
  // Real working dates come from persisted settings.workingDates + actual user activity logs
  const activityDateKeys: string[] = [];
  const wordsByDate = new Map<string, number>();

  for (const act of activities) {
    const dayKey = toLocalDateKey(act.timestamp);
    activityDateKeys.push(dayKey);
    const added = Math.max(0, Number(act.wordsAdded) || 0);
    if (added > 0) {
      wordsByDate.set(dayKey, (wordsByDate.get(dayKey) || 0) + added);
    }
  }

  const workingDateKeys = normalizeDateKeys(
    [...(settings.workingDates || []), ...activityDateKeys],
    MAX_TRACKED_DATES * 2
  );

  // Any day the user did real work in their authenticated account also counts as a real login day
  const loginDateKeys = normalizeDateKeys(
    [...(settings.loginDates || []), ...workingDateKeys],
    MAX_TRACKED_DATES * 2
  );

  const workingStreak = computeSingleStreak(
    workingDateKeys,
    settings.bestWorkingStreak || 0,
    todayKey
  );
  const loginStreak = computeSingleStreak(
    loginDateKeys,
    settings.bestLoginStreak || 0,
    todayKey
  );

  const loginSet = new Set(loginStreak.dates);
  const workingSet = new Set(workingStreak.dates);

  const last7Days: StreakDayPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const dateKey = shiftDateKey(todayKey, -i);
    last7Days.push({
      dateKey,
      isToday: dateKey === todayKey,
      loggedIn: loginSet.has(dateKey),
      worked: workingSet.has(dateKey),
      wordsAdded: wordsByDate.get(dateKey) || 0,
    });
  }

  const todayWords = wordsByDate.get(todayKey) || 0;
  const wordsLast7Days = last7Days.reduce((sum, d) => sum + d.wordsAdded, 0);
  const activeWritingDaysLast7 = last7Days.filter((d) => d.worked || d.wordsAdded > 0).length;
  const totalWordsLogged = activities.reduce(
    (sum, a) => sum + Math.max(0, Number(a.wordsAdded) || 0),
    0
  );

  // Compute genuine daily average across active working days (never hardcoded)
  const daysWithWordsLast7 = last7Days.filter((d) => d.wordsAdded > 0).length;
  let dailyAverageWords = 0;
  if (wordsLast7Days > 0 && activeWritingDaysLast7 > 0) {
    dailyAverageWords = Math.round(
      wordsLast7Days / Math.max(daysWithWordsLast7, activeWritingDaysLast7)
    );
  } else if (totalWordsLogged > 0 && wordsByDate.size > 0) {
    dailyAverageWords = Math.round(totalWordsLogged / wordsByDate.size);
  }

  return {
    todayKey,
    loginStreak,
    workingStreak,
    last7Days,
    todayWords,
    wordsLast7Days,
    totalWordsLogged,
    dailyAverageWords,
    activeWritingDaysLast7,
  };
}
