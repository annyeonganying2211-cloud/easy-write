import {
  Project,
  Activity,
  UserSettings,
  ChapterSnapshot,
  AutoInputParseResult,
  SecuritySessionInfo,
  SecurityOverviewData,
  DatabaseProviderInfo,
  AppUser,
} from '../types';
import type { WorkspaceBackupImageAsset } from './backup';
import { initialProjects, initialActivities, defaultUserSettings } from './seedData';

const LOCAL_STORAGE_KEY_PROJECTS = 'easywrite_projects_v1';
const LOCAL_STORAGE_KEY_ACTIVITIES = 'easywrite_activities_v1';
const LOCAL_STORAGE_KEY_SETTINGS = 'easywrite_settings_v1';
const LOCAL_FALLBACK_PROJECTS_PREFIX = 'easywrite_local_fallback_projects_v1_';

// Server-tracked session ID & signed token held strictly in JS memory — NEVER persisted in localStorage/sessionStorage
let activeSecuritySessionId: string | null = null;
let activeAuthToken: string | null = null;
let sessionRevokedHandler: (() => void) | null = null;

export function generateStableId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getActiveSecuritySessionId(): string | null {
  return activeSecuritySessionId;
}

export function setActiveSecuritySessionId(sessionId: string | null): void {
  activeSecuritySessionId = sessionId;
}

export function setActiveAuthToken(token: string | null): void {
  activeAuthToken = token && token.trim() ? token.trim() : null;
}

export function setOnSessionRevokedHandler(handler: (() => void) | null): void {
  sessionRevokedHandler = handler;
}

// Local preferences fallback (non-sensitive UI settings only)
export function getLocalProjects(): Project[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_PROJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return initialProjects;
}

export function saveLocalProjects(projects: Project[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_PROJECTS, JSON.stringify(projects));
  } catch {
    // ignore
  }
}

export function getLocalActivities(): Activity[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_ACTIVITIES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return initialActivities;
}

export function saveLocalActivities(activities: Activity[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVITIES, JSON.stringify(activities));
  } catch {
    // ignore
  }
}

export function getLocalSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...defaultUserSettings,
          ...parsed,
          dashboardWidgets: {
            ...defaultUserSettings.dashboardWidgets,
            ...(parsed.dashboardWidgets && typeof parsed.dashboardWidgets === 'object'
              ? parsed.dashboardWidgets
              : {}),
          },
          loginDates: Array.isArray(parsed.loginDates)
            ? parsed.loginDates
            : defaultUserSettings.loginDates,
          workingDates: Array.isArray(parsed.workingDates)
            ? parsed.workingDates
            : defaultUserSettings.workingDates,
        };
      }
    }
  } catch {
    // ignore
  }
  return defaultUserSettings;
}

export function saveLocalSettings(settings: UserSettings) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getUserLocalFallbackProjects(uid: string): Record<string, Project> {
  if (!uid) return {};
  try {
    const raw = localStorage.getItem(`${LOCAL_FALLBACK_PROJECTS_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, Project>;
    }
  } catch {
    // ignore
  }
  return {};
}

export function clearUserLocalFallbackProjects(uid?: string): void {
  try {
    if (uid) {
      localStorage.removeItem(`${LOCAL_FALLBACK_PROJECTS_PREFIX}${uid}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LOCAL_FALLBACK_PROJECTS_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

function getAuthenticatedHeaders(
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (activeAuthToken) {
    headers.Authorization = `Bearer ${activeAuthToken}`;
  }
  if (activeSecuritySessionId) {
    headers['X-Session-Id'] = activeSecuritySessionId;
  }
  return headers;
}

async function parseJsonSafe<T = Record<string, any>>(res: Response): Promise<T> {
  try {
    const parsed = await res.json();
    return (parsed && typeof parsed === 'object' ? parsed : {}) as T;
  } catch {
    return {} as T;
  }
}

async function authFetch(
  url: string,
  init: RequestInit = {},
  extraHeaders?: Record<string, string>
): Promise<Response> {
  const headers = getAuthenticatedHeaders(extraHeaders);
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...headers,
      ...(init.headers as Record<string, string> | undefined),
    },
  });

  if (response.status === 401) {
    const cloned = response.clone();
    const body = await parseJsonSafe<{ code?: string }>(cloned);
    if (body?.code === 'session_revoked' && sessionRevokedHandler) {
      activeSecuritySessionId = null;
      activeAuthToken = null;
      sessionRevokedHandler();
    }
  }

  return response;
}

