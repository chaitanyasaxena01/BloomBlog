import { randomUUID } from 'crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import {
  isPublishedStatus,
  normalizePostStatus,
  normalizeTags,
} from '../shared/blog.js';

export interface AuthorRecord {
  id: string;
  name: string;
  email: string;
}

export interface PostRecord {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string | null;
  tags: string[];
  status: string;
  readingTime: number;
  views: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  author: AuthorRecord;
}

export interface ListPostsQuery {
  status?: 'published' | 'draft' | 'all';
  authorId?: string;
  q?: string;
  tag?: string;
  limit?: number;
  offset?: number;
}

export interface CreatePostRecordInput {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string | null;
  tags: string[];
  status: 'published' | 'draft';
  readingTime: number;
  publishedAt: Date | null;
  userId: string;
}

export interface UpdatePostRecordInput {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string | null;
  tags?: string[];
  status?: 'published' | 'draft';
  readingTime?: number;
  publishedAt?: Date | null;
}

export interface TagCount {
  tag: string;
  count: number;
}

export class DuplicateResourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateResourceError';
  }
}

export interface PostRepository {
  ping(): Promise<boolean>;
  upsertUser(input: AuthorRecord): Promise<AuthorRecord>;
  findUserById(id: string): Promise<AuthorRecord | null>;
  listPosts(query: ListPostsQuery): Promise<PostRecord[]>;
  findPostBySlug(slug: string): Promise<PostRecord | null>;
  createPost(data: CreatePostRecordInput): Promise<PostRecord>;
  updatePost(slug: string, data: UpdatePostRecordInput): Promise<PostRecord>;
  deletePost(slug: string): Promise<void>;
  incrementViews(slug: string): Promise<number | null>;
  listTags(): Promise<TagCount[]>;
}

