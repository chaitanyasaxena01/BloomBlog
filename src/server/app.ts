import express, {
  type ErrorRequestHandler,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import multer, { MulterError } from 'multer';
import { createClerkClient, verifyToken } from '@clerk/backend';
import {
  buildRssXml,
  estimateReadingTime,
  extractExcerpt,
  isPublishedStatus,
  normalizePostStatus,
  normalizeTags,
  slugify,
} from '../shared/blog.js';
import {
  DuplicateResourceError,
  type PostRecord,
  type PostRepository,
} from './repository.js';

export interface ServerAppOptions {
  repository: PostRepository;
  uploadsDir: string;
  clientOrigins: string[];
  clerkSecretKey?: string;
  publicApiUrl?: string;
  siteUrl?: string;
  demoMode?: boolean;
}

type PublicPost = Omit<PostRecord, 'publishedAt' | 'createdAt' | 'updatedAt'> & {
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  featuredImageUrl: string | null;
};

interface DecodedJwtPayload {
  sub?: string;
  userId?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asOptionalNullableString(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === 'string') return value;
  return undefined;
}

function asPositiveInt(value: unknown): number | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function parseJwtPayload(token: string): DecodedJwtPayload | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json: unknown = JSON.parse(
      Buffer.from(part, 'base64url').toString('utf8')
    );
    if (!isRecord(json)) return null;
    return {
      sub: asOptionalString(json.sub),
      userId: asOptionalString(json.userId),
    };
  } catch {
    return null;
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Unknown error';
}

