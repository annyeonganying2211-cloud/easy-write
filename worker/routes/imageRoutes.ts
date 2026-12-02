import { Hono } from 'hono';
import type { Env } from '../env';
import { executeD1, queryOneD1 } from '../db/d1';
import {
  createRateLimiter,
  hmacSha1Hex,
  isValidEntityId,
  requireAuthMiddleware,
  type AppVariables,
} from '../middleware/security';

export const imageRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const IMAGEKIT_UPLOAD_API = 'https://upload.imagekit.io/api/v1/files/upload';
const IMAGEKIT_FILES_API = 'https://api.imagekit.io/v1/files';
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

const imageApiLimiter = createRateLimiter({
  name: 'images-api',
  windowMs: 5 * 60 * 1000,
  maxRequests: 150,
});

const uploadRateLimiter = createRateLimiter({
  name: 'images-upload',
  windowMs: 15 * 60 * 1000,
  maxRequests: 45,
  persistentD1: true,
});

function getImageKitConfig(env: Env) {
  return {
    urlEndpoint: (env.IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/easywrite').replace(
      /\/+$/,
      ''
    ),
    publicKey: (env.IMAGEKIT_PUBLIC_KEY || 'public_qStKm22RtawLmQJn0z9NU4DskEY=').trim(),
    privateKey: (env.IMAGEKIT_PRIVATE_KEY || '').trim(),
  };
}

function sanitizeImageFilename(rawName: unknown, ext: string): string {
  const fallback = `cover-${Date.now()}.${ext}`;
  if (typeof rawName !== 'string' || !rawName.trim()) return fallback;
  const leaf = rawName.trim().split(/[\\/]/).pop() || '';
  const cleaned = leaf.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
  if (!cleaned) return fallback;
  const withoutExt = cleaned.replace(/\.[^.]+$/, '') || `cover-${Date.now()}`;
  return `${withoutExt}.${ext}`;
}

function getImageKitFolder(entityType: unknown): string {
  if (entityType === 'project_cover') return '/easywrite/covers';
  if (entityType === 'character_illustration') return '/easywrite/characters';
  return '/easywrite/uploads';
}

