import { Hono } from 'hono';
import type { Project, Activity, UserSettings, ChapterSnapshot } from '../../src/types';
import type { Env } from '../env';
import { getDatabaseProviderInfo, isD1QuotaError } from '../db/d1';
import {
  createRateLimiter,
  extractClientIp,
  isValidEntityId,
  maskIpAddress,
  parseDeviceLabel,
  recordSecurityAuditEvent,
  requireAuthMiddleware,
  type AppVariables,
} from '../middleware/security';
import {
  createActivityForOwner,
  createSnapshotForOwner,
  deleteActivityForOwner,
  deleteProjectForOwner,
  deleteSnapshotForOwner,
  getWorkspaceForOwner,
  importWorkspaceForOwner,
  parseAutoInputForOwner,
  resetWorkspaceForOwner,
  updateSettingsForOwner,
  upsertProjectForOwner,
} from '../services/workspaceService';

export const workspaceRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const apiRateLimiter = createRateLimiter({
  name: 'workspace-api',
  windowMs: 5 * 60 * 1000,
  maxRequests: 350,
});

function handleWorkspaceError(c: any, err: unknown, fallbackMessage: string) {
  const message = err instanceof Error ? err.message : fallbackMessage;
  if (isD1QuotaError(err)) {
    return c.json(
      {
        success: false,
        code: 'storage_quota_exceeded',
        error:
          'Cloudflare D1 storage limit has been reached. Please export a JSON backup and archive or remove unused snapshots/projects.',
      },
      507
    );
  }
  if (message.includes('Permission denied')) {
    return c.json({ success: false, error: message }, 403);
  }
  if (message.includes('Invalid')) {
    return c.json({ success: false, error: message }, 400);
  }
  console.error(fallbackMessage, err);
  return c.json({ success: false, error: fallbackMessage }, 500);
}

workspaceRoutes.get('/api/workspace', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const workspace = await getWorkspaceForOwner(c.env.DB, user);
    return c.json({
      success: true,
      data: {
        ...workspace,
        database: getDatabaseProviderInfo(c.env),
      },
    });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to load workspace from database.');
  }
});

workspaceRoutes.post('/api/projects', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json()) as Project;
    const saved = await upsertProjectForOwner(c.env.DB, user.id, body);
    return c.json({ success: true, data: saved }, 201);
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to save project.');
  }
});

workspaceRoutes.put('/api/projects/:id', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const id = c.req.param('id');
    if (!isValidEntityId(id)) {
      return c.json({ success: false, error: 'Invalid project ID.' }, 400);
    }
    const body = (await c.req.json()) as Project;
    const saved = await upsertProjectForOwner(c.env.DB, user.id, { ...body, id });
    return c.json({ success: true, data: saved });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to update project.');
  }
});

workspaceRoutes.delete('/api/projects/:id', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const id = c.req.param('id');
    if (!isValidEntityId(id)) {
      return c.json({ success: false, error: 'Invalid project ID.' }, 400);
    }
    await deleteProjectForOwner(c.env.DB, user.id, id);
    return c.json({ success: true });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to delete project.');
  }
});

workspaceRoutes.post('/api/activities', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json()) as Activity;
    const saved = await createActivityForOwner(c.env.DB, user.id, body);
    return c.json({ success: true, data: saved }, 201);
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to record activity.');
  }
});

workspaceRoutes.delete('/api/activities/:id', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const id = c.req.param('id');
    if (!isValidEntityId(id)) {
      return c.json({ success: false, error: 'Invalid activity ID.' }, 400);
    }
    await deleteActivityForOwner(c.env.DB, user.id, id);
    return c.json({ success: true });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to delete activity.');
  }
});

workspaceRoutes.post('/api/snapshots', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json()) as ChapterSnapshot;
    const saved = await createSnapshotForOwner(c.env.DB, user.id, body);
    return c.json({ success: true, data: saved }, 201);
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to save chapter snapshot.');
  }
});

workspaceRoutes.delete('/api/snapshots/:id', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const id = c.req.param('id');
    if (!isValidEntityId(id)) {
      return c.json({ success: false, error: 'Invalid snapshot ID.' }, 400);
    }
    await deleteSnapshotForOwner(c.env.DB, user.id, id);
    return c.json({ success: true });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to delete snapshot.');
  }
});

workspaceRoutes.put('/api/settings', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json().catch(() => ({}))) as Partial<UserSettings>;
    const saved = await updateSettingsForOwner(c.env.DB, user, body);
    return c.json({ success: true, data: saved });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to save preferences.');
  }
});

workspaceRoutes.post('/api/auto-input/parse', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json().catch(() => ({}))) as {
      input?: string;
      activeProjectId?: string | null;
    };
    if (!body?.input || typeof body.input !== 'string') {
      return c.json({ success: false, error: 'Input text is required.' }, 400);
    }
    const result = await parseAutoInputForOwner(
      c.env.DB,
      user.id,
      body.input,
      body.activeProjectId
    );
    return c.json({ success: true, data: result });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to parse automatic input.');
  }
});

workspaceRoutes.post('/api/workspace/import', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json().catch(() => ({}))) as Record<string, any>;
    const rawProjects = Array.isArray(body.projects)
      ? (body.projects as Project[])
      : Array.isArray(body.data?.projects)
      ? (body.data.projects as Project[])
      : null;
    if (!rawProjects) {
      return c.json({ success: false, error: 'Invalid easywrite backup format.' }, 400);
    }

    const rawSnapshots = Array.isArray(body.snapshots)
      ? (body.snapshots as ChapterSnapshot[])
      : Array.isArray(body.data?.snapshots)
      ? (body.data.snapshots as ChapterSnapshot[])
      : [];
    const rawActivities = Array.isArray(body.activities)
      ? (body.activities as Activity[])
      : Array.isArray(body.data?.activities)
      ? (body.data.activities as Activity[])
      : [];
    const rawSettings = body.settings || body.data?.settings || null;

    const summary = await importWorkspaceForOwner(c.env.DB, user, {
      projects: rawProjects,
      snapshots: rawSnapshots,
      activities: rawActivities,
      settings: rawSettings,
    });

    await recordSecurityAuditEvent(c.env.DB, {
      ownerUid: user.id,
      eventType: 'backup_json_restored',
      riskLevel: 'low',
      deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
      ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
      details: { projectCount: summary.importedProjects },
    });

    return c.json({ success: true, data: summary });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to restore workspace backup.');
  }
});

workspaceRoutes.post('/api/workspace/reset', apiRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    await resetWorkspaceForOwner(c.env.DB, user);

    await recordSecurityAuditEvent(c.env.DB, {
      ownerUid: user.id,
      eventType: 'workspace_reset',
      riskLevel: 'medium',
      deviceLabel: parseDeviceLabel(c.req.header('user-agent') || null),
      ipMasked: maskIpAddress(extractClientIp(c.req.raw)),
    });

    return c.json({ success: true });
  } catch (err) {
    return handleWorkspaceError(c, err, 'Failed to reset workspace data.');
  }
});
