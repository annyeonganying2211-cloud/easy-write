import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { initialProjects, initialActivities, defaultUserSettings } from './src/utils/seedData';
import { Project, Activity, UserSettings, CollaboratorPresence } from './src/types';
import { recalculateProjectProgress } from './src/utils/completeness';
import { parseAutomaticInput } from './src/utils/nlpParser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'easywrite-store.json');
const DATA_UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DATA_UPLOADS_META = path.join(DATA_DIR, 'uploads-meta.json');

// Ensure data and uploads directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_UPLOADS_DIR)) {
  fs.mkdirSync(DATA_UPLOADS_DIR, { recursive: true });
}

interface ImageMetaRecord {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  entityType?: string;
  entityId?: string;
  uploadedAt: string;
  filepath: string;
  altText?: string;
}

let imageMetaStore: Record<string, ImageMetaRecord> = {};

function loadImageMeta() {
  try {
    if (fs.existsSync(DATA_UPLOADS_META)) {
      const raw = fs.readFileSync(DATA_UPLOADS_META, 'utf-8');
      imageMetaStore = JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to load image metadata:', err);
  }
}

function saveImageMeta() {
  try {
    fs.writeFileSync(DATA_UPLOADS_META, JSON.stringify(imageMetaStore, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save image metadata:', err);
  }
}

loadImageMeta();

// In-memory data store with file persistence
interface StoreData {
  projects: Project[];
  activities: Activity[];
  settings: UserSettings;
}

let store: StoreData = {
  projects: initialProjects,
  activities: initialActivities,
  settings: defaultUserSettings,
};

function loadStore() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed.projects && Array.isArray(parsed.projects)) {
        store = parsed;
        return;
      }
    }
  } catch (err) {
    console.error('Failed to load store, using seed data:', err);
  }
  saveStore();
}

function saveStore() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save store:', err);
  }
}

loadStore();

// Express app setup
const app = express();
app.use(express.json({ limit: '100mb' }));

// Active collaborators pool for WebSockets
const activeCollaborators = new Map<string, {
  ws: WebSocket;
  info: CollaboratorPresence;
}>();

const COLLABORATOR_COLORS = [
  '#d97706', // amber
  '#0284c7', // sky
  '#059669', // emerald
  '#7c3aed', // violet
  '#e11d48', // rose
  '#4f46e5', // indigo
];

function broadcast(event: string, payload: any, senderId?: string) {
  const msg = JSON.stringify({ event, payload });
  for (const [id, client] of activeCollaborators.entries()) {
    if (senderId && id === senderId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msg);
    }
  }
}

function getCollaboratorsList(): CollaboratorPresence[] {
  return Array.from(activeCollaborators.values()).map(c => c.info);
}

// REST API Endpoints
// Projects
app.get('/api/projects', (req: Request, res: Response) => {
  res.json({ success: true, data: store.projects });
});

app.post('/api/projects', (req: Request, res: Response) => {
  try {
    const rawProject: Project = req.body;
    const computed = recalculateProjectProgress(rawProject);
    store.projects.unshift(computed);
    
    // Add creation activity
    const newActivity: Activity = {
      id: `act-${Date.now()}`,
      projectId: computed.id,
      projectName: computed.title,
      timestamp: new Date().toISOString(),
      action: `Created new project "${computed.title}"`,
      objectType: 'project',
      objectTitle: computed.title,
      wordsAdded: 0,
      progressDelta: 0,
      details: `Project started with template ${computed.template}`,
    };
    store.activities.unshift(newActivity);
    saveStore();

    broadcast('project:created', computed);
    broadcast('activity:new', newActivity);
    res.status(201).json({ success: true, data: computed });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.put('/api/projects/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const index = store.projects.findIndex(p => p.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Project not found' });
  }

  try {
    const updated = recalculateProjectProgress({
      ...store.projects[index],
      ...req.body,
      id,
    });
    store.projects[index] = updated;
    saveStore();

    broadcast('project:updated', updated, req.headers['x-client-id'] as string);
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.delete('/api/projects/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const index = store.projects.findIndex(p => p.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Project not found' });
  }

  const removed = store.projects.splice(index, 1)[0];
  saveStore();

  // Clean up associated uploaded images if any
  if (removed.coverImageId && imageMetaStore[removed.coverImageId]) {
    try {
      if (fs.existsSync(imageMetaStore[removed.coverImageId].filepath)) {
        fs.unlinkSync(imageMetaStore[removed.coverImageId].filepath);
      }
      delete imageMetaStore[removed.coverImageId];
      saveImageMeta();
    } catch (e) {}
  }
  if (removed.characters) {
    for (const char of removed.characters) {
      if (char.illustrationImageId && imageMetaStore[char.illustrationImageId]) {
        try {
          if (fs.existsSync(imageMetaStore[char.illustrationImageId].filepath)) {
            fs.unlinkSync(imageMetaStore[char.illustrationImageId].filepath);
          }
          delete imageMetaStore[char.illustrationImageId];
        } catch (e) {}
      }
    }
    saveImageMeta();
  }

  broadcast('project:deleted', { id });
  res.json({ success: true, data: removed });
});

