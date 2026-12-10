import type { CanonicalPostStatus } from '../shared/blog';

export interface LocalDraft {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tags: string[];
  featuredImage: string | null;
  status: CanonicalPostStatus;
  updatedAt: string;
}

const DRAFT_PREFIX = 'bloomblog-draft:';

export function draftKeyFor(postSlug?: string): string {
  return postSlug ? `${DRAFT_PREFIX}edit:${postSlug}` : `${DRAFT_PREFIX}new`;
}

export function saveLocalDraft(key: string, draft: LocalDraft): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Storage quota or private browsing may block localStorage
  }
}

export function loadLocalDraft(key: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Partial<LocalDraft>;
    if (typeof record.title !== 'string' || typeof record.content !== 'string') {
      return null;
    }
    return {
      title: record.title,
      slug: typeof record.slug === 'string' ? record.slug : '',
      excerpt: typeof record.excerpt === 'string' ? record.excerpt : '',
      content: record.content,
      tags: Array.isArray(record.tags)
        ? record.tags.filter((t): t is string => typeof t === 'string')
        : [],
      featuredImage:
        typeof record.featuredImage === 'string' ? record.featuredImage : null,
      status: record.status === 'draft' ? 'draft' : 'published',
      updatedAt:
        typeof record.updatedAt === 'string'
          ? record.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearLocalDraft(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage cleanup failures
  }
}

export function loadNewUnsavedDraft(): LocalDraft | null {
  const draft = loadLocalDraft(draftKeyFor());
  if (!draft) return null;
  if (!draft.title.trim() && !draft.content.trim()) return null;
  return draft;
}
