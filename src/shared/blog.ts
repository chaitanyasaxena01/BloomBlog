export type CanonicalPostStatus = 'published' | 'draft';

export interface HeadingItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface RssPostItem {
  title: string;
  slug: string;
  excerpt: string;
  authorName: string;
  publishedAt: string;
  tags: string[];
}

export interface MarkdownExportInput {
  title: string;
  slug: string;
  excerpt?: string;
  tags?: string[];
  status?: string;
  createdAt?: string;
  content: string;
}

export interface ParsedMarkdownImport {
  title?: string;
  excerpt?: string;
  tags?: string[];
  content: string;
}

export function normalizePostStatus(raw: string | undefined): CanonicalPostStatus {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === 'draft' || normalized === 'inactive') {
    return 'draft';
  }
  return 'published';
}

export function isPublishedStatus(status: string): boolean {
  const normalized = status.trim().toLowerCase();
  return normalized === 'published' || normalized === 'active';
}

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

export function stripMarkup(content: string): string {
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(content: string): number {
  const plain = stripMarkup(content);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingTime(content: string): number {
  const words = countWords(content);
  return Math.max(1, Math.ceil(words / 200));
}

export function decodeBasicHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function extractExcerpt(content: string, maxLength = 160): string {
  const withoutHeadings = content
    .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, ' ')
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, '')
    .trim();
  const plain = decodeBasicHtmlEntities(stripMarkup(withoutHeadings || content));
  if (plain.length <= maxLength) return plain;
  const sliced = plain.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = lastSpace > Math.floor(maxLength * 0.6) ? lastSpace : maxLength;
  return `${sliced.slice(0, cutoff).trimEnd()}...`;
}

export function normalizeTags(input: unknown): string[] {
  const rawList = Array.isArray(input)
    ? input.filter((item): item is string => typeof item === 'string')
    : typeof input === 'string'
      ? input.split(',')
      : [];

  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawList) {
    const cleaned = item
      .trim()
      .replace(/^#+/, '')
      .replace(/\s+/g, ' ')
      .slice(0, 28);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 5) break;
  }

  return result;
}

export function createHeadingIdAllocator(): (text: string) => string {
  const counts = new Map<string, number>();
  return (text: string) => {
    const base = slugify(decodeBasicHtmlEntities(text)) || 'section';
    const next = (counts.get(base) ?? 0) + 1;
    counts.set(base, next);
    return next === 1 ? base : `${base}-${next}`;
  };
}

export function extractHeadings(content: string): HeadingItem[] {
  const allocateId = createHeadingIdAllocator();
  const headings: HeadingItem[] = [];

  const looksLikeHtml = /<h[23][\s>]/i.test(content);
  if (looksLikeHtml) {
    const htmlHeadingPattern = /<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi;
    let match = htmlHeadingPattern.exec(content);
    while (match) {
      const level = Number(match[1]) as 2 | 3;
      const text = decodeBasicHtmlEntities(stripMarkup(match[2]));
      if (text) {
        headings.push({ id: allocateId(text), text, level });
      }
      match = htmlHeadingPattern.exec(content);
    }
    return headings;
  }

  let inFence = false;
  for (const line of content.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^\s*(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const level = match[1].length as 2 | 3;
    const text = stripMarkup(match[2]);
    if (text) {
      headings.push({ id: allocateId(text), text, level });
    }
  }

  return headings;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildRssXml(feed: {
  title: string;
  siteUrl: string;
  description: string;
  posts: RssPostItem[];
}): string {
  const base = feed.siteUrl.replace(/\/$/, '');
  const items = feed.posts
    .map((post) => {
      const link = `${base}/post/${encodeURIComponent(post.slug)}`;
      const categories = post.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n');
      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(post.excerpt)}</description>`,
        `      <author>${escapeXml(post.authorName)}</author>`,
        `      <pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>`,
        categories,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${escapeXml(feed.title)}</title>`,
    `    <link>${escapeXml(base)}</link>`,
    `    <description>${escapeXml(feed.description)}</description>`,
    items,
    '  </channel>',
    '</rss>',
  ]
    .filter(Boolean)
    .join('\n');
}

export function exportPostAsMarkdown(post: MarkdownExportInput): string {
  const lines = [
    '---',
    `title: "${post.title.replace(/"/g, '\\"')}"`,
    `slug: "${post.slug}"`,
    `status: "${normalizePostStatus(post.status)}"`,
  ];
  if (post.excerpt) {
    lines.push(`excerpt: "${post.excerpt.replace(/"/g, '\\"')}"`);
  }
  if (post.tags && post.tags.length > 0) {
    lines.push(`tags: [${post.tags.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(', ')}]`);
  }
  if (post.createdAt) {
    lines.push(`date: "${post.createdAt}"`);
  }
  lines.push('---', '', post.content.trim(), '');
  return lines.join('\n');
}

export function parseMarkdownImport(raw: string): ParsedMarkdownImport {
  let content = raw.replace(/\r\n/g, '\n');
  let title: string | undefined;
  let excerpt: string | undefined;
  let tags: string[] | undefined;

  const frontmatterMatch = /^---\n([\s\S]*?)\n---\n*/.exec(content);
  if (frontmatterMatch) {
    const block = frontmatterMatch[1];
    content = content.slice(frontmatterMatch[0].length);
    for (const line of block.split('\n')) {
      const idx = line.indexOf(':');
      if (idx <= 0) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const value = line.slice(idx + 1).trim();
      const unquoted = value.replace(/^["']|["']$/g, '');
      if (key === 'title' && unquoted) title = unquoted;
      if ((key === 'excerpt' || key === 'description' || key === 'subtitle') && unquoted) {
        excerpt = unquoted;
      }
      if (key === 'tags') {
        const bracketed = value.replace(/^\[|\]$/g, '');
        const parsed = bracketed
          .split(',')
          .map((t) => t.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean);
        tags = normalizeTags(parsed);
      }
    }
  }

  if (!title) {
    const h1Match = /^\s*#\s+(.+?)\s*\n+/.exec(content);
    if (h1Match) {
      title = h1Match[1].trim();
      content = content.slice(h1Match[0].length);
    }
  }

  return { title, excerpt, tags, content: content.trim() };
}