app.post('/api/projects/:id/duplicate', (req: Request, res: Response) => {
  const { id } = req.params;
  const existing = store.projects.find(p => p.id === id);
  if (!existing) {
    return res.status(404).json({ success: false, error: 'Project not found' });
  }

  const duplicated: Project = {
    ...JSON.parse(JSON.stringify(existing)),
    id: `proj-${Date.now()}`,
    title: `${existing.title} (Copy)`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const recomputed = recalculateProjectProgress(duplicated);
  store.projects.unshift(recomputed);
  saveStore();

  broadcast('project:created', recomputed);
  res.status(201).json({ success: true, data: recomputed });
});

// Activities
app.get('/api/activities', (req: Request, res: Response) => {
  res.json({ success: true, data: store.activities });
});

app.post('/api/activities', (req: Request, res: Response) => {
  const activity: Activity = {
    ...req.body,
    id: req.body.id || `act-${Date.now()}`,
    timestamp: req.body.timestamp || new Date().toISOString(),
  };
  store.activities.unshift(activity);
  saveStore();
  broadcast('activity:new', activity);
  res.status(201).json({ success: true, data: activity });
});

app.post('/api/activities/undo/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const activityIndex = store.activities.findIndex(a => a.id === id);
  if (activityIndex === -1) {
    return res.status(404).json({ success: false, error: 'Activity not found' });
  }

  const act = store.activities[activityIndex];
  if (act.undoData && act.undoData.previousProject) {
    const projIndex = store.projects.findIndex(p => p.id === act.projectId);
    if (projIndex !== -1) {
      store.projects[projIndex] = act.undoData.previousProject;
    }
  }

  // Remove activity or record undo note
  store.activities.splice(activityIndex, 1);
  saveStore();

  const currentProject = store.projects.find(p => p.id === act.projectId);
  if (currentProject) {
    broadcast('project:updated', currentProject);
  }
  broadcast('activity:undone', { activityId: id });
  res.json({ success: true, data: { activityId: id, currentProject } });
});

// Automatic Input NLP parse
app.post('/api/auto-input/parse', (req: Request, res: Response) => {
  const { input, activeProjectId } = req.body;
  if (!input || typeof input !== 'string') {
    return res.status(400).json({ success: false, error: 'Input text is required' });
  }

  const result = parseAutomaticInput(input, store.projects, activeProjectId);
  res.json({ success: true, data: result });
});

// Settings
app.get('/api/settings', (req: Request, res: Response) => {
  res.json({ success: true, data: store.settings });
});

app.put('/api/settings', (req: Request, res: Response) => {
  store.settings = { ...store.settings, ...req.body };
  saveStore();
  res.json({ success: true, data: store.settings });
});

// Image Storage & Management
app.post('/api/images/upload', (req: Request, res: Response) => {
  try {
    const { filename, mimeType, dataBase64, entityType, entityId, altText } = req.body;

    if (!dataBase64 || typeof dataBase64 !== 'string') {
      return res.status(400).json({ success: false, error: 'Image data is required.' });
    }

    const cleanBase64 = dataBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    // 10 MB limit check
    const MAX_SIZE_BYTES = 10 * 1024 * 1024;
    if (buffer.length > MAX_SIZE_BYTES) {
      return res.status(400).json({
        success: false,
        error: 'Image is too large. Please choose an image under 10 MB.',
      });
    }

    // MIME type check
    const allowedMimes: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };

    let normalizedMime = (mimeType || '').toLowerCase();
    let ext = allowedMimes[normalizedMime];

    // Magic bytes verification
    if (buffer.length >= 4) {
      if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        normalizedMime = 'image/jpeg';
        ext = 'jpg';
      } else if (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      ) {
        normalizedMime = 'image/png';
        ext = 'png';
      } else if (
        buffer.length >= 12 &&
        buffer.toString('utf-8', 0, 4) === 'RIFF' &&
        buffer.toString('utf-8', 8, 12) === 'WEBP'
      ) {
        normalizedMime = 'image/webp';
        ext = 'webp';
      }
    }

    if (!ext) {
      return res.status(400).json({
        success: false,
        error: 'Unsupported image format. Please upload JPG, PNG, or WEBP.',
      });
    }

    const imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const savedFilename = `${imageId}.${ext}`;
    const filePath = path.join(DATA_UPLOADS_DIR, savedFilename);

    fs.writeFileSync(filePath, buffer);

    const meta: ImageMetaRecord = {
      id: imageId,
      filename: filename || savedFilename,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      entityType,
      entityId,
      uploadedAt: new Date().toISOString(),
      filepath: filePath,
      altText: altText || filename || 'Uploaded image',
    };

    imageMetaStore[imageId] = meta;
    saveImageMeta();

    res.status(201).json({
      success: true,
      image: {
        id: imageId,
        url: `/api/images/${imageId}`,
        filename: meta.filename,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        uploadedAt: meta.uploadedAt,
        altText: meta.altText,
      },
    });
  } catch (err: any) {
    console.error('Image upload error:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to process image.' });
  }
});

