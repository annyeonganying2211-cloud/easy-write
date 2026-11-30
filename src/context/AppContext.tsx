import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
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
} from '../types';
import {
  auth,
  signInWithGoogle as firebaseSignInWithGoogle,
  signOutUser,
} from '../firebase';
import {
  ensureUserProfileInFirestore,
  subscribeToUserProfile,
  updateUserProfileInFirestore,
  recordUserStreakInFirestore,
  subscribeToUserProjects,
  createProjectInFirestore,
  updateProjectInFirestore,
  deleteProjectInFirestore,
  subscribeToUserChapterContents,
  upsertProjectChapterContentsInFirestore,
  deleteChapterContentInFirestore,
  deleteProjectChapterContentsInFirestore,
  makeChapterContentKey,
  getChapterContentDocId,
  ChapterContentRecord,
  subscribeToUserActivities,
  createActivityInFirestore,
  deleteActivityInFirestore,
  createChapterSnapshotInFirestore,
  deleteChapterSnapshotInFirestore,
  generateStableId,
} from '../utils/firestoreRepository';
import {
  getLocalSettings,
  saveLocalSettings,
  uploadImageApi,
  deleteImageApi,
} from '../utils/api';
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

interface AppContextType {
  // Firebase Auth & Sync State
  firebaseUser: User | null;
  authReady: boolean;
  isDataLoading: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  retryLastSave: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;

  projects: Project[];
  activities: Activity[];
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
  setActivePage: (page: 'dashboard' | 'projects' | 'characters' | 'progress' | 'settings' | 'project-detail') => void;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeProjectTab: 'overview' | 'plot' | 'writing' | 'characters' | 'worldbuilding' | 'notes' | 'settings';
  setActiveProjectTab: (tab: 'overview' | 'plot' | 'writing' | 'characters' | 'worldbuilding' | 'notes' | 'settings') => void;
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
  updateChapter: (projectId: string, chapterId: string, updates: Partial<Chapter>) => Promise<void>;
  deleteChapter: (projectId: string, chapterId: string) => Promise<void>;

  // Chapter Version History Actions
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
  updateCharacter: (projectId: string, characterId: string, updates: Partial<Character>) => Promise<void>;
  deleteCharacter: (projectId: string, characterId: string) => Promise<void>;

  // Worldbuilding Actions
  addWorldbuildingEntry: (projectId: string, entry: Partial<WorldbuildingEntry>) => Promise<void>;
  updateWorldbuildingEntry: (projectId: string, entryId: string, updates: Partial<WorldbuildingEntry>) => Promise<void>;
  deleteWorldbuildingEntry: (projectId: string, entryId: string) => Promise<void>;

  // Notes Actions
  addNote: (projectId: string, note: Partial<Note>) => Promise<void>;
  updateNote: (projectId: string, noteId: string, updates: Partial<Note>) => Promise<void>;
  deleteNote: (projectId: string, noteId: string) => Promise<void>;

  // Plot Breakdown Actions
  addPlotPoint: (projectId: string, plotPoint: Partial<PlotPoint>) => Promise<PlotPoint | null>;
  updatePlotPoint: (projectId: string, plotPointId: string, updates: Partial<PlotPoint>) => Promise<void>;
  deletePlotPoint: (projectId: string, plotPointId: string) => Promise<void>;
  reorderPlotPoint: (projectId: string, plotPointId: string, direction: 'up' | 'down') => Promise<void>;
  createChapterFromPlotPoint: (projectId: string, plotPointId: string) => Promise<Chapter | null>;

  // Auto Input & Undo
  applyAutoInput: (result: AutoInputParseResult) => Promise<void>;
  undoActivity: (activityId: string) => Promise<void>;
  lastUndoneActivity: Activity | null;
  latestActivity: Activity | null;

  // Settings & Backup
  updateSettings: (newSettings: Partial<UserSettings>) => Promise<void>;
  exportWorkspaceData: () => string;
  importWorkspaceData: (jsonString: string) => Promise<boolean>;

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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [firestoreFatalError, setFirestoreFatalError] = useState<Error | null>(null);

