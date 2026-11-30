import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Project,
  Activity,
  UserSettings,
  ProjectStatus,
  ProjectTemplate,
  ThemePreference,
  Chapter,
  ChapterSnapshot,
  ChapterSnapshotSource,
  ChapterFormatting,
} from '../types';
import {
  normalizeDateKeys,
  toLocalDateKey,
  MAX_TRACKED_DATES,
} from './streak';

// Validation constants synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX: 128,
  AUTHOR_MAX: 120,
  TITLE_MAX: 200,
  SUBTITLE_MAX: 300,
  DESCRIPTION_MAX: 5000,
  GENRE_MAX: 100,
  DATE_MAX: 40,
  URL_MAX: 1000,
  ALT_MAX: 300,
  COLOR_MAX: 32,
  TAGS_MAX: 25,
  TAG_ITEM_MAX: 64,
  COMPONENTS_MAX: 20,
  ITEMS_MAX: 200,
  CHAPTERS_MAX: 500,
  ACTION_MAX: 500,
  DETAILS_MAX: 1000,
  TIMESTAMP_MAX: 64,
  PLOT_OUTLINE_MAX: 20000,
  CHAPTER_CONTENT_MAX: 350000,
  CHAPTER_HTML_MAX: 500000,
  CHAPTER_DOC_SAFE_UTF8_BYTES: 920000,
  ACTIVITY_UNDO_SAFE_BYTES: 250000,
  SNAPSHOT_CONTENT_MAX: 300000,
  SNAPSHOT_HTML_MAX: 450000,
  SNAPSHOT_LABEL_MAX: 120,
} as const;

export interface ChapterContentRecord {
  id: string;
  projectId: string;
  chapterId: string;
  content: string;
  contentHtml?: string;
  formatting?: ChapterFormatting;
  wordCount: number;
  updatedAt: string;
}

const VALID_SNAPSHOT_SOURCES: ChapterSnapshotSource[] = ['auto', 'manual', 'restore-backup'];

const VALID_PROJECT_STATUSES: ProjectStatus[] = [
  'Idea',
  'Planning',
  'Drafting',
  'Revising',
  'Completed',
  'On Hold',
];

const VALID_PROJECT_TEMPLATES: ProjectTemplate[] = [
  'Novel',
  'Short Story',
  'Fanfiction',
  'Script',
  'Poetry',
  'Custom',
];

const VALID_OBJECT_TYPES: Activity['objectType'][] = [
  'project',
  'chapter',
  'character',
  'worldbuilding',
  'note',
  'plot',
  'status',
  'wordcount',
];

const VALID_THEMES: ThemePreference[] = ['light', 'dark', 'system'];

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

export function sanitizeId(rawId: string, prefix: string): string {
  const cleaned = String(rawId ?? '')
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, BLUEPRINT_LIMITS.ID_MAX);
  if (cleaned.length > 0 && BLUEPRINT_LIMITS.ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${randomSuffix}`;
}

export function generateStableId(prefix: string): string {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${randomSuffix}`;
}

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function utf8ByteLength(str: string): number {
  if (!str) return 0;
  if (utf8Encoder) return utf8Encoder.encode(str).length;
  return unescape(encodeURIComponent(str)).length;
}

function clampStringByUtf8Bytes(str: string, maxChars: number, maxBytes: number): string {
  let out = str.length > maxChars ? str.slice(0, maxChars) : str;
  if (utf8ByteLength(out) <= maxBytes) return out;
  // Binary search the longest prefix fitting within maxBytes
  let lo = 0;
  let hi = out.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (utf8ByteLength(out.slice(0, mid)) <= maxBytes) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return out.slice(0, lo);
}

export function makeChapterContentKey(projectId: string, chapterId: string): string {
  return `${sanitizeId(projectId, 'proj')}::${sanitizeId(chapterId, 'ch')}`;
}