app.get('/api/images/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const meta = imageMetaStore[id];

  if (meta && fs.existsSync(meta.filepath)) {
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Length', meta.sizeBytes);
    return fs.createReadStream(meta.filepath).pipe(res);
  }

  // Fallback: Check if file with prefix exists in DATA_UPLOADS_DIR
  try {
    const files = fs.readdirSync(DATA_UPLOADS_DIR);
    const matched = files.find(f => f.startsWith(`${id}.`));
    if (matched) {
      const fullPath = path.join(DATA_UPLOADS_DIR, matched);
      const ext = path.extname(matched).slice(1);
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return fs.createReadStream(fullPath).pipe(res);
    }
  } catch (e) {
    // ignore
  }

  res.status(404).json({ success: false, error: 'Image not found.' });
});

app.delete('/api/images/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const meta = imageMetaStore[id];

  if (meta && fs.existsSync(meta.filepath)) {
    try {
      fs.unlinkSync(meta.filepath);
    } catch (e) {
      console.warn('Failed to delete image file:', e);
    }
    delete imageMetaStore[id];
    saveImageMeta();
    return res.json({ success: true });
  }

  try {
    const files = fs.readdirSync(DATA_UPLOADS_DIR);
    const matched = files.find(f => f.startsWith(`${id}.`));
    if (matched) {
      fs.unlinkSync(path.join(DATA_UPLOADS_DIR, matched));
    }
    delete imageMetaStore[id];
    saveImageMeta();
  } catch (e) {
    // ignore
  }

  res.json({ success: true });
});

// Backup Export & Import
app.get('/api/export', (req: Request, res: Response) => {
  res.json({
    app: 'easywrite',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    data: store,
  });
});

app.post('/api/import', (req: Request, res: Response) => {
  const payload = req.body;
  if (!payload || !payload.data || !Array.isArray(payload.data.projects)) {
    return res.status(400).json({ success: false, error: 'Invalid easywrite backup format' });
  }

  store = {
    projects: payload.data.projects.map((p: Project) => recalculateProjectProgress(p)),
    activities: Array.isArray(payload.data.activities) ? payload.data.activities : store.activities,
    settings: payload.data.settings ? { ...defaultUserSettings, ...payload.data.settings } : store.settings,
  };
  saveStore();
  broadcast('store:imported', store);
  res.json({ success: true, data: store });
});

// Create HTTP server
const server = http.createServer(app);

// WebSocket server setup
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws: WebSocket, req) => {
  const clientId = `user-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const colorIndex = Math.floor(Math.random() * COLLABORATOR_COLORS.length);
  const userColor = COLLABORATOR_COLORS[colorIndex];

  const collaborator: CollaboratorPresence = {
    id: clientId,
    name: `Writer #${clientId.slice(-4)}`,
    color: userColor,
    lastSeen: Date.now(),
  };

  activeCollaborators.set(clientId, { ws, info: collaborator });

  // Send init welcome with assigned ID and full active presence
  ws.send(JSON.stringify({
    event: 'init',
    payload: {
      currentUser: collaborator,
      collaborators: getCollaboratorsList(),
    },
  }));

  // Broadcast presence update to others
  broadcast('presence:joined', collaborator, clientId);

  ws.on('message', (message: string) => {
    try {
      const data = JSON.parse(message.toString());
      const { event, payload } = data;

      switch (event) {
        case 'presence:update':
          if (activeCollaborators.has(clientId)) {
            const current = activeCollaborators.get(clientId)!;
            current.info = { ...current.info, ...payload, lastSeen: Date.now() };
            broadcast('presence:sync', getCollaboratorsList());
          }
          break;

        case 'project:mutate':
          // Re-broadcast mutation to all other connected tabs
          broadcast('project:updated', payload, clientId);
          break;

        case 'chapter:typing':
          broadcast('chapter:typing', { ...payload, userId: clientId }, clientId);
          break;

        default:
          break;
      }
    } catch (err) {
      console.error('WS message error:', err);
    }
  });

  ws.on('close', () => {
    activeCollaborators.delete(clientId);
    broadcast('presence:left', { id: clientId });
    broadcast('presence:sync', getCollaboratorsList());
  });

  ws.on('error', (err) => {
    console.error(`WS error for client ${clientId}:`, err);
  });
});

// Vite or Static handling
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`easywrite server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