  const [rawProjects, setRawProjects] = useState<Project[]>([]);
  const [chapterContentsMap, setChapterContentsMap] = useState<
    Record<string, ChapterContentRecord>
  >({});
  const [activities, setActivities] = useState<Activity[]>([]);
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = getLocalSettings();
    const storedPref = localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null;
    const pref = storedPref || saved.themePreference || (saved.theme as ThemePreference) || 'system';
    return { ...saved, themePreference: pref };
  });

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const projects = useMemo<Project[]>(() => {
    return rawProjects.map((project) => {
      if (!project.chapters || project.chapters.length === 0) return project;
      let changed = false;
      const hydratedChapters = project.chapters.map((ch) => {
        const key = makeChapterContentKey(project.id, ch.id);
        const ext = chapterContentsMap[key];
        if (ext) {
          changed = true;
          return {
            ...ch,
            content: ext.content,
            contentHtml: ext.contentHtml ?? '',
            formatting: ext.formatting ?? ch.formatting,
          };
        }
        return ch;
      });
      return changed ? { ...project, chapters: hydratedChapters } : project;
    });
  }, [rawProjects, chapterContentsMap]);

  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;

  const chapterContentsMapRef = useRef<Record<string, ChapterContentRecord>>(chapterContentsMap);
  chapterContentsMapRef.current = chapterContentsMap;

  const persistedContentKeysRef = useRef<Set<string>>(new Set());
  const chapterSaveSeqRef = useRef<Record<string, number>>({});
  const inFlightChapterContentRef = useRef<Record<string, ChapterContentRecord>>({});
  const pendingCreatedProjectsRef = useRef<Record<string, Project>>({});

  const activitiesRef = useRef<Activity[]>(activities);
  activitiesRef.current = activities;

  const settingsRef = useRef<UserSettings>(settings);
  settingsRef.current = settings;

  const saveSeqRef = useRef<Record<string, number>>({});
  const lastFailedSaveRef = useRef<{
    project: Project;
    dirtyChapterIds?: string[];
    syncAllChapterContents?: boolean;
  } | null>(null);
  const recordedLoginKeyRef = useRef<string | null>(null);
  const recordedWorkKeyRef = useRef<string | null>(null);
  const draftWordLogQueueRef = useRef<
    Record<
      string,
      {
        projectId: string;
        projectName: string;
        chapterNumber: number;
        chapterTitle: string;
        wordsAdded: number;
        progressDelta: number;
        timer: ReturnType<typeof setTimeout>;
      }
    >
  >({});

  const [todayKey, setTodayKey] = useState<string>(() => toLocalDateKey());

  // Keep local calendar date key fresh across midnight & tab returns
  useEffect(() => {
    const syncToday = () => {
      const next = toLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(syncToday, 60000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncToday();
    };
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null;
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    const legacy = localStorage.getItem('easywrite_theme') as ResolvedTheme | null;
    if (legacy === 'light' || legacy === 'dark') return legacy;
    return settings.themePreference || 'system';
  });

  const themePreferenceRef = useRef<ThemePreference>(themePreference);
  themePreferenceRef.current = themePreference;

  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  const resolvedTheme: ResolvedTheme =
    themePreference === 'system' ? systemTheme : themePreference;

  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'id' || stored === 'en' ? stored : 'en';
  });

  const languageRef = useRef<AppLanguage>(language);
  languageRef.current = language;

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  }, []);

  const t = useCallback(
    (key: TranslationKey) => translate(language, key),
    [language]
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const [activePage, setActivePage] = useState<
    'dashboard' | 'projects' | 'characters' | 'progress' | 'settings' | 'project-detail'
  >('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectTab, setActiveProjectTab] = useState<
    'overview' | 'plot' | 'writing' | 'characters' | 'worldbuilding' | 'notes' | 'settings'
  >('overview');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);

  // Modals
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isAutoInputOpen, setIsAutoInputOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportTargetProject, setExportTargetProject] = useState<Project | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastUndoneActivity, setLastUndoneActivity] = useState<Activity | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'warning' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleSetActiveProjectId = useCallback((id: string | null) => {
    setActiveProjectId(id);
    if (id === null) {
      setActiveProjectTab('overview');
      setSelectedCharacterId(null);
      setSelectedChapterId(null);
    }
  }, []);

  // Listen to OS system theme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  // Apply resolved theme class to document element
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

  // Listen for Firebase Auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Sync user profile, projects, and activities from Firestore when authenticated
  useEffect(() => {
    if (!authReady) return;

    if (!firebaseUser) {
      setRawProjects([]);
      setChapterContentsMap({});
      persistedContentKeysRef.current = new Set();
      inFlightChapterContentRef.current = {};
      pendingCreatedProjectsRef.current = {};
      chapterSaveSeqRef.current = {};
      setActivities([]);
      setActiveProjectId(null);
      setActiveProjectTab('overview');
      setSelectedCharacterId(null);
      setSelectedChapterId(null);
      setIsDataLoading(false);
      setSaveStatus('idle');
      setSaveError(null);
      return;
    }

    let isCancelled = false;
    let unsubProjects: (() => void) | null = null;
    let unsubChapterContents: (() => void) | null = null;
    let unsubActivities: (() => void) | null = null;
    let unsubProfile: (() => void) | null = null;

    const uid = firebaseUser.uid;
    const defaultProfile: UserSettings = {
      ...defaultUserSettings,
      authorName: firebaseUser.displayName || defaultUserSettings.authorName,
      penName: firebaseUser.displayName || defaultUserSettings.penName,
      themePreference: themePreferenceRef.current,
    };

    setIsDataLoading(true);

    async function bootstrapWorkspace() {
      try {
        const { settings: loadedSettings } = await ensureUserProfileInFirestore(
          uid,
          defaultProfile
        );

        if (isCancelled) return;

        // Record actual login for today if not already recorded on this account
        const loginDayKey = toLocalDateKey();
        const existingLoginDates = loadedSettings.loginDates || [];
        let hydratedSettings = loadedSettings;

        if (!existingLoginDates.includes(loginDayKey)) {
          const nextLoginDates = appendDateKey(existingLoginDates, loginDayKey, MAX_TRACKED_DATES);
          const nextBestLogin = computeSingleStreak(
            nextLoginDates,
            loadedSettings.bestLoginStreak || 0,
            loginDayKey
          ).bestStreak;

          hydratedSettings = {
            ...loadedSettings,
            loginDates: nextLoginDates,
            bestLoginStreak: nextBestLogin,
          };
          recordedLoginKeyRef.current = `${uid}:${loginDayKey}`;

          recordUserStreakInFirestore(uid, {
            loginDates: nextLoginDates,
            bestLoginStreak: nextBestLogin,
          }).catch((err) => {
            console.error('Failed to persist login streak date:', err);
          });
        } else {
          recordedLoginKeyRef.current = `${uid}:${loginDayKey}`;
        }

        setSettings(hydratedSettings);
        saveLocalSettings(hydratedSettings);

        // Sync theme preference cleanly between local choice and Firestore account profile
        const savedRemoteTheme = hydratedSettings.themePreference;
        const storedLocalTheme = localStorage.getItem(THEME_STORAGE_KEY);
        const hasLocalExplicitTheme =
          storedLocalTheme === 'light' || storedLocalTheme === 'dark';

        if (savedRemoteTheme === 'light' || savedRemoteTheme === 'dark') {
          if (savedRemoteTheme !== themePreferenceRef.current) {
            themePreferenceRef.current = savedRemoteTheme;
            setThemePreferenceState(savedRemoteTheme);
            localStorage.setItem(THEME_STORAGE_KEY, savedRemoteTheme);
          }
        } else if (hasLocalExplicitTheme) {
          // Preserve user's explicit local Light/Dark selection and sync it to their account
          updateUserProfileInFirestore(uid, { themePreference: storedLocalTheme }).catch((err) => {
            console.error('Failed to sync local theme preference:', err);
          });
        }

        if (isCancelled) return;

        let projectsLoaded = false;
        let chapterContentsLoaded = false;
        let initialProfileSynced = false;
        const markInitialLoadIfReady = () => {
          if (projectsLoaded && chapterContentsLoaded) {
            setIsDataLoading(false);
          }
        };
        const removeExampleProjectsKey = `easywrite_remove_example_v2_${uid}`;
        const removeExampleActivitiesKey = `easywrite_remove_example_acts_v2_${uid}`;
        const isSeededExampleId = (id: string) =>
          id.startsWith('proj-seven-vengeances') ||
          id.startsWith('proj-starlight-archivist') ||
          id.startsWith('proj-whispering-pines');

        unsubProfile = subscribeToUserProfile(
          uid,
          loadedSettings,
          (nextSettings) => {
            if (isCancelled) return;
            const isFirstSnapshot = !initialProfileSynced;
            initialProfileSynced = true;
            setSettings(nextSettings);
            saveLocalSettings(nextSettings);
            if (
              nextSettings.themePreference &&
              nextSettings.themePreference !== themePreferenceRef.current
            ) {
              // Avoid reverting an explicit local Light/Dark choice on the first stale 'system' snapshot
              if (
                isFirstSnapshot &&
                nextSettings.themePreference === 'system' &&
                (themePreferenceRef.current === 'light' || themePreferenceRef.current === 'dark')
              ) {
                return;
              }
              themePreferenceRef.current = nextSettings.themePreference;
              setThemePreferenceState(nextSettings.themePreference);
              localStorage.setItem(THEME_STORAGE_KEY, nextSettings.themePreference);
            }
          },
          (err) => {
            if (!isCancelled) setFirestoreFatalError(err);
          }
        );

        unsubChapterContents = subscribeToUserChapterContents(
          uid,
          (serverContentsMap) => {
            if (isCancelled) return;
            persistedContentKeysRef.current = new Set(Object.keys(serverContentsMap));
            setChapterContentsMap({
              ...serverContentsMap,
              ...inFlightChapterContentRef.current,
            });
            if (!chapterContentsLoaded) {
              chapterContentsLoaded = true;
              markInitialLoadIfReady();
            }
          },
          (err) => {
            if (!isCancelled) {
              chapterContentsLoaded = true;
              markInitialLoadIfReady();
              console.error('Chapter contents subscription error:', err);
            }
          }
        );

        unsubProjects = subscribeToUserProjects(
          uid,
          (nextProjects) => {
            if (isCancelled) return;
            const serverIds = new Set(nextProjects.map((p) => p.id));
            const stillPending: Project[] = [];
            for (const [pendingId, pendingProj] of Object.entries(
              pendingCreatedProjectsRef.current
            )) {
              if (serverIds.has(pendingId)) {
                delete pendingCreatedProjectsRef.current[pendingId];
              } else {
                stillPending.push(pendingProj);
              }
            }
            setRawProjects(
              stillPending.length > 0 ? [...stillPending, ...nextProjects] : nextProjects
            );
            if (!projectsLoaded) {
              projectsLoaded = true;
              markInitialLoadIfReady();

              // One-time cleanup: permanently remove any previously seeded example stories
              if (!localStorage.getItem(removeExampleProjectsKey)) {
                localStorage.setItem(removeExampleProjectsKey, 'done');
                const seededExamples = nextProjects.filter(
                  (p) => p.isExample === true || isSeededExampleId(p.id)
                );

                if (seededExamples.length > 0) {
                  const deletedIds = new Set(seededExamples.map((p) => p.id));
                  setActiveProjectId((curr) => {
                    if (curr && deletedIds.has(curr)) {
                      setActivePage('dashboard');
                      return null;
                    }
                    return curr;
                  });

                  void (async () => {
                    for (const ex of seededExamples) {
                      try {
                        await deleteProjectChapterContentsInFirestore(uid, ex.id);
                        await deleteProjectInFirestore(ex.id);
                      } catch (err) {
                        console.error('Failed to remove example story:', err);
                      }
                    }
                  })();
                }
              }
            }
          },
          (err) => {
            if (!isCancelled) {
              setIsDataLoading(false);
              setFirestoreFatalError(err);
            }
          }
        );

        let activitiesCleaned = false;
        unsubActivities = subscribeToUserActivities(
          uid,
          (nextActivities) => {
            if (isCancelled) return;
            setActivities(nextActivities);
            if (!activitiesCleaned) {
              activitiesCleaned = true;
              if (!localStorage.getItem(removeExampleActivitiesKey)) {
                localStorage.setItem(removeExampleActivitiesKey, 'done');
                const exampleActivities = nextActivities.filter((act) =>
                  isSeededExampleId(act.projectId)
                );
                if (exampleActivities.length > 0) {
                  void (async () => {
                    for (const act of exampleActivities) {
                      try {
                        await deleteActivityInFirestore(act.id);
                      } catch (err) {
                        console.error('Failed to remove example story activity:', err);
                      }
                    }
                  })();
                }
              }
            }
          },
          (err) => {
            if (!isCancelled) setFirestoreFatalError(err);
          }
        );
      } catch (err) {
        if (!isCancelled) {
          setIsDataLoading(false);
          setFirestoreFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    bootstrapWorkspace();

    return () => {
      isCancelled = true;
      unsubProjects?.();
      unsubChapterContents?.();
      unsubActivities?.();
      unsubProfile?.();
    };
  }, [authReady, firebaseUser]);

  // If the user keeps easywrite open across local midnight, record the new login day automatically
  useEffect(() => {
    if (!firebaseUser || isDataLoading) return;
    const uid = firebaseUser.uid;
    const marker = `${uid}:${todayKey}`;
    if (recordedLoginKeyRef.current === marker) return;

    const currentSettings = settingsRef.current;
    const existingLoginDates = currentSettings.loginDates || [];
    if (existingLoginDates.includes(todayKey)) {
      recordedLoginKeyRef.current = marker;
      return;
    }

    const nextLoginDates = appendDateKey(existingLoginDates, todayKey, MAX_TRACKED_DATES);
    const nextBestLogin = computeSingleStreak(
      nextLoginDates,
      currentSettings.bestLoginStreak || 0,
      todayKey
    ).bestStreak;

    recordedLoginKeyRef.current = marker;
    const updated: UserSettings = {
      ...currentSettings,
      loginDates: nextLoginDates,
      bestLoginStreak: nextBestLogin,
    };
    setSettings(updated);
    saveLocalSettings(updated);

    recordUserStreakInFirestore(uid, {
      loginDates: nextLoginDates,
      bestLoginStreak: nextBestLogin,
    }).catch((err) => {
      console.error('Failed to persist rollover login streak date:', err);
    });
  }, [firebaseUser, isDataLoading, todayKey]);

  // Clean up any pending debounced word-log timers on unmount
  useEffect(() => {
    return () => {
      Object.values(draftWordLogQueueRef.current).forEach((entry) => {
        clearTimeout(entry.timer);
      });
      draftWordLogQueueRef.current = {};
    };
  }, []);

  const recordWorkingDay = useCallback(() => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const dayKey = toLocalDateKey();
    const marker = `${uid}:${dayKey}`;
    if (recordedWorkKeyRef.current === marker) return;

    const currentSettings = settingsRef.current;
    const hasWork = (currentSettings.workingDates || []).includes(dayKey);
    const hasLogin = (currentSettings.loginDates || []).includes(dayKey);
    if (hasWork && hasLogin) {
      recordedWorkKeyRef.current = marker;
      return;
    }

    const nextWorkingDates = appendDateKey(currentSettings.workingDates, dayKey, MAX_TRACKED_DATES);
    const nextLoginDates = appendDateKey(currentSettings.loginDates, dayKey, MAX_TRACKED_DATES);
    const nextBestWorking = computeSingleStreak(
      nextWorkingDates,
      currentSettings.bestWorkingStreak || 0,
      dayKey
    ).bestStreak;
    const nextBestLogin = computeSingleStreak(
      nextLoginDates,
      currentSettings.bestLoginStreak || 0,
      dayKey
    ).bestStreak;

    recordedWorkKeyRef.current = marker;
    recordedLoginKeyRef.current = marker;

    const updated: UserSettings = {
      ...currentSettings,
      loginDates: nextLoginDates,
      workingDates: nextWorkingDates,
      bestLoginStreak: nextBestLogin,
      bestWorkingStreak: nextBestWorking,
    };
    setSettings(updated);
    saveLocalSettings(updated);

    recordUserStreakInFirestore(uid, {
      loginDates: nextLoginDates,
      workingDates: nextWorkingDates,
      bestLoginStreak: nextBestLogin,
      bestWorkingStreak: nextBestWorking,
    }).catch((err) => {
      console.error('Failed to persist working streak date:', err);
    });
  }, [firebaseUser]);

  const streakOverview = useMemo(
    () => computeStreakOverview(settings, activities, todayKey),
    [settings, activities, todayKey]
  );

  const signInWithGoogle = useCallback(async () => {
    await firebaseSignInWithGoogle();
  }, []);

  const signOut = useCallback(async () => {
    Object.values(draftWordLogQueueRef.current).forEach((entry) => {
      clearTimeout(entry.timer);
    });
    draftWordLogQueueRef.current = {};
    pendingCreatedProjectsRef.current = {};
    recordedLoginKeyRef.current = null;
    recordedWorkKeyRef.current = null;
    await signOutUser();
    setActivePage('dashboard');
    setActiveProjectId(null);
    setActiveProjectTab('overview');
    setSelectedCharacterId(null);
    setSelectedChapterId(null);
    showToast(
      languageRef.current === 'id' ? 'Berhasil keluar dengan aman' : 'Signed out safely',
      'info'
    );
  }, [showToast]);

  const setThemePreference = useCallback(
    (pref: ThemePreference) => {
      themePreferenceRef.current = pref;
      setThemePreferenceState(pref);
      localStorage.setItem(THEME_STORAGE_KEY, pref);
      localStorage.removeItem('easywrite_theme');

      const nextResolved: ResolvedTheme = pref === 'system' ? systemTheme : pref;
      const updated = { ...settingsRef.current, theme: nextResolved, themePreference: pref };
      setSettings(updated);
      saveLocalSettings(updated);

      if (firebaseUser) {
        updateUserProfileInFirestore(firebaseUser.uid, { themePreference: pref }).catch((err) => {
          console.error('Failed to persist theme preference:', err);
        });
      }
    },
    [firebaseUser, systemTheme]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'light' ? 'dark' : 'light';
    setThemePreference(next);
  }, [resolvedTheme, setThemePreference]);

  // Image Uploader & Deleter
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
        showToast(
          languageRef.current === 'id' ? 'Gambar berhasil diunggah' : 'Image uploaded successfully',
          'success'
        );
        return result;
      } catch (err: any) {
        showToast(
          err.message || (languageRef.current === 'id' ? 'Gagal mengunggah gambar' : 'Image upload failed'),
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

  const currentUser: CollaboratorPresence | null = firebaseUser
    ? {
        id: firebaseUser.uid,
        name: firebaseUser.displayName || settings.penName || 'Author',
        color: '#d97706',
        activeProjectId: activeProjectId || undefined,
        activeSection: activeProjectTab,
        lastSeen: Date.now(),
        isCurrentUser: true,
      }
    : null;

  const collaborators: CollaboratorPresence[] = currentUser ? [currentUser] : [];
  const isRealtimeConnected = Boolean(firebaseUser && !isDataLoading);

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const latestActivity = activities[0] || null;

  // Helper to record an activity in Firestore
  const recordActivity = useCallback(
    async (act: Activity) => {
      if (!firebaseUser) return;
      try {
        await createActivityInFirestore(act, firebaseUser.uid);
      } catch (err) {
        console.error('Failed to record activity:', err);
      }
    },
    [firebaseUser]
  );

  // =========================================================================
  // Project Mutations (Firestore Single Source of Truth)
  // =========================================================================

  const createProject = useCallback(
    async (data: Partial<Project>): Promise<Project> => {
      if (!firebaseUser) {
        throw new Error('Please sign in to create a project.');
      }

      const trimmedTitle = (data.title || '').trim();
      if (!trimmedTitle) {
        throw new Error('Project title is required.');
      }

      const template = data.template || 'Novel';
      const components = getDefaultComponentsForTemplate(template);
      const uniqueId = generateStableId(`proj-${firebaseUser.uid.slice(0, 6)}`);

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
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const recalculated = recalculateProjectProgress(newProject);
      setSaveStatus('saving');
      setSaveError(null);

      try {
        const saved = await createProjectInFirestore(recalculated, firebaseUser.uid);
        pendingCreatedProjectsRef.current[saved.id] = saved;
        setRawProjects((prev) => {
          if (prev.some((p) => p.id === saved.id)) return prev;
          return [saved, ...prev];
        });

        try {
          await recordActivity({
            id: generateStableId('act'),
            projectId: saved.id,
            projectName: saved.title,
            timestamp: new Date().toISOString(),
            action: `Created new project "${saved.title}"`,
            objectType: 'project',
            objectTitle: saved.title,
            wordsAdded: 0,
            progressDelta: 0,
            details: `Project started with template ${saved.template}`,
          });
        } catch (activityErr) {
          console.error('Non-fatal activity error after project creation:', activityErr);
        }

        try {
          recordWorkingDay();
        } catch (streakErr) {
          console.error('Non-fatal streak error after project creation:', streakErr);
        }

        setSaveStatus('saved');
        setActiveProjectTab('overview');
        setSelectedCharacterId(null);
        setSelectedChapterId(null);
        setActiveProjectId(saved.id);
        setActivePage('project-detail');
        showToast(
          languageRef.current === 'id'
            ? `Proyek "${saved.title}" berhasil disimpan ke Firebase`
            : `Project "${saved.title}" saved to Firebase`,
          'success'
        );
        return saved;
      } catch (err: any) {
        setSaveStatus('error');
        setSaveError(
          languageRef.current === 'id'
            ? 'Gagal menyimpan proyek. Perubahan Anda belum hilang.'
            : 'Unable to save project. Your changes have not been lost.'
        );
        throw err;
      }
    },
    [firebaseUser, recordActivity, recordWorkingDay, showToast]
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
      if (!firebaseUser) return;

      const uid = firebaseUser.uid;
      const recalculated = recalculateProjectProgress(project);
      const nextSeq = (saveSeqRef.current[recalculated.id] || 0) + 1;
      saveSeqRef.current[recalculated.id] = nextSeq;

      const dirtySet = new Set(options?.dirtyChapterIds || []);
      const chaptersToPersist = (recalculated.chapters || []).filter((ch) => {
        const key = makeChapterContentKey(recalculated.id, ch.id);
        const hasBody =
          (typeof ch.content === 'string' && ch.content.length > 0) ||
          (typeof ch.contentHtml === 'string' && ch.contentHtml.length > 0);
        if (dirtySet.has(ch.id)) return true;
        if (options?.syncAllChapterContents && hasBody) return true;
        // Transparently migrate any legacy inline chapter prose into /chapterContents
        // BEFORE /projects/{projectId} strips inline bodies.
        if (hasBody && !persistedContentKeysRef.current.has(key)) return true;
        return false;
      });

      const optimisticChapterRecords: Record<string, ChapterContentRecord> = {};
      const chapterSeqSnapshot: Record<string, number> = {};
      const nowIso = new Date().toISOString();

      for (const ch of chaptersToPersist) {
        const key = makeChapterContentKey(recalculated.id, ch.id);
        const chSeq = (chapterSaveSeqRef.current[key] || 0) + 1;
        chapterSaveSeqRef.current[key] = chSeq;
        chapterSeqSnapshot[key] = chSeq;

        const rec: ChapterContentRecord = {
          id: getChapterContentDocId(recalculated.id, ch.id),
          projectId: recalculated.id,
          chapterId: ch.id,
          content: ch.content ?? '',
          contentHtml: ch.contentHtml ?? '',
          formatting: ch.formatting,
          wordCount: ch.wordCount ?? 0,
          updatedAt: nowIso,
        };
        optimisticChapterRecords[key] = rec;
        inFlightChapterContentRef.current[key] = rec;
      }

      // Optimistic UI update
      if (chaptersToPersist.length > 0) {
        setChapterContentsMap((prev) => ({ ...prev, ...optimisticChapterRecords }));
      }
      setRawProjects((prev) =>
        prev.map((p) => (p.id === recalculated.id ? recalculated : p))
      );
      setSaveStatus('saving');
      setSaveError(null);

      try {
        // Persist dedicated per-chapter content docs FIRST so legacy inline drafts
        // are safely stored before the parent project doc strips inline chapter prose.
        if (chaptersToPersist.length > 0) {
          await upsertProjectChapterContentsInFirestore(
            uid,
            recalculated.id,
            chaptersToPersist,
            persistedContentKeysRef.current
          );

          for (const ch of chaptersToPersist) {
            const key = makeChapterContentKey(recalculated.id, ch.id);
            persistedContentKeysRef.current.add(key);
            if (chapterSaveSeqRef.current[key] === chapterSeqSnapshot[key]) {
              delete inFlightChapterContentRef.current[key];
            }
          }
        }

        await updateProjectInFirestore(recalculated);
        if (!options?.skipWorkStreak) {
          recordWorkingDay();
        }
        if (saveSeqRef.current[recalculated.id] === nextSeq) {
          lastFailedSaveRef.current = null;
          setSaveStatus('saved');
        }
      } catch (err) {
        for (const ch of chaptersToPersist) {
          const key = makeChapterContentKey(recalculated.id, ch.id);
          if (chapterSaveSeqRef.current[key] === chapterSeqSnapshot[key]) {
            delete inFlightChapterContentRef.current[key];
          }
        }
        if (saveSeqRef.current[recalculated.id] === nextSeq) {
          lastFailedSaveRef.current = {
            project: recalculated,
            dirtyChapterIds: chaptersToPersist.map((c) => c.id),
            syncAllChapterContents: options?.syncAllChapterContents,
          };
          setSaveStatus('error');
          setSaveError(
            languageRef.current === 'id'
              ? 'Gagal menyimpan perubahan. Klik Coba Lagi untuk menyinkronkan.'
              : 'Unable to save changes. Click Retry to sync.'
          );
          showToast(
            languageRef.current === 'id'
              ? 'Gagal menyimpan perubahan ke Firebase.'
              : 'Unable to save changes to Firebase.',
            'warning'
          );
        }
        throw err;
      }
    },
    [firebaseUser, recordWorkingDay, showToast]
  );

  const retryLastSave = useCallback(async () => {
    if (lastFailedSaveRef.current) {
      const { project, dirtyChapterIds, syncAllChapterContents } = lastFailedSaveRef.current;
      await updateProject(project, { dirtyChapterIds, syncAllChapterContents });
    }
  }, [updateProject]);

  const deleteProject = useCallback(
    async (id: string) => {
      if (!firebaseUser) return;
      const target = projectsRef.current.find((p) => p.id === id);

      setSaveStatus('saving');
      try {
        await deleteProjectChapterContentsInFirestore(firebaseUser.uid, id);
        await deleteProjectInFirestore(id);
        setRawProjects((prev) => prev.filter((p) => p.id !== id));
        setChapterContentsMap((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(next)) {
            if (next[key].projectId === id) {
              delete next[key];
              persistedContentKeysRef.current.delete(key);
              delete inFlightChapterContentRef.current[key];
            }
          }
          return next;
        });
        delete pendingCreatedProjectsRef.current[id];
        if (activeProjectId === id) {
          setActiveProjectId(null);
          setActiveProjectTab('overview');
          setSelectedCharacterId(null);
          setSelectedChapterId(null);
          setActivePage('projects');
        }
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
    [firebaseUser, activeProjectId, showToast]
  );

  const duplicateProject = useCallback(
    async (id: string) => {
      if (!firebaseUser) return;
      const source = projectsRef.current.find((p) => p.id === id);
      if (!source) return;

      const copyId = generateStableId(`proj-${firebaseUser.uid.slice(0, 6)}`);
      const cloned: Project = JSON.parse(JSON.stringify(source));
      const duplicated: Project = recalculateProjectProgress({
        ...cloned,
        id: copyId,
        title: `${source.title} (Copy)`.slice(0, 200),
        chapters: (cloned.chapters || []).map((ch) => ({ ...ch, projectId: copyId })),
        isFavorite: false,
        isExample: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Create parent project doc first so /chapterContents referential rules pass
      const saved = await createProjectInFirestore(duplicated, firebaseUser.uid);
      const chaptersWithBodies = (duplicated.chapters || []).filter(
        (ch) =>
          (typeof ch.content === 'string' && ch.content.length > 0) ||
          (typeof ch.contentHtml === 'string' && ch.contentHtml.length > 0)
      );
      if (chaptersWithBodies.length > 0) {
        const savedContents = await upsertProjectChapterContentsInFirestore(
          firebaseUser.uid,
          saved.id,
          chaptersWithBodies
        );
        const mapPatch: Record<string, ChapterContentRecord> = {};
        for (const rec of savedContents) {
          const key = makeChapterContentKey(rec.projectId, rec.chapterId);
          persistedContentKeysRef.current.add(key);
          mapPatch[key] = rec;
        }
        setChapterContentsMap((prev) => ({ ...prev, ...mapPatch }));
      }
      await recordActivity({
        id: generateStableId('act'),
        projectId: saved.id,
        projectName: saved.title,
        timestamp: new Date().toISOString(),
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
    [firebaseUser, recordActivity, showToast]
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

      const updatedProj = {
        ...proj,
        chapters: nextChapters,
        currentWordCount: nextProjectWords,
      };

      const recomputed = recalculateProjectProgress(updatedProj);
      const hasInitialBody =
        Boolean(newChapter.content && newChapter.content.length > 0) ||
        Boolean(newChapter.contentHtml && newChapter.contentHtml.length > 0);
      await updateProject(recomputed, {
        dirtyChapterIds: hasInitialBody ? [newChapter.id] : undefined,
      });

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
    async (projectId: string, chapterId: string, updates: Partial<Chapter>) => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return;

      const oldChapterWordSum = (proj.chapters || []).reduce(
        (sum, ch) => sum + (ch.wordCount || 0),
        0
      );

      const updatedChapters = (proj.chapters || []).map((ch) => {
        if (ch.id === chapterId) {
          const nextCh: Chapter = {
            ...ch,
            ...updates,
            lastUpdated: new Date().toISOString(),
          };

          if (updates.content !== undefined) {
            nextCh.wordCount = countWords(updates.content);
          } else if (updates.wordCount !== undefined) {
            nextCh.wordCount = Math.max(0, Number(updates.wordCount) || 0);
          }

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

      const updatedProj = {
        ...proj,
        chapters: updatedChapters,
        currentWordCount: nextProjectWords,
      };
      const recomputed = recalculateProjectProgress(updatedProj);
      const hasBodyUpdate =
        updates.content !== undefined ||
        updates.contentHtml !== undefined ||
        updates.formatting !== undefined;
      await updateProject(recomputed, {
        dirtyChapterIds: hasBodyUpdate ? [chapterId] : undefined,
      });

      const targetCh = updatedChapters.find((c) => c.id === chapterId);
      const progressDelta = Number((recomputed.overallCompleteness - proj.overallCompleteness).toFixed(1));

      if (updates.status === 'Draft complete' || updates.status === 'Final') {
        await recordActivity({
          id: generateStableId('act'),
          projectId,
          projectName: proj.title,
          timestamp: new Date().toISOString(),
          action: `Completed Chapter ${targetCh?.chapterNumber || ''}: ${targetCh?.title || ''}`,
          objectType: 'chapter',
          objectTitle: targetCh?.title,
          wordsAdded: Math.max(0, wordDelta),
          progressDelta,
        });
      } else if (wordDelta > 0 && targetCh) {
        // Coalesce rapid auto-saves during drafting into a clean writing session log entry
        const queueKey = `${projectId}:${chapterId}`;
        const existingQueued = draftWordLogQueueRef.current[queueKey];
        if (existingQueued) {
          clearTimeout(existingQueued.timer);
        }
        const totalDelta = (existingQueued?.wordsAdded || 0) + wordDelta;
        const totalProgressDelta = Number(
          ((existingQueued?.progressDelta || 0) + progressDelta).toFixed(1)
        );
        const timer = setTimeout(() => {
          const entry = draftWordLogQueueRef.current[queueKey];
          if (!entry) return;
          delete draftWordLogQueueRef.current[queueKey];
          void recordActivity({
            id: generateStableId('act'),
            projectId: entry.projectId,
            projectName: entry.projectName,
            timestamp: new Date().toISOString(),
            action: `Drafted Chapter ${entry.chapterNumber}: ${entry.chapterTitle}`,
            objectType: 'wordcount',
            objectTitle: entry.chapterTitle,
            wordsAdded: entry.wordsAdded,
            progressDelta: entry.progressDelta,
          });
        }, 5000);

        draftWordLogQueueRef.current[queueKey] = {
          projectId,
          projectName: proj.title,
          chapterNumber: targetCh.chapterNumber,
          chapterTitle: targetCh.title,
          wordsAdded: totalDelta,
          progressDelta: totalProgressDelta,
          timer,
        };
      }
    },
    [updateProject, recordActivity]
  );

  const deleteChapter = useCallback(
    async (projectId: string, chapterId: string) => {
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
      await updateProject(recomputed);
      const contentKey = makeChapterContentKey(projectId, chapterId);
      persistedContentKeysRef.current.delete(contentKey);
      delete inFlightChapterContentRef.current[contentKey];
      setChapterContentsMap((prev) => {
        if (!(contentKey in prev)) return prev;
        const next = { ...prev };
        delete next[contentKey];
        return next;
      });
      deleteChapterContentInFirestore(projectId, chapterId).catch((err) => {
        console.warn('Best-effort chapter content cleanup failed:', err);
      });
      showToast(
        languageRef.current === 'id' ? 'Bab telah dihapus' : 'Chapter deleted',
        'info'
      );
    },
    [updateProject, showToast]
  );

  // =========================================================================
  // Chapter Version History Mutations
  // =========================================================================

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
      if (!firebaseUser) return null;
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
        const saved = await createChapterSnapshotInFirestore(snapshot, firebaseUser.uid);
        if (!options?.silent && source === 'manual') {
          showToast(translate(languageRef.current, 'history.snapshotSavedToast'), 'success');
        }
        return saved;
      } catch (err) {
        console.error('Failed to save chapter snapshot:', err);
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
    [firebaseUser, showToast]
  );

  const restoreChapterSnapshot = useCallback(
    async (
      projectId: string,
      chapterId: string,
      snapshot: ChapterSnapshot
    ): Promise<boolean> => {
      if (!firebaseUser) return false;
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return false;
      const ch = (proj.chapters || []).find((c) => c.id === chapterId);
      if (!ch) return false;

      const currentContent = ch.content?.trim() ? ch.content : ch.notes || '';
      const currentHtml =
        ch.contentHtml && ch.contentHtml.trim()
          ? ch.contentHtml
          : plainTextToRichHtml(currentContent);

      // Automatically back up the current live draft before overwriting it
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

      await updateChapter(projectId, chapterId, {
        content: snapshot.content,
        contentHtml: restoredHtml,
        formatting: restoredFormatting,
        wordCount: restoredWords,
      });

      showToast(translate(languageRef.current, 'history.snapshotRestoredToast'), 'success');
      return true;
    },
    [firebaseUser, createChapterSnapshot, updateChapter, showToast]
  );

  const deleteChapterSnapshot = useCallback(
    async (snapshotId: string): Promise<void> => {
      if (!firebaseUser) return;
      try {
        await deleteChapterSnapshotInFirestore(snapshotId);
        showToast(translate(languageRef.current, 'history.snapshotDeletedToast'), 'info');
      } catch (err) {
        console.error('Failed to delete chapter snapshot:', err);
        showToast(
          languageRef.current === 'id'
            ? 'Gagal menghapus snapshot versi bab.'
            : 'Failed to delete chapter snapshot.',
          'warning'
        );
      }
    },
    [firebaseUser, showToast]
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

      const updatedProj = { ...proj, characters: [...(proj.characters || []), newChar] };
      const recomputed = recalculateProjectProgress(updatedProj);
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

      const updatedProj = {
        ...proj,
        worldbuilding: [...(proj.worldbuilding || []), newEntry],
      };
      const recomputed = recalculateProjectProgress(updatedProj);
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

      const updatedProj = { ...proj, notes: [newNote, ...(proj.notes || [])] };
      const recomputed = recalculateProjectProgress(updatedProj);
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
              status: bp.status === 'Idea' || bp.status === 'Planned' ? ('Linked' as const) : bp.status,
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
      if (!firebaseUser) return;
      const act = activitiesRef.current.find((a) => a.id === activityId);
      if (!act) return;

      if (act.undoData?.previousProject) {
        const rawPrev = act.undoData.previousProject as Project;
        const liveProj = projectsRef.current.find((p) => p.id === rawPrev.id);
        const liveChapterMap = new Map(
          (liveProj?.chapters || []).map((ch) => [ch.id, ch])
        );
        // Re-hydrate chapter prose from dedicated chapterContents cache (or live project)
        // because activity undoData stores lightweight chapter metadata.
        const hydratedChapters = (rawPrev.chapters || []).map((ch) => {
          const hasInline =
            (typeof ch.content === 'string' && ch.content.length > 0) ||
            (typeof ch.contentHtml === 'string' && ch.contentHtml.length > 0);
          if (hasInline) return ch;
          const ext = chapterContentsMapRef.current[makeChapterContentKey(rawPrev.id, ch.id)];
          if (ext) {
            return {
              ...ch,
              content: ext.content,
              contentHtml: ext.contentHtml ?? '',
              formatting: ext.formatting ?? ch.formatting,
            };
          }
          const liveCh = liveChapterMap.get(ch.id);
          if (liveCh) {
            return {
              ...ch,
              content: liveCh.content ?? '',
              contentHtml: liveCh.contentHtml ?? '',
              formatting: liveCh.formatting ?? ch.formatting,
            };
          }
          return ch;
        });

        const restored = recalculateProjectProgress({
          ...rawPrev,
          chapters: hydratedChapters,
        });
        await updateProject(restored, {
          skipWorkStreak: true,
          syncAllChapterContents: true,
        });
      }

      await deleteActivityInFirestore(activityId);
      setLastUndoneActivity(act);
      const localizedAct = localizeActivityAction(languageRef.current, act.action);
      showToast(
        languageRef.current === 'id' ? `Dibatalkan: "${localizedAct}"` : `Reverted: "${localizedAct}"`,
        'info'
      );
    },
    [firebaseUser, updateProject, showToast]
  );

  // =========================================================================
  // User Settings & Backup Export / Import
  // =========================================================================

  const updateSettings = useCallback(
    async (newSettings: Partial<UserSettings>) => {
      const updated = { ...settingsRef.current, ...newSettings };
      setSettings(updated);
      saveLocalSettings(updated);

      if (firebaseUser) {
        try {
          await updateUserProfileInFirestore(firebaseUser.uid, newSettings);
          showToast(
            languageRef.current === 'id'
              ? 'Preferensi berhasil disimpan ke Firebase'
              : 'Preferences saved to Firebase',
            'info'
          );
        } catch (err) {
          console.error('Failed to update preferences:', err);
          showToast(
            languageRef.current === 'id'
              ? 'Gagal menyinkronkan preferensi'
              : 'Failed to sync preferences',
            'warning'
          );
        }
      }
    },
    [firebaseUser, showToast]
  );

  const exportWorkspaceData = useCallback(() => {
    const data = {
      app: 'easywrite',
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      data: {
        projects: projectsRef.current,
        activities: activitiesRef.current,
        settings: settingsRef.current,
      },
    };
    return JSON.stringify(data, null, 2);
  }, []);

  const importWorkspaceData = useCallback(
    async (jsonString: string): Promise<boolean> => {
      if (!firebaseUser) return false;
      try {
        const parsed = JSON.parse(jsonString);
        if (!parsed.data || !Array.isArray(parsed.data.projects)) {
          return false;
        }

        const existingIds = new Set(projectsRef.current.map((p) => p.id));
        const uidPrefix = firebaseUser.uid.slice(0, 6);

        for (const rawProj of parsed.data.projects as Project[]) {
          const recomputed = recalculateProjectProgress(rawProj);
          if (existingIds.has(recomputed.id)) {
            const chaptersWithBodies = (recomputed.chapters || []).filter(
              (ch) =>
                (typeof ch.content === 'string' && ch.content.length > 0) ||
                (typeof ch.contentHtml === 'string' && ch.contentHtml.length > 0)
            );
            if (chaptersWithBodies.length > 0) {
              const savedContents = await upsertProjectChapterContentsInFirestore(
                firebaseUser.uid,
                recomputed.id,
                chaptersWithBodies,
                persistedContentKeysRef.current
              );
              const mapPatch: Record<string, ChapterContentRecord> = {};
              for (const rec of savedContents) {
                const key = makeChapterContentKey(rec.projectId, rec.chapterId);
                persistedContentKeysRef.current.add(key);
                mapPatch[key] = rec;
              }
              setChapterContentsMap((prev) => ({ ...prev, ...mapPatch }));
            }
            await updateProjectInFirestore(recomputed);
          } else {
            const safeId = generateStableId(`proj-${uidPrefix}`);
            const normalizedChapters = (recomputed.chapters || []).map((ch) => ({
              ...ch,
              projectId: safeId,
            }));
            const projectToCreate: Project = {
              ...recomputed,
              id: safeId,
              chapters: normalizedChapters,
            };
            const saved = await createProjectInFirestore(projectToCreate, firebaseUser.uid);
            const chaptersWithBodies = normalizedChapters.filter(
              (ch) =>
                (typeof ch.content === 'string' && ch.content.length > 0) ||
                (typeof ch.contentHtml === 'string' && ch.contentHtml.length > 0)
            );
            if (chaptersWithBodies.length > 0) {
              const savedContents = await upsertProjectChapterContentsInFirestore(
                firebaseUser.uid,
                saved.id,
                chaptersWithBodies
              );
              const mapPatch: Record<string, ChapterContentRecord> = {};
              for (const rec of savedContents) {
                const key = makeChapterContentKey(rec.projectId, rec.chapterId);
                persistedContentKeysRef.current.add(key);
                mapPatch[key] = rec;
              }
              setChapterContentsMap((prev) => ({ ...prev, ...mapPatch }));
            }
          }
        }

        if (parsed.data.settings) {
          await updateSettings(parsed.data.settings);
        }

        return true;
      } catch (err) {
        console.error('Workspace import failed:', err);
        return false;
      }
    },
    [firebaseUser, updateSettings]
  );

  // Re-throw fatal Firestore errors after all hooks so ErrorBoundary handles them cleanly
  if (firestoreFatalError) {
    throw firestoreFatalError;
  }

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        authReady,
        isDataLoading,
        saveStatus,
        saveError,
        retryLastSave,
        signInWithGoogle,
        signOut,
        projects,
        activities,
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