export function createApp(options: ServerAppOptions): express.Express {
  const {
    repository,
    uploadsDir,
    clientOrigins,
    clerkSecretKey = '',
    publicApiUrl,
    siteUrl,
    demoMode = false,
  } = options;

  const app = express();
  const authByRequest = new WeakMap<Request, { userId: string }>();

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const clerkClient = clerkSecretKey
    ? createClerkClient({ secretKey: clerkSecretKey })
    : null;

  app.use(
    cors({
      origin: clientOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use('/uploads', express.static(uploadsDir));

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
      const safe = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safe}`);
    },
  });

  const ALLOWED_IMAGE_MIME_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/avif',
  ]);

  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
        cb(new Error('Only PNG, JPEG, WebP, GIF, and AVIF images are allowed'));
        return;
      }
      cb(null, true);
    },
  });

  async function resolveAuthUserId(req: Request): Promise<string | null> {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return null;

    const token = header.slice('Bearer '.length).trim();
    if (!token) return null;

    if (demoMode) {
      if (token === 'demo-token') {
        return 'demo-author';
      }
      const payload = parseJwtPayload(token);
      return payload?.sub ?? payload?.userId ?? null;
    }

    if (!clerkSecretKey) {
      return null;
    }

    try {
      const verified = await verifyToken(token, { secretKey: clerkSecretKey });
      return typeof verified.sub === 'string' ? verified.sub : null;
    } catch (err: unknown) {
      console.warn('Token verification failed:', getErrorMessage(err));
      return null;
    }
  }

  const requireAuth: RequestHandler = async (req, res, next) => {
    try {
      const userId = await resolveAuthUserId(req);
      if (!userId) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      authByRequest.set(req, { userId });
      next();
    } catch (err: unknown) {
      console.error('Auth middleware error:', err);
      res.status(401).json({ error: 'Authentication required' });
    }
  };

  function requireUserId(req: Request, res: Response): string | null {
    const userId = authByRequest.get(req)?.userId;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required' });
      return null;
    }
    return userId;
  }

  function resolvePublicBaseUrl(req: Request): string {
    if (publicApiUrl) {
      return publicApiUrl.replace(/\/$/, '');
    }
    const host = req.get('host') ?? 'localhost';
    return `${req.protocol}://${host}`;
  }

  function toPublicPost(post: PostRecord, req: Request): PublicPost {
    const base = resolvePublicBaseUrl(req);
    const featuredImageUrl = post.featuredImage
      ? post.featuredImage.startsWith('http://') ||
        post.featuredImage.startsWith('https://')
        ? post.featuredImage
        : `${base}/uploads/${path.basename(post.featuredImage)}`
      : null;

    return {
      ...post,
      status: normalizePostStatus(post.status),
      publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      featuredImageUrl,
    };
  }

  app.get('/', (_req: Request, res: Response) => {
    res.json({
      message: 'Welcome to BloomBlog API',
      version: '2.0.0',
      mode: demoMode ? 'demo' : 'production',
    });
  });

  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      await repository.ping();
      res.json({
        status: 'ok',
        database: demoMode ? 'memory-demo' : 'connected',
      });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'unavailable' });
    }
  });

  app.get('/api/feed.xml', async (req: Request, res: Response) => {
    try {
      const posts = await repository.listPosts({
        status: 'published',
        limit: 30,
      });
      const resolvedSiteUrl =
        siteUrl || clientOrigins[0] || resolvePublicBaseUrl(req);
      const xml = buildRssXml({
        title: 'BloomBlog',
        siteUrl: resolvedSiteUrl,
        description: 'Independent essays, guides, and stories published on BloomBlog.',
        posts: posts.map((post) => ({
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt || extractExcerpt(post.content),
          authorName: post.author.name,
          publishedAt: (post.publishedAt ?? post.createdAt).toISOString(),
          tags: post.tags,
        })),
      });
      res.type('application/rss+xml; charset=utf-8').send(xml);
    } catch (error: unknown) {
      console.error('Error generating RSS feed:', error);
      res.status(500).json({ error: 'Failed to generate RSS feed' });
    }
  });

  app.get('/api/tags', async (_req: Request, res: Response) => {
    try {
      const tags = await repository.listTags();
      res.json(tags);
    } catch (error: unknown) {
      console.error('Error listing tags:', error);
      res.status(500).json({ error: 'Failed to fetch tags' });
    }
  });

  app.post(
    '/api/users/sync',
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const userId = requireUserId(req, res);
        if (!userId) return;

        let name = isRecord(req.body) ? asOptionalString(req.body.name) : undefined;
        let email = isRecord(req.body) ? asOptionalString(req.body.email) : undefined;

        if (clerkClient) {
          try {
            const clerkUser = await clerkClient.users.getUser(userId);
            email =
              email ||
              clerkUser.emailAddresses.find(
                (e) => e.id === clerkUser.primaryEmailAddressId
              )?.emailAddress ||
              clerkUser.emailAddresses[0]?.emailAddress;
            name =
              name ||
              [clerkUser.firstName, clerkUser.lastName]
                .filter(Boolean)
                .join(' ') ||
              clerkUser.username ||
              'Author';
          } catch (err: unknown) {
            console.warn('Could not fetch Clerk user:', getErrorMessage(err));
          }
        }

        if (!email) {
          res.status(400).json({ error: 'email is required to sync user' });
          return;
        }

        const user = await repository.upsertUser({
          id: userId,
          name: name?.trim() || 'Author',
          email: email.trim(),
        });

        res.json(user);
      } catch (error: unknown) {
        if (error instanceof DuplicateResourceError) {
          res.status(409).json({ error: error.message });
          return;
        }
        console.error('Error syncing user:', error);
        res.status(500).json({ error: 'Failed to sync user' });
      }
    }
  );

  app.get('/api/posts', async (req: Request, res: Response) => {
    try {
      const callerUserId = await resolveAuthUserId(req);
      const authorIdParam = asOptionalString(req.query.authorId)?.trim();
      const statusParam = asOptionalString(req.query.status)?.trim().toLowerCase();
      const qParam = asOptionalString(req.query.q)?.trim();
      const tagParam = asOptionalString(req.query.tag)?.trim();
      const limit = asPositiveInt(req.query.limit);
      const offset = asPositiveInt(req.query.offset);

      const canViewDrafts = Boolean(
        callerUserId && authorIdParam && callerUserId === authorIdParam
      );

      let statusFilter: 'published' | 'draft' | 'all' = 'published';
      if (canViewDrafts) {
        if (statusParam === 'all') {
          statusFilter = 'all';
        } else if (statusParam === 'draft' || statusParam === 'inactive') {
          statusFilter = 'draft';
        }
      }

      const posts = await repository.listPosts({
        status: statusFilter,
        authorId: authorIdParam || undefined,
        q: qParam || undefined,
        tag: tagParam || undefined,
        limit: limit !== undefined ? Math.min(limit, 100) : undefined,
        offset,
      });

      res.json(posts.map((p) => toPublicPost(p, req)));
    } catch (error: unknown) {
      console.error('Error listing posts:', error);
      res.status(500).json({ error: 'Failed to fetch posts' });
    }
  });

  app.get('/api/posts/:slug', async (req: Request, res: Response) => {
    try {
      const post = await repository.findPostBySlug(req.params.slug);
      if (!post) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }

      if (!isPublishedStatus(post.status)) {
        const callerUserId = await resolveAuthUserId(req);
        if (!callerUserId || callerUserId !== post.userId) {
          res.status(404).json({ error: 'Post not found' });
          return;
        }
      }

      res.json(toPublicPost(post, req));
    } catch (error: unknown) {
      console.error('Error fetching post:', error);
      res.status(500).json({ error: 'Failed to fetch post' });
    }
  });

  app.post('/api/posts/:slug/view', async (req: Request, res: Response) => {
    try {
      const views = await repository.incrementViews(req.params.slug);
      if (views === null) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      res.json({ views });
    } catch (error: unknown) {
      console.error('Error recording post view:', error);
      res.status(500).json({ error: 'Failed to record view' });
    }
  });

  app.post('/api/posts', requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const body = isRecord(req.body) ? req.body : {};
      const title = asOptionalString(body.title)?.trim();
      const rawSlug = asOptionalString(body.slug)?.trim();
      const content = asOptionalString(body.content)?.trim();
      const featuredImage = asOptionalNullableString(body.featuredImage) ?? null;
      const status = normalizePostStatus(asOptionalString(body.status));
      const tags = normalizeTags(body.tags);

      if (!title || !content) {
        res.status(400).json({
          error: 'Missing required fields: title and content are required',
        });
        return;
      }

      const slug = slugify(rawSlug || title);
      if (!slug) {
        res.status(400).json({
          error: 'Could not derive a valid URL slug from title or slug',
        });
        return;
      }

      const existingUser = await repository.findUserById(userId);
      if (!existingUser) {
        res.status(400).json({
          error: 'User not found. Call /api/users/sync after sign-in first.',
        });
        return;
      }

      const rawExcerpt = asOptionalString(body.excerpt)?.trim();
      const excerpt = rawExcerpt || extractExcerpt(content);
      const readingTime = estimateReadingTime(content);
      const publishedAt = status === 'published' ? new Date() : null;

      const post = await repository.createPost({
        title,
        slug,
        excerpt,
        content,
        featuredImage,
        tags,
        status,
        readingTime,
        publishedAt,
        userId,
      });

      res.status(201).json(toPublicPost(post, req));
    } catch (error: unknown) {
      if (error instanceof DuplicateResourceError) {
        res.status(409).json({ error: error.message });
        return;
      }
      console.error('Error creating post:', error);
      res.status(500).json({ error: 'Failed to create post. Please try again.' });
    }
  });

  app.put(
    '/api/posts/:slug',
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const userId = requireUserId(req, res);
        if (!userId) return;

        const existing = await repository.findPostBySlug(req.params.slug);
        if (!existing) {
          res.status(404).json({ error: 'Post not found' });
          return;
        }
        if (existing.userId !== userId) {
          res.status(403).json({ error: 'You can only edit your own posts' });
          return;
        }

        const body = isRecord(req.body) ? req.body : {};
        const nextTitle = asOptionalString(body.title)?.trim();
        const nextContent = asOptionalString(body.content)?.trim();
        const nextExcerptRaw = asOptionalString(body.excerpt);
        const nextFeaturedImage = asOptionalNullableString(body.featuredImage);
        const nextStatusRaw = asOptionalString(body.status);
        const nextSlugRaw = asOptionalString(body.slug)?.trim();

        const nextStatus =
          nextStatusRaw !== undefined
            ? normalizePostStatus(nextStatusRaw)
            : undefined;

        let nextSlug: string | undefined;
        if (nextSlugRaw !== undefined) {
          const normalizedSlug = slugify(nextSlugRaw);
          if (!normalizedSlug) {
            res.status(400).json({ error: 'Slug must contain letters or numbers' });
            return;
          }
          if (normalizedSlug !== existing.slug) {
            nextSlug = normalizedSlug;
          }
        }

        const effectiveContent = nextContent ?? existing.content;
        const nextExcerpt =
          nextExcerptRaw !== undefined
            ? nextExcerptRaw.trim() || extractExcerpt(effectiveContent)
            : nextContent !== undefined && !existing.excerpt
              ? extractExcerpt(effectiveContent)
              : undefined;

        const publishedAt =
          nextStatus === 'published' && !existing.publishedAt
            ? new Date()
            : undefined;

        const post = await repository.updatePost(existing.slug, {
          title: nextTitle,
          slug: nextSlug,
          excerpt: nextExcerpt,
          content: nextContent,
          featuredImage: nextFeaturedImage,
          tags: body.tags !== undefined ? normalizeTags(body.tags) : undefined,
          status: nextStatus,
          readingTime:
            nextContent !== undefined
              ? estimateReadingTime(nextContent)
              : undefined,
          publishedAt,
        });

        res.json(toPublicPost(post, req));
      } catch (error: unknown) {
        if (error instanceof DuplicateResourceError) {
          res.status(409).json({ error: error.message });
          return;
        }
        console.error('Error updating post:', error);
        res.status(500).json({ error: 'Failed to update post' });
      }
    }
  );

  app.delete(
    '/api/posts/:slug',
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const userId = requireUserId(req, res);
        if (!userId) return;

        const existing = await repository.findPostBySlug(req.params.slug);
        if (!existing) {
          res.status(404).json({ error: 'Post not found' });
          return;
        }
        if (existing.userId !== userId) {
          res.status(403).json({ error: 'You can only delete your own posts' });
          return;
        }

        if (
          existing.featuredImage &&
          !existing.featuredImage.startsWith('http://') &&
          !existing.featuredImage.startsWith('https://')
        ) {
          const safeFilename = path.basename(existing.featuredImage);
          const filePath = path.join(uploadsDir, safeFilename);
          void fs.promises.unlink(filePath).catch(() => undefined);
        }

        await repository.deletePost(existing.slug);
        res.json({ success: true });
      } catch (error: unknown) {
        console.error('Error deleting post:', error);
        res.status(500).json({ error: 'Failed to delete post' });
      }
    }
  );

  app.post(
    '/api/upload',
    requireAuth,
    upload.single('image'),
    (req: Request, res: Response) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'No image file provided' });
          return;
        }
        res.status(201).json({
          id: req.file.filename,
          url: `${resolvePublicBaseUrl(req)}/uploads/${req.file.filename}`,
        });
      } catch (error: unknown) {
        console.error('Error uploading file:', error);
        res.status(500).json({ error: 'Failed to upload file' });
      }
    }
  );

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not Found' });
  });

  const errorHandler: ErrorRequestHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    console.error(err instanceof Error ? err.stack : err);
    if (err instanceof MulterError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (
      err instanceof Error &&
      err.message === 'Only PNG, JPEG, WebP, GIF, and AVIF images are allowed'
    ) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Internal Server Error' });
  };

  app.use(errorHandler);
  return app;
}
