import { Project, Activity, UserSettings, AutoInputParseResult } from '../types';
import { initialProjects, initialActivities, defaultUserSettings } from './seedData';

const LOCAL_STORAGE_KEY_PROJECTS = 'easywrite_projects_v1';
const LOCAL_STORAGE_KEY_ACTIVITIES = 'easywrite_activities_v1';
const LOCAL_STORAGE_KEY_SETTINGS = 'easywrite_settings_v1';

// Local storage helpers as offline/instant fallbacks
export function getLocalProjects(): Project[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_PROJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    // ignore
  }
  return initialProjects;
}

export function saveLocalProjects(projects: Project[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_PROJECTS, JSON.stringify(projects));
  } catch (e) {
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
  } catch (e) {
    // ignore
  }
  return initialActivities;
}

export function saveLocalActivities(activities: Activity[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVITIES, JSON.stringify(activities));
  } catch (e) {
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
  } catch (e) {
    // ignore
  }
  return defaultUserSettings;
}

export function saveLocalSettings(settings: UserSettings) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch (e) {
    // ignore
  }
}

// REST API calls with local cache fallback
export async function fetchProjects(): Promise<Project[]> {
  try {
    const res = await fetch('/api/projects');
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        saveLocalProjects(data.data);
        return data.data;
      }
    }
  } catch (err) {
    console.warn('API fetchProjects failed, falling back to local cache', err);
  }
  return getLocalProjects();
}

export async function createProjectApi(project: Project): Promise<Project> {
  try {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    });
    if (res.ok) {
      const data = await res.json();
      return data.data;
    }
  } catch (err) {
    console.warn('API createProject failed, saving locally', err);
  }
  const current = getLocalProjects();
  current.unshift(project);
  saveLocalProjects(current);
  return project;
}

export async function updateProjectApi(project: Project, clientId?: string): Promise<Project> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (clientId) headers['x-client-id'] = clientId;

    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(project),
    });
    if (res.ok) {
      const data = await res.json();
      return data.data;
    }
  } catch (err) {
    console.warn('API updateProject failed, updating locally', err);
  }
  const current = getLocalProjects();
  const idx = current.findIndex(p => p.id === project.id);
  if (idx !== -1) {
    current[idx] = project;
  } else {
    current.push(project);
  }
  saveLocalProjects(current);
  return project;
}

export async function deleteProjectApi(projectId: string): Promise<void> {
  try {
    await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
  } catch (err) {
    console.warn('API deleteProject failed', err);
  }
  const current = getLocalProjects().filter(p => p.id !== projectId);
  saveLocalProjects(current);
}

export async function duplicateProjectApi(projectId: string): Promise<Project | null> {
  try {
    const res = await fetch(`/api/projects/${projectId}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      return data.data;
    }
  } catch (err) {
    console.warn('API duplicateProject failed', err);
  }
  return null;
}

export async function fetchActivities(): Promise<Activity[]> {
  try {
    const res = await fetch('/api/activities');
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        saveLocalActivities(data.data);
        return data.data;
      }
    }
  } catch (err) {
    console.warn('API fetchActivities failed', err);
  }
  return getLocalActivities();
}

export async function recordActivityApi(activity: Activity): Promise<Activity> {
  try {
    const res = await fetch('/api/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activity),
    });
    if (res.ok) {
      const data = await res.json();
      return data.data;
    }
  } catch (err) {
    console.warn('API recordActivity failed', err);
  }
  const current = getLocalActivities();
  current.unshift(activity);
  saveLocalActivities(current);
  return activity;
}

export async function undoActivityApi(activityId: string): Promise<{ success: boolean; currentProject?: Project }> {
  try {
    const res = await fetch(`/api/activities/undo/${activityId}`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      return { success: true, currentProject: data.data?.currentProject };
    }
  } catch (err) {
    console.warn('API undoActivity failed', err);
  }
  return { success: false };
}

export async function parseAutoInputApi(input: string, activeProjectId?: string | null): Promise<AutoInputParseResult> {
  try {
    const res = await fetch('/api/auto-input/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, activeProjectId }),
    });
    if (res.ok) {
      const data = await res.json();
      return data.data;
    }
  } catch (err) {
    console.warn('API parseAutoInput failed, using client parser', err);
  }
  // Client-side fallback import
  const { parseAutomaticInput } = await import('./nlpParser');
  return parseAutomaticInput(input, getLocalProjects(), activeProjectId);
}

export async function exportBackupJson(): Promise<string> {
  const data = {
    app: 'easywrite',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    data: {
      projects: getLocalProjects(),
      activities: getLocalActivities(),
      settings: getLocalSettings(),
    },
  };
  return JSON.stringify(data, null, 2);
}

export async function importBackupJson(jsonString: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed.data || !Array.isArray(parsed.data.projects)) {
      throw new Error('Invalid format');
    }
    const res = await fetch('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed),
    });
    if (res.ok) {
      saveLocalProjects(parsed.data.projects);
      if (parsed.data.activities) saveLocalActivities(parsed.data.activities);
      if (parsed.data.settings) saveLocalSettings(parsed.data.settings);
      return true;
    }
  } catch (err) {
    console.error('Import failed', err);
  }
  return false;
}

// Image Upload & Storage APIs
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
}

// Simple IndexedDB image store for client persistence
const IDB_NAME = 'easywrite_images_cache';
const IDB_STORE = 'images';

function getIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

export async function storeImageInLocalDb(record: { id: string; url: string; dataBase64: string; mimeType: string }) {
  try {
    const db = await getIndexedDB();
    if (!db) return;
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(record);
  } catch (e) {
    // ignore
  }
}

export async function getImageFromLocalDb(id: string): Promise<string | null> {
  try {
    const db = await getIndexedDB();
    if (!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result ? req.result.dataBase64 : null);
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    return null;
  }
}

export async function uploadImageApi(params: UploadImageParams): Promise<UploadImageResult> {
  try {
    const res = await fetch('/api/images/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.image) {
        // Also save to indexedDB for instant local offline access
        await storeImageInLocalDb({
          id: data.image.id,
          url: data.image.url,
          dataBase64: params.dataBase64,
          mimeType: params.mimeType,
        });
        return data.image;
      }
    } else {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to upload image.');
    }
  } catch (err: any) {
    // If server upload failed, generate local offline ID and persist in IndexedDB
    const fallbackId = `img-local-${Date.now()}`;
    await storeImageInLocalDb({
      id: fallbackId,
      url: params.dataBase64,
      dataBase64: params.dataBase64,
      mimeType: params.mimeType,
    });
    return {
      id: fallbackId,
      url: params.dataBase64,
      filename: params.filename,
      mimeType: params.mimeType,
      sizeBytes: Math.round(params.dataBase64.length * 0.75),
      uploadedAt: new Date().toISOString(),
      altText: params.altText,
    };
  }
  throw new Error('Could not upload image.');
}

export async function deleteImageApi(imageId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/images/${imageId}`, { method: 'DELETE' });
    return res.ok;
  } catch (err) {
    console.warn('API deleteImage failed', err);
    return false;
  }
}

