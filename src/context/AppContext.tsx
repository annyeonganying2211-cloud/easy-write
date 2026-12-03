import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  Project,
  Activity,
  UserSettings,
  Chapter,
  ChapterFormatting,
  ChapterSnapshot,
  ChapterSnapshotSource,
  Character,
  WorldbuildingEntry,
  Note,
  PlotPoint,
  AutoInputParseResult,
  CollaboratorPresence,
  ChapterStatus,
  ThemePreference,
  ResolvedTheme,
  ImageMetadata,
  SecuritySessionInfo,
  SecurityOverviewData,
  DatabaseProviderInfo,
  AppUser,
} from '../types';
import {
  generateStableId,
  getLocalSettings,
  saveLocalSettings,
  getUserLocalFallbackProjects,
  clearUserLocalFallbackProjects,
  clearLocalWorkspaceCache,
  setActiveSecuritySessionId,
  setActiveAuthToken,
  setOnSessionRevokedHandler,
  fetchGoogleAuthUrlApi,
  fetchCurrentIdentityApi,
  establishSecuritySessionApi,
  logoutSecuritySessionApi,
  fetchSecurityOverviewApi,
  revokeSessionApi,
  revokeOtherSessionsApi,
  recordSecurityAuditApi,
  fetchWorkspaceD1Api,
  createProjectD1Api,
  updateProjectD1Api,
  deleteProjectD1Api,
  createActivityD1Api,
  deleteActivityD1Api,
  createSnapshotD1Api,
  deleteSnapshotD1Api,
  updateSettingsD1Api,
  importWorkspaceD1Api,
  type ImportWorkspaceApiResult,
  resetServerWorkspaceApi,
  uploadImageApi,
  deleteImageApi,
} from '../utils/api';
import {
  buildWorkspaceBackupPayload,
  mapImageMetadataToBackupAsset,
  parseAndValidateWorkspaceBackup,
  type WorkspaceBackupImageAsset,
} from '../utils/backup';
import { defaultUserSettings } from '../utils/seedData';
import {
  recalculateProjectProgress,
  getDefaultComponentsForTemplate,
  countWords,
  calculateExactPercentage,
} from '../utils/completeness';
import {
  normalizeChapterFormatting,
  plainTextToRichHtml,
  sanitizeRichHtml,
} from '../utils/richText';
import {
  AppLanguage,
  TranslationKey,
  translate,
  localizeActivityAction,
  localizeActivityDetails,
} from '../utils/i18n';
import {
  StreakOverview,
  appendDateKey,
  normalizeDateKeys,
  computeSingleStreak,
  computeStreakOverview,
  toLocalDateKey,
  MAX_TRACKED_DATES,
} from '../utils/streak';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning';
}

const MAX_SNAPSHOTS_PER_CHAPTER = 30;
const MAX_ACTIVITIES = 150;
const DEFAULT_IDLE_TIMEOUT_MINUTES = 30;

interface AppContextType {
  // Multi-User Google OAuth & Cloudflare D1 Persistence State
  authUser: AppUser | null;
  authReady: boolean;
  isDataLoading: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  retryLastSave: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  databaseInfo: DatabaseProviderInfo | null;

  // Security & Login Risk Management
  securitySession: SecuritySessionInfo | null;
  securityOverview: SecurityOverviewData | null;
  isLoadingSecurity: boolean;
  riskAlertDismissed: boolean;
  dismissRiskAlert: () => void;
  refreshSecurityOverview: () => Promise<void>;
  revokeSession: (sessionId: string) => Promise<boolean>;
  revokeOtherSessions: () => Promise<number>;

  projects: Project[];
  activities: Activity[];
  snapshots: ChapterSnapshot[];
  settings: UserSettings;
  streakOverview: StreakOverview;
  theme: 'light' | 'dark';
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
  activePage: 'dashboard' | 'projects' | 'characters' | 'progress' | 'settings' | 'project-detail';
  setActivePage: (
    page: 'dashboard' | 'projects' | 'characters' | 'progress' | 'settings' | 'project-detail'
  ) => void;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeProjectTab:
    | 'overview'
    | 'plot'
    | 'writing'
    | 'characters'
    | 'worldbuilding'
    | 'notes'
    | 'settings';
  setActiveProjectTab: (
    tab: 'overview' | 'plot' | 'writing' | 'characters' | 'worldbuilding' | 'notes' | 'settings'
  ) => void;
  selectedCharacterId: string | null;
  setSelectedCharacterId: (id: string | null) => void;
  selectedChapterId: string | null;
  setSelectedChapterId: (id: string | null) => void;
  activeProject: Project | null;
  collaborators: CollaboratorPresence[];
  currentUser: CollaboratorPresence | null;
  isRealtimeConnected: boolean;

  // Modals
  isNewProjectOpen: boolean;
  setIsNewProjectOpen: (val: boolean) => void;
  isAutoInputOpen: boolean;
  setIsAutoInputOpen: (val: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (val: boolean) => void;
  isExportOpen: boolean;
  setIsExportOpen: (val: boolean) => void;
  exportTargetProject: Project | null;
  setExportTargetProject: (proj: Project | null) => void;

  // Actions
  createProject: (data: Partial<Project>) => Promise<Project>;
  updateProject: (
    project: Project,
    options?: {
      skipWorkStreak?: boolean;
      dirtyChapterIds?: string[];
      syncAllChapterContents?: boolean;
    }
  ) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  duplicateProject: (id: string) => Promise<void>;
  archiveProject: (id: string) => Promise<void>;
  toggleFavoriteProject: (id: string) => Promise<void>;

  // Chapter Actions
  addChapter: (projectId: string, chapter: Partial<Chapter>) => Promise<void>;
  updateChapter: (
    projectId: string,
    chapterId: string,
    updates: Partial<Chapter>,
    options?: { saveSource?: 'explicit-save' | 'finish-chapter' | 'meta' | 'restore' }
  ) => Promise<void>;
  deleteChapter: (projectId: string, chapterId: string) => Promise<void>;

  // Chapter Version History Actions
  getChapterSnapshots: (projectId: string, chapterId: string) => ChapterSnapshot[];
  createChapterSnapshot: (
    projectId: string,
    chapterId: string,
    options?: {
      label?: string;
      source?: ChapterSnapshotSource;
      silent?: boolean;
      overrideChapter?: {
        title?: string;
        content: string;
        contentHtml?: string;
        formatting?: ChapterFormatting;
        wordCount?: number;
        savedAt?: string;
      };
    }
  ) => Promise<ChapterSnapshot | null>;
  restoreChapterSnapshot: (
    projectId: string,
    chapterId: string,
    snapshot: ChapterSnapshot
  ) => Promise<boolean>;
  deleteChapterSnapshot: (snapshotId: string) => Promise<void>;

  // Character Actions
  addCharacter: (projectId: string, character: Partial<Character>) => Promise<void>;
  updateCharacter: (
    projectId: string,
    characterId: string,
    updates: Partial<Character>
  ) => Promise<void>;
  deleteCharacter: (projectId: string, characterId: string) => Promise<void>;

  // Worldbuilding Actions
  addWorldbuildingEntry: (projectId: string, entry: Partial<WorldbuildingEntry>) => Promise<void>;
  updateWorldbuildingEntry: (
    projectId: string,
    entryId: string,
    updates: Partial<WorldbuildingEntry>
  ) => Promise<void>;
  deleteWorldbuildingEntry: (projectId: string, entryId: string) => Promise<void>;

  // Notes Actions
  addNote: (projectId: string, note: Partial<Note>) => Promise<void>;
  updateNote: (projectId: string, noteId: string, updates: Partial<Note>) => Promise<void>;
  deleteNote: (projectId: string, noteId: string) => Promise<void>;

  // Plot Breakdown Actions
  addPlotPoint: (projectId: string, plotPoint: Partial<PlotPoint>) => Promise<PlotPoint | null>;
  updatePlotPoint: (
    projectId: string,
    plotPointId: string,
    updates: Partial<PlotPoint>
  ) => Promise<void>;
  deletePlotPoint: (projectId: string, plotPointId: string) => Promise<void>;
  reorderPlotPoint: (
    projectId: string,
    plotPointId: string,
    direction: 'up' | 'down'
  ) => Promise<void>;
  createChapterFromPlotPoint: (projectId: string, plotPointId: string) => Promise<Chapter | null>;

  // Auto Input & Undo
  applyAutoInput: (result: AutoInputParseResult) => Promise<void>;
  undoActivity: (activityId: string) => Promise<void>;
  lastUndoneActivity: Activity | null;
  latestActivity: Activity | null;

  // Settings & Backup
  updateSettings: (newSettings: Partial<UserSettings>) => Promise<void>;
  exportWorkspaceData: () => string;
  importWorkspaceData: (
    jsonString: string,
    options?: {
      mode?: 'merge' | 'replace';
      conflictStrategy?: 'keep_both' | 'skip_existing' | 'overwrite';
      confirmOverwrite?: boolean;
      includeSettings?: boolean;
    }
  ) => Promise<ImportWorkspaceApiResult>;
  resetWorkspaceData: () => Promise<boolean>;

  // Images
  uploadImage: (params: {
    file: File;
    entityType: 'project_cover' | 'character_illustration';
    entityId?: string;
    altText?: string;
  }) => Promise<ImageMetadata>;
  deleteImage: (imageId: string) => Promise<boolean>;

  // Notifications
  toasts: ToastItem[];
  showToast: (message: string, type?: 'info' | 'success' | 'warning') => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'easywrite_theme_preference';
const LANGUAGE_STORAGE_KEY = 'easywrite_language';

function safeStorageGet(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore Safari Private Browsing / storage quota restrictions
  }
}

function safeStorageRemove(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors
  }
}

function parseIsoMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function sortProjectsByUpdated(list: Project[]): Project[] {
  return [...list].sort(
    (a, b) => parseIsoMs(b.updatedAt || b.createdAt) - parseIsoMs(a.updatedAt || a.createdAt)
  );
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [databaseInfo, setDatabaseInfo] = useState<DatabaseProviderInfo | null>(null);

  const authUserRef = useRef<AppUser | null>(authUser);
  authUserRef.current = authUser;

  // Security & Risk Management State
  const [securitySession, setSecuritySession] = useState<SecuritySessionInfo | null>(null);
  const [securityOverview, setSecurityOverview] = useState<SecurityOverviewData | null>(null);
  const [isLoadingSecurity, setIsLoadingSecurity] = useState(false);
  const [riskAlertDismissed, setRiskAlertDismissed] = useState(false);

  // Workspace State (Cloudflare D1 Single Source of Truth)
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [snapshots, setSnapshots] = useState<ChapterSnapshot[]>([]);
  const [imageAssets, setImageAssets] = useState<WorkspaceBackupImageAsset[]>([]);
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = getLocalSettings();
    const storedPref = safeStorageGet(THEME_STORAGE_KEY) as ThemePreference | null;
    const pref =
      storedPref || saved.themePreference || (saved.theme as ThemePreference) || 'system';
    return {
      ...saved,
      themePreference: pref,
      idleTimeoutMinutes:
        typeof saved.idleTimeoutMinutes === 'number'
          ? saved.idleTimeoutMinutes
          : DEFAULT_IDLE_TIMEOUT_MINUTES,
    };
  });

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;

  const activitiesRef = useRef<Activity[]>(activities);
  activitiesRef.current = activities;

  const snapshotsRef = useRef<ChapterSnapshot[]>(snapshots);
  snapshotsRef.current = snapshots;

  const imageAssetsRef = useRef<WorkspaceBackupImageAsset[]>(imageAssets);
  imageAssetsRef.current = imageAssets;

  const settingsRef = useRef<UserSettings>(settings);
  settingsRef.current = settings;

  const saveSeqRef = useRef<Record<string, number>>({});
  const lastFailedProjectRef = useRef<Project | null>(null);
  const recordedLoginKeyRef = useRef<string | null>(null);
  const recordedWorkKeyRef = useRef<string | null>(null);

  const [todayKey, setTodayKey] = useState<string>(() => toLocalDateKey());

  useEffect(() => {
    const syncToday = () => {
      const next = toLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(syncToday, 60000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Theme preference: 'light' | 'dark' | 'system'
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => {
    const stored = safeStorageGet(THEME_STORAGE_KEY) as ThemePreference | null;
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    const legacy = safeStorageGet('easywrite_theme');
    if (legacy === 'light' || legacy === 'dark') return legacy;
    return 'system';
  });

  const themePreferenceRef = useRef<ThemePreference>(themePreference);
  themePreferenceRef.current = themePreference;

  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    setSystemTheme(mq.matches ? 'dark' : 'light');
    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    themePreference === 'system' ? systemTheme : themePreference;

  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const saved = safeStorageGet(LANGUAGE_STORAGE_KEY);
    return saved === 'id' ? 'id' : 'en';
  });

  const languageRef = useRef<AppLanguage>(language);
  languageRef.current = language;

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    safeStorageSet(LANGUAGE_STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = useCallback(
    (key: TranslationKey) => translate(language, key),
    [language]
  );

  // Navigation State
  const [activePage, setActivePage] = useState<
    'dashboard' | 'projects' | 'characters' | 'progress' | 'settings' | 'project-detail'
  >('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectTab, setActiveProjectTab] = useState<
    'overview' | 'plot' | 'writing' | 'characters' | 'worldbuilding' | 'notes' | 'settings'
  >('overview');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);

  const handleSetActiveProjectId = useCallback((id: string | null) => {
    setActiveProjectId((prev) => {
      if (prev !== id) {
        setSelectedChapterId(null);
      }
      return id;
    });
  }, []);

  // Modals State
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isAutoInputOpen, setIsAutoInputOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportTargetProject, setExportTargetProject] = useState<Project | null>(null);

  // Undo & Toast Notifications
  const [lastUndoneActivity, setLastUndoneActivity] = useState<Activity | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, type: 'info' | 'success' | 'warning' = 'info') => {
      const id = generateStableId('toast');
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  }, [resolvedTheme]);

  // =========================================================================
  // Security & Risk Management Helpers
  // =========================================================================

  const refreshSecurityOverview = useCallback(async () => {
    if (!authUserRef.current) return;
    setIsLoadingSecurity(true);
    try {
      const overview = await fetchSecurityOverviewApi();
      if (overview) {
        setSecurityOverview(overview);
        setDatabaseInfo(overview.database);
      }
    } finally {
      setIsLoadingSecurity(false);
    }
  }, []);

  const performSecureSignOut = useCallback(
    async (reason: 'manual' | 'idle_timeout' | 'session_revoked') => {
      if (reason !== 'session_revoked' && authUserRef.current) {
        await logoutSecuritySessionApi(reason);
      } else {
        setActiveSecuritySessionId(null);
        setActiveAuthToken(null);
      }

      recordedLoginKeyRef.current = null;
      recordedWorkKeyRef.current = null;

      // Wipe sensitive cached manuscript data from browser storage & React state on sign-out
      // so switching accounts on the same browser never exposes another user's manuscripts.
      clearLocalWorkspaceCache();
      clearUserLocalFallbackProjects();

      authUserRef.current = null;
      projectsRef.current = [];
      activitiesRef.current = [];
      snapshotsRef.current = [];

      setAuthUser(null);
      setProjects([]);
      setActivities([]);
      setSnapshots([]);
      setSaveStatus('idle');
      setSaveError(null);
      setActivePage('dashboard');
      setActiveProjectId(null);
      setActiveProjectTab('overview');
      setSelectedCharacterId(null);
      setSelectedChapterId(null);
      setSecuritySession(null);
      setSecurityOverview(null);
      setRiskAlertDismissed(false);

      if (reason === 'idle_timeout') {
        showToast(
          languageRef.current === 'id'
            ? 'Sesi ditutup otomatis karena tidak ada aktivitas untuk melindungi naskah Anda.'
            : 'Signed out automatically after inactivity to protect your manuscripts.',
          'warning'
        );
      } else if (reason === 'session_revoked') {
        showToast(
          languageRef.current === 'id'
            ? 'Sesi ini telah dicabut dari perangkat lain. Silakan masuk kembali.'
            : 'This session was revoked from another device. Please sign in again.',
          'warning'
        );
      } else {
        showToast(
          languageRef.current === 'id' ? 'Berhasil keluar dengan aman' : 'Signed out safely',
          'info'
        );
      }
    },
    [showToast]
  );

  const signOut = useCallback(async () => {
    await performSecureSignOut('manual');
  }, [performSecureSignOut]);

  // Listen for server-side session revocation (401 session_revoked)
  useEffect(() => {
    setOnSessionRevokedHandler(() => {
      if (authUserRef.current) {
        void performSecureSignOut('session_revoked');
      }
    });
    return () => setOnSessionRevokedHandler(null);
  }, [performSecureSignOut]);

  // Idle session auto-lock timer
  useEffect(() => {
    if (!authUser) return;
    const timeoutMin =
      typeof settings.idleTimeoutMinutes === 'number'
        ? settings.idleTimeoutMinutes
        : DEFAULT_IDLE_TIMEOUT_MINUTES;
    if (timeoutMin <= 0) return;

    const timeoutMs = timeoutMin * 60 * 1000;
    let timer = window.setTimeout(() => {
      void performSecureSignOut('idle_timeout');
    }, timeoutMs);

    const resetIdleTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void performSecureSignOut('idle_timeout');
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'wheel',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [authUser, settings.idleTimeoutMinutes, performSecureSignOut]);

  const dismissRiskAlert = useCallback(() => {
    setRiskAlertDismissed(true);
  }, []);

  const revokeSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      const ok = await revokeSessionApi(sessionId);
      if (ok) {
        await refreshSecurityOverview();
        showToast(
          languageRef.current === 'id'
            ? 'Sesi perangkat berhasil dicabut.'
            : 'Device session revoked.',
          'info'
        );
      }
      return ok;
    },
    [refreshSecurityOverview, showToast]
  );

  const revokeOtherSessions = useCallback(async (): Promise<number> => {
    const count = await revokeOtherSessionsApi();
    await refreshSecurityOverview();
    showToast(
      languageRef.current === 'id'
        ? `${count} sesi lain berhasil dikeluarkan.`
        : `Signed out ${count} other active session${count === 1 ? '' : 's'}.`,
      'success'
    );
    return count;
  }, [refreshSecurityOverview, showToast]);

  // =========================================================================
  // Server Identity Bootstrap -> Register Session & Load Workspace from Cloudflare D1
  // =========================================================================

  const reloadWorkspaceFromD1 = useCallback(async (user: AppUser) => {
    const ws = await fetchWorkspaceD1Api();
    setDatabaseInfo(ws.database);

    // Seamless one-time migration of any legacy browser-cached projects into Cloudflare D1
    // when the user's D1 workspace is currently empty
    let loadedProjects = sortProjectsByUpdated(ws.projects);
    let loadedActivities = ws.activities;
    let loadedSnapshots = ws.snapshots;
    let loadedImageAssets = Array.isArray(ws.imageAssets) ? ws.imageAssets : [];

    if (loadedProjects.length === 0) {
      const legacyFallbackMap = getUserLocalFallbackProjects(user.uid);
      const legacyProjects = Object.values(legacyFallbackMap);
      if (legacyProjects.length > 0) {
        const dedup = new Map<string, Project>();
        legacyProjects.forEach((p) => {
          if (p?.id) dedup.set(p.id, p);
        });
        const toMigrate = Array.from(dedup.values());
        await importWorkspaceD1Api({
          projects: toMigrate,
          activities: [],
          snapshots: [],
          mode: 'merge',
          conflictStrategy: 'skip_existing',
          source: 'json_file',
        });
        const refreshed = await fetchWorkspaceD1Api();
        loadedProjects = sortProjectsByUpdated(refreshed.projects);
        loadedActivities = refreshed.activities;
        loadedSnapshots = refreshed.snapshots;
        loadedImageAssets = Array.isArray(refreshed.imageAssets) ? refreshed.imageAssets : [];
        clearUserLocalFallbackProjects(user.uid);
      }
    }

    const mergedSettings: UserSettings = {
      ...defaultUserSettings,
      ...ws.settings,
      authorName: ws.settings.authorName || user.displayName || defaultUserSettings.authorName,
      penName: ws.settings.penName || user.displayName || defaultUserSettings.penName,
      themePreference: ws.settings.themePreference || themePreferenceRef.current,
      idleTimeoutMinutes:
        typeof ws.settings.idleTimeoutMinutes === 'number'
          ? ws.settings.idleTimeoutMinutes
          : DEFAULT_IDLE_TIMEOUT_MINUTES,
    };

    projectsRef.current = loadedProjects;
    activitiesRef.current = loadedActivities;
    snapshotsRef.current = loadedSnapshots;
    imageAssetsRef.current = loadedImageAssets;
    settingsRef.current = mergedSettings;

    setProjects(loadedProjects);
    setActivities(loadedActivities);
    setSnapshots(loadedSnapshots);
    setImageAssets(loadedImageAssets);
    setSettings(mergedSettings);
    saveLocalSettings(mergedSettings);
    setSaveStatus('saved');
    setSaveError(null);
  }, []);

  const loadAuthenticatedWorkspace = useCallback(
    async (options?: { silentIfUnauthenticated?: boolean }): Promise<boolean> => {
      setIsDataLoading(true);
      setRiskAlertDismissed(false);

      try {
        const resolvedUser = await fetchCurrentIdentityApi();
        if (!resolvedUser) {
          authUserRef.current = null;
          setAuthUser(null);
          setProjects([]);
          setActivities([]);
          setSnapshots([]);
          setSecuritySession(null);
          setSecurityOverview(null);
          setAuthReady(true);
          return false;
        }

        authUserRef.current = resolvedUser;
        setAuthUser(resolvedUser);
        setAuthReady(true);

        const sessionInfo = await establishSecuritySessionApi();
        if (sessionInfo) {
          setSecuritySession(sessionInfo);
          setDatabaseInfo(sessionInfo.database);
          if (sessionInfo.user) {
            authUserRef.current = sessionInfo.user;
            setAuthUser(sessionInfo.user);
          }
        }

        await reloadWorkspaceFromD1(resolvedUser);
        void refreshSecurityOverview();
        return true;
      } catch (err: any) {
        console.error('Workspace bootstrap failed:', err);
        setAuthReady(true);
        if (!options?.silentIfUnauthenticated) {
          const message =
            err?.message ||
            (languageRef.current === 'id'
              ? 'Gagal memuat ruang kerja dari server.'
              : 'Failed to load workspace from server.');
          setSaveStatus('error');
          setSaveError(message);
          showToast(
            languageRef.current === 'id'
              ? 'Gagal memuat ruang kerja dari database. Silakan muat ulang.'
              : 'Unable to load your workspace from database. Please refresh.',
            'warning'
          );
        }
        return false;
      } finally {
        setIsDataLoading(false);
      }
    },
    [reloadWorkspaceFromD1, refreshSecurityOverview, showToast]
  );

  useEffect(() => {
    void loadAuthenticatedWorkspace({ silentIfUnauthenticated: true });
  }, [loadAuthenticatedWorkspace]);

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    const width = 540;
    const height = 680;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    // Pre-open synchronously while user-gesture activation is fresh for macOS/iOS Safari
    const popup = window.open(
      'about:blank',
      'easywrite_google_oauth',
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=yes,status=no`
    );

    let url: string;
    try {
      const authData = await fetchGoogleAuthUrlApi();
      url = authData.url;
    } catch (err) {
      if (popup && !popup.closed) {
        popup.close();
      }
      throw err;
    }

    if (!popup || popup.closed) {
      if (window.top === window.self) {
        window.location.assign(url);
        return;
      }
      throw new Error(
        languageRef.current === 'id'
          ? 'Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.'
          : 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
      );
    }

    try {
      popup.location.replace(url);
    } catch {
      popup.location.href = url;
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let closeGraceTimer: number | null = null;

      const cleanup = () => {
        window.removeEventListener('message', handleMessage);
        window.clearInterval(pollTimer);
        if (closeGraceTimer !== null) window.clearTimeout(closeGraceTimer);
      };

      const isAllowedOrigin = (origin: string): boolean => {
        if (!origin) return false;
        if (origin === window.location.origin) return true;
        try {
          const host = new URL(origin).hostname;
          return (
            host === 'localhost' ||
            host === '127.0.0.1' ||
            host.endsWith('.vercel.app') ||
            host.endsWith('.run.app') ||
            host.endsWith('.onrender.com')
          );
        } catch {
          return false;
        }
      };

      const handleMessage = (event: MessageEvent) => {
        if (settled) return;
        if (!isAllowedOrigin(event.origin)) return;
        const data = event.data;
        if (!data || typeof data !== 'object') return;

        if (data.type === 'EASYWRITE_OAUTH_SUCCESS') {
          settled = true;
          cleanup();
          if (typeof data.sessionToken === 'string' && data.sessionToken) {
            setActiveAuthToken(data.sessionToken);
          }
          void loadAuthenticatedWorkspace({ silentIfUnauthenticated: false })
            .then((ok) => {
              if (!ok) {
                reject(
                  new Error(
                    languageRef.current === 'id'
                      ? 'Login berhasil, tetapi sesi tidak dapat diverifikasi. Coba lagi.'
                      : 'Sign-in succeeded, but the session could not be verified. Please try again.'
                  )
                );
                return;
              }
              resolve();
            })
            .catch(reject);
        } else if (data.type === 'EASYWRITE_OAUTH_ERROR') {
          settled = true;
          cleanup();
          reject(
            new Error(
              typeof data.error === 'string' && data.error
                ? data.error
                : translate(languageRef.current, 'auth.signInError')
            )
          );
        }
      };

      window.addEventListener('message', handleMessage);

      const pollTimer = window.setInterval(() => {
        if (settled) return;
        if (popup.closed) {
          window.clearInterval(pollTimer);
          closeGraceTimer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              cleanup();
              resolve();
            }
          }, 450);
        }
      }, 450);
    });
  }, [loadAuthenticatedWorkspace]);

  // Automatic Daily Login Streak Recording (persisted in Cloudflare D1)
  useEffect(() => {
    if (!authUser || isDataLoading) return;
    const uid = authUser.uid;
    const guardKey = `${uid}:${todayKey}`;
    if (recordedLoginKeyRef.current === guardKey) return;

    const currentSettings = settingsRef.current;
    const existingDates = normalizeDateKeys(currentSettings.loginDates);
    if (existingDates.includes(todayKey)) {
      recordedLoginKeyRef.current = guardKey;
      return;
    }

    recordedLoginKeyRef.current = guardKey;
    const nextLoginDates = appendDateKey(existingDates, todayKey, MAX_TRACKED_DATES);
    const nextLoginMetrics = computeSingleStreak(
      nextLoginDates,
      currentSettings.bestLoginStreak || 0,
      todayKey
    );

    const updatedSettings: UserSettings = {
      ...currentSettings,
      loginDates: nextLoginDates,
      bestLoginStreak: nextLoginMetrics.bestStreak,
    };

    settingsRef.current = updatedSettings;
    setSettings(updatedSettings);
    saveLocalSettings(updatedSettings);
    void updateSettingsD1Api({
      loginDates: nextLoginDates,
      bestLoginStreak: nextLoginMetrics.bestStreak,
    }).catch(() => {});
  }, [authUser, isDataLoading, todayKey]);

  const recordWorkingDay = useCallback(() => {
    if (!authUser) return;
    const uid = authUser.uid;
    const currentDay = toLocalDateKey();
    const guardKey = `${uid}:${currentDay}`;
    if (recordedWorkKeyRef.current === guardKey) return;

    const currentSettings = settingsRef.current;
    const existingDates = normalizeDateKeys(currentSettings.workingDates);
    if (existingDates.includes(currentDay)) {
      recordedWorkKeyRef.current = guardKey;
      return;
    }

    recordedWorkKeyRef.current = guardKey;
    const nextWorkingDates = appendDateKey(existingDates, currentDay, MAX_TRACKED_DATES);
    const nextWorkingMetrics = computeSingleStreak(
      nextWorkingDates,
      currentSettings.bestWorkingStreak || 0,
      currentDay
    );

    const updatedSettings: UserSettings = {
      ...currentSettings,
      workingDates: nextWorkingDates,
      bestWorkingStreak: nextWorkingMetrics.bestStreak,
    };

    settingsRef.current = updatedSettings;
    setSettings(updatedSettings);
    saveLocalSettings(updatedSettings);
    void updateSettingsD1Api({
      workingDates: nextWorkingDates,
      bestWorkingStreak: nextWorkingMetrics.bestStreak,
    }).catch(() => {});
  }, [authUser]);

  const streakOverview = useMemo<StreakOverview>(
    () => computeStreakOverview(settings, activities, todayKey),
    [settings, activities, todayKey]
  );

  const setThemePreference = useCallback(
    (pref: ThemePreference) => {
      themePreferenceRef.current = pref;
      setThemePreferenceState(pref);
      safeStorageSet(THEME_STORAGE_KEY, pref);
      safeStorageRemove('easywrite_theme');

      const nextResolved: ResolvedTheme = pref === 'system' ? systemTheme : pref;
      const updated = { ...settingsRef.current, theme: nextResolved, themePreference: pref };
      settingsRef.current = updated;
      setSettings(updated);
      saveLocalSettings(updated);

      if (authUser) {
        void updateSettingsD1Api({ theme: nextResolved, themePreference: pref }).catch(() => {});
      }
    },
    [authUser, systemTheme]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'light' ? 'dark' : 'light';
    setThemePreference(next);
  }, [resolvedTheme, setThemePreference]);

  // Image Uploader & Deleter (ImageKit via server + D1 ownership tracking)
  const uploadImage = useCallback(
    async (params: {
      file: File;
      entityType: 'project_cover' | 'character_illustration';
      entityId?: string;
      altText?: string;
    }): Promise<ImageMetadata> => {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(params.file);
      });

      try {
        const result = await uploadImageApi({
          filename: params.file.name,
          mimeType: params.file.type,
          dataBase64: base64,
          entityType: params.entityType,
          entityId: params.entityId,
          altText: params.altText,
        });
        const assetEntry = mapImageMetadataToBackupAsset({
          ...result,
          entityType: params.entityType,
          entityId: params.entityId,
          storageProvider: result.storageProvider || 'imagekit',
        });
        if (assetEntry) {
          const nextAssets = [
            assetEntry,
            ...imageAssetsRef.current.filter((item) => item.id !== assetEntry.id),
          ];
          imageAssetsRef.current = nextAssets;
          setImageAssets(nextAssets);
        }
        showToast(
          languageRef.current === 'id' ? 'Gambar berhasil diunggah' : 'Image uploaded successfully',
          'success'
        );
        return result;
      } catch (err: any) {
        showToast(
          err.message ||
            (languageRef.current === 'id' ? 'Gagal mengunggah gambar' : 'Image upload failed'),
          'warning'
        );
        throw err;
      }
    },
    [showToast]
  );

  const deleteImage = useCallback(async (imageId: string) => {
    return await deleteImageApi(imageId);
  }, []);

  const currentUser: CollaboratorPresence | null = authUser
    ? {
        id: authUser.uid,
        name: authUser.displayName || settings.penName || 'Author',
        color: '#d97706',
        activeProjectId: activeProjectId || undefined,
        activeSection: activeProjectTab,
        lastSeen: Date.now(),
        isCurrentUser: true,
      }
    : null;

  const collaborators: CollaboratorPresence[] = currentUser ? [currentUser] : [];
  const isRealtimeConnected = Boolean(authUser && !isDataLoading);

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const latestActivity = activities[0] || null;

  const recordActivity = useCallback(
    async (act: Activity) => {
      if (!authUser) return;
      const nextActivities = [act, ...activitiesRef.current].slice(0, MAX_ACTIVITIES);
      activitiesRef.current = nextActivities;
      setActivities(nextActivities);
      try {
        await createActivityD1Api(act);
      } catch (err) {
        console.error('Failed to persist activity to D1:', err);
      }
    },
    [authUser]
  );

  // =========================================================================
  // Project Mutations (Cloudflare D1 Primary Database)
  // =========================================================================

  const createProject = useCallback(
    async (data: Partial<Project>): Promise<Project> => {
      if (!authUser) {
        throw new Error('Workspace identity is not ready yet.');
      }

      const trimmedTitle = (data.title || '').trim();
      if (!trimmedTitle) {
        throw new Error('Project title is required.');
      }

      const template = data.template || 'Novel';
      const components = getDefaultComponentsForTemplate(template);
      const uniqueId = generateStableId(`proj-${authUser.uid.slice(0, 6)}`);
      const nowIso = new Date().toISOString();

      const newProject: Project = {
        id: uniqueId,
        title: trimmedTitle,
        subtitle: data.subtitle?.trim() || '',
        description: data.description?.trim() || '',
        genre: data.genre?.trim() || 'Fiction',
        status: data.status || 'Planning',
        template,
        targetWordCount: Number(data.targetWordCount) || (template === 'Novel' ? 80000 : 10000),
        currentWordCount: 0,
        targetChapterCount: Number(data.targetChapterCount) || (template === 'Novel' ? 20 : 5),
        currentChapterCount: 0,
        targetCompletionDate: data.targetCompletionDate || undefined,
        dailyWritingGoal: Number(data.dailyWritingGoal) || 1000,
        coverImage: data.coverImage || undefined,
        coverImageId: data.coverImageId || undefined,
        coverImageAlt: data.coverImageAlt || undefined,
        projectColor: data.projectColor || '#d97706',
        tags: data.tags || [],
        isFavorite: false,
        isArchived: false,
        isExample: Boolean(data.isExample),
        overallCompleteness: 0,
        components,
        chapters: [],
        characters: [],
        worldbuilding: [],
        notes: [],
        plotOutline: data.plotOutline || '',
        plotPoints: data.plotPoints || [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const recalculated = recalculateProjectProgress(newProject);
      setSaveStatus('saving');
      setSaveError(null);

      try {
        const saved = await createProjectD1Api(recalculated);
        const nextProjects = [saved, ...projectsRef.current.filter((p) => p.id !== saved.id)];
        projectsRef.current = nextProjects;
        setProjects(nextProjects);

        await recordActivity({
          id: generateStableId('act'),
          projectId: saved.id,
          projectName: saved.title,
          timestamp: nowIso,
          action: `Created new project "${saved.title}"`,
          objectType: 'project',
          objectTitle: saved.title,
          wordsAdded: 0,
          progressDelta: 0,
          details: `Project started with template ${saved.template}`,
        });

        recordWorkingDay();

        setSaveStatus('saved');
        setSaveError(null);
        setActiveProjectTab('overview');
        setSelectedCharacterId(null);
        setSelectedChapterId(null);
        setActiveProjectId(saved.id);
        setActivePage('project-detail');
        showToast(
          languageRef.current === 'id'
            ? `Proyek "${saved.title}" berhasil disimpan.`
            : `Project "${saved.title}" saved.`,
          'success'
        );
        return saved;
      } catch (err: any) {
        setSaveStatus('error');
        const msg =
          err?.message ||
          (languageRef.current === 'id'
            ? 'Gagal menyimpan proyek ke database.'
            : 'Unable to save project to database.');
        setSaveError(msg);
        showToast(msg, 'warning');
        throw err;
      }
    },
    [authUser, recordActivity, recordWorkingDay, showToast]
  );

  const updateProject = useCallback(
    async (
      project: Project,
      options?: {
        skipWorkStreak?: boolean;
        dirtyChapterIds?: string[];
        syncAllChapterContents?: boolean;
      }
    ) => {
      if (!authUser) return;

      const recalculated: Project = {
        ...recalculateProjectProgress(project),
        updatedAt: new Date().toISOString(),
      };

      const nextSeq = (saveSeqRef.current[recalculated.id] || 0) + 1;
      saveSeqRef.current[recalculated.id] = nextSeq;

      const exists = projectsRef.current.some((p) => p.id === recalculated.id);
      const nextProjects = exists
        ? projectsRef.current.map((p) => (p.id === recalculated.id ? recalculated : p))
        : [recalculated, ...projectsRef.current];

      projectsRef.current = nextProjects;
      setProjects(nextProjects);
      setSaveStatus('saving');
      setSaveError(null);

      try {
        await updateProjectD1Api(recalculated);
        if (!options?.skipWorkStreak) {
          recordWorkingDay();
        }
        if (saveSeqRef.current[recalculated.id] === nextSeq) {
          lastFailedProjectRef.current = null;
          setSaveStatus('saved');
          setSaveError(null);
        }
      } catch (err: any) {
        if (saveSeqRef.current[recalculated.id] === nextSeq) {
          lastFailedProjectRef.current = recalculated;
          setSaveStatus('error');
          const msg =
            err?.message ||
            (languageRef.current === 'id'
              ? 'Gagal menyimpan perubahan. Klik Coba Lagi.'
              : 'Unable to save changes. Click Retry.');
          setSaveError(msg);
          showToast(msg, 'warning');
        }
        throw err;
      }
    },
    [authUser, recordWorkingDay, showToast]
  );

  const retryLastSave = useCallback(async () => {
    if (lastFailedProjectRef.current) {
      await updateProject(lastFailedProjectRef.current);
    }
  }, [updateProject]);

  const deleteProject = useCallback(
    async (id: string) => {
      if (!authUser) return;
      const target = projectsRef.current.find((p) => p.id === id);

      const nextProjects = projectsRef.current.filter((p) => p.id !== id);
      const nextSnapshots = snapshotsRef.current.filter((s) => s.projectId !== id);
      projectsRef.current = nextProjects;
      snapshotsRef.current = nextSnapshots;
      setProjects(nextProjects);
      setSnapshots(nextSnapshots);

      if (activeProjectId === id) {
        setActiveProjectId(null);
        setActiveProjectTab('overview');
        setSelectedCharacterId(null);
        setSelectedChapterId(null);
        setActivePage('projects');
      }

      setSaveStatus('saving');
      try {
        await deleteProjectD1Api(id);
        setSaveStatus('saved');
        showToast(
          languageRef.current === 'id'
            ? `Proyek "${target?.title || 'Proyek'}" telah dihapus`
            : `Project "${target?.title || 'Project'}" deleted`,
          'info'
        );
      } catch (err) {
        setSaveStatus('error');
        showToast(
          languageRef.current === 'id' ? 'Gagal menghapus proyek' : 'Failed to delete project',
          'warning'
        );
        throw err;
      }
    },
    [authUser, activeProjectId, showToast]
  );

  const duplicateProject = useCallback(
    async (id: string) => {
      if (!authUser) return;
      const source = projectsRef.current.find((p) => p.id === id);
      if (!source) return;

      const copyId = generateStableId(`proj-${authUser.uid.slice(0, 6)}`);
      const cloned: Project = JSON.parse(JSON.stringify(source));
      const nowIso = new Date().toISOString();
      const duplicated: Project = recalculateProjectProgress({
        ...cloned,
        id: copyId,
        title: `${source.title} (Copy)`.slice(0, 200),
        chapters: (cloned.chapters || []).map((ch) => ({ ...ch, projectId: copyId })),
        isFavorite: false,
        isExample: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const saved = await createProjectD1Api(duplicated);
      const nextProjects = [saved, ...projectsRef.current];
      projectsRef.current = nextProjects;
      setProjects(nextProjects);

      await recordActivity({
        id: generateStableId('act'),
        projectId: saved.id,
        projectName: saved.title,
        timestamp: nowIso,
        action: `Duplicated project "${source.title}"`,
        objectType: 'project',
        objectTitle: saved.title,
        wordsAdded: 0,
        progressDelta: 0,
      });
      showToast(
        languageRef.current === 'id'
          ? 'Proyek berhasil diduplikasi'
          : 'Duplicated project successfully',
        'success'
      );
    },
    [authUser, recordActivity, showToast]
  );

  const archiveProject = useCallback(
    async (id: string) => {
      const target = projectsRef.current.find((p) => p.id === id);
      if (!target) return;
      const updated = { ...target, isArchived: !target.isArchived };
      await updateProject(updated, { skipWorkStreak: true });
      showToast(
        updated.isArchived
          ? languageRef.current === 'id'
            ? 'Proyek diarsipkan'
            : 'Project archived'
          : languageRef.current === 'id'
          ? 'Proyek dikeluarkan dari arsip'
          : 'Project unarchived',
        'info'
      );
    },
    [updateProject, showToast]
  );

  const toggleFavoriteProject = useCallback(
    async (id: string) => {
      const target = projectsRef.current.find((p) => p.id === id);
      if (!target) return;
      const updated = { ...target, isFavorite: !target.isFavorite };
      await updateProject(updated, { skipWorkStreak: true });
    },
    [updateProject]
  );

  // =========================================================================
  // Chapter Mutations
  // =========================================================================

  const addChapter = useCallback(
    async (projectId: string, chapterData: Partial<Chapter>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const nextNumber = (proj.chapters || []).length + 1;
      const content = chapterData.content ?? '';
      const computedWordCount =
        content.trim().length > 0
          ? countWords(content)
          : Math.max(0, Number(chapterData.wordCount) || 0);
      const targetWordCount = Math.max(0, Number(chapterData.targetWordCount) || 3500);

      const newChapter: Chapter = {
        id: generateStableId('ch'),
        projectId,
        chapterNumber: chapterData.chapterNumber || nextNumber,
        title: chapterData.title || `Chapter ${nextNumber}`,
        summary: chapterData.summary || '',
        content,
        contentHtml: chapterData.contentHtml ?? '',
        ...(chapterData.formatting ? { formatting: chapterData.formatting } : {}),
        status: chapterData.status || 'Planned',
        wordCount: computedWordCount,
        targetWordCount,
        completionPercentage: calculateExactPercentage(computedWordCount, targetWordCount),
        notes: chapterData.notes || '',
        scenes: chapterData.scenes || [],
        lastUpdated: new Date().toISOString(),
        order: nextNumber,
      };

      const nextChapters = [...(proj.chapters || []), newChapter];
      const nextChapterWordSum = nextChapters.reduce((sum, ch) => sum + (ch.wordCount || 0), 0);
      const nextProjectWords = Math.max(
        nextChapterWordSum,
        (proj.currentWordCount || 0) + newChapter.wordCount
      );

      const recomputed = recalculateProjectProgress({
        ...proj,
        chapters: nextChapters,
        currentWordCount: nextProjectWords,
      });
      await updateProject(recomputed);

      await recordActivity({
        id: generateStableId('act'),
        projectId,
        projectName: proj.title,
        timestamp: new Date().toISOString(),
        action: `Added Chapter ${newChapter.chapterNumber}: ${newChapter.title}`,
        objectType: 'chapter',
        objectTitle: newChapter.title,
        wordsAdded: newChapter.wordCount,
        progressDelta: Number((recomputed.overallCompleteness - proj.overallCompleteness).toFixed(1)),
        undoData: { previousProject: proj },
      });
      showToast(
        languageRef.current === 'id'
          ? `Bab ${newChapter.chapterNumber} berhasil ditambahkan`
          : `Added Chapter ${newChapter.chapterNumber}`,
        'success'
      );
    },
    [updateProject, recordActivity, showToast]
  );

  const updateChapter = useCallback(
    async (
      projectId: string,
      chapterId: string,
      updates: Partial<Chapter>,
      options?: { saveSource?: 'explicit-save' | 'finish-chapter' | 'meta' | 'restore' }
    ) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const nowIso = new Date().toISOString();
      const oldChapterWordSum = (proj.chapters || []).reduce(
        (sum, ch) => sum + (ch.wordCount || 0),
        0
      );

      const updatedChapters = (proj.chapters || []).map((ch) => {
        if (ch.id === chapterId) {
          const isContentSaved =
            updates.content !== undefined ||
            options?.saveSource === 'explicit-save' ||
            options?.saveSource === 'finish-chapter' ||
            options?.saveSource === 'restore';

          const nextCh: Chapter = {
            ...ch,
            ...updates,
            lastUpdated: nowIso,
            ...(isContentSaved ? { lastSavedAt: updates.lastSavedAt || nowIso } : {}),
          };

          if (updates.content !== undefined) {
            nextCh.wordCount = countWords(updates.content);
          } else if (updates.wordCount !== undefined) {
            nextCh.wordCount = Math.max(0, Number(updates.wordCount) || 0);
          }

          nextCh.savedWordCount = nextCh.wordCount;
          nextCh.targetWordCount = Math.max(0, Number(nextCh.targetWordCount) || 0);
          nextCh.completionPercentage = calculateExactPercentage(
            nextCh.wordCount,
            nextCh.targetWordCount
          );
          return nextCh;
        }
        return ch;
      });

      const newChapterWordSum = updatedChapters.reduce((sum, ch) => sum + (ch.wordCount || 0), 0);
      const wordDelta = newChapterWordSum - oldChapterWordSum;
      const nextProjectWords = Math.max(
        newChapterWordSum,
        Math.max(0, (proj.currentWordCount || 0) + wordDelta)
      );

      const recomputed = recalculateProjectProgress({
        ...proj,
        chapters: updatedChapters,
        currentWordCount: nextProjectWords,
      });
      await updateProject(recomputed);

      const targetCh = updatedChapters.find((c) => c.id === chapterId);
      const progressDelta = Number(
        (recomputed.overallCompleteness - proj.overallCompleteness).toFixed(1)
      );

      if (
        options?.saveSource === 'finish-chapter' ||
        updates.status === 'Draft complete' ||
        updates.status === 'Final'
      ) {
        await recordActivity({
          id: generateStableId('act'),
          projectId,
          projectName: proj.title,
          timestamp: nowIso,
          action: `Completed Chapter ${targetCh?.chapterNumber || ''}: ${targetCh?.title || ''}`,
          objectType: 'chapter',
          objectTitle: targetCh?.title,
          wordsAdded: Math.max(0, wordDelta),
          progressDelta,
        });
      } else if (options?.saveSource === 'explicit-save' && targetCh && wordDelta !== 0) {
        await recordActivity({
          id: generateStableId('act'),
          projectId,
          projectName: proj.title,
          timestamp: nowIso,
          action: `Saved Chapter ${targetCh.chapterNumber}: ${targetCh.title}`,
          objectType: 'chapter',
          objectTitle: targetCh.title,
          wordsAdded: Math.max(0, wordDelta),
          progressDelta,
        });
      }
    },
    [updateProject, recordActivity]
  );

  const deleteChapter = useCallback(
    async (projectId: string, chapterId: string) => {
      if (!authUser) return;
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const target = (proj.chapters || []).find((c) => c.id === chapterId);
      const deletedWords = target?.wordCount || 0;
      const filtered = (proj.chapters || []).filter((c) => c.id !== chapterId);
      const remainingChapterWordSum = filtered.reduce((sum, ch) => sum + (ch.wordCount || 0), 0);
      const nextProjectWords = Math.max(
        remainingChapterWordSum,
        Math.max(0, (proj.currentWordCount || 0) - deletedWords)
      );

      const cleanedPlotPoints = (proj.plotPoints || []).map((bp) =>
        bp.linkedChapterId === chapterId
          ? {
              ...bp,
              linkedChapterId: undefined,
              status: bp.status === 'Linked' ? ('Planned' as const) : bp.status,
              updatedAt: new Date().toISOString(),
            }
          : bp
      );

      const recomputed = recalculateProjectProgress({
        ...proj,
        chapters: filtered,
        plotPoints: cleanedPlotPoints,
        currentWordCount: nextProjectWords,
      });

      const removedSnapshots = snapshotsRef.current.filter(
        (s) => s.projectId === projectId && s.chapterId === chapterId
      );
      const nextSnapshots = snapshotsRef.current.filter(
        (s) => !(s.projectId === projectId && s.chapterId === chapterId)
      );
      snapshotsRef.current = nextSnapshots;
      setSnapshots(nextSnapshots);

      await updateProject(recomputed);
      removedSnapshots.forEach((s) => {
        void deleteSnapshotD1Api(s.id).catch(() => {});
      });
      showToast(
        languageRef.current === 'id' ? 'Bab telah dihapus' : 'Chapter deleted',
        'info'
      );
    },
    [authUser, updateProject, showToast]
  );

  // =========================================================================
  // Chapter Version History Mutations (Cloudflare D1)
  // =========================================================================

  const getChapterSnapshots = useCallback(
    (projectId: string, chapterId: string): ChapterSnapshot[] => {
      return snapshotsRef.current
        .filter((s) => s.projectId === projectId && s.chapterId === chapterId)
        .sort(
          (a, b) => parseIsoMs(b.savedAt || b.createdAt) - parseIsoMs(a.savedAt || a.createdAt)
        );
    },
    []
  );

  const createChapterSnapshot = useCallback(
    async (
      projectId: string,
      chapterId: string,
      options?: {
        label?: string;
        source?: ChapterSnapshotSource;
        silent?: boolean;
        overrideChapter?: {
          title?: string;
          content: string;
          contentHtml?: string;
          formatting?: ChapterFormatting;
          wordCount?: number;
          savedAt?: string;
        };
      }
    ): Promise<ChapterSnapshot | null> => {
      if (!authUser) return null;
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return null;
      const ch = (proj.chapters || []).find((c) => c.id === chapterId);
      if (!ch) return null;

      const override = options?.overrideChapter;
      const rawContent =
        override?.content !== undefined
          ? override.content
          : ch.content?.trim()
          ? ch.content
          : ch.notes || '';
      const rawHtml =
        override?.contentHtml !== undefined
          ? override.contentHtml
          : ch.contentHtml && ch.contentHtml.trim()
          ? ch.contentHtml
          : plainTextToRichHtml(rawContent);
      const safeHtml = sanitizeRichHtml(rawHtml);
      const normalizedFormatting = normalizeChapterFormatting(
        override?.formatting ?? ch.formatting
      );
      const computedWords =
        override?.wordCount !== undefined
          ? Math.max(0, Math.round(override.wordCount))
          : countWords(rawContent);
      const source: ChapterSnapshotSource = options?.source || 'manual';
      const trimmedLabel = options?.label?.trim().slice(0, 120);

      const nowIso = new Date().toISOString();
      const snapshot: ChapterSnapshot = {
        id: generateStableId('snap'),
        projectId,
        chapterId,
        chapterNumber: ch.chapterNumber,
        title: (override?.title ?? ch.title).slice(0, 200),
        content: rawContent,
        contentHtml: safeHtml,
        formatting: normalizedFormatting,
        wordCount: computedWords,
        savedAt: override?.savedAt || nowIso,
        createdAt: nowIso,
        source,
        ...(trimmedLabel ? { label: trimmedLabel } : {}),
      };

      try {
        const saved = await createSnapshotD1Api(snapshot);
        const others = snapshotsRef.current.filter(
          (s) => !(s.projectId === projectId && s.chapterId === chapterId)
        );
        const forChapter = [
          saved,
          ...snapshotsRef.current.filter(
            (s) => s.projectId === projectId && s.chapterId === chapterId && s.id !== saved.id
          ),
        ].slice(0, MAX_SNAPSHOTS_PER_CHAPTER);

        const nextSnapshots = [...forChapter, ...others];
        snapshotsRef.current = nextSnapshots;
        setSnapshots(nextSnapshots);

        if (!options?.silent && source === 'manual') {
          showToast(translate(languageRef.current, 'history.snapshotSavedToast'), 'success');
        }
        return saved;
      } catch (err) {
        console.error('Failed to save chapter snapshot to D1:', err);
        if (!options?.silent) {
          showToast(
            languageRef.current === 'id'
              ? 'Gagal menyimpan snapshot versi bab.'
              : 'Failed to save chapter snapshot.',
            'warning'
          );
        }
        return null;
      }
    },
    [authUser, showToast]
  );

  const restoreChapterSnapshot = useCallback(
    async (
      projectId: string,
      chapterId: string,
      snapshot: ChapterSnapshot
    ): Promise<boolean> => {
      if (!authUser) return false;
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return false;
      const ch = (proj.chapters || []).find((c) => c.id === chapterId);
      if (!ch) return false;

      const currentContent = ch.content?.trim() ? ch.content : ch.notes || '';
      const currentHtml =
        ch.contentHtml && ch.contentHtml.trim()
          ? ch.contentHtml
          : plainTextToRichHtml(currentContent);

      if (currentContent.trim().length > 0 && currentContent !== snapshot.content) {
        await createChapterSnapshot(projectId, chapterId, {
          source: 'restore-backup',
          silent: true,
          overrideChapter: {
            title: ch.title,
            content: currentContent,
            contentHtml: currentHtml,
            formatting: normalizeChapterFormatting(ch.formatting),
            wordCount: countWords(currentContent),
          },
        });
      }

      const restoredHtml =
        snapshot.contentHtml && snapshot.contentHtml.trim().length > 0
          ? sanitizeRichHtml(snapshot.contentHtml)
          : plainTextToRichHtml(snapshot.content);
      const restoredFormatting = normalizeChapterFormatting(snapshot.formatting);
      const restoredWords = countWords(snapshot.content);

      await updateChapter(
        projectId,
        chapterId,
        {
          content: snapshot.content,
          contentHtml: restoredHtml,
          formatting: restoredFormatting,
          wordCount: restoredWords,
        },
        { saveSource: 'restore' }
      );

      showToast(translate(languageRef.current, 'history.snapshotRestoredToast'), 'success');
      return true;
    },
    [authUser, createChapterSnapshot, updateChapter, showToast]
  );

  const deleteChapterSnapshot = useCallback(
    async (snapshotId: string): Promise<void> => {
      if (!authUser) return;
      const nextSnapshots = snapshotsRef.current.filter((s) => s.id !== snapshotId);
      snapshotsRef.current = nextSnapshots;
      setSnapshots(nextSnapshots);
      try {
        await deleteSnapshotD1Api(snapshotId);
        showToast(translate(languageRef.current, 'history.snapshotDeletedToast'), 'info');
      } catch (err) {
        console.error('Failed to delete snapshot from D1:', err);
      }
    },
    [authUser, showToast]
  );

  // =========================================================================
  // Character Mutations
  // =========================================================================

  const addCharacter = useCallback(
    async (projectId: string, charData: Partial<Character>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const newChar: Character = {
        id: generateStableId('char'),
        projectId,
        name: charData.name || 'Unnamed Character',
        nickname: charData.nickname || '',
        age: charData.age || '',
        gender: charData.gender || '',
        occupation: charData.occupation || '',
        role: charData.role || 'Supporting',
        appearance: charData.appearance || '',
        personality: charData.personality || '',
        background: charData.background || '',
        avatarUrl: charData.avatarUrl,
        illustrationImageId: charData.illustrationImageId,
        illustrationAlt: charData.illustrationAlt,
        story: charData.story || {
          goals: '',
          motivation: '',
          conflict: '',
          characterArc: '',
          strengths: '',
          weaknesses: '',
          secrets: '',
          importantEvents: '',
        },
        relationships: charData.relationships || [],
        isFavorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const recomputed = recalculateProjectProgress({
        ...proj,
        characters: [...(proj.characters || []), newChar],
      });
      await updateProject(recomputed);

      await recordActivity({
        id: generateStableId('act'),
        projectId,
        projectName: proj.title,
        timestamp: new Date().toISOString(),
        action: `Added character ${newChar.name} (${newChar.role})`,
        objectType: 'character',
        objectTitle: newChar.name,
        wordsAdded: 0,
        progressDelta: recomputed.overallCompleteness - proj.overallCompleteness,
        undoData: { previousProject: proj },
      });
      showToast(
        languageRef.current === 'id'
          ? `Karakter "${newChar.name}" berhasil ditambahkan`
          : `Character "${newChar.name}" added`,
        'success'
      );
    },
    [updateProject, recordActivity, showToast]
  );

  const updateCharacter = useCallback(
    async (projectId: string, characterId: string, updates: Partial<Character>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const updatedChars = (proj.characters || []).map((c) =>
        c.id === characterId ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
      );
      const recomputed = recalculateProjectProgress({ ...proj, characters: updatedChars });
      await updateProject(recomputed);
      showToast(
        languageRef.current === 'id' ? 'Profil karakter diperbarui' : 'Character sheet updated',
        'info'
      );
    },
    [updateProject, showToast]
  );

  const deleteCharacter = useCallback(
    async (projectId: string, characterId: string) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const filtered = (proj.characters || []).filter((c) => c.id !== characterId);
      const recomputed = recalculateProjectProgress({ ...proj, characters: filtered });
      await updateProject(recomputed);
      showToast(
        languageRef.current === 'id' ? 'Karakter telah dihapus' : 'Character removed',
        'info'
      );
    },
    [updateProject, showToast]
  );

  // =========================================================================
  // Worldbuilding Mutations
  // =========================================================================

  const addWorldbuildingEntry = useCallback(
    async (projectId: string, entry: Partial<WorldbuildingEntry>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const newEntry: WorldbuildingEntry = {
        id: generateStableId('wb'),
        projectId,
        title: entry.title || 'Untitled Lore Entry',
        category: entry.category || 'General',
        content: entry.content || '',
        tags: entry.tags || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const recomputed = recalculateProjectProgress({
        ...proj,
        worldbuilding: [...(proj.worldbuilding || []), newEntry],
      });
      await updateProject(recomputed);
      showToast(
        languageRef.current === 'id'
          ? `Entri dunia cerita "${newEntry.title}" berhasil disimpan`
          : `Worldbuilding note "${newEntry.title}" saved`,
        'success'
      );
    },
    [updateProject, showToast]
  );

  const updateWorldbuildingEntry = useCallback(
    async (projectId: string, entryId: string, updates: Partial<WorldbuildingEntry>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const updated = (proj.worldbuilding || []).map((w) =>
        w.id === entryId ? { ...w, ...updates, updatedAt: new Date().toISOString() } : w
      );
      const recomputed = recalculateProjectProgress({ ...proj, worldbuilding: updated });
      await updateProject(recomputed);
    },
    [updateProject]
  );

  const deleteWorldbuildingEntry = useCallback(
    async (projectId: string, entryId: string) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const filtered = (proj.worldbuilding || []).filter((w) => w.id !== entryId);
      const recomputed = recalculateProjectProgress({ ...proj, worldbuilding: filtered });
      await updateProject(recomputed);
    },
    [updateProject]
  );

  // =========================================================================
  // Notes Mutations
  // =========================================================================

  const addNote = useCallback(
    async (projectId: string, note: Partial<Note>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const newNote: Note = {
        id: generateStableId('note'),
        projectId,
        title: note.title || 'Quick Note',
        content: note.content || '',
        tags: note.tags || [],
        isPinned: !!note.isPinned,
        isFavorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const recomputed = recalculateProjectProgress({
        ...proj,
        notes: [newNote, ...(proj.notes || [])],
      });
      await updateProject(recomputed);
      showToast(
        languageRef.current === 'id' ? 'Catatan berhasil ditambahkan' : 'Note added',
        'success'
      );
    },
    [updateProject, showToast]
  );

  const updateNote = useCallback(
    async (projectId: string, noteId: string, updates: Partial<Note>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const updated = (proj.notes || []).map((n) =>
        n.id === noteId ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n
      );
      const recomputed = recalculateProjectProgress({ ...proj, notes: updated });
      await updateProject(recomputed);
    },
    [updateProject]
  );

  const deleteNote = useCallback(
    async (projectId: string, noteId: string) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const filtered = (proj.notes || []).filter((n) => n.id !== noteId);
      const recomputed = recalculateProjectProgress({ ...proj, notes: filtered });
      await updateProject(recomputed);
    },
    [updateProject]
  );

  // =========================================================================
  // Plot Breakdown Mutations
  // =========================================================================

  const addPlotPoint = useCallback(
    async (projectId: string, plotData: Partial<PlotPoint>): Promise<PlotPoint | null> => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return null;

      const existingPoints = proj.plotPoints || [];
      const linkedChapterId = plotData.linkedChapterId || undefined;
      const newPoint: PlotPoint = {
        id: generateStableId('pp'),
        projectId,
        title: plotData.title?.trim() || `Plot Beat ${existingPoints.length + 1}`,
        act: plotData.act || 'Act I — Setup',
        summary: plotData.summary?.trim() || '',
        conflict: plotData.conflict?.trim() || '',
        outcome: plotData.outcome?.trim() || '',
        linkedChapterId,
        status: plotData.status || (linkedChapterId ? 'Linked' : 'Planned'),
        order: existingPoints.length + 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const recomputed = recalculateProjectProgress({
        ...proj,
        plotPoints: [...existingPoints, newPoint],
      });
      await updateProject(recomputed);

      await recordActivity({
        id: generateStableId('act'),
        projectId,
        projectName: proj.title,
        timestamp: new Date().toISOString(),
        action: `Added plot beat "${newPoint.title}"`,
        objectType: 'plot',
        objectTitle: newPoint.title,
        wordsAdded: 0,
        progressDelta: Number((recomputed.overallCompleteness - proj.overallCompleteness).toFixed(1)),
      });
      showToast(
        languageRef.current === 'id'
          ? `Poin plot "${newPoint.title}" berhasil disimpan`
          : `Plot beat "${newPoint.title}" saved`,
        'success'
      );
      return newPoint;
    },
    [updateProject, recordActivity, showToast]
  );

  const updatePlotPoint = useCallback(
    async (projectId: string, plotPointId: string, updates: Partial<PlotPoint>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const updatedPoints = (proj.plotPoints || []).map((bp) => {
        if (bp.id !== plotPointId) return bp;
        const nextLinked =
          'linkedChapterId' in updates
            ? updates.linkedChapterId || undefined
            : bp.linkedChapterId;
        let nextStatus = updates.status ?? bp.status;
        if ('linkedChapterId' in updates && !updates.status) {
          if (nextLinked && bp.status === 'Planned') {
            nextStatus = 'Linked';
          } else if (!nextLinked && bp.status === 'Linked') {
            nextStatus = 'Planned';
          }
        }
        return {
          ...bp,
          ...updates,
          linkedChapterId: nextLinked,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        };
      });

      const recomputed = recalculateProjectProgress({
        ...proj,
        plotPoints: updatedPoints,
      });
      await updateProject(recomputed);
    },
    [updateProject]
  );

  const deletePlotPoint = useCallback(
    async (projectId: string, plotPointId: string) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const filtered = (proj.plotPoints || [])
        .filter((bp) => bp.id !== plotPointId)
        .map((bp, idx) => ({ ...bp, order: idx + 1 }));
      const recomputed = recalculateProjectProgress({
        ...proj,
        plotPoints: filtered,
      });
      await updateProject(recomputed);
      showToast(
        languageRef.current === 'id' ? 'Poin plot telah dihapus' : 'Plot beat removed',
        'info'
      );
    },
    [updateProject, showToast]
  );

  const reorderPlotPoint = useCallback(
    async (projectId: string, plotPointId: string, direction: 'up' | 'down') => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const list = [...(proj.plotPoints || [])].sort((a, b) => a.order - b.order);
      const idx = list.findIndex((bp) => bp.id === plotPointId);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= list.length) return;

      const [moved] = list.splice(idx, 1);
      list.splice(targetIdx, 0, moved);
      const reindexed = list.map((bp, i) => ({ ...bp, order: i + 1 }));

      const recomputed = recalculateProjectProgress({
        ...proj,
        plotPoints: reindexed,
      });
      await updateProject(recomputed);
    },
    [updateProject]
  );

  const createChapterFromPlotPoint = useCallback(
    async (projectId: string, plotPointId: string): Promise<Chapter | null> => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return null;

      const beat = (proj.plotPoints || []).find((bp) => bp.id === plotPointId);
      if (!beat) return null;

      const nextNumber = (proj.chapters || []).length + 1;
      const newChapter: Chapter = {
        id: generateStableId('ch'),
        projectId,
        chapterNumber: nextNumber,
        title: beat.title,
        summary: beat.summary,
        content: '',
        status: 'Outlined',
        wordCount: 0,
        targetWordCount: 3500,
        completionPercentage: 0,
        notes: [
          beat.conflict ? `Conflict: ${beat.conflict}` : '',
          beat.outcome ? `Outcome: ${beat.outcome}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        scenes: [],
        lastUpdated: new Date().toISOString(),
        order: nextNumber,
      };

      const nextPlotPoints = (proj.plotPoints || []).map((bp) =>
        bp.id === plotPointId
          ? {
              ...bp,
              linkedChapterId: newChapter.id,
              status:
                bp.status === 'Idea' || bp.status === 'Planned' ? ('Linked' as const) : bp.status,
              updatedAt: new Date().toISOString(),
            }
          : bp
      );

      const recomputed = recalculateProjectProgress({
        ...proj,
        chapters: [...(proj.chapters || []), newChapter],
        plotPoints: nextPlotPoints,
      });
      await updateProject(recomputed);

      await recordActivity({
        id: generateStableId('act'),
        projectId,
        projectName: proj.title,
        timestamp: new Date().toISOString(),
        action: `Created Chapter ${newChapter.chapterNumber} from plot beat "${beat.title}"`,
        objectType: 'plot',
        objectTitle: newChapter.title,
        wordsAdded: 0,
        progressDelta: Number((recomputed.overallCompleteness - proj.overallCompleteness).toFixed(1)),
      });

      showToast(
        languageRef.current === 'id'
          ? `Bab ${newChapter.chapterNumber} berhasil dibuat dan dihubungkan`
          : `Created & linked Chapter ${newChapter.chapterNumber}`,
        'success'
      );
      return newChapter;
    },
    [updateProject, recordActivity, showToast]
  );

  // =========================================================================
  // Automatic Input & Undo
  // =========================================================================

  const applyAutoInput = useCallback(
    async (result: AutoInputParseResult) => {
      if (!result.detectedProjectId) {
        showToast(
          languageRef.current === 'id'
            ? 'Proyek tujuan tidak dapat diidentifikasi'
            : 'Could not identify target project',
          'warning'
        );
        return;
      }

      const proj = projectsRef.current.find((p) => p.id === result.detectedProjectId);
      if (!proj) return;

      const previousSnapshot: Project = JSON.parse(JSON.stringify(proj));
      const modified: Project = JSON.parse(JSON.stringify(proj));

      if (result.wordsAdded > 0) {
        modified.currentWordCount += result.wordsAdded;
      }

      if (result.targetChapterNumber !== undefined) {
        let ch = (modified.chapters || []).find(
          (c) => c.chapterNumber === result.targetChapterNumber
        );
        if (!ch) {
          ch = {
            id: generateStableId('ch'),
            projectId: proj.id,
            chapterNumber: result.targetChapterNumber,
            title: `Chapter ${result.targetChapterNumber}`,
            summary: '',
            status: 'Drafting',
            wordCount: result.wordsAdded,
            targetWordCount: 3500,
            completionPercentage: 0,
            scenes: [],
            lastUpdated: new Date().toISOString(),
            order: result.targetChapterNumber,
          };
          modified.chapters = [...(modified.chapters || []), ch];
        } else {
          if (result.wordsAdded > 0) ch.wordCount += result.wordsAdded;
          if (result.newStatus) ch.status = result.newStatus as ChapterStatus;
          if (result.actionType === 'chapter_completion') {
            ch.status = 'Draft complete';
            ch.completionPercentage = 100;
          }
        }
      }

      if (result.characterData) {
        const newChar: Character = {
          id: generateStableId('char'),
          projectId: proj.id,
          name: result.characterData.name,
          role: result.characterData.role || 'Supporting',
          appearance: '',
          personality: '',
          background: result.characterData.description || '',
          story: {
            goals: '',
            motivation: '',
            conflict: '',
            characterArc: '',
            strengths: '',
            weaknesses: '',
            secrets: '',
            importantEvents: '',
          },
          relationships: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        modified.characters = [...(modified.characters || []), newChar];
      }

      if (
        result.newStatus &&
        ['Idea', 'Planning', 'Drafting', 'Revising', 'Completed', 'On Hold'].includes(
          result.newStatus
        )
      ) {
        modified.status = result.newStatus as Project['status'];
      }

      if (result.actionType === 'general_note' && result.noteContent) {
        const quickNote: Note = {
          id: generateStableId('note'),
          projectId: proj.id,
          title: 'Auto-Input Note',
          content: result.noteContent,
          tags: ['Auto-Input'],
          isPinned: false,
          isFavorite: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        modified.notes = [quickNote, ...(modified.notes || [])];
      }

      const recomputed = recalculateProjectProgress(modified);
      await updateProject(recomputed);

      const progressDelta = recomputed.overallCompleteness - proj.overallCompleteness;
      const canonicalAction = localizeActivityAction('en', result.summary);
      const canonicalDetails = localizeActivityDetails('en', result.changesDescription.join('; '));

      await recordActivity({
        id: generateStableId('act'),
        projectId: proj.id,
        projectName: proj.title,
        timestamp: new Date().toISOString(),
        action: canonicalAction,
        objectType:
          result.actionType === 'character_create'
            ? 'character'
            : result.targetChapterNumber
            ? 'chapter'
            : 'wordcount',
        objectTitle:
          result.characterData?.name ||
          (result.targetChapterNumber ? `Chapter ${result.targetChapterNumber}` : proj.title),
        wordsAdded: result.wordsAdded,
        progressDelta,
        details: canonicalDetails,
        undoData: { previousProject: previousSnapshot },
      });

      showToast(
        languageRef.current === 'id'
          ? `"${proj.title}" diperbarui${result.wordsAdded > 0 ? ` (+${result.wordsAdded.toLocaleString('id-ID')} kata)` : ''}`
          : `Updated "${proj.title}"${result.wordsAdded > 0 ? ` (+${result.wordsAdded.toLocaleString('en-US')} words)` : ''}`,
        'success'
      );
    },
    [updateProject, recordActivity, showToast]
  );

  const undoActivity = useCallback(
    async (activityId: string) => {
      if (!authUser) return;
      const act = activitiesRef.current.find((a) => a.id === activityId);
      if (!act) return;

      if (act.undoData?.previousProject) {
        const rawPrev = act.undoData.previousProject as Project;
        const restored = recalculateProjectProgress(rawPrev);
        await updateProject(restored, { skipWorkStreak: true });
      }

      const nextActivities = activitiesRef.current.filter((a) => a.id !== activityId);
      activitiesRef.current = nextActivities;
      setActivities(nextActivities);
      await deleteActivityD1Api(activityId).catch(() => {});
      setLastUndoneActivity(act);

      const localizedAct = localizeActivityAction(languageRef.current, act.action);
      showToast(
        languageRef.current === 'id'
          ? `Dibatalkan: "${localizedAct}"`
          : `Reverted: "${localizedAct}"`,
        'info'
      );
    },
    [authUser, updateProject, showToast]
  );

  // =========================================================================
  // User Settings & Local JSON Backup Export / Import / Reset
  // =========================================================================

  const updateSettings = useCallback(
    async (newSettings: Partial<UserSettings>) => {
      const updated = { ...settingsRef.current, ...newSettings };
      settingsRef.current = updated;
      setSettings(updated);
      saveLocalSettings(updated);

      if (authUser) {
        try {
          await updateSettingsD1Api(newSettings);
          showToast(
            languageRef.current === 'id'
              ? 'Preferensi berhasil disimpan.'
              : 'Preferences saved.',
            'info'
          );
        } catch (err) {
          console.error('Failed to save settings to D1:', err);
          showToast(
            languageRef.current === 'id'
              ? 'Gagal menyimpan preferensi ke server.'
              : 'Failed to save preferences to server.',
            'warning'
          );
        }
      }
    },
    [authUser, showToast]
  );

  const exportWorkspaceData = useCallback(() => {
    const payload = buildWorkspaceBackupPayload({
      projects: projectsRef.current,
      activities: activitiesRef.current,
      snapshots: snapshotsRef.current,
      settings: settingsRef.current,
      imageAssets: imageAssetsRef.current,
    });
    if (authUser) {
      void recordSecurityAuditApi('backup_json_exported', {
        projectCount: projectsRef.current.length,
        snapshotCount: snapshotsRef.current.length,
        imageAssetCount: imageAssetsRef.current.length,
      }).then(() => refreshSecurityOverview());
    }
    return JSON.stringify(payload, null, 2);
  }, [authUser, refreshSecurityOverview]);

  const importWorkspaceData = useCallback(
    async (
      jsonString: string,
      options?: {
        mode?: 'merge' | 'replace';
        conflictStrategy?: 'keep_both' | 'skip_existing' | 'overwrite';
        confirmOverwrite?: boolean;
        includeSettings?: boolean;
      }
    ): Promise<ImportWorkspaceApiResult> => {
      if (!authUser) {
        return { ok: false, error: 'Authentication required.' };
      }

      const validated = parseAndValidateWorkspaceBackup(jsonString);
      if (!validated.ok) {
        return {
          ok: false,
          code: validated.code,
          error: validated.error,
          errorId: validated.errorId,
        };
      }

      try {
        const result = await importWorkspaceD1Api({
          schema: 'easywrite-workspace-backup',
          app: 'easywrite',
          version: 2,
          exportedAt: validated.summary.exportedAt || new Date().toISOString(),
          projects: validated.data.projects,
          activities: validated.data.activities,
          snapshots: validated.data.snapshots,
          imageAssets: validated.data.imageAssets,
          settings: validated.data.settings,
          mode: options?.mode || 'merge',
          conflictStrategy: options?.conflictStrategy || 'keep_both',
          confirmOverwrite: options?.confirmOverwrite === true,
          includeSettings: options?.includeSettings !== false,
          source: 'json_file',
        });

        if (!result.ok) {
          return result;
        }

        await reloadWorkspaceFromD1(authUser);
        void refreshSecurityOverview();
        return result;
      } catch (err: any) {
        console.error('Workspace import failed:', err);
        return {
          ok: false,
          error: err?.message || 'Failed to restore workspace backup.',
        };
      }
    },
    [authUser, reloadWorkspaceFromD1, refreshSecurityOverview]
  );

  // Called ONLY after user confirms destructive Reset ConfirmModal in GlobalSettingsView
  const resetWorkspaceData = useCallback(async (): Promise<boolean> => {
    recordedLoginKeyRef.current = null;
    recordedWorkKeyRef.current = null;

    const resetSettings: UserSettings = {
      ...defaultUserSettings,
      authorName: authUser?.displayName || defaultUserSettings.authorName,
      penName: authUser?.displayName || defaultUserSettings.penName,
      theme: resolvedTheme,
      themePreference: themePreferenceRef.current,
      loginDates: [],
      workingDates: [],
      bestLoginStreak: 0,
      bestWorkingStreak: 0,
      idleTimeoutMinutes:
        typeof settingsRef.current.idleTimeoutMinutes === 'number'
          ? settingsRef.current.idleTimeoutMinutes
          : DEFAULT_IDLE_TIMEOUT_MINUTES,
    };

    clearLocalWorkspaceCache();
    clearUserLocalFallbackProjects(authUser?.uid);

    if (authUser) {
      await resetServerWorkspaceApi();
    }

    projectsRef.current = [];
    activitiesRef.current = [];
    snapshotsRef.current = [];
    imageAssetsRef.current = [];
    settingsRef.current = resetSettings;

    setProjects([]);
    setActivities([]);
    setSnapshots([]);
    setImageAssets([]);
    setLastUndoneActivity(null);
    setActiveProjectId(null);
    setActiveProjectTab('overview');
    setSelectedCharacterId(null);
    setSelectedChapterId(null);
    setActivePage('dashboard');
    setSettings(resetSettings);
    saveLocalSettings(resetSettings);

    void refreshSecurityOverview();
    showToast(
      languageRef.current === 'id'
        ? 'Seluruh data tersimpan berhasil direset.'
        : 'All saved workspace data has been reset.',
      'success'
    );
    return true;
  }, [authUser, resolvedTheme, refreshSecurityOverview, showToast]);

  return (
    <AppContext.Provider
      value={{
        authUser,
        authReady,
        isDataLoading,
        saveStatus,
        saveError,
        retryLastSave,
        signInWithGoogle,
        signOut,
        databaseInfo,
        securitySession,
        securityOverview,
        isLoadingSecurity,
        riskAlertDismissed,
        dismissRiskAlert,
        refreshSecurityOverview,
        revokeSession,
        revokeOtherSessions,
        projects,
        activities,
        snapshots,
        settings,
        streakOverview,
        theme: resolvedTheme,
        themePreference,
        resolvedTheme,
        setThemePreference,
        toggleTheme,
        language,
        setLanguage,
        t,
        activePage,
        setActivePage,
        activeProjectId,
        setActiveProjectId: handleSetActiveProjectId,
        activeProjectTab,
        setActiveProjectTab,
        selectedCharacterId,
        setSelectedCharacterId,
        selectedChapterId,
        setSelectedChapterId,
        activeProject,
        collaborators,
        currentUser,
        isRealtimeConnected,
        isNewProjectOpen,
        setIsNewProjectOpen,
        isAutoInputOpen,
        setIsAutoInputOpen,
        isSearchOpen,
        setIsSearchOpen,
        isExportOpen,
        setIsExportOpen,
        exportTargetProject,
        setExportTargetProject,
        createProject,
        updateProject,
        deleteProject,
        duplicateProject,
        archiveProject,
        toggleFavoriteProject,
        addChapter,
        updateChapter,
        deleteChapter,
        getChapterSnapshots,
        createChapterSnapshot,
        restoreChapterSnapshot,
        deleteChapterSnapshot,
        addCharacter,
        updateCharacter,
        deleteCharacter,
        addWorldbuildingEntry,
        updateWorldbuildingEntry,
        deleteWorldbuildingEntry,
        addNote,
        updateNote,
        deleteNote,
        addPlotPoint,
        updatePlotPoint,
        deletePlotPoint,
        reorderPlotPoint,
        createChapterFromPlotPoint,
        applyAutoInput,
        undoActivity,
        lastUndoneActivity,
        latestActivity,
        updateSettings,
        exportWorkspaceData,
        importWorkspaceData,
        resetWorkspaceData,
        uploadImage,
        deleteImage,
        toasts,
        showToast,
        removeToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
