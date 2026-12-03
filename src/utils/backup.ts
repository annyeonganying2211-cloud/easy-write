import type {
  Activity,
  Chapter,
  ChapterSnapshot,
  Character,
  ImageMetadata,
  Note,
  PlotPoint,
  Project,
  UserSettings,
  WorldbuildingEntry,
} from '../types/index.js';
import { recalculateProjectProgress } from './completeness.js';

export const EASYWRITE_BACKUP_SCHEMA = 'easywrite-workspace-backup' as const;
export const EASYWRITE_BACKUP_VERSION = 2 as const;

export interface WorkspaceBackupImageAsset {
  id: string;
  storageProvider: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  entityType?: string;
  entityId?: string;
  uploadedAt: string;
}

export interface CanonicalWorkspaceBackup {
  schema: typeof EASYWRITE_BACKUP_SCHEMA;
  app: 'easywrite';
  version: typeof EASYWRITE_BACKUP_VERSION;
  exportedAt: string;
  data: {
    projects: Project[];
    activities: Activity[];
    snapshots: ChapterSnapshot[];
    settings: UserSettings;
    imageAssets: WorkspaceBackupImageAsset[];
  };
}

export interface BackupSummary {
  schemaVersionLabel: string;
  exportedAt: string | null;
  projectCount: number;
  chapterCount: number;
  characterCount: number;
  worldbuildingCount: number;
  plotPointCount: number;
  noteCount: number;
  snapshotCount: number;
  activityCount: number;
  imageAssetCount: number;
  hasSettings: boolean;
  projectTitles: string[];
}

export type BackupParseResult =
  | {
      ok: true;
      data: {
        projects: Project[];
        activities: Activity[];
        snapshots: ChapterSnapshot[];
        settings?: Partial<UserSettings>;
        imageAssets: WorkspaceBackupImageAsset[];
      };
      summary: BackupSummary;
    }
  | {
      ok: false;
      code: 'invalid_json' | 'invalid_schema' | 'unsupported_version' | 'corrupted_payload';
      error: string;
      errorId: string;
    };

export function mapImageMetadataToBackupAsset(
  item: Partial<ImageMetadata> & { storageProvider?: string; storage_provider?: string; created_at?: string; size_bytes?: number; mime_type?: string; entity_type?: string; entity_id?: string }
): WorkspaceBackupImageAsset | null {
  if (!item || typeof item !== 'object') return null;
  const id = typeof item.id === 'string' ? item.id.trim() : '';
  const url = typeof item.url === 'string' ? item.url.trim() : '';
  if (!id || !url) return null;
  return {
    id,
    storageProvider:
      typeof item.storageProvider === 'string'
        ? item.storageProvider
        : typeof item.storage_provider === 'string'
        ? item.storage_provider
        : 'imagekit',
    url,
    filename: typeof item.filename === 'string' ? item.filename : '',
    mimeType:
      typeof item.mimeType === 'string'
        ? item.mimeType
        : typeof item.mime_type === 'string'
        ? item.mime_type
        : '',
    sizeBytes: Math.max(0, Number(item.sizeBytes ?? item.size_bytes) || 0),
    entityType:
      typeof item.entityType === 'string'
        ? item.entityType
        : typeof item.entity_type === 'string'
        ? item.entity_type
        : '',
    entityId:
      typeof item.entityId === 'string'
        ? item.entityId
        : typeof item.entity_id === 'string'
        ? item.entity_id
        : '',
    uploadedAt:
      typeof item.uploadedAt === 'string'
        ? item.uploadedAt
        : typeof item.created_at === 'string'
        ? item.created_at
        : new Date().toISOString(),
  };
}

