import type { D1Database } from '@cloudflare/workers-types';
import { defaultUserSettings } from '../../src/utils/seedData';
import type { Project, Activity, UserSettings, ChapterSnapshot } from '../../src/types';
import { recalculateProjectProgress } from '../../src/utils/completeness';
import { parseAutomaticInput } from '../../src/utils/nlpParser';
import { batchD1, executeD1, queryD1, queryOneD1, type BatchStatementSpec } from '../db/d1';
import { generateId, isValidEntityId } from '../middleware/security';
import type { VerifiedAuthUser } from '../auth/betterAuth';

export const MAX_ACTIVITIES_PER_USER = 150;
export const MAX_SNAPSHOTS_PER_CHAPTER = 30;

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function normalizeUserSettings(raw: unknown, fallbackName?: string): UserSettings {
  const parsed = raw && typeof raw === 'object' ? (raw as Partial<UserSettings>) : {};
  return {
    ...defaultUserSettings,
    ...parsed,
    authorName: parsed.authorName || fallbackName || defaultUserSettings.authorName,
    penName: parsed.penName || fallbackName || defaultUserSettings.penName,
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

export async function ensureUserProfile(
  db: D1Database,
  user: VerifiedAuthUser
): Promise<UserSettings> {
  const nowIso = new Date().toISOString();
  const existing = await queryOneD1<{ uid: string; settings_json: string }>(
    db,
    `SELECT uid, settings_json FROM users WHERE uid = ?`,
    [user.id]
  );

  if (existing) {
    await executeD1(
      db,
      `UPDATE users
       SET email = ?, display_name = ?, photo_url = ?, email_verified = ?, last_login_at = ?, updated_at = ?
       WHERE uid = ?`,
      [
        user.email,
        user.name,
        user.image || '',
        user.emailVerified ? 1 : 0,
        nowIso,
        nowIso,
        user.id,
      ]
    );
    return normalizeUserSettings(safeJsonParse(existing.settings_json, {}), user.name);
  }

  const initialSettings = normalizeUserSettings({}, user.name);
  await executeD1(
    db,
    `INSERT INTO users
      (uid, email, display_name, photo_url, email_verified, settings_json, created_at, updated_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      user.email,
      user.name,
      user.image || '',
      user.emailVerified ? 1 : 0,
      JSON.stringify(initialSettings),
      nowIso,
      nowIso,
      nowIso,
    ]
  );
  return initialSettings;
}

export async function getWorkspaceForOwner(
  db: D1Database,
  user: VerifiedAuthUser,
  options?: { projectLimit?: number; snapshotLimit?: number }
) {
  const settings = await ensureUserProfile(db, user);
  const projectLimit = Math.min(Math.max(options?.projectLimit || 200, 1), 500);
  const snapshotLimit = Math.min(Math.max(options?.snapshotLimit || 500, 1), 1000);

  const [projectRows, activityRows, snapshotRows] = await Promise.all([
    queryD1<{ data_json: string }>(
      db,
      `SELECT data_json FROM projects WHERE owner_uid = ? ORDER BY updated_at DESC LIMIT ?`,
      [user.id, projectLimit]
    ),
    queryD1<{ data_json: string }>(
      db,
      `SELECT data_json FROM activities WHERE owner_uid = ? ORDER BY timestamp DESC LIMIT ?`,
      [user.id, MAX_ACTIVITIES_PER_USER]
    ),
    queryD1<{ data_json: string }>(
      db,
      `SELECT data_json FROM chapter_snapshots WHERE owner_uid = ? ORDER BY saved_at DESC LIMIT ?`,
      [user.id, snapshotLimit]
    ),
  ]);

  const projects = projectRows
    .map((r) => safeJsonParse<Project | null>(r.data_json, null))
    .filter((p): p is Project => Boolean(p && p.id));
  const activities = activityRows
    .map((r) => safeJsonParse<Activity | null>(r.data_json, null))
    .filter((a): a is Activity => Boolean(a && a.id));
  const snapshots = snapshotRows
    .map((r) => safeJsonParse<ChapterSnapshot | null>(r.data_json, null))
    .filter((s): s is ChapterSnapshot => Boolean(s && s.id));

  return { projects, activities, snapshots, settings };
}

export async function upsertProjectForOwner(
  db: D1Database,
  ownerUid: string,
  rawProject: Project
): Promise<Project> {
  if (!rawProject || typeof rawProject !== 'object') {
    throw new Error('Invalid project payload.');
  }

  const projectId =
    typeof rawProject.id === 'string' && isValidEntityId(rawProject.id)
      ? rawProject.id
      : generateId('proj');

  const existing = await queryOneD1<{ owner_uid: string }>(
    db,
    `SELECT owner_uid FROM projects WHERE id = ?`,
    [projectId]
  );
  if (existing && existing.owner_uid !== ownerUid) {
    throw new Error('Permission denied for this project.');
  }

  const nowIso = new Date().toISOString();
  const computed = recalculateProjectProgress({
    ...rawProject,
    id: projectId,
    title: String(rawProject.title || 'Untitled Project').trim().slice(0, 200),
    status: rawProject.status || 'Planning',
    template: rawProject.template || 'Novel',
    targetWordCount: Number(rawProject.targetWordCount) || 50000,
    currentWordCount: Number(rawProject.currentWordCount) || 0,
    createdAt: rawProject.createdAt || nowIso,
    updatedAt: nowIso,
  });

  const safeOverall = Number(computed.overallCompleteness) || 0;
  const safeCurrentWords = Number(computed.currentWordCount) || 0;
  const safeTargetWords = Number(computed.targetWordCount) || 50000;

  if (existing) {
    await executeD1(
      db,
      `UPDATE projects
       SET title = ?, status = ?, template = ?, overall_completeness = ?,
           current_word_count = ?, target_word_count = ?, is_favorite = ?,
           is_archived = ?, data_json = ?, updated_at = ?
       WHERE id = ? AND owner_uid = ?`,
      [
        computed.title,
        computed.status || 'Planning',
        computed.template || 'Novel',
        safeOverall,
        safeCurrentWords,
        safeTargetWords,
        computed.isFavorite ? 1 : 0,
        computed.isArchived ? 1 : 0,
        JSON.stringify(computed),
        computed.updatedAt,
        computed.id,
        ownerUid,
      ]
    );
  } else {
    await executeD1(
      db,
      `INSERT INTO projects
        (id, owner_uid, title, status, template, overall_completeness, current_word_count, target_word_count, is_favorite, is_archived, data_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        computed.id,
        ownerUid,
        computed.title,
        computed.status || 'Planning',
        computed.template || 'Novel',
        safeOverall,
        safeCurrentWords,
        safeTargetWords,
        computed.isFavorite ? 1 : 0,
        computed.isArchived ? 1 : 0,
        JSON.stringify(computed),
        computed.createdAt,
        computed.updatedAt,
      ]
    );
  }

  return computed;
}

export async function deleteProjectForOwner(
  db: D1Database,
  ownerUid: string,
  projectId: string
): Promise<boolean> {
  const existing = await queryOneD1<{ owner_uid: string }>(
    db,
    `SELECT owner_uid FROM projects WHERE id = ?`,
    [projectId]
  );
  if (existing && existing.owner_uid !== ownerUid) {
    throw new Error('Permission denied for this project.');
  }

  await batchD1(db, [
    {
      sql: `DELETE FROM chapter_snapshots WHERE project_id = ? AND owner_uid = ?`,
      params: [projectId, ownerUid],
    },
    {
      sql: `DELETE FROM projects WHERE id = ? AND owner_uid = ?`,
      params: [projectId, ownerUid],
    },
  ]);

  return Boolean(existing);
}

export async function createActivityForOwner(
  db: D1Database,
  ownerUid: string,
  act: Activity
): Promise<Activity> {
  if (!act || typeof act !== 'object') {
    throw new Error('Invalid activity payload.');
  }

  const id =
    typeof act.id === 'string' && isValidEntityId(act.id) ? act.id : generateId('act');
  const timestamp = act.timestamp || new Date().toISOString();
  const normalized: Activity = { ...act, id, timestamp };

  const existing = await queryOneD1<{ owner_uid: string }>(
    db,
    `SELECT owner_uid FROM activities WHERE id = ?`,
    [id]
  );
  if (existing && existing.owner_uid !== ownerUid) {
    throw new Error('Permission denied for this activity.');
  }

  const writeStmt: BatchStatementSpec = existing
    ? {
        sql: `UPDATE activities SET project_id = ?, timestamp = ?, data_json = ? WHERE id = ? AND owner_uid = ?`,
        params: [String(act.projectId || ''), timestamp, JSON.stringify(normalized), id, ownerUid],
      }
    : {
        sql: `INSERT INTO activities (id, owner_uid, project_id, timestamp, data_json)
              VALUES (?, ?, ?, ?, ?)`,
        params: [id, ownerUid, String(act.projectId || ''), timestamp, JSON.stringify(normalized)],
      };

  await batchD1(db, [
    writeStmt,
    {
      sql: `DELETE FROM activities
            WHERE owner_uid = ?
              AND id NOT IN (
                SELECT id FROM activities WHERE owner_uid = ? ORDER BY timestamp DESC LIMIT ?
              )`,
      params: [ownerUid, ownerUid, MAX_ACTIVITIES_PER_USER],
    },
  ]);

  return normalized;
}

export async function deleteActivityForOwner(
  db: D1Database,
  ownerUid: string,
  activityId: string
): Promise<void> {
  await executeD1(db, `DELETE FROM activities WHERE id = ? AND owner_uid = ?`, [
    activityId,
    ownerUid,
  ]);
}

export async function createSnapshotForOwner(
  db: D1Database,
  ownerUid: string,
  snap: ChapterSnapshot
): Promise<ChapterSnapshot> {
  if (!snap || typeof snap !== 'object' || !snap.projectId || !snap.chapterId) {
    throw new Error('Invalid snapshot payload.');
  }
  if (!isValidEntityId(snap.projectId) || !isValidEntityId(snap.chapterId)) {
    throw new Error('Invalid project or chapter ID.');
  }

  const projectOwner = await queryOneD1<{ owner_uid: string }>(
    db,
    `SELECT owner_uid FROM projects WHERE id = ?`,
    [snap.projectId]
  );
  if (projectOwner && projectOwner.owner_uid !== ownerUid) {
    throw new Error('Permission denied for this project.');
  }

  const id =
    typeof snap.id === 'string' && isValidEntityId(snap.id) ? snap.id : generateId('snap');
  const existingSnap = await queryOneD1<{ owner_uid: string }>(
    db,
    `SELECT owner_uid FROM chapter_snapshots WHERE id = ?`,
    [id]
  );
  if (existingSnap && existingSnap.owner_uid !== ownerUid) {
    throw new Error('Permission denied for this snapshot.');
  }

  const nowIso = new Date().toISOString();
  const normalized: ChapterSnapshot = {
    ...snap,
    id,
    savedAt: snap.savedAt || nowIso,
    createdAt: snap.createdAt || nowIso,
  };

  const writeStmt: BatchStatementSpec = existingSnap
    ? {
        sql: `UPDATE chapter_snapshots
              SET project_id = ?, chapter_id = ?, chapter_number = ?, title = ?, source = ?, label = ?, word_count = ?, data_json = ?, saved_at = ?, created_at = ?
              WHERE id = ? AND owner_uid = ?`,
        params: [
          normalized.projectId,
          normalized.chapterId,
          Number(normalized.chapterNumber) || 1,
          String(normalized.title || '').slice(0, 200),
          normalized.source || 'manual',
          normalized.label ? String(normalized.label).slice(0, 120) : null,
          Number(normalized.wordCount) || 0,
          JSON.stringify(normalized),
          normalized.savedAt,
          normalized.createdAt,
          normalized.id,
          ownerUid,
        ],
      }
    : {
        sql: `INSERT INTO chapter_snapshots
                (id, owner_uid, project_id, chapter_id, chapter_number, title, source, label, word_count, data_json, saved_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          normalized.id,
          ownerUid,
          normalized.projectId,
          normalized.chapterId,
          Number(normalized.chapterNumber) || 1,
          String(normalized.title || '').slice(0, 200),
          normalized.source || 'manual',
          normalized.label ? String(normalized.label).slice(0, 120) : null,
          Number(normalized.wordCount) || 0,
          JSON.stringify(normalized),
          normalized.savedAt,
          normalized.createdAt,
        ],
      };

  await batchD1(db, [
    writeStmt,
    {
      sql: `DELETE FROM chapter_snapshots
            WHERE owner_uid = ? AND project_id = ? AND chapter_id = ?
              AND id NOT IN (
                SELECT id FROM chapter_snapshots
                WHERE owner_uid = ? AND project_id = ? AND chapter_id = ?
                ORDER BY saved_at DESC
                LIMIT ?
              )`,
      params: [
        ownerUid,
        normalized.projectId,
        normalized.chapterId,
        ownerUid,
        normalized.projectId,
        normalized.chapterId,
        MAX_SNAPSHOTS_PER_CHAPTER,
      ],
    },
  ]);

  return normalized;
}

export async function deleteSnapshotForOwner(
  db: D1Database,
  ownerUid: string,
  snapshotId: string
): Promise<void> {
  await executeD1(db, `DELETE FROM chapter_snapshots WHERE id = ? AND owner_uid = ?`, [
    snapshotId,
    ownerUid,
  ]);
}

export async function updateSettingsForOwner(
  db: D1Database,
  user: VerifiedAuthUser,
  patch: Partial<UserSettings>
): Promise<UserSettings> {
  const existingSettings = await ensureUserProfile(db, user);
  const merged = normalizeUserSettings({ ...existingSettings, ...patch }, user.name);
  const nowIso = new Date().toISOString();
  await executeD1(db, `UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`, [
    JSON.stringify(merged),
    nowIso,
    user.id,
  ]);
  return merged;
}

export async function importWorkspaceForOwner(
  db: D1Database,
  user: VerifiedAuthUser,
  payload: {
    projects: Project[];
    snapshots?: ChapterSnapshot[];
    activities?: Activity[];
    settings?: Partial<UserSettings> | null;
  }
): Promise<{ importedProjects: number; importedSnapshots: number; importedActivities: number }> {
  const existingSettings = await ensureUserProfile(db, user);
  const statements: BatchStatementSpec[] = [];
  const projectIdMap = new Map<string, string>();
  const nowIso = new Date().toISOString();

  let importedProjects = 0;
  for (const proj of payload.projects.slice(0, 200)) {
    if (!proj || typeof proj !== 'object') continue;
    const candidateId =
      typeof proj.id === 'string' && isValidEntityId(proj.id) ? proj.id : generateId('proj');
    const existing = await queryOneD1<{ owner_uid: string }>(
      db,
      `SELECT owner_uid FROM projects WHERE id = ?`,
      [candidateId]
    );
    const isUpdateOwn = Boolean(existing && existing.owner_uid === user.id);
    const finalId =
      existing && existing.owner_uid !== user.id
        ? generateId(`proj-${user.id.slice(0, 6)}`)
        : candidateId;

    if (typeof proj.id === 'string') {
      projectIdMap.set(proj.id, finalId);
    }

    const computed = recalculateProjectProgress({
      ...proj,
      id: finalId,
      title: String(proj.title || 'Untitled Project').trim().slice(0, 200),
      status: proj.status || 'Planning',
      template: proj.template || 'Novel',
      targetWordCount: Number(proj.targetWordCount) || 50000,
      currentWordCount: Number(proj.currentWordCount) || 0,
      chapters: (proj.chapters || []).map((ch) => ({ ...ch, projectId: finalId })),
      createdAt: proj.createdAt || nowIso,
      updatedAt: nowIso,
    });

    const safeOverall = Number(computed.overallCompleteness) || 0;
    const safeCurrentWords = Number(computed.currentWordCount) || 0;
    const safeTargetWords = Number(computed.targetWordCount) || 50000;

    if (isUpdateOwn) {
      statements.push({
        sql: `UPDATE projects
              SET title = ?, status = ?, template = ?, overall_completeness = ?,
                  current_word_count = ?, target_word_count = ?, is_favorite = ?,
                  is_archived = ?, data_json = ?, updated_at = ?
              WHERE id = ? AND owner_uid = ?`,
        params: [
          computed.title,
          computed.status || 'Planning',
          computed.template || 'Novel',
          safeOverall,
          safeCurrentWords,
          safeTargetWords,
          computed.isFavorite ? 1 : 0,
          computed.isArchived ? 1 : 0,
          JSON.stringify(computed),
          computed.updatedAt,
          computed.id,
          user.id,
        ],
      });
    } else {
      statements.push({
        sql: `INSERT INTO projects
                (id, owner_uid, title, status, template, overall_completeness, current_word_count, target_word_count, is_favorite, is_archived, data_json, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          computed.id,
          user.id,
          computed.title,
          computed.status || 'Planning',
          computed.template || 'Novel',
          safeOverall,
          safeCurrentWords,
          safeTargetWords,
          computed.isFavorite ? 1 : 0,
          computed.isArchived ? 1 : 0,
          JSON.stringify(computed),
          computed.createdAt,
          computed.updatedAt,
        ],
      });
    }
    importedProjects++;
  }

  let importedSnapshots = 0;
  for (const snap of (payload.snapshots || []).slice(0, 400)) {
    if (!snap?.id || !snap.projectId || !snap.chapterId || !isValidEntityId(snap.id)) continue;
    const mappedProjectId = projectIdMap.get(snap.projectId) || snap.projectId;
    const existingSnap = await queryOneD1<{ owner_uid: string }>(
      db,
      `SELECT owner_uid FROM chapter_snapshots WHERE id = ?`,
      [snap.id]
    );
    const isUpdateOwn = Boolean(existingSnap && existingSnap.owner_uid === user.id);
    const finalSnapId =
      existingSnap && existingSnap.owner_uid !== user.id
        ? generateId(`snap-${user.id.slice(0, 6)}`)
        : snap.id;

    const normalizedSnap: ChapterSnapshot = {
      ...snap,
      id: finalSnapId,
      projectId: mappedProjectId,
      savedAt: snap.savedAt || nowIso,
      createdAt: snap.createdAt || nowIso,
    };

    if (isUpdateOwn) {
      statements.push({
        sql: `UPDATE chapter_snapshots
              SET project_id = ?, chapter_id = ?, chapter_number = ?, title = ?, source = ?, label = ?, word_count = ?, data_json = ?, saved_at = ?, created_at = ?
              WHERE id = ? AND owner_uid = ?`,
        params: [
          normalizedSnap.projectId,
          normalizedSnap.chapterId,
          Number(normalizedSnap.chapterNumber) || 1,
          String(normalizedSnap.title || '').slice(0, 200),
          normalizedSnap.source || 'manual',
          normalizedSnap.label ? String(normalizedSnap.label).slice(0, 120) : null,
          Number(normalizedSnap.wordCount) || 0,
          JSON.stringify(normalizedSnap),
          normalizedSnap.savedAt,
          normalizedSnap.createdAt,
          finalSnapId,
          user.id,
        ],
      });
    } else {
      statements.push({
        sql: `INSERT INTO chapter_snapshots
                (id, owner_uid, project_id, chapter_id, chapter_number, title, source, label, word_count, data_json, saved_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          finalSnapId,
          user.id,
          normalizedSnap.projectId,
          normalizedSnap.chapterId,
          Number(normalizedSnap.chapterNumber) || 1,
          String(normalizedSnap.title || '').slice(0, 200),
          normalizedSnap.source || 'manual',
          normalizedSnap.label ? String(normalizedSnap.label).slice(0, 120) : null,
          Number(normalizedSnap.wordCount) || 0,
          JSON.stringify(normalizedSnap),
          normalizedSnap.savedAt,
          normalizedSnap.createdAt,
        ],
      });
    }
    importedSnapshots++;
  }

  let importedActivities = 0;
  for (const act of (payload.activities || []).slice(0, MAX_ACTIVITIES_PER_USER)) {
    if (!act?.id || !isValidEntityId(act.id)) continue;
    const mappedProjectId = act.projectId ? projectIdMap.get(act.projectId) || act.projectId : '';
    const existingAct = await queryOneD1<{ owner_uid: string }>(
      db,
      `SELECT owner_uid FROM activities WHERE id = ?`,
      [act.id]
    );
    const isUpdateOwn = Boolean(existingAct && existingAct.owner_uid === user.id);
    const finalActId =
      existingAct && existingAct.owner_uid !== user.id
        ? generateId(`act-${user.id.slice(0, 6)}`)
        : act.id;

    const normalizedAct: Activity = {
      ...act,
      id: finalActId,
      projectId: mappedProjectId,
      timestamp: act.timestamp || nowIso,
    };

    if (isUpdateOwn) {
      statements.push({
        sql: `UPDATE activities SET project_id = ?, timestamp = ?, data_json = ? WHERE id = ? AND owner_uid = ?`,
        params: [
          String(normalizedAct.projectId || ''),
          normalizedAct.timestamp,
          JSON.stringify(normalizedAct),
          finalActId,
          user.id,
        ],
      });
    } else {
      statements.push({
        sql: `INSERT INTO activities (id, owner_uid, project_id, timestamp, data_json)
              VALUES (?, ?, ?, ?, ?)`,
        params: [
          finalActId,
          user.id,
          String(normalizedAct.projectId || ''),
          normalizedAct.timestamp,
          JSON.stringify(normalizedAct),
        ],
      });
    }
    importedActivities++;
  }

  if (payload.settings && typeof payload.settings === 'object') {
    const mergedSettings = normalizeUserSettings(
      { ...existingSettings, ...payload.settings },
      user.name
    );
    statements.push({
      sql: `UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`,
      params: [JSON.stringify(mergedSettings), nowIso, user.id],
    });
  }

  // Atomic D1 batch transaction prevents partial workspace imports
  await batchD1(db, statements);

  return { importedProjects, importedSnapshots, importedActivities };
}

export async function resetWorkspaceForOwner(
  db: D1Database,
  user: VerifiedAuthUser
): Promise<UserSettings> {
  const nowIso = new Date().toISOString();
  const resetSettings = normalizeUserSettings(
    {
      ...defaultUserSettings,
      authorName: user.name || defaultUserSettings.authorName,
      penName: user.name || defaultUserSettings.penName,
      loginDates: [],
      workingDates: [],
      bestLoginStreak: 0,
      bestWorkingStreak: 0,
    },
    user.name
  );

  await batchD1(db, [
    { sql: `DELETE FROM chapter_snapshots WHERE owner_uid = ?`, params: [user.id] },
    { sql: `DELETE FROM activities WHERE owner_uid = ?`, params: [user.id] },
    { sql: `DELETE FROM projects WHERE owner_uid = ?`, params: [user.id] },
    {
      sql: `UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`,
      params: [JSON.stringify(resetSettings), nowIso, user.id],
    },
  ]);

  return resetSettings;
}

export async function parseAutoInputForOwner(
  db: D1Database,
  ownerUid: string,
  input: string,
  activeProjectId?: string | null
) {
  const rows = await queryD1<{ data_json: string }>(
    db,
    `SELECT data_json FROM projects WHERE owner_uid = ? ORDER BY updated_at DESC LIMIT 200`,
    [ownerUid]
  );
  const userProjects = rows
    .map((r) => safeJsonParse<Project | null>(r.data_json, null))
    .filter((p): p is Project => Boolean(p && p.id));
  return parseAutomaticInput(input.slice(0, 5000), userProjects, activeProjectId);
}