function decodeBase64ToBytes(rawBase64: string): Uint8Array {
  const clean = rawBase64
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function detectImageFormat(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length < 4) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

imageRoutes.get('/api/images/imagekit-auth', imageApiLimiter, requireAuthMiddleware, async (c) => {
  const cfg = getImageKitConfig(c.env);
  if (!cfg.privateKey) {
    return c.json({
      success: true,
      configured: false,
      publicKey: cfg.publicKey,
      urlEndpoint: cfg.urlEndpoint,
    });
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 60 * 30;
  const signature = await hmacSha1Hex(cfg.privateKey, `${token}${expire}`);

  return c.json({
    success: true,
    configured: true,
    publicKey: cfg.publicKey,
    urlEndpoint: cfg.urlEndpoint,
    token,
    expire,
    signature,
  });
});

imageRoutes.post('/api/images/upload', uploadRateLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const body = (await c.req.json().catch(() => ({}))) as {
      filename?: string;
      dataBase64?: string;
      entityType?: string;
      entityId?: string;
      altText?: string;
    };

    if (!body?.dataBase64 || typeof body.dataBase64 !== 'string') {
      return c.json({ success: false, error: 'Image data is required.' }, 400);
    }

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64ToBytes(body.dataBase64);
    } catch {
      return c.json({ success: false, error: 'Invalid base64 image payload.' }, 400);
    }

    if (bytes.byteLength === 0) {
      return c.json({ success: false, error: 'Image file is empty.' }, 400);
    }
    if (bytes.byteLength > MAX_IMAGE_SIZE_BYTES) {
      return c.json(
        {
          success: false,
          error: 'Image is too large. Please choose an image under 10 MB.',
        },
        400
      );
    }

    const detected = detectImageFormat(bytes);
    if (!detected) {
      return c.json(
        {
          success: false,
          error: 'Unsupported image format. Please upload JPG, PNG, or WEBP.',
        },
        400
      );
    }

    const safeFileName = sanitizeImageFilename(body.filename, detected.ext);
    const safeAltText =
      typeof body.altText === 'string' && body.altText.trim()
        ? body.altText.trim().slice(0, 300)
        : safeFileName;

    const cfg = getImageKitConfig(c.env);
    if (!cfg.privateKey) {
      return c.json(
        {
          success: false,
          error:
            'ImageKit.io storage is not configured on the Worker. Please set IMAGEKIT_PRIVATE_KEY as a Worker secret.',
        },
        503
      );
    }

    const formData = new FormData();
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: detected.mime });
    formData.append('file', blob, safeFileName);
    formData.append('fileName', safeFileName);
    formData.append('folder', getImageKitFolder(body.entityType));
    formData.append('useUniqueFileName', 'true');
    formData.append(
      'tags',
      body.entityType === 'project_cover'
        ? 'easywrite,cover'
        : body.entityType === 'character_illustration'
        ? 'easywrite,character'
        : 'easywrite'
    );

    const authToken = btoa(`${cfg.privateKey}:`);
    const ikResponse = await fetch(IMAGEKIT_UPLOAD_API, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
      },
      body: formData,
    });

    const ikJson = (await ikResponse.json().catch(() => ({}))) as {
      fileId?: string;
      url?: string;
      name?: string;
      size?: number;
      message?: string;
    };

    if (!ikResponse.ok || !ikJson.fileId || !ikJson.url) {
      console.error('ImageKit upload rejected:', ikResponse.status, ikJson.message || 'Unknown');
      return c.json(
        {
          success: false,
          error: ikJson.message || 'ImageKit upload failed. Please check your ImageKit configuration.',
        },
        502
      );
    }

    let deliveryUrl = ikJson.url;
    try {
      const parsedReturned = new URL(ikJson.url);
      const parsedEndpoint = new URL(cfg.urlEndpoint);
      if (parsedReturned.origin !== parsedEndpoint.origin) {
        deliveryUrl = `${cfg.urlEndpoint}${parsedReturned.pathname}`;
      }
    } catch {
      // keep ikJson.url
    }

    const nowIso = new Date().toISOString();
    await executeD1(
      c.env.DB,
      `INSERT OR REPLACE INTO image_assets
        (id, owner_uid, storage_provider, url, filename, mime_type, size_bytes, entity_type, entity_id, created_at)
       VALUES (?, ?, 'imagekit', ?, ?, ?, ?, ?, ?, ?)`,
      [
        ikJson.fileId,
        user.id,
        deliveryUrl,
        ikJson.name || safeFileName,
        detected.mime,
        ikJson.size || bytes.byteLength,
        typeof body.entityType === 'string' ? body.entityType.slice(0, 64) : '',
        typeof body.entityId === 'string' ? body.entityId.slice(0, 128) : '',
        nowIso,
      ]
    );

    return c.json(
      {
        success: true,
        storageProvider: 'imagekit',
        image: {
          id: ikJson.fileId,
          url: deliveryUrl,
          filename: ikJson.name || safeFileName,
          mimeType: detected.mime,
          sizeBytes: ikJson.size || bytes.byteLength,
          uploadedAt: nowIso,
          altText: safeAltText,
          storageProvider: 'imagekit',
        },
      },
      201
    );
  } catch (err) {
    console.error('Image upload error:', err);
    return c.json({ success: false, error: 'Failed to process image.' }, 500);
  }
});

imageRoutes.delete('/api/images/:id', imageApiLimiter, requireAuthMiddleware, async (c) => {
  try {
    const user = c.get('authUser');
    const id = c.req.param('id');
    if (!isValidEntityId(id)) {
      return c.json({ success: false, error: 'Invalid image ID.' }, 400);
    }

    // Fail-closed ownership verification via D1
    const asset = await queryOneD1<{ owner_uid: string }>(
      c.env.DB,
      `SELECT owner_uid FROM image_assets WHERE id = ?`,
      [id]
    );
    if (asset && asset.owner_uid !== user.id) {
      return c.json({ success: false, error: 'You do not own this image asset.' }, 403);
    }
    if (!asset) {
      // Allow deleting pre-D1 image only if referenced inside this authenticated user's projects
      const legacyRef = await queryOneD1<{ id: string }>(
        c.env.DB,
        `SELECT id FROM projects WHERE owner_uid = ? AND data_json LIKE ? LIMIT 1`,
        [user.id, `%"id":"${id}"%`]
      );
      if (!legacyRef) {
        return c.json({ success: false, error: 'Image asset not found.' }, 404);
      }
    }

    const cfg = getImageKitConfig(c.env);
    if (cfg.privateKey) {
      const authToken = btoa(`${cfg.privateKey}:`);
      const resp = await fetch(`${IMAGEKIT_FILES_API}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Basic ${authToken}`,
        },
      });
      if (!resp.ok && resp.status !== 404) {
        const errText = await resp.text().catch(() => '');
        console.warn('ImageKit delete returned non-2xx:', resp.status, errText.slice(0, 160));
      }
    }

    await executeD1(c.env.DB, `DELETE FROM image_assets WHERE id = ? AND owner_uid = ?`, [
      id,
      user.id,
    ]);

    return c.json({ success: true });
  } catch (err) {
    console.error('Image delete error:', err);
    return c.json({ success: false, error: 'Failed to delete image.' }, 500);
  }
});