// ============================================================================
// Google OAuth 2.0, Security Session & Risk Management APIs (Cloudflare D1)
// ============================================================================

export interface AuthConfigInfo {
  provider: 'google';
  configured: boolean;
  redirectUri: string;
}

export async function fetchAuthConfigApi(): Promise<AuthConfigInfo | null> {
  try {
    const res = await fetch('/api/auth/config', { credentials: 'include' });
    if (!res.ok) return null;
    const json = await parseJsonSafe<{ success?: boolean; data?: AuthConfigInfo }>(res);
    return json?.success && json?.data ? json.data : null;
  } catch {
    return null;
  }
}

export async function fetchGoogleAuthUrlApi(): Promise<{
  url: string;
  redirectUri: string;
}> {
  const openerOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const query = openerOrigin ? `?openerOrigin=${encodeURIComponent(openerOrigin)}` : '';
  const res = await fetch(`/api/auth/google/url${query}`, { credentials: 'include' });
  const json = await parseJsonSafe<{
    success?: boolean;
    error?: string;
    data?: { url: string; redirectUri: string };
  }>(res);
  if (!res.ok || !json?.success || !json?.data?.url) {
    throw new Error(json?.error || 'Unable to start Google Sign-In.');
  }
  return json.data;
}

export async function fetchCurrentIdentityApi(): Promise<AppUser | null> {
  const res = await authFetch('/api/auth/me');
  if (!res.ok) return null;
  const json = await parseJsonSafe<{ success?: boolean; data?: AppUser }>(res);
  return json?.success && json?.data ? json.data : null;
}

export async function establishSecuritySessionApi(): Promise<SecuritySessionInfo | null> {
  const res = await authFetch(
    '/api/auth/session',
    {
      method: 'POST',
      body: JSON.stringify({
        existingSessionId: activeSecuritySessionId,
      }),
    },
    { 'Content-Type': 'application/json' }
  );
  if (!res.ok) return null;
  const json = await parseJsonSafe<{ success?: boolean; data?: SecuritySessionInfo }>(res);
  if (json?.success && json?.data?.sessionId) {
    activeSecuritySessionId = json.data.sessionId;
    return json.data;
  }
  return null;
}

export async function logoutSecuritySessionApi(reason?: 'manual' | 'idle_timeout'): Promise<void> {
  const sid = activeSecuritySessionId;
  try {
    await authFetch(
      '/api/auth/logout',
      {
        method: 'POST',
        body: JSON.stringify({ sessionId: sid, reason: reason || 'manual' }),
      },
      { 'Content-Type': 'application/json' }
    );
  } catch {
    // Best-effort server revocation
  } finally {
    activeSecuritySessionId = null;
    activeAuthToken = null;
  }
}

export async function fetchSecurityOverviewApi(): Promise<SecurityOverviewData | null> {
  const res = await authFetch('/api/security/overview');
  if (!res.ok) return null;
  const json = await parseJsonSafe<{ success?: boolean; data?: SecurityOverviewData }>(res);
  return json?.success && json?.data ? json.data : null;
}

export async function revokeSessionApi(sessionId: string): Promise<boolean> {
  const res = await authFetch(`/api/security/sessions/${encodeURIComponent(sessionId)}/revoke`, {
    method: 'POST',
  });
  return res.ok;
}

export async function revokeOtherSessionsApi(): Promise<number> {
  const res = await authFetch(
    '/api/security/sessions/revoke-others',
    {
      method: 'POST',
      body: JSON.stringify({ currentSessionId: activeSecuritySessionId }),
    },
    { 'Content-Type': 'application/json' }
  );
  if (!res.ok) return 0;
  const json = await parseJsonSafe<{ revokedCount?: number }>(res);
  return Number(json?.revokedCount || 0);
}

export async function recordSecurityAuditApi(
  eventType:
    | 'backup_json_exported'
    | 'backup_json_restored'
    | 'idle_timeout_logout',
  details?: Record<string, unknown>
): Promise<void> {
  try {
    await authFetch(
      '/api/security/audit',
      {
        method: 'POST',
        body: JSON.stringify({ eventType, details: details || {} }),
      },
      { 'Content-Type': 'application/json' }
    );
  } catch {
    // Non-blocking audit call
  }
}

// ============================================================================
// Cloudflare D1 Workspace & Entity CRUD APIs
// ============================================================================

