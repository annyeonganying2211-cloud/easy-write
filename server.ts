import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './server/app.js';
import { ensureD1Schema, getDatabaseProviderInfo } from './server/d1Client.js';
import { getGoogleOAuthConfig } from './server/oauth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function startLocalServer() {
  try {
    await ensureD1Schema();
    const dbInfo = getDatabaseProviderInfo();
    console.log(
      `easywrite database initialized (${dbInfo.provider}${
        dbInfo.databaseIdMasked ? ` ${dbInfo.databaseIdMasked}` : ''
      })`
    );
  } catch (err) {
    console.error('Database initialization warning:', err);
  }

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Dynamically import Vite ONLY in local development so production/serverless
    // runtimes never load Vite dev middleware.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`easywrite server running on http://0.0.0.0:${PORT}`);
    const oauthCfg = getGoogleOAuthConfig();
    if (!oauthCfg.configured) {
      console.warn(
        '[easywrite] GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set yet. Multi-user Google Sign-In requires both environment variables.'
      );
    }
  });
}

// Never start a persistent HTTP listener inside Vercel's serverless runtime.
if (!process.env.VERCEL) {
  startLocalServer().catch((err) => {
    console.error('Failed to start server:', err);
  });
}

export default app;
