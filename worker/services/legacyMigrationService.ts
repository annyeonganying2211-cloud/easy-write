import type { D1Database } from '@cloudflare/workers-types';
import { batchD1, queryD1, queryOneD1 } from '../db/d1';
import { ensureUserProfile, normalizeUserSettings, safeJsonParse } from './workspaceService';
import type { VerifiedAuthUser } from '../auth/betterAuth';

export interface LegacyAccountCandidate {
  legacyUid: string;
  email: string;
  displayName: string;
  projectsCount: number;
  snapshotsCount: number;
  activitiesCount: number;
  imagesCount: number;
}

export interface LegacyMigrationRecord {
  legacyFirebaseUid: string;
  betterAuthUserId: string;
  legacyEmail: string;
  projectsMigrated: number;
  snapshotsMigrated: number;
  activitiesMigrated: number;
  imagesMigrated: number;
  migratedAt: string;
}

export interface LegacyMigrationStatus {
  alreadyMigrated: LegacyMigrationRecord | null;
  availableLegacyAccount: LegacyAccountCandidate | null;
}

export async function getLegacyMigrationStatus(
  db: D1Database,
  user: VerifiedAuthUser
): Promise<LegacyMigrationStatus> {
  const migratedRow = await queryOneD1<{
    legacy_firebase_uid: string;
    better_auth_user_id: string;
    legacy_email: string;
    projects_migrated: number;
    snapshots_migrated: number;
    activities_migrated: number;
    images_migrated: number;
    migrated_at: string;
  }>(
    db,
    `SELECT legacy_firebase_uid, better_auth_user_id, legacy_email,
            projects_migrated, snapshots_migrated, activities_migrated, images_migrated, migrated_at
     FROM legacy_account_migrations
     WHERE better_auth_user_id = ?`,
    [user.id]
  );

  if (migratedRow) {
    return {
      alreadyMigrated: {
        legacyFirebaseUid: migratedRow.legacy_firebase_uid,
        betterAuthUserId: migratedRow.better_auth_user_id,
        legacyEmail: migratedRow.legacy_email,
        projectsMigrated: Number(migratedRow.projects_migrated || 0),
        snapshotsMigrated: Number(migratedRow.snapshots_migrated || 0),
        activitiesMigrated: Number(migratedRow.activities_migrated || 0),
        imagesMigrated: Number(migratedRow.images_migrated || 0),
        migratedAt: migratedRow.migrated_at,
      },
      availableLegacyAccount: null,
    };
  }

  // Find an unmigrated legacy Firebase row in `users` matching this authenticated user's exact email
  const legacyUsers = await queryD1<{
    uid: string;
    email: string;
    display_name: string;
  }>(
    db,
    `SELECT u.uid, u.email, u.display_name
     FROM users u
     LEFT JOIN legacy_account_migrations m ON m.legacy_firebase_uid = u.uid
     LEFT JOIN "user" ba ON ba.id = u.uid
     WHERE LOWER(u.email) = LOWER(?)
       AND u.uid != ?
       AND m.legacy_firebase_uid IS NULL
       AND ba.id IS NULL
     ORDER BY u.updated_at DESC
     LIMIT 1`,
    [user.email, user.id]
  );

  const legacy = legacyUsers[0];
  if (!legacy) {
    return { alreadyMigrated: null, availableLegacyAccount: null };
  }

  const [projCount, snapCount, actCount, imgCount] = await Promise.all([
    queryOneD1<{ cnt: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM projects WHERE owner_uid = ?`,
      [legacy.uid]
    ),
    queryOneD1<{ cnt: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM chapter_snapshots WHERE owner_uid = ?`,
      [legacy.uid]
    ),
    queryOneD1<{ cnt: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM activities WHERE owner_uid = ?`,
      [legacy.uid]
    ),
    queryOneD1<{ cnt: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM image_assets WHERE owner_uid = ?`,
      [legacy.uid]
    ),
  ]);

  const totalRecords =
    Number(projCount?.cnt || 0) +
    Number(snapCount?.cnt || 0) +
    Number(actCount?.cnt || 0) +
    Number(imgCount?.cnt || 0);

  if (totalRecords === 0) {
    return { alreadyMigrated: null, availableLegacyAccount: null };
  }

  return {
    alreadyMigrated: null,
    availableLegacyAccount: {
      legacyUid: legacy.uid,
      email: legacy.email,
      displayName: legacy.display_name || user.name,
      projectsCount: Number(projCount?.cnt || 0),
      snapshotsCount: Number(snapCount?.cnt || 0),
      activitiesCount: Number(actCount?.cnt || 0),
      imagesCount: Number(imgCount?.cnt || 0),
    },
  };
}