export interface D1WorkspaceResponse {
  projects: Project[];
  activities: Activity[];
  snapshots: ChapterSnapshot[];
  imageAssets?: WorkspaceBackupImageAsset[];
  settings: UserSettings;
  database: DatabaseProviderInfo;
}

export async function fetchWorkspaceD1Api(): Promise<D1WorkspaceResponse> {
  const res = await authFetch('/api/workspace');
  const json = await parseJsonSafe<{ success?: boolean; error?: string; data?: D1WorkspaceResponse }>(res);
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.error || 'Failed to load workspace from Cloudflare D1.');
  }
  return json.data;
}

export async function createProjectD1Api(project: Project): Promise<Project> {
  const res = await authFetch(
    '/api/projects',
    {
      method: 'POST',
      body: JSON.stringify(project),
    },
    { 'Content-Type': 'application/json' }
  );
  const json = await parseJsonSafe<{ success?: boolean; error?: string; data?: Project }>(res);
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.error || 'Failed to save project.');
  }
  return json.data;
}

export async function updateProjectD1Api(project: Project): Promise<Project> {
  const res = await authFetch(
    `/api/projects/${encodeURIComponent(project.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(project),
    },
    { 'Content-Type': 'application/json' }
  );
  const json = await parseJsonSafe<{ success?: boolean; error?: string; data?: Project }>(res);
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.error || 'Failed to update project.');
  }
  return json.data;
}

export async function deleteProjectD1Api(projectId: string): Promise<void> {
  const res = await authFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const json = await parseJsonSafe<{ error?: string }>(res);
    throw new Error(json?.error || 'Failed to delete project.');
  }
}

export async function createActivityD1Api(activity: Activity): Promise<Activity> {
  const res = await authFetch(
    '/api/activities',
    {
      method: 'POST',
      body: JSON.stringify(activity),
    },
    { 'Content-Type': 'application/json' }
  );
  const json = await parseJsonSafe<{ success?: boolean; error?: string; data?: Activity }>(res);
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.error || 'Failed to record activity.');
  }
  return json.data;
}

export async function deleteActivityD1Api(activityId: string): Promise<void> {
  await authFetch(`/api/activities/${encodeURIComponent(activityId)}`, {
    method: 'DELETE',
  });
}

export async function createSnapshotD1Api(snapshot: ChapterSnapshot): Promise<ChapterSnapshot> {
  const res = await authFetch(
    '/api/snapshots',
    {
      method: 'POST',
      body: JSON.stringify(snapshot),
    },
    { 'Content-Type': 'application/json' }
  );
  const json = await parseJsonSafe<{ success?: boolean; error?: string; data?: ChapterSnapshot }>(res);
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.error || 'Failed to save chapter snapshot.');
  }
  return json.data;
}

export async function deleteSnapshotD1Api(snapshotId: string): Promise<void> {
  await authFetch(`/api/snapshots/${encodeURIComponent(snapshotId)}`, {
    method: 'DELETE',
  });
}

export async function updateSettingsD1Api(
  settings: Partial<UserSettings>
): Promise<UserSettings> {
  const res = await authFetch(
    '/api/settings',
    {
      method: 'PUT',
      body: JSON.stringify(settings),
    },
    { 'Content-Type': 'application/json' }
  );
  const json = await parseJsonSafe<{ success?: boolean; error?: string; data?: UserSettings }>(res);
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.error || 'Failed to update preferences.');
  }
  return json.data;
}

export interface ImportWorkspaceApiResult {
  ok: boolean;
  code?: string;
  error?: string;
  errorId?: string;
  importedProjects?: number;
  skippedProjects?: number;
  importedSnapshots?: number;
  importedActivities?: number;
  importedImageAssets?: number;
}

export async function importWorkspaceD1Api(payload: {
  schema?: string;
  app?: string;
  version?: number | string;
  exportedAt?: string;
  projects: Project[];
  activities?: Activity[];
  snapshots?: ChapterSnapshot[];
  imageAssets?: WorkspaceBackupImageAsset[];
  settings?: Partial<UserSettings>;
  mode?: 'merge' | 'replace';
  conflictStrategy?: 'keep_both' | 'skip_existing' | 'overwrite';
  confirmOverwrite?: boolean;
  includeSettings?: boolean;
  source: 'json_file';
}): Promise<ImportWorkspaceApiResult> {
  const res = await authFetch(
    '/api/workspace/import',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { 'Content-Type': 'application/json' }
  );
  const json = await parseJsonSafe<{
    success?: boolean;
    code?: string;
    error?: string;
    errorId?: string;
    data?: {
      importedProjects?: number;
      skippedProjects?: number;
      importedSnapshots?: number;
      importedActivities?: number;
      importedImageAssets?: number;
    };
  }>(res);

  if (!res.ok || !json?.success) {
    return {
      ok: false,
      code: json?.code,
      error: json?.error || 'Failed to restore workspace backup.',
      errorId: json?.errorId,
    };
  }

  return {
    ok: true,
    importedProjects: json.data?.importedProjects ?? 0,
    skippedProjects: json.data?.skippedProjects ?? 0,
    importedSnapshots: json.data?.importedSnapshots ?? 0,
    importedActivities: json.data?.importedActivities ?? 0,
    importedImageAssets: json.data?.importedImageAssets ?? 0,
  };
}

export async function parseAutoInputApi(
  input: string,
  activeProjectId?: string | null
): Promise<AutoInputParseResult> {
  try {
    const res = await authFetch(
      '/api/auto-input/parse',
      {
        method: 'POST',
        body: JSON.stringify({ input, activeProjectId }),
      },
      { 'Content-Type': 'application/json' }
    );
    if (res.ok) {
      const data = await parseJsonSafe<{ success?: boolean; data?: AutoInputParseResult }>(res);
      if (data?.success && data?.data) return data.data;
    }
  } catch (err) {
    console.warn('API parseAutoInput failed, using client parser', err);
  }
  const { parseAutomaticInput } = await import('./nlpParser');
  return parseAutomaticInput(input, getLocalProjects(), activeProjectId);
}

// ============================================================================
// Image Upload & Storage APIs (ImageKit.io + D1 Ownership)
// ============================================================================

export interface UploadImageParams {
  filename: string;
  mimeType: string;
  dataBase64: string;
  entityType?: 'project_cover' | 'character_illustration';
  entityId?: string;
  altText?: string;
}

export interface UploadImageResult {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  altText?: string;
  storageProvider?: 'imagekit' | 'local';
}

const IDB_NAME = 'easywrite_images_cache';

export function clearLocalWorkspaceCache(): void {
  try {
    localStorage.removeItem(LOCAL_STORAGE_KEY_PROJECTS);
    localStorage.removeItem(LOCAL_STORAGE_KEY_ACTIVITIES);
    localStorage.removeItem(LOCAL_STORAGE_KEY_SETTINGS);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith('easywrite_remove_example_') ||
          key.startsWith('easywrite_projects_') ||
          key.startsWith('easywrite_activities_') ||
          key.startsWith('easywrite_drive_workspace_') ||
          key.startsWith(LOCAL_FALLBACK_PROJECTS_PREFIX))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }

  try {
    if (typeof window !== 'undefined' && window.indexedDB) {
      window.indexedDB.deleteDatabase(IDB_NAME);
    }
  } catch {
    // ignore IndexedDB cleanup errors
  }
}

export async function resetServerWorkspaceApi(): Promise<boolean> {
  try {
    const res = await authFetch(
      '/api/workspace/reset',
      { method: 'POST' },
      { 'Content-Type': 'application/json' }
    );
    return res.ok;
  } catch (err) {
    console.warn('API resetServerWorkspace failed', err);
    return false;
  }
}

export async function uploadImageApi(params: UploadImageParams): Promise<UploadImageResult> {
  const res = await authFetch(
    '/api/images/upload',
    {
      method: 'POST',
      body: JSON.stringify(params),
    },
    { 'Content-Type': 'application/json' }
  );

  const data = await parseJsonSafe<{
    success?: boolean;
    error?: string;
    image?: UploadImageResult;
  }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upload image to ImageKit.');
  }

  if (
    data.success &&
    data.image &&
    data.image.storageProvider === 'imagekit' &&
    typeof data.image.url === 'string' &&
    /^https:\/\//i.test(data.image.url.trim())
  ) {
    return {
      ...data.image,
      url: data.image.url.trim(),
    };
  }

  throw new Error('Image was not stored with a valid ImageKit HTTPS URL. Please check your ImageKit configuration.');
}

export async function deleteImageApi(imageId: string): Promise<boolean> {
  try {
    const res = await authFetch(`/api/images/${encodeURIComponent(imageId)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.warn('API deleteImage failed', err);
    return false;
  }
}
