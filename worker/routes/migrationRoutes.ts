import { Hono } from 'hono';
import type { Env } from '../env';
import {
  createRateLimiter,
  extractClientIp,
  maskIpAddress,
  parseDeviceLabel,
  recordSecurityAuditEvent,
  requireAuthMiddleware,
  type AppVariables,
} from '../middleware/security';
import {
  claimLegacyFirebaseAccount,
  getLegacyMigrationStatus,
} from '../services/legacyMigrationService';

export const migrationRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const migrationReadLimiter = createRateLimiter({
  name: 'migration-read',
  windowMs: 5 * 60 * 1000,
  maxRequests: 60,
});

const migrationClaimLimiter = createRateLimiter({
  name: 'migration-claim',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  persistentD1: true,
});

migrationRoutes.get(
  '/api/migration/legacy-status',
  migrationReadLimiter,
  requireAuthMiddleware,
  async (c) => {
    try {
      const user = c.get('authUser');
      const status = await getLegacyMigrationStatus(c.env.DB, user);
      return c.json({ success: true, data: status });
    } catch (err) {
      console.error('Legacy migration status error:', err);
      return c.json({ success: false, error: 'Failed to check legacy account migration status.' }, 500);
    }
  }
);

migrationRoutes.post(
  '/api/migration/claim-legacy',
  migrationClaimLimiter,
  requireAuthMiddleware,
  async (c) => {
    try {
      const user = c.get('authUser');
      const migration = await claimLegacyFirebaseAccount(c.env.DB, user);

      await recordSecurityAuditEvent(c.env.DB, {
        ownerUid: user.id,
        eventType: 'legacy_account_migrated',
        riskLevel: 'low',
        deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
        ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
        details: {
          projectsMigrated: migration.projectsMigrated,
          snapshotsMigrated: migration.snapshotsMigrated,
          activitiesMigrated: migration.activitiesMigrated,
          imagesMigrated: migration.imagesMigrated,
        },
      });

      return c.json({ success: true, data: migration });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to migrate legacy Firebase account.';
      const status = message.includes('Ownership verification') ? 403 : 400;
      return c.json({ success: false, error: message }, status);
    }
  }
);
