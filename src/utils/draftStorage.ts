import type { ChapterFormatting } from '../types/index.js';
import { countWords } from './completeness.js';

export interface TempChapterDraft {
  projectId: string;
  chapterId: string;
  content: string;
  contentHtml: string;
  formatting: ChapterFormatting;
  draftWordCount: number;
  baseSavedAt?: string;
  updatedAt: string;
}

const TEMP_DRAFT_PREFIX = 'easywrite_temp_draft_v1_';

function buildDraftKey(uid: string | undefined, projectId: string, chapterId: string): string {
  const safeUid = uid && uid.trim() ? uid.trim() : 'anon';
  return `${TEMP_DRAFT_PREFIX}${safeUid}:${projectId}:${chapterId}`;
}

export function loadTempChapterDraft(
  uid: string | undefined,
  projectId: string,
  chapterId: string
): TempChapterDraft | null {
  if (typeof window === 'undefined' || !projectId || !chapterId) return null;
  const key = buildDraftKey(uid, projectId, chapterId);

  const readFrom = (storage: Storage | undefined): TempChapterDraft | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<TempChapterDraft>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.projectId !== projectId ||
        parsed.chapterId !== chapterId ||
        typeof parsed.content !== 'string'
      ) {
        return null;
      }
      return {
        projectId,
        chapterId,
        content: parsed.content,
        contentHtml: typeof parsed.contentHtml === 'string' ? parsed.contentHtml : '',
        formatting: parsed.formatting as ChapterFormatting,
        draftWordCount:
          typeof parsed.draftWordCount === 'number' && Number.isFinite(parsed.draftWordCount)
            ? parsed.draftWordCount
            : countWords(parsed.content),
        baseSavedAt: typeof parsed.baseSavedAt === 'string' ? parsed.baseSavedAt : undefined,
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    } catch {
      return null;
    }
  };

  let localDraft: TempChapterDraft | null = null;
  let sessionDraft: TempChapterDraft | null = null;
  try {
    localDraft = readFrom(window.localStorage);
  } catch {
    localDraft = null;
  }
  try {
    sessionDraft = readFrom(window.sessionStorage);
  } catch {
    sessionDraft = null;
  }

  if (localDraft && sessionDraft) {
    const localMs = Date.parse(localDraft.updatedAt) || 0;
    const sessionMs = Date.parse(sessionDraft.updatedAt) || 0;
    return sessionMs > localMs ? sessionDraft : localDraft;
  }
  return localDraft || sessionDraft;
}

export function saveTempChapterDraft(
  uid: string | undefined,
  draft: Omit<TempChapterDraft, 'draftWordCount' | 'updatedAt'> & { updatedAt?: string }
): TempChapterDraft | null {
  if (typeof window === 'undefined' || !draft.projectId || !draft.chapterId) return null;
  const key = buildDraftKey(uid, draft.projectId, draft.chapterId);
  const payload: TempChapterDraft = {
    ...draft,
    draftWordCount: countWords(draft.content),
    updatedAt: draft.updatedAt || new Date().toISOString(),
  };
  const serialized = JSON.stringify(payload);

  try {
    window.localStorage?.setItem(key, serialized);
  } catch {
    // Ignore Safari Private Browsing / quota errors cleanly
  }
  try {
    window.sessionStorage?.setItem(key, serialized);
  } catch {
    // Ignore sessionStorage restriction errors cleanly
  }

  return payload;
}

export function clearTempChapterDraft(
  uid: string | undefined,
  projectId: string,
  chapterId: string
): void {
  if (typeof window === 'undefined' || !projectId || !chapterId) return;
  const key = buildDraftKey(uid, projectId, chapterId);
  try {
    window.localStorage?.removeItem(key);
  } catch {
    // ignore
  }
  try {
    window.sessionStorage?.removeItem(key);
  } catch {
    // ignore
  }
}

export function listTempChapterDraftsForProject(
  uid: string | undefined,
  projectId: string
): Record<string, TempChapterDraft> {
  const result: Record<string, TempChapterDraft> = {};
  if (typeof window === 'undefined' || !projectId) return result;
  const safeUid = uid && uid.trim() ? uid.trim() : 'anon';
  const prefix = `${TEMP_DRAFT_PREFIX}${safeUid}:${projectId}:`;

  const collect = (storage: Storage | undefined) => {
    if (!storage) return;
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        const chapterId = key.slice(prefix.length);
        const loaded = loadTempChapterDraft(uid, projectId, chapterId);
        if (loaded) {
          result[chapterId] = loaded;
        }
      }
    } catch {
      // ignore storage enumeration restrictions
    }
  };

  try {
    collect(window.localStorage);
  } catch {
    // ignore
  }
  try {
    collect(window.sessionStorage);
  } catch {
    // ignore
  }
  return result;
}