export function buildWorkspaceBackupPayload(params: {
  projects: Project[];
  activities: Activity[];
  snapshots: ChapterSnapshot[];
  settings: UserSettings;
  imageAssets?: WorkspaceBackupImageAsset[];
  exportedAt?: string;
}): CanonicalWorkspaceBackup {
  return {
    schema: EASYWRITE_BACKUP_SCHEMA,
    app: 'easywrite',
    version: EASYWRITE_BACKUP_VERSION,
    exportedAt: params.exportedAt || new Date().toISOString(),
    data: {
      projects: Array.isArray(params.projects) ? params.projects : [],
      activities: Array.isArray(params.activities) ? params.activities : [],
      snapshots: Array.isArray(params.snapshots) ? params.snapshots : [],
      settings: params.settings,
      imageAssets: Array.isArray(params.imageAssets) ? params.imageAssets : [],
    },
  };
}

function normalizeImportedChapter(raw: unknown, projectId: string, index: number): Chapter | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const ch = raw as Partial<Chapter>;
  const content = typeof ch.content === 'string' ? ch.content : '';
  return {
    ...(ch as Chapter),
    id:
      typeof ch.id === 'string' && ch.id.trim()
        ? ch.id.trim()
        : `ch-imp-${index + 1}-${Date.now().toString(36)}`,
    projectId,
    chapterNumber: Number.isFinite(Number(ch.chapterNumber)) ? Number(ch.chapterNumber) : index + 1,
    title:
      typeof ch.title === 'string' && ch.title.trim()
        ? ch.title.trim().slice(0, 200)
        : `Chapter ${index + 1}`,
    summary: typeof ch.summary === 'string' ? ch.summary : '',
    content,
    contentHtml: typeof ch.contentHtml === 'string' ? ch.contentHtml : '',
    status: ch.status || 'Planned',
    wordCount: Math.max(0, Number(ch.wordCount) || 0),
    targetWordCount: Math.max(0, Number(ch.targetWordCount) || 3500),
    completionPercentage: Number(ch.completionPercentage) || 0,
    notes: typeof ch.notes === 'string' ? ch.notes : '',
    scenes: Array.isArray(ch.scenes) ? ch.scenes : [],
    lastUpdated:
      typeof ch.lastUpdated === 'string' && ch.lastUpdated
        ? ch.lastUpdated
        : new Date().toISOString(),
    ...(typeof ch.lastSavedAt === 'string' && ch.lastSavedAt
      ? { lastSavedAt: ch.lastSavedAt }
      : {}),
    order: Number.isFinite(Number(ch.order)) ? Number(ch.order) : index + 1,
  };
}

function normalizeImportedProject(raw: unknown, index: number): Project | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Partial<Project>;
  if (typeof p.title !== 'string' || !p.title.trim()) {
    return null;
  }

  const nowIso = new Date().toISOString();
  const projectId =
    typeof p.id === 'string' && p.id.trim()
      ? p.id.trim()
      : `proj-imp-${index + 1}-${Date.now().toString(36)}`;

  const chapters = Array.isArray(p.chapters)
    ? p.chapters
        .map((ch, idx) => normalizeImportedChapter(ch, projectId, idx))
        .filter((ch): ch is Chapter => Boolean(ch))
    : [];

  const characters = Array.isArray(p.characters)
    ? p.characters
        .filter((c): c is Character => Boolean(c && typeof c === 'object' && typeof c.name === 'string'))
        .map((c) => ({ ...c, projectId }))
    : [];

  const worldbuilding = Array.isArray(p.worldbuilding)
    ? p.worldbuilding
        .filter((w): w is WorldbuildingEntry =>
          Boolean(w && typeof w === 'object' && typeof w.title === 'string')
        )
        .map((w) => ({ ...w, projectId }))
    : [];

  const notes = Array.isArray(p.notes)
    ? p.notes
        .filter((n): n is Note => Boolean(n && typeof n === 'object'))
        .map((n) => ({ ...n, projectId }))
    : [];

  const plotPoints = Array.isArray(p.plotPoints)
    ? p.plotPoints
        .filter((bp): bp is PlotPoint => Boolean(bp && typeof bp === 'object'))
        .map((bp) => ({ ...bp, projectId }))
    : [];

  return recalculateProjectProgress({
    ...(p as Project),
    id: projectId,
    title: p.title.trim().slice(0, 200),
    description: typeof p.description === 'string' ? p.description : '',
    genre: typeof p.genre === 'string' ? p.genre : 'Fiction',
    status: p.status || 'Planning',
    template: p.template || 'Novel',
    targetWordCount: Math.max(0, Number(p.targetWordCount) || 80000),
    currentWordCount: Math.max(0, Number(p.currentWordCount) || 0),
    targetChapterCount: Math.max(1, Number(p.targetChapterCount) || Math.max(1, chapters.length)),
    currentChapterCount: chapters.length,
    dailyWritingGoal: Math.max(0, Number(p.dailyWritingGoal) || 1000),
    projectColor: typeof p.projectColor === 'string' ? p.projectColor : '#d97706',
    tags: Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === 'string') : [],
    isFavorite: Boolean(p.isFavorite),
    isArchived: Boolean(p.isArchived),
    components: Array.isArray(p.components) ? p.components : [],
    chapters,
    characters,
    worldbuilding,
    notes,
    plotPoints,
    createdAt: typeof p.createdAt === 'string' && p.createdAt ? p.createdAt : nowIso,
    updatedAt: typeof p.updatedAt === 'string' && p.updatedAt ? p.updatedAt : nowIso,
  });
}