const AUTHOR_SELECT = { id: true, name: true, email: true } as const;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export class PrismaPostRepository implements PostRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ping(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }

  async upsertUser(input: AuthorRecord): Promise<AuthorRecord> {
    try {
      const user = await this.prisma.user.upsert({
        where: { id: input.id },
        update: { name: input.name, email: input.email },
        create: { id: input.id, name: input.name, email: input.email },
        select: AUTHOR_SELECT,
      });
      return user;
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new DuplicateResourceError(
          'Email already associated with another account'
        );
      }
      throw error;
    }
  }

  async findUserById(id: string): Promise<AuthorRecord | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: AUTHOR_SELECT,
    });
  }

  async listPosts(query: ListPostsQuery): Promise<PostRecord[]> {
    const where: Prisma.PostWhereInput = {};

    if (query.authorId) {
      where.userId = query.authorId;
    }

    if (query.status === 'published' || !query.status) {
      where.status = { in: ['published', 'active'] };
    } else if (query.status === 'draft') {
      where.status = { in: ['draft', 'inactive'] };
    }

    if (query.tag) {
      where.tags = { has: query.tag };
    }

    if (query.q) {
      const term = query.q.trim();
      if (term) {
        where.OR = [
          { title: { contains: term, mode: 'insensitive' } },
          { excerpt: { contains: term, mode: 'insensitive' } },
          { content: { contains: term, mode: 'insensitive' } },
          { tags: { has: term } },
        ];
      }
    }

    const posts = await this.prisma.post.findMany({
      where,
      include: { author: { select: AUTHOR_SELECT } },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: query.limit,
      skip: query.offset,
    });

    return posts;
  }

  async findPostBySlug(slug: string): Promise<PostRecord | null> {
    return this.prisma.post.findUnique({
      where: { slug },
      include: { author: { select: AUTHOR_SELECT } },
    });
  }

  async createPost(data: CreatePostRecordInput): Promise<PostRecord> {
    try {
      return await this.prisma.post.create({
        data,
        include: { author: { select: AUTHOR_SELECT } },
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new DuplicateResourceError('A post with this slug already exists');
      }
      throw error;
    }
  }

  async updatePost(
    slug: string,
    data: UpdatePostRecordInput
  ): Promise<PostRecord> {
    try {
      return await this.prisma.post.update({
        where: { slug },
        data,
        include: { author: { select: AUTHOR_SELECT } },
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new DuplicateResourceError('A post with this slug already exists');
      }
      throw error;
    }
  }

  async deletePost(slug: string): Promise<void> {
    await this.prisma.post.delete({ where: { slug } });
  }

  async incrementViews(slug: string): Promise<number | null> {
    const existing = await this.prisma.post.findUnique({
      where: { slug },
      select: { status: true },
    });
    if (!existing || !isPublishedStatus(existing.status)) {
      return null;
    }
    const updated = await this.prisma.post.update({
      where: { slug },
      data: { views: { increment: 1 } },
      select: { views: true },
    });
    return updated.views;
  }

  async listTags(): Promise<TagCount[]> {
    const posts = await this.prisma.post.findMany({
      where: { status: { in: ['published', 'active'] } },
      select: { tags: true },
    });
    return aggregateTagCounts(posts.map((p) => p.tags));
  }
}

function aggregateTagCounts(tagLists: string[][]): TagCount[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const list of tagLists) {
    for (const raw of list) {
      const key = raw.toLowerCase();
      const entry = counts.get(key);
      if (entry) {
        entry.count += 1;
      } else {
        counts.set(key, { label: raw, count: 1 });
      }
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map(({ label, count }) => ({ tag: label, count }));
}

export class MemoryPostRepository implements PostRepository {
  private readonly users = new Map<string, AuthorRecord>();
  private readonly posts = new Map<string, PostRecord>();

  async ping(): Promise<boolean> {
    return true;
  }

  async upsertUser(input: AuthorRecord): Promise<AuthorRecord> {
    for (const user of this.users.values()) {
      if (user.email === input.email && user.id !== input.id) {
        throw new DuplicateResourceError(
          'Email already associated with another account'
        );
      }
    }
    const record = { id: input.id, name: input.name, email: input.email };
    this.users.set(record.id, record);
    return record;
  }

  async findUserById(id: string): Promise<AuthorRecord | null> {
    return this.users.get(id) ?? null;
  }

  async listPosts(query: ListPostsQuery): Promise<PostRecord[]> {
    let items = Array.from(this.posts.values());

    if (query.authorId) {
      items = items.filter((p) => p.userId === query.authorId);
    }

    if (query.status === 'published' || !query.status) {
      items = items.filter((p) => isPublishedStatus(p.status));
    } else if (query.status === 'draft') {
      items = items.filter((p) => !isPublishedStatus(p.status));
    }

    if (query.tag) {
      const target = query.tag.toLowerCase();
      items = items.filter((p) =>
        p.tags.some((t) => t.toLowerCase() === target)
      );
    }

    if (query.q) {
      const term = query.q.trim().toLowerCase();
      if (term) {
        items = items.filter(
          (p) =>
            p.title.toLowerCase().includes(term) ||
            p.excerpt.toLowerCase().includes(term) ||
            p.content.toLowerCase().includes(term) ||
            p.tags.some((t) => t.toLowerCase().includes(term))
        );
      }
    }

    items.sort((a, b) => {
      const aTime = (a.publishedAt ?? a.createdAt).getTime();
      const bTime = (b.publishedAt ?? b.createdAt).getTime();
      return bTime - aTime;
    });

    const offset = query.offset ?? 0;
    const limit = query.limit ?? items.length;
    return items.slice(offset, offset + limit);
  }

  async findPostBySlug(slug: string): Promise<PostRecord | null> {
    for (const post of this.posts.values()) {
      if (post.slug === slug) return post;
    }
    return null;
  }

  async createPost(data: CreatePostRecordInput): Promise<PostRecord> {
    const existing = await this.findPostBySlug(data.slug);
    if (existing) {
      throw new DuplicateResourceError('A post with this slug already exists');
    }
    const author = this.users.get(data.userId) ?? {
      id: data.userId,
      name: 'Author',
      email: 'author@bloomblog.local',
    };
    const now = new Date();
    const record: PostRecord = {
      id: randomUUID(),
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt,
      content: data.content,
      featuredImage: data.featuredImage,
      tags: normalizeTags(data.tags),
      status: normalizePostStatus(data.status),
      readingTime: data.readingTime,
      views: 0,
      publishedAt: data.publishedAt,
      createdAt: now,
      updatedAt: now,
      userId: data.userId,
      author,
    };
    this.posts.set(record.id, record);
    return record;
  }

  async updatePost(
    slug: string,
    data: UpdatePostRecordInput
  ): Promise<PostRecord> {
    const existing = await this.findPostBySlug(slug);
    if (!existing) {
      throw new Error('Post not found');
    }
    if (data.slug && data.slug !== existing.slug) {
      const conflict = await this.findPostBySlug(data.slug);
      if (conflict) {
        throw new DuplicateResourceError('A post with this slug already exists');
      }
    }
    const updated: PostRecord = {
      ...existing,
      title: data.title ?? existing.title,
      slug: data.slug ?? existing.slug,
      excerpt: data.excerpt ?? existing.excerpt,
      content: data.content ?? existing.content,
      featuredImage:
        data.featuredImage !== undefined
          ? data.featuredImage
          : existing.featuredImage,
      tags: data.tags !== undefined ? normalizeTags(data.tags) : existing.tags,
      status:
        data.status !== undefined
          ? normalizePostStatus(data.status)
          : existing.status,
      readingTime: data.readingTime ?? existing.readingTime,
      publishedAt:
        data.publishedAt !== undefined ? data.publishedAt : existing.publishedAt,
      updatedAt: new Date(),
    };
    this.posts.set(updated.id, updated);
    return updated;
  }

  async deletePost(slug: string): Promise<void> {
    const existing = await this.findPostBySlug(slug);
    if (existing) {
      this.posts.delete(existing.id);
    }
  }

  async incrementViews(slug: string): Promise<number | null> {
    const existing = await this.findPostBySlug(slug);
    if (!existing || !isPublishedStatus(existing.status)) {
      return null;
    }
    existing.views += 1;
    this.posts.set(existing.id, existing);
    return existing.views;
  }

  async listTags(): Promise<TagCount[]> {
    const published = Array.from(this.posts.values()).filter((p) =>
      isPublishedStatus(p.status)
    );
    return aggregateTagCounts(published.map((p) => p.tags));
  }

  seedDemoData(): void {
    const demoAuthor: AuthorRecord = {
      id: 'demo-author',
      name: 'Maya Lin',
      email: 'maya@bloomblog.dev',
    };
    const guestAuthor: AuthorRecord = {
      id: 'guest-author',
      name: 'Arjun Mehta',
      email: 'arjun@bloomblog.dev',
    };
    this.users.set(demoAuthor.id, demoAuthor);
    this.users.set(guestAuthor.id, guestAuthor);

    const now = Date.now();
    const day = 86_400_000;

    const seeds: PostRecord[] = [
      {
        id: 'seed-1',
        title: 'Why Independent Writing Feels Alive Again',
        slug: 'why-independent-writing-feels-alive-again',
        excerpt:
          'Readers are trading algorithmic feeds for calm publications, clean typography, and direct RSS subscriptions.',
        content: [
          'The best essays on the internet rarely come from engagement-optimized feeds. They come from small, opinionated publications where the writer owns their archive and the reader controls their attention.',
          '',
          '## The return of calm reading',
          '',
          'Modern readers notice immediately when a page respects their time. Wide margins, crisp serif typography, and a clean table of contents turn a casual skim into a finished read.',
          '',
          '> Good writing tools disappear while you think, then help you ship cleanly when you are ready.',
          '',
          '## What bloggers actually need in 2026',
          '',
          'After talking with dozens of technical and editorial writers, the shortlist is surprisingly focused:',
          '',
          '- **Zero-friction drafting** with Markdown shortcuts, slash commands, and automatic local draft recovery.',
          '- **Portable archives** so every essay exports cleanly to `.md` with YAML frontmatter.',
          '- **Built-in RSS feeds** so loyal readers never depend on a social network algorithm.',
          '',
          '### One workflow from outline to publish',
          '',
          '```markdown',
          '---',
          'title: "Ship Your Weekly Essay"',
          'tags: ["Writing", "Indie Web"]',
          '---',
          'Start with one clear question, answer it honestly, and hit publish.',
          '```',
          '',
          'When publishing takes seconds instead of wrestling with clunky plugins, writers publish twice as often.',
        ].join('\n'),
        featuredImage:
          'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1400&q=80',
        tags: ['Writing', 'Indie Web', 'Publishing'],
        status: 'published',
        readingTime: 3,
        views: 428,
        publishedAt: new Date(now - day),
        createdAt: new Date(now - day),
        updatedAt: new Date(now - day),
        userId: demoAuthor.id,
        author: demoAuthor,
      },
      {
        id: 'seed-2',
        title: 'Designing a Distraction-Free Markdown Studio',
        slug: 'designing-a-distraction-free-markdown-studio',
        excerpt:
          'How slash commands, split preview, and instant SEO cards replace bloated WYSIWYG toolbars.',
        content: [
          'Most blog editors force an uncomfortable choice: either a bare textarea with zero affordances or a heavy cloud WYSIWYG locked behind API keys.',
          '',
          '## Keyboard-first without hiding features',
          '',
          'Typing `/` on a fresh line should summon headings, callouts, code fences, and image uploads without lifting your hands from the keyboard. Meanwhile, a clean toolbar keeps formatting discoverable on day one.',
          '',
          '## Live feedback that earns its space',
          '',
          'Writers check three numbers while editing: word count, estimated reading time, and how their title looks on search and social cards.',
          '',
          '```ts',
          'export function estimateReadingTime(content: string): number {',
          '  const words = countWords(content);',
          '  return Math.max(1, Math.ceil(words / 200));',
          '}',
          '```',
          '',
          '### Never lose a paragraph again',
          '',
          'Every keystroke saves to local storage immediately. Even if your browser restarts mid-sentence, your draft waits right where you left it.',
        ].join('\n'),
        featuredImage:
          'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1400&q=80',
        tags: ['Design', 'Product', 'Markdown'],
        status: 'published',
        readingTime: 2,
        views: 289,
        publishedAt: new Date(now - day * 3),
        createdAt: new Date(now - day * 3),
        updatedAt: new Date(now - day * 3),
        userId: demoAuthor.id,
        author: demoAuthor,
      },
      {
        id: 'seed-3',
        title: 'A Practical Checklist for Technical Tutorials',
        slug: 'practical-checklist-for-technical-tutorials',
        excerpt:
          'Write developer guides that stay clear, runnable, and respectful of the reader from line one.',
        content: [
          'Great technical posts show the working outcome in the first ten seconds, then walk through only the decisions that matter.',
          '',
          '## Lead with the real result',
          '',
          'Skip three paragraphs of history before showing code. Name the problem, state the constraint, and show the exact command or output.',
          '',
          '## Make code blocks copyable',
          '',
          'Readers copy commands and config snippets constantly. One-click copy buttons save friction and prevent stray character mistakes.',
          '',
          '```bash',
          'pnpm verify',
          '```',
          '',
          '## Close with one clear next step',
          '',
          'Point the reader to a follow-up guide or an RSS subscription rather than ten competing banners.',
        ].join('\n'),
        featuredImage:
          'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1400&q=80',
        tags: ['Engineering', 'Writing'],
        status: 'published',
        readingTime: 2,
        views: 194,
        publishedAt: new Date(now - day * 6),
        createdAt: new Date(now - day * 6),
        updatedAt: new Date(now - day * 6),
        userId: guestAuthor.id,
        author: guestAuthor,
      },
      {
        id: 'seed-4',
        title: 'Notes on Building a Weekly Newsletter Cadence',
        slug: 'notes-on-building-a-weekly-newsletter-cadence',
        excerpt:
          'Draft notes on picking topics, batching research on Tuesdays, and keeping essays under 900 words.',
        content: [
          '## Why Tuesday research works',
          '',
          'Separating idea capture from drafting keeps Thursday writing sessions fast and focused.',
          '',
          '- Collect 3 observations during the week',
          '- Pick the one with concrete evidence',
          '- Cut the opening paragraph before publishing',
        ].join('\n'),
        featuredImage: null,
        tags: ['Writing', 'Workflow'],
        status: 'draft',
        readingTime: 1,
        views: 0,
        publishedAt: null,
        createdAt: new Date(now - day * 2),
        updatedAt: new Date(now - day * 2),
        userId: demoAuthor.id,
        author: demoAuthor,
      },
    ];

    for (const post of seeds) {
      this.posts.set(post.id, post);
    }
  }
}