export function getChapterContentDocId(projectId: string, chapterId: string): string {
  const safeProjectId = sanitizeId(projectId, 'proj');
  const safeChapterId = sanitizeId(chapterId, 'ch');
  const combined = `${safeProjectId}__${safeChapterId}`;
  if (combined.length <= BLUEPRINT_LIMITS.ID_MAX) {
    return combined;
  }
  // Deterministic FNV-1a 32-bit hash suffix to guarantee <= 128 chars without collisions
  let hash = 0x811c9dc5;
  for (let i = 0; i < combined.length; i++) {
    hash ^= combined.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const hashHex = hash.toString(16).padStart(8, '0');
  return `chc_${safeProjectId.slice(0, 50)}_${safeChapterId.slice(0, 50)}_${hashHex}`;
}

/**
 * Produces a lightweight chapter metadata record without heavy inline draft prose
 * so /projects/{projectId} stays tiny even with hundreds of long chapters.
 */
function stripChapterBodyForIndex(chapter: Chapter): Omit<Chapter, 'content' | 'contentHtml'> {
  const { content: _content, contentHtml: _contentHtml, ...meta } = chapter;
  return {
    ...meta,
    title: clampString(chapter.title ?? '', BLUEPRINT_LIMITS.TITLE_MAX),
    summary: clampString(chapter.summary ?? '', 5000),
    ...(chapter.notes !== undefined ? { notes: clampString(chapter.notes, 20000) } : {}),
  };
}

export function stripProjectBodiesForSnapshot(project: Project): Project {
  return {
    ...project,
    chapters: Array.isArray(project.chapters)
      ? project.chapters.slice(0, BLUEPRINT_LIMITS.CHAPTERS_MAX).map((ch) => ({
          ...stripChapterBodyForIndex(ch),
        }))
      : [],
  };
}

/**
 * Recursively strips undefined values and oversized data: URIs so Firestore
 * payloads stay clean and within the 1MB document limit.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    if (value instanceof Timestamp) return value;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (typeof v === 'string' && v.startsWith('data:image/') && v.length > BLUEPRINT_LIMITS.URL_MAX) {
        // Never write raw base64 image blobs into Firestore documents
        continue;
      }
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

function sanitizeImageUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:image/')) {
    return undefined;
  }
  return trimmed.slice(0, BLUEPRINT_LIMITS.URL_MAX);
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as any).toDate === 'function') {
    return (val as any).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function buildSanitizedProjectFields(project: Project) {
  const safeTitle = clampString(project.title?.trim() || 'Untitled Project', BLUEPRINT_LIMITS.TITLE_MAX, 'Untitled Project');
  const safeStatus: ProjectStatus = VALID_PROJECT_STATUSES.includes(project.status) ? project.status : 'Planning';
  const safeTemplate: ProjectTemplate = VALID_PROJECT_TEMPLATES.includes(project.template) ? project.template : 'Novel';
  const safeTags = Array.isArray(project.tags)
    ? project.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .slice(0, BLUEPRINT_LIMITS.TAGS_MAX)
        .map((t) => t.trim().slice(0, BLUEPRINT_LIMITS.TAG_ITEM_MAX))
    : [];

  const safeComponents = Array.isArray(project.components)
    ? stripUndefinedDeep(project.components.slice(0, BLUEPRINT_LIMITS.COMPONENTS_MAX))
    : [];
  const safeChapters = Array.isArray(project.chapters)
    ? stripUndefinedDeep(
        project.chapters
          .slice(0, BLUEPRINT_LIMITS.CHAPTERS_MAX)
          .map((ch) => stripChapterBodyForIndex(ch))
      )
    : [];
  const safeCharacters = Array.isArray(project.characters)
    ? stripUndefinedDeep(project.characters.slice(0, BLUEPRINT_LIMITS.ITEMS_MAX))
    : [];
  const safeWorldbuilding = Array.isArray(project.worldbuilding)
    ? stripUndefinedDeep(project.worldbuilding.slice(0, BLUEPRINT_LIMITS.ITEMS_MAX))
    : [];
  const safeNotes = Array.isArray(project.notes)
    ? stripUndefinedDeep(project.notes.slice(0, BLUEPRINT_LIMITS.ITEMS_MAX))
    : [];
  const safePlotPoints = Array.isArray(project.plotPoints)
    ? stripUndefinedDeep(project.plotPoints.slice(0, BLUEPRINT_LIMITS.ITEMS_MAX))
    : [];

  const payload: Record<string, unknown> = {
    title: safeTitle.length > 0 ? safeTitle : 'Untitled Project',
    subtitle: clampString(project.subtitle ?? '', BLUEPRINT_LIMITS.SUBTITLE_MAX),
    description: clampString(project.description ?? '', BLUEPRINT_LIMITS.DESCRIPTION_MAX),
    genre: clampString(project.genre ?? 'Fiction', BLUEPRINT_LIMITS.GENRE_MAX, 'Fiction'),
    status: safeStatus,
    template: safeTemplate,
    targetWordCount: clampNumber(project.targetWordCount, 0, 10000000, 50000),
    currentWordCount: clampNumber(project.currentWordCount, 0, 10000000, 0),
    targetChapterCount: clampNumber(project.targetChapterCount, 0, 1000, 10),
    currentChapterCount: clampNumber(project.currentChapterCount, 0, 1000, 0),
    targetCompletionDate: clampString(project.targetCompletionDate ?? '', BLUEPRINT_LIMITS.DATE_MAX),
    dailyWritingGoal: clampNumber(project.dailyWritingGoal, 0, 100000, 500),
    coverImage: sanitizeImageUrl(project.coverImage) ?? '',
    coverImageId: clampString(project.coverImageId ?? '', BLUEPRINT_LIMITS.ID_MAX),
    coverImageAlt: clampString(project.coverImageAlt ?? '', BLUEPRINT_LIMITS.ALT_MAX),
    projectColor: clampString(project.projectColor || '#d97706', BLUEPRINT_LIMITS.COLOR_MAX, '#d97706'),
    tags: safeTags,
    isFavorite: Boolean(project.isFavorite),
    isArchived: Boolean(project.isArchived),
    isExample: Boolean(project.isExample),
    overallCompleteness: clampNumber(project.overallCompleteness, 0, 100, 0),
    components: safeComponents,
    chapters: safeChapters,
    characters: safeCharacters,
    worldbuilding: safeWorldbuilding,
    notes: safeNotes,
    plotOutline: clampString(project.plotOutline ?? '', BLUEPRINT_LIMITS.PLOT_OUTLINE_MAX),
    plotPoints: safePlotPoints,
  };

  return payload;
}

function docToProject(id: string, data: Record<string, unknown>): Project {
  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Untitled Project',
    subtitle: typeof data.subtitle === 'string' && data.subtitle ? data.subtitle : undefined,
    description: typeof data.description === 'string' ? data.description : '',
    genre: typeof data.genre === 'string' ? data.genre : 'Fiction',
    status: VALID_PROJECT_STATUSES.includes(data.status as ProjectStatus)
      ? (data.status as ProjectStatus)
      : 'Planning',
    template: VALID_PROJECT_TEMPLATES.includes(data.template as ProjectTemplate)
      ? (data.template as ProjectTemplate)
      : 'Novel',
    targetWordCount: Number(data.targetWordCount) || 50000,
    currentWordCount: Number(data.currentWordCount) || 0,
    targetChapterCount: Number(data.targetChapterCount) || 10,
    currentChapterCount: Number(data.currentChapterCount) || 0,
    targetCompletionDate:
      typeof data.targetCompletionDate === 'string' && data.targetCompletionDate
        ? data.targetCompletionDate
        : undefined,
    dailyWritingGoal: Number(data.dailyWritingGoal) || 500,
    coverImage:
      typeof data.coverImage === 'string' && data.coverImage ? data.coverImage : undefined,
    coverImageId:
      typeof data.coverImageId === 'string' && data.coverImageId ? data.coverImageId : undefined,
    coverImageAlt:
      typeof data.coverImageAlt === 'string' && data.coverImageAlt ? data.coverImageAlt : undefined,
    projectColor: typeof data.projectColor === 'string' ? data.projectColor : '#d97706',
    tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
    isFavorite: Boolean(data.isFavorite),
    isArchived: Boolean(data.isArchived),
    isExample: Boolean(data.isExample),
    overallCompleteness: Number(data.overallCompleteness) || 0,
    components: Array.isArray(data.components) ? (data.components as Project['components']) : [],
    chapters: Array.isArray(data.chapters) ? (data.chapters as Project['chapters']) : [],
    characters: Array.isArray(data.characters) ? (data.characters as Project['characters']) : [],
    worldbuilding: Array.isArray(data.worldbuilding)
      ? (data.worldbuilding as Project['worldbuilding'])
      : [],
    notes: Array.isArray(data.notes) ? (data.notes as Project['notes']) : [],
    plotOutline: typeof data.plotOutline === 'string' ? data.plotOutline : '',
    plotPoints: Array.isArray(data.plotPoints) ? (data.plotPoints as Project['plotPoints']) : [],
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function docToActivity(id: string, data: Record<string, unknown>): Activity {
  return {
    id,
    projectId: typeof data.projectId === 'string' ? data.projectId : '',
    projectName: typeof data.projectName === 'string' ? data.projectName : 'Project',
    timestamp:
      typeof data.timestamp === 'string' && data.timestamp
        ? data.timestamp
        : timestampToIso(data.createdAt),
    action: typeof data.action === 'string' ? data.action : 'Updated project',
    objectType: VALID_OBJECT_TYPES.includes(data.objectType as Activity['objectType'])
      ? (data.objectType as Activity['objectType'])
      : 'project',
    objectTitle:
      typeof data.objectTitle === 'string' && data.objectTitle ? data.objectTitle : undefined,
    wordsAdded: Number(data.wordsAdded) || 0,
    progressDelta: Number(data.progressDelta) || 0,
    details: typeof data.details === 'string' && data.details ? data.details : undefined,
    undoData: data.undoData && typeof data.undoData === 'object' ? data.undoData : undefined,
  };
}

function docToUserSettings(data: Record<string, unknown>, fallback: UserSettings): UserSettings {
  const widgets = (data.dashboardWidgets as Partial<UserSettings['dashboardWidgets']>) || {};
  return {
    authorName: typeof data.authorName === 'string' ? data.authorName : fallback.authorName,
    penName: typeof data.penName === 'string' ? data.penName : fallback.penName,
    dailyGoal: clampNumber(data.dailyGoal, 0, 100000, fallback.dailyGoal),
    themePreference: VALID_THEMES.includes(data.themePreference as ThemePreference)
      ? (data.themePreference as ThemePreference)
      : fallback.themePreference,
    sidebarCollapsed:
      typeof data.sidebarCollapsed === 'boolean'
        ? data.sidebarCollapsed
        : fallback.sidebarCollapsed,
    dashboardWidgets: {
      stats: widgets.stats ?? fallback.dashboardWidgets.stats,
      completeness: widgets.completeness ?? fallback.dashboardWidgets.completeness,
      recentProjects: widgets.recentProjects ?? fallback.dashboardWidgets.recentProjects,
      recentActivity: widgets.recentActivity ?? fallback.dashboardWidgets.recentActivity,
      continueWriting: widgets.continueWriting ?? fallback.dashboardWidgets.continueWriting,
      streak: widgets.streak ?? fallback.dashboardWidgets.streak,
      chart: widgets.chart ?? fallback.dashboardWidgets.chart,
    },
    loginDates: normalizeDateKeys(data.loginDates ?? fallback.loginDates, MAX_TRACKED_DATES),
    workingDates: normalizeDateKeys(data.workingDates ?? fallback.workingDates, MAX_TRACKED_DATES),
    bestLoginStreak: clampNumber(data.bestLoginStreak, 0, 10000, fallback.bestLoginStreak ?? 0),
    bestWorkingStreak: clampNumber(data.bestWorkingStreak, 0, 10000, fallback.bestWorkingStreak ?? 0),
  };
}

// ============================================================================
// User Profile / Settings Operations (/users/{userId})
// ============================================================================

export async function ensureUserProfileInFirestore(
  userId: string,
  defaults: UserSettings
): Promise<{ isNewUser: boolean; settings: UserSettings }> {
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return {
        isNewUser: false,
        settings: docToUserSettings(snap.data() as Record<string, unknown>, defaults),
      };
    }

    const todayKey = toLocalDateKey();
    const initialLoginDates = normalizeDateKeys(
      [...(defaults.loginDates || []), todayKey],
      MAX_TRACKED_DATES
    );
    const initialWorkingDates = normalizeDateKeys(defaults.workingDates || [], MAX_TRACKED_DATES);
    const initialBestLogin = Math.max(1, clampNumber(defaults.bestLoginStreak, 0, 10000, 1));
    const initialBestWorking = clampNumber(defaults.bestWorkingStreak, 0, 10000, 0);

    const createPayload = {
      ownerId: userId,
      authorName: clampString(defaults.authorName, BLUEPRINT_LIMITS.AUTHOR_MAX, 'Author'),
      penName: clampString(defaults.penName, BLUEPRINT_LIMITS.AUTHOR_MAX, 'Writer'),
      dailyGoal: clampNumber(defaults.dailyGoal, 0, 100000, 1000),
      themePreference: VALID_THEMES.includes(defaults.themePreference)
        ? defaults.themePreference
        : 'system',
      sidebarCollapsed: Boolean(defaults.sidebarCollapsed),
      dashboardWidgets: {
        stats: Boolean(defaults.dashboardWidgets.stats),
        completeness: Boolean(defaults.dashboardWidgets.completeness),
        recentProjects: Boolean(defaults.dashboardWidgets.recentProjects),
        recentActivity: Boolean(defaults.dashboardWidgets.recentActivity),
        continueWriting: Boolean(defaults.dashboardWidgets.continueWriting),
        streak: Boolean(defaults.dashboardWidgets.streak),
        chart: Boolean(defaults.dashboardWidgets.chart),
      },
      loginDates: initialLoginDates,
      workingDates: initialWorkingDates,
      bestLoginStreak: initialBestLogin,
      bestWorkingStreak: initialBestWorking,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, createPayload);
    return {
      isNewUser: true,
      settings: {
        ...defaults,
        loginDates: initialLoginDates,
        workingDates: initialWorkingDates,
        bestLoginStreak: initialBestLogin,
        bestWorkingStreak: initialBestWorking,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToUserProfile(
  userId: string,
  fallback: UserSettings,
  onData: (settings: UserSettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}`;
  return onSnapshot(
    doc(db, 'users', userId),
    (snap) => {
      if (snap.exists()) {
        onData(docToUserSettings(snap.data() as Record<string, unknown>, fallback));
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function updateUserProfileInFirestore(
  userId: string,
  updates: Partial<UserSettings>
): Promise<void> {
  const path = `users/${userId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.authorName !== undefined) {
    payload.authorName = clampString(updates.authorName, BLUEPRINT_LIMITS.AUTHOR_MAX);
  }
  if (updates.penName !== undefined) {
    payload.penName = clampString(updates.penName, BLUEPRINT_LIMITS.AUTHOR_MAX);
  }
  if (updates.dailyGoal !== undefined) {
    payload.dailyGoal = clampNumber(updates.dailyGoal, 0, 100000, 1000);
  }
  if (updates.themePreference !== undefined && VALID_THEMES.includes(updates.themePreference)) {
    payload.themePreference = updates.themePreference;
  }
  if (updates.sidebarCollapsed !== undefined) {
    payload.sidebarCollapsed = Boolean(updates.sidebarCollapsed);
  }
  if (updates.dashboardWidgets !== undefined) {
    payload.dashboardWidgets = {
      stats: Boolean(updates.dashboardWidgets.stats),
      completeness: Boolean(updates.dashboardWidgets.completeness),
      recentProjects: Boolean(updates.dashboardWidgets.recentProjects),
      recentActivity: Boolean(updates.dashboardWidgets.recentActivity),
      continueWriting: Boolean(updates.dashboardWidgets.continueWriting),
      streak: Boolean(updates.dashboardWidgets.streak),
      chart: Boolean(updates.dashboardWidgets.chart),
    };
  }

  try {
    await updateDoc(doc(db, 'users', userId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordUserStreakInFirestore(
  userId: string,
  streakData: {
    loginDates?: string[];
    workingDates?: string[];
    bestLoginStreak?: number;
    bestWorkingStreak?: number;
  }
): Promise<void> {
  const path = `users/${userId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (streakData.loginDates !== undefined) {
    payload.loginDates = normalizeDateKeys(streakData.loginDates, MAX_TRACKED_DATES);
  }
  if (streakData.workingDates !== undefined) {
    payload.workingDates = normalizeDateKeys(streakData.workingDates, MAX_TRACKED_DATES);
  }
  if (streakData.bestLoginStreak !== undefined) {
    payload.bestLoginStreak = clampNumber(streakData.bestLoginStreak, 0, 10000, 0);
  }
  if (streakData.bestWorkingStreak !== undefined) {
    payload.bestWorkingStreak = clampNumber(streakData.bestWorkingStreak, 0, 10000, 0);
  }

  try {
    await updateDoc(doc(db, 'users', userId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Project Operations (/projects/{projectId})
// ============================================================================

export function subscribeToUserProjects(
  ownerId: string,
  onData: (projects: Project[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, 'projects'), where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        docToProject(d.id, d.data() as Record<string, unknown>)
      );
      items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function createProjectInFirestore(
  project: Project,
  ownerId: string
): Promise<Project> {
  const safeId = sanitizeId(project.id, 'proj');
  const path = `projects/${safeId}`;
  const fields = buildSanitizedProjectFields(project);
  const payload = {
    id: safeId,
    ownerId,
    ...fields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'projects', safeId), payload);
    return {
      ...project,
      id: safeId,
      title: fields.title as string,
      createdAt: project.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectInFirestore(project: Project): Promise<void> {
  const safeId = sanitizeId(project.id, 'proj');
  const path = `projects/${safeId}`;
  const fields = buildSanitizedProjectFields(project);
  const payload = {
    ...fields,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'projects', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectInFirestore(projectId: string): Promise<void> {
  const safeId = sanitizeId(projectId, 'proj');
  const path = `projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Activity Operations (/activities/{activityId})
// ============================================================================

export function subscribeToUserActivities(
  ownerId: string,
  onData: (activities: Activity[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'activities';
  const q = query(collection(db, 'activities'), where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        docToActivity(d.id, d.data() as Record<string, unknown>)
      );
      items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      onData(items.slice(0, 100));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function createActivityInFirestore(
  activity: Activity,
  ownerId: string
): Promise<Activity> {
  const safeId = sanitizeId(activity.id, 'act');
  const safeProjectId = sanitizeId(activity.projectId, 'proj');
  const path = `activities/${safeId}`;

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId,
    projectId: safeProjectId,
    projectName: clampString(activity.projectName, BLUEPRINT_LIMITS.TITLE_MAX, 'Project'),
    timestamp: clampString(activity.timestamp || new Date().toISOString(), BLUEPRINT_LIMITS.TIMESTAMP_MAX),
    action: clampString(activity.action || 'Updated project', BLUEPRINT_LIMITS.ACTION_MAX, 'Updated project'),
    objectType: VALID_OBJECT_TYPES.includes(activity.objectType) ? activity.objectType : 'project',
    wordsAdded: clampNumber(activity.wordsAdded, -10000000, 10000000, 0),
    progressDelta: clampNumber(activity.progressDelta, -100, 100, 0),
    createdAt: serverTimestamp(),
  };

  if (activity.objectTitle) {
    payload.objectTitle = clampString(activity.objectTitle, BLUEPRINT_LIMITS.TITLE_MAX);
  }
  if (activity.details) {
    payload.details = clampString(activity.details, BLUEPRINT_LIMITS.DETAILS_MAX);
  }
  if (activity.undoData && typeof activity.undoData === 'object') {
    const rawUndo = activity.undoData as Record<string, unknown>;
    const sanitizedUndo: Record<string, unknown> = { ...rawUndo };
    if (rawUndo.previousProject && typeof rawUndo.previousProject === 'object') {
      sanitizedUndo.previousProject = stripProjectBodiesForSnapshot(
        rawUndo.previousProject as Project
      );
    }
    const cleanUndo = stripUndefinedDeep(sanitizedUndo);
    try {
      const undoBytes = utf8ByteLength(JSON.stringify(cleanUndo));
      if (undoBytes <= BLUEPRINT_LIMITS.ACTIVITY_UNDO_SAFE_BYTES) {
        payload.undoData = cleanUndo;
      }
    } catch {
      // Skip oversized/unserializable undo snapshot so activity log still succeeds
    }
  }

  try {
    await setDoc(doc(db, 'activities', safeId), payload);
    return { ...activity, id: safeId, projectId: safeProjectId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteActivityInFirestore(activityId: string): Promise<void> {
  const safeId = sanitizeId(activityId, 'act');
  const path = `activities/${safeId}`;
  try {
    await deleteDoc(doc(db, 'activities', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Chapter Version History Operations (/chapterSnapshots/{snapshotId})
// ============================================================================

function docToChapterSnapshot(id: string, data: Record<string, unknown>): ChapterSnapshot {
  return {
    id,
    projectId: typeof data.projectId === 'string' ? data.projectId : '',
    chapterId: typeof data.chapterId === 'string' ? data.chapterId : '',
    chapterNumber: clampNumber(data.chapterNumber, 0, 10000, 1),
    title: typeof data.title === 'string' ? data.title : 'Untitled Chapter',
    content: typeof data.content === 'string' ? data.content : '',
    contentHtml:
      typeof data.contentHtml === 'string' && data.contentHtml ? data.contentHtml : undefined,
    formatting:
      data.formatting && typeof data.formatting === 'object'
        ? (data.formatting as ChapterFormatting)
        : undefined,
    wordCount: clampNumber(data.wordCount, 0, 500000, 0),
    label: typeof data.label === 'string' && data.label ? data.label : undefined,
    source: VALID_SNAPSHOT_SOURCES.includes(data.source as ChapterSnapshotSource)
      ? (data.source as ChapterSnapshotSource)
      : 'auto',
    savedAt:
      typeof data.savedAt === 'string' && data.savedAt
        ? data.savedAt
        : timestampToIso(data.createdAt),
    createdAt: timestampToIso(data.createdAt),
  };
}

export function subscribeToChapterSnapshots(
  ownerId: string,
  projectId: string,
  chapterId: string,
  onData: (snapshots: ChapterSnapshot[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'chapterSnapshots';
  const safeProjectId = sanitizeId(projectId, 'proj');
  const safeChapterId = sanitizeId(chapterId, 'ch');
  const q = query(collection(db, 'chapterSnapshots'), where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => docToChapterSnapshot(d.id, d.data() as Record<string, unknown>))
        .filter((s) => s.projectId === safeProjectId && s.chapterId === safeChapterId)
        .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function fetchChapterSnapshotsFromFirestore(
  ownerId: string,
  projectId: string,
  chapterId: string
): Promise<ChapterSnapshot[]> {
  const path = 'chapterSnapshots';
  const safeProjectId = sanitizeId(projectId, 'proj');
  const safeChapterId = sanitizeId(chapterId, 'ch');
  const q = query(collection(db, 'chapterSnapshots'), where('ownerId', '==', ownerId));

  try {
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => docToChapterSnapshot(d.id, d.data() as Record<string, unknown>))
      .filter((s) => s.projectId === safeProjectId && s.chapterId === safeChapterId)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createChapterSnapshotInFirestore(
  snapshot: Omit<ChapterSnapshot, 'id' | 'createdAt'> & { id?: string },
  ownerId: string
): Promise<ChapterSnapshot> {
  const safeId = sanitizeId(snapshot.id || generateStableId('snap'), 'snap');
  const safeProjectId = sanitizeId(snapshot.projectId, 'proj');
  const safeChapterId = sanitizeId(snapshot.chapterId, 'ch');
  const path = `chapterSnapshots/${safeId}`;
  const safeSavedAt = clampString(
    snapshot.savedAt || new Date().toISOString(),
    BLUEPRINT_LIMITS.TIMESTAMP_MAX
  );
  const safeSource: ChapterSnapshotSource = VALID_SNAPSHOT_SOURCES.includes(snapshot.source)
    ? snapshot.source
    : 'auto';

  const rawSnapContent = typeof snapshot.content === 'string' ? snapshot.content : '';
  const safeSnapContent = clampStringByUtf8Bytes(
    rawSnapContent,
    BLUEPRINT_LIMITS.SNAPSHOT_CONTENT_MAX,
    BLUEPRINT_LIMITS.CHAPTER_DOC_SAFE_UTF8_BYTES - 50000
  );
  const snapContentBytes = utf8ByteLength(safeSnapContent);
  const remainingSnapHtmlBytes = Math.max(
    0,
    BLUEPRINT_LIMITS.CHAPTER_DOC_SAFE_UTF8_BYTES - snapContentBytes - 30000
  );

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId,
    projectId: safeProjectId,
    chapterId: safeChapterId,
    chapterNumber: clampNumber(snapshot.chapterNumber, 0, 10000, 1),
    title: clampString(snapshot.title || 'Untitled Chapter', BLUEPRINT_LIMITS.TITLE_MAX, 'Untitled Chapter'),
    content: safeSnapContent,
    wordCount: clampNumber(snapshot.wordCount, 0, 500000, 0),
    source: safeSource,
    savedAt: safeSavedAt,
    createdAt: serverTimestamp(),
  };

  if (
    snapshot.contentHtml &&
    snapshot.contentHtml.trim().length > 0 &&
    snapshot.contentHtml.length <= BLUEPRINT_LIMITS.SNAPSHOT_HTML_MAX &&
    utf8ByteLength(snapshot.contentHtml) <= remainingSnapHtmlBytes
  ) {
    payload.contentHtml = snapshot.contentHtml;
  }
  if (snapshot.formatting && typeof snapshot.formatting === 'object') {
    payload.formatting = stripUndefinedDeep(snapshot.formatting);
  }
  if (snapshot.label && snapshot.label.trim().length > 0) {
    payload.label = clampString(snapshot.label.trim(), BLUEPRINT_LIMITS.SNAPSHOT_LABEL_MAX);
  }

  try {
    await setDoc(doc(db, 'chapterSnapshots', safeId), payload);
    return {
      id: safeId,
      projectId: safeProjectId,
      chapterId: safeChapterId,
      chapterNumber: payload.chapterNumber as number,
      title: payload.title as string,
      content: payload.content as string,
      contentHtml: payload.contentHtml as string | undefined,
      formatting: payload.formatting as ChapterFormatting | undefined,
      wordCount: payload.wordCount as number,
      label: payload.label as string | undefined,
      source: safeSource,
      savedAt: safeSavedAt,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteChapterSnapshotInFirestore(snapshotId: string): Promise<void> {
  const safeId = sanitizeId(snapshotId, 'snap');
  const path = `chapterSnapshots/${safeId}`;
  try {
    await deleteDoc(doc(db, 'chapterSnapshots', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Dedicated Per-Chapter Content Operations (/chapterContents/{contentId})
// Expands project memory capacity far beyond Firestore's 1 MiB document cap.
// ============================================================================

function docToChapterContent(id: string, data: Record<string, unknown>): ChapterContentRecord {
  return {
    id,
    projectId: typeof data.projectId === 'string' ? data.projectId : '',
    chapterId: typeof data.chapterId === 'string' ? data.chapterId : '',
    content: typeof data.content === 'string' ? data.content : '',
    contentHtml:
      typeof data.contentHtml === 'string' ? data.contentHtml : undefined,
    formatting:
      data.formatting && typeof data.formatting === 'object'
        ? (data.formatting as ChapterFormatting)
        : undefined,
    wordCount: clampNumber(data.wordCount, 0, 500000, 0),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function subscribeToUserChapterContents(
  ownerId: string,
  onData: (contentsByKey: Record<string, ChapterContentRecord>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'chapterContents';
  const q = query(collection(db, 'chapterContents'), where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, ChapterContentRecord> = {};
      for (const d of snapshot.docs) {
        const rec = docToChapterContent(d.id, d.data() as Record<string, unknown>);
        if (rec.projectId && rec.chapterId) {
          map[makeChapterContentKey(rec.projectId, rec.chapterId)] = rec;
        }
      }
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function upsertChapterContentInFirestore(params: {
  ownerId: string;
  projectId: string;
  chapterId: string;
  content: string;
  contentHtml?: string;
  formatting?: ChapterFormatting;
  wordCount: number;
  existsHint?: boolean;
}): Promise<ChapterContentRecord> {
  const safeProjectId = sanitizeId(params.projectId, 'proj');
  const safeChapterId = sanitizeId(params.chapterId, 'ch');
  const docId = getChapterContentDocId(safeProjectId, safeChapterId);
  const path = `chapterContents/${docId}`;

  // Enforce both char bounds (matching firestore.rules) and total UTF-8 byte budget (< 1 MiB)
  const rawContent = typeof params.content === 'string' ? params.content : '';
  const safeContent = clampStringByUtf8Bytes(
    rawContent,
    BLUEPRINT_LIMITS.CHAPTER_CONTENT_MAX,
    BLUEPRINT_LIMITS.CHAPTER_DOC_SAFE_UTF8_BYTES - 40000
  );
  const contentBytes = utf8ByteLength(safeContent);
  const remainingBytesForHtml = Math.max(
    0,
    BLUEPRINT_LIMITS.CHAPTER_DOC_SAFE_UTF8_BYTES - contentBytes - 20000
  );

  const rawHtml = typeof params.contentHtml === 'string' ? params.contentHtml : '';
  let safeHtml = '';
  if (rawHtml.length > 0 && remainingBytesForHtml > 1024) {
    if (
      rawHtml.length <= BLUEPRINT_LIMITS.CHAPTER_HTML_MAX &&
      utf8ByteLength(rawHtml) <= remainingBytesForHtml
    ) {
      safeHtml = rawHtml;
    } else {
      // Keep plain-text draft intact instead of storing truncated broken HTML tags
      safeHtml = '';
    }
  }

  const safeWordCount = clampNumber(params.wordCount, 0, 500000, 0);
  const safeFormatting =
    params.formatting && typeof params.formatting === 'object'
      ? (stripUndefinedDeep(params.formatting) as ChapterFormatting)
      : undefined;

  const updatePayload: Record<string, unknown> = {
    content: safeContent,
    contentHtml: safeHtml,
    wordCount: safeWordCount,
    updatedAt: serverTimestamp(),
  };
  if (safeFormatting) {
    updatePayload.formatting = safeFormatting;
  }

  const createPayload: Record<string, unknown> = {
    id: docId,
    ownerId: params.ownerId,
    projectId: safeProjectId,
    chapterId: safeChapterId,
    ...updatePayload,
    createdAt: serverTimestamp(),
  };

  const ref = doc(db, 'chapterContents', docId);

  try {
    if (params.existsHint) {
      try {
        await updateDoc(ref, updatePayload);
      } catch (err: any) {
        if (err?.code === 'not-found' || String(err?.message || '').includes('No document to update')) {
          await setDoc(ref, createPayload);
        } else {
          throw err;
        }
      }
    } else {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, updatePayload);
      } else {
        await setDoc(ref, createPayload);
      }
    }

    return {
      id: docId,
      projectId: safeProjectId,
      chapterId: safeChapterId,
      content: safeContent,
      contentHtml: safeHtml,
      formatting: safeFormatting,
      wordCount: safeWordCount,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertProjectChapterContentsInFirestore(
  ownerId: string,
  projectId: string,
  chapters: Chapter[],
  knownExistingKeys?: Set<string>
): Promise<ChapterContentRecord[]> {
  const results: ChapterContentRecord[] = [];
  const CONCURRENCY = 8;

  for (let i = 0; i < chapters.length; i += CONCURRENCY) {
    const batch = chapters.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map((ch) => {
        const key = makeChapterContentKey(projectId, ch.id);
        return upsertChapterContentInFirestore({
          ownerId,
          projectId,
          chapterId: ch.id,
          content: ch.content ?? '',
          contentHtml: ch.contentHtml ?? '',
          formatting: ch.formatting,
          wordCount: ch.wordCount ?? 0,
          existsHint: knownExistingKeys ? knownExistingKeys.has(key) : false,
        });
      })
    );
    results.push(...batchResults);
  }

  return results;
}

export async function deleteChapterContentInFirestore(
  projectId: string,
  chapterId: string
): Promise<void> {
  const docId = getChapterContentDocId(projectId, chapterId);
  const path = `chapterContents/${docId}`;
  try {
    await deleteDoc(doc(db, 'chapterContents', docId));
  } catch (error: any) {
    // Ignore missing external content document when deleting an empty/unwritten chapter
    if (error?.code === 'not-found') return;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteProjectChapterContentsInFirestore(
  ownerId: string,
  projectId: string
): Promise<void> {
  const safeProjectId = sanitizeId(projectId, 'proj');
  const q = query(collection(db, 'chapterContents'), where('ownerId', '==', ownerId));
  try {
    const snap = await getDocs(q);
    const matchingDocs = snap.docs.filter(
      (d) => (d.data() as Record<string, unknown>).projectId === safeProjectId
    );
    const CONCURRENCY = 8;
    for (let i = 0; i < matchingDocs.length; i += CONCURRENCY) {
      const batch = matchingDocs.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map((d) => deleteDoc(doc(db, 'chapterContents', d.id)).catch(() => {}))
      );
    }
  } catch (error) {
    console.warn('Best-effort cleanup of project chapter contents failed:', error);
  }
}