export function parseAndValidateWorkspaceBackup(rawInput: unknown): BackupParseResult {
  let parsed: any = rawInput;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return {
        ok: false,
        code: 'invalid_json',
        error: 'The selected backup file is empty.',
        errorId: 'Berkas cadangan yang dipilih kosong.',
      };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        code: 'invalid_json',
        error: 'Malformed JSON file. Could not parse backup contents.',
        errorId: 'Format JSON tidak valid atau rusak. Berkas tidak dapat dibaca.',
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Unsupported backup structure. Expected an EasyWrite backup JSON object.',
      errorId: 'Struktur cadangan tidak didukung. Harap gunakan berkas JSON cadangan EasyWrite.',
    };
  }

  // Reject future incompatible canonical schema versions cleanly
  if (
    parsed.schema !== undefined &&
    parsed.schema !== EASYWRITE_BACKUP_SCHEMA
  ) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: `Unrecognized backup schema "${String(parsed.schema)}".`,
      errorId: `Skema cadangan "${String(parsed.schema)}" tidak dikenali.`,
    };
  }

  if (parsed.app !== undefined && String(parsed.app).toLowerCase() !== 'easywrite') {
    return {
      ok: false,
      code: 'invalid_schema',
      error: `This JSON file belongs to "${String(parsed.app)}", not EasyWrite.`,
      errorId: `Berkas JSON ini berasal dari "${String(parsed.app)}", bukan EasyWrite.`,
    };
  }

  const rawVersion = parsed.version;
  let schemaVersionLabel = 'legacy-v1';
  if (typeof rawVersion === 'number') {
    if (rawVersion > EASYWRITE_BACKUP_VERSION || rawVersion < 1) {
      return {
        ok: false,
        code: 'unsupported_version',
        error: `Backup schema version ${rawVersion} is not supported by this version of EasyWrite.`,
        errorId: `Versi skema cadangan ${rawVersion} tidak didukung oleh versi EasyWrite ini.`,
      };
    }
    schemaVersionLabel = `v${rawVersion}`;
  } else if (typeof rawVersion === 'string' && rawVersion.trim()) {
    const major = Number.parseInt(rawVersion.trim().split('.')[0] || '', 10);
    if (Number.isFinite(major) && major > EASYWRITE_BACKUP_VERSION) {
      return {
        ok: false,
        code: 'unsupported_version',
        error: `Backup version "${rawVersion}" is newer than supported (v${EASYWRITE_BACKUP_VERSION}).`,
        errorId: `Versi cadangan "${rawVersion}" lebih baru dari versi yang didukung (v${EASYWRITE_BACKUP_VERSION}).`,
      };
    }
    schemaVersionLabel = rawVersion.trim();
  }

  const rawContainer =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? parsed.data
      : parsed;

  const rawProjects = Array.isArray(rawContainer.projects) ? rawContainer.projects : null;
  if (!rawProjects) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Invalid EasyWrite backup: missing "projects" array.',
      errorId: 'Cadangan EasyWrite tidak valid: daftar "projects" tidak ditemukan.',
    };
  }

  const normalizedProjects: Project[] = [];
  for (let i = 0; i < rawProjects.length; i++) {
    const normalized = normalizeImportedProject(rawProjects[i], i);
    if (!normalized) {
      return {
        ok: false,
        code: 'corrupted_payload',
        error: `Backup project entry #${i + 1} is malformed or missing a title.`,
        errorId: `Entri proyek #${i + 1} di berkas cadangan rusak atau tidak memiliki judul.`,
      };
    }
    normalizedProjects.push(normalized);
  }

  const rawSnapshots = Array.isArray(rawContainer.snapshots)
    ? (rawContainer.snapshots as ChapterSnapshot[]).filter(
        (s) => Boolean(s && typeof s === 'object' && typeof s.chapterId === 'string')
      )
    : [];
  const rawActivities = Array.isArray(rawContainer.activities)
    ? (rawContainer.activities as Activity[]).filter(
        (a) => Boolean(a && typeof a === 'object' && typeof a.action === 'string')
      )
    : [];
  const rawSettings =
    rawContainer.settings &&
    typeof rawContainer.settings === 'object' &&
    !Array.isArray(rawContainer.settings)
      ? (rawContainer.settings as Partial<UserSettings>)
      : undefined;
  const rawImageAssets = Array.isArray(rawContainer.imageAssets)
    ? rawContainer.imageAssets
        .map((item: unknown) =>
          mapImageMetadataToBackupAsset(
            (item && typeof item === 'object' ? item : {}) as Partial<ImageMetadata>
          )
        )
        .filter((item: WorkspaceBackupImageAsset | null): item is WorkspaceBackupImageAsset =>
          Boolean(item)
        )
    : [];

  const summary: BackupSummary = {
    schemaVersionLabel,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
    projectCount: normalizedProjects.length,
    chapterCount: normalizedProjects.reduce((sum, p) => sum + (p.chapters?.length || 0), 0),
    characterCount: normalizedProjects.reduce((sum, p) => sum + (p.characters?.length || 0), 0),
    worldbuildingCount: normalizedProjects.reduce(
      (sum, p) => sum + (p.worldbuilding?.length || 0),
      0
    ),
    plotPointCount: normalizedProjects.reduce((sum, p) => sum + (p.plotPoints?.length || 0), 0),
    noteCount: normalizedProjects.reduce((sum, p) => sum + (p.notes?.length || 0), 0),
    snapshotCount: rawSnapshots.length,
    activityCount: rawActivities.length,
    imageAssetCount: rawImageAssets.length,
    hasSettings: Boolean(rawSettings),
    projectTitles: normalizedProjects.map((p) => p.title),
  };

  return {
    ok: true,
    data: {
      projects: normalizedProjects,
      activities: rawActivities,
      snapshots: rawSnapshots,
      settings: rawSettings,
      imageAssets: rawImageAssets,
    },
    summary,
  };
}

export function detectBackupProjectConflicts(
  importedProjects: Project[],
  existingProjects: Project[]
): {
  matchingIds: string[];
  matchingTitles: string[];
  existingCount: number;
} {
  const existingIdSet = new Set(existingProjects.map((p) => p.id));
  const existingTitleSet = new Set(existingProjects.map((p) => p.title.trim().toLowerCase()));
  const matchingIds = importedProjects.filter((p) => existingIdSet.has(p.id)).map((p) => p.id);
  const matchingTitles = importedProjects
    .filter((p) => existingTitleSet.has(p.title.trim().toLowerCase()))
    .map((p) => p.title);
  return {
    matchingIds,
    matchingTitles,
    existingCount: existingProjects.length,
  };
}
