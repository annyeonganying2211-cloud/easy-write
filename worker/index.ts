import { Hono } from 'hono';
import type { Env } from './env';
import { checkD1Health, getDatabaseProviderInfo } from './db/d1';
import {
  sameOriginGuardMiddleware,
  securityHeadersMiddleware,
  type AppVariables,
} from './middleware/security';
import { authRoutes } from './routes/authRoutes';
import { securityRoutes } from './routes/securityRoutes';
import { workspaceRoutes } from './routes/workspaceRoutes';
import { imageRoutes } from './routes/imageRoutes';
import { migrationRoutes } from './routes/migrationRoutes';

export const workerApp = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// Global security response headers and strict same-origin CSRF guard
workerApp.use('*', securityHeadersMiddleware);
workerApp.use('*', sameOriginGuardMiddleware);

// Health endpoint (verifies native D1 binding without leaking secrets)
workerApp.get('/api/health', async (c) => {
  try {
    const ok = await checkD1Health(c.env.DB);
    if (!ok) {
      return c.json(
        {
          success: false,
          error: 'Database health check returned empty result.',
          database: getDatabaseProviderInfo(c.env),
        },
        503
      );
    }
    return c.json({
      success: true,
      runtime: 'cloudflare-workers',
      auth: 'better-auth',
      database: getDatabaseProviderInfo(c.env),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Database health check failed';
    return c.json(
      {
        success: false,
        error: message,
        database: getDatabaseProviderInfo(c.env),
      },
      503
    );
  }
});

// Mount API route modules
workerApp.route('/', authRoutes);
workerApp.route('/', securityRoutes);
workerApp.route('/', workspaceRoutes);
workerApp.route('/', imageRoutes);
workerApp.route('/', migrationRoutes);

// Explicit JSON 404 for unknown API routes
workerApp.all('/api/*', (c) => {
  return c.json({ success: false, error: 'API endpoint not found.' }, 404);
});

// Serve Cloudflare Workers Static Assets (SPA fallback handled by wrangler assets config)
workerApp.all('*', async (c) => {
  if (c.env.ASSETS) {
    return (await c.env.ASSETS.fetch(c.req.raw as any)) as unknown as Response;
  }
  return c.text('Not Found', 404);
});

export default {
  fetch: workerApp.fetch,
};