export async function claimLegacyFirebaseAccount(
  db: D1Database,
  user: VerifiedAuthUser
): Promise<LegacyMigrationRecord> {
  const status = await getLegacyMigrationStatus(db, user);
  if (status.alreadyMigrated) {
    return status.alreadyMigrated;
  }
  const candidate = status.availableLegacyAccount;
  if (!candidate) {
    throw new Error('No unmigrated legacy Firebase account found for your email address.');
  }

  // Verify email ownership strictly on the server before modifying any records
  if (candidate.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new Error('Ownership verification failed: email addresses do not match.');
  }

  const legacyProfile = await queryOneD1<{ settings_json: string; display_name: string }>(
    db,
    `SELECT settings_json, display_name FROM users WHERE uid = ?`,
    [candidate.legacyUid]
  );

  const currentSettings = await ensureUserProfile(db, user);
  const legacySettings = safeJsonParse<Record<string, unknown>>(
    legacyProfile?.settings_json,
    {}
  );
  const mergedSettings = normalizeUserSettings(
    { ...currentSettings, ...legacySettings },
    user.name || legacyProfile?.display_name || ''
  );

  const nowIso = new Date().toISOString();

  // Atomically reassign all D1-owned records from legacy Firebase UID -> Better Auth user ID
  // and record the permanent mapping in legacy_account_migrations (never duplicating records)
  await batchD1(db, [
    {
      sql: `UPDATE projects SET owner_uid = ? WHERE owner_uid = ?`,
      params: [user.id, candidate.legacyUid],
    },
    {
      sql: `UPDATE chapter_snapshots SET owner_uid = ? WHERE owner_uid = ?`,
      params: [user.id, candidate.legacyUid],
    },
    {
      sql: `UPDATE activities SET owner_uid = ? WHERE owner_uid = ?`,
      params: [user.id, candidate.legacyUid],
    },
    {
      sql: `UPDATE image_assets SET owner_uid = ? WHERE owner_uid = ?`,
      params: [user.id, candidate.legacyUid],
    },
    {
      sql: `UPDATE security_audit_logs SET owner_uid = ? WHERE owner_uid = ?`,
      params: [user.id, candidate.legacyUid],
    },
    {
      sql: `UPDATE users SET settings_json = ?, updated_at = ? WHERE uid = ?`,
      params: [JSON.stringify(mergedSettings), nowIso, user.id],
    },
    {
      sql: `INSERT INTO legacy_account_migrations
              (legacy_firebase_uid, better_auth_user_id, legacy_email, legacy_display_name,
               projects_migrated, snapshots_migrated, activities_migrated, images_migrated,
               status, migrated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)`,
      params: [
        candidate.legacyUid,
        user.id,
        candidate.email,
        candidate.displayName,
        candidate.projectsCount,
        candidate.snapshotsCount,
        candidate.activitiesCount,
        candidate.imagesCount,
        nowIso,
      ],
    },
  ]);

  return {
    legacyFirebaseUid: candidate.legacyUid,
    betterAuthUserId: user.id,
    legacyEmail: candidate.email,
    projectsMigrated: candidate.projectsCount,
    snapshotsMigrated: candidate.snapshotsCount,
    activitiesMigrated: candidate.activitiesCount,
    imagesMigrated: candidate.imagesCount,
    migratedAt: nowIso,
  };
}
