import dotenv from 'dotenv';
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
import { fileURLToPath } from 'url';
import multer, { MulterError } from 'multer';
import { Prisma, PrismaClient, type Post, type User } from '@prisma/client';
import { createClerkClient, verifyToken } from '@clerk/backend';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const app = express();
const prisma = new PrismaClient();

/** Request-scoped auth (avoids Express Request augmentation). */
const authByRequest = new WeakMap<Request, { userId: string }>();

const PORT = Number(process.env.PORT) || 9000;
const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:5174'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const clerkSecretKey = process.env.CLERK_SECRET_KEY ?? '';
const clerkClient = clerkSecretKey
  ? createClerkClient({ secretKey: clerkSecretKey })
  : null;

type AuthorSelect = Pick<User, 'id' | 'name' | 'email'>;
type PostWithAuthor = Post & { author: AuthorSelect };
type PublicPost = PostWithAuthor & { featuredImageUrl: string | null };

interface DecodedJwtPayload {
  sub?: string;
  userId?: string;
}

interface SyncBody {
  name?: string;
  email?: string;
}

interface CreatePostBody {
  title?: string;
  slug?: string;
  content?: string;
  featuredImage?: string | null;
  status?: string;
}

interface UpdatePostBody {
  title?: string;
  content?: string;
  featuredImage?: string | null;
  status?: string;
  slug?: string;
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

function isPrismaKnownError(
  error: unknown
): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Unknown error';
}

// ---------- Middleware ----------
app.use(
  cors({
    origin: CLIENT_ORIGINS,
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
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image uploads are allowed'));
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

  if (!clerkSecretKey) {
    const payload = parseJwtPayload(token);
    return payload?.sub ?? payload?.userId ?? null;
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

function publicBaseUrl(req: Request): string {
  if (process.env.PUBLIC_API_URL) {
    return process.env.PUBLIC_API_URL.replace(/\/$/, '');
  }
  const host = req.get('host') ?? 'localhost';
  return `${req.protocol}://${host}`;
}

function toPublicPost(post: PostWithAuthor, req: Request): PublicPost {
  const base = publicBaseUrl(req);
  const featuredImageUrl = post.featuredImage
    ? post.featuredImage.startsWith('http')
      ? post.featuredImage
      : `${base}/uploads/${post.featuredImage}`
    : null;
  return { ...post, featuredImageUrl };
}

function requireUserId(req: Request, res: Response): string | null {
  const userId = authByRequest.get(req)?.userId;
  if (!userId) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  return userId;
}

// ---------- Routes ----------
app.get('/', (_req: Request, res: Response) => {
  res.json({ message: 'Welcome to BloomBlog API', version: '1.2.0' });
});

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.post('/api/users/sync', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const body: SyncBody = isRecord(req.body)
      ? {
          name: asOptionalString(req.body.name),
          email: asOptionalString(req.body.email),
        }
      : {};

    let name = body.name;
    let email = body.email;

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
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') ||
          clerkUser.username ||
          'User';
      } catch (err: unknown) {
        console.warn('Could not fetch Clerk user:', getErrorMessage(err));
      }
    }

    if (!email) {
      res.status(400).json({ error: 'email is required to sync user' });
      return;
    }

    const user = await prisma.user.upsert({
      where: { id: userId },
      update: {
        name: name || 'User',
        email,
      },
      create: {
        id: userId,
        name: name || 'User',
        email,
      },
    });

    res.json({ id: user.id, name: user.name, email: user.email });
  } catch (error: unknown) {
    console.error('Error syncing user:', error);
    if (isPrismaKnownError(error) && error.code === 'P2002') {
      res
        .status(409)
        .json({ error: 'Email already associated with another account' });
      return;
    }
    res.status(500).json({ error: 'Failed to sync user' });
  }
});

app.get('/api/posts', async (req: Request, res: Response) => {
  try {
    const statusParam = req.query.status;
    const authorIdParam = req.query.authorId;
    const where: Prisma.PostWhereInput = {};

    if (typeof authorIdParam === 'string' && authorIdParam.length > 0) {
      where.userId = authorIdParam;
    }

    if (statusParam === 'all') {
      // no status filter
    } else if (typeof statusParam === 'string' && statusParam.length > 0) {
      where.status = statusParam;
    } else {
      where.status = 'active';
    }

    const posts = await prisma.post.findMany({
      where,
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(posts.map((p) => toPublicPost(p, req)));
  } catch (error: unknown) {
    console.error('Error listing posts:', error);
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

app.get('/api/posts/:slug', async (req: Request, res: Response) => {
  try {
    const slug = req.params.slug;
    const post = await prisma.post.findUnique({
      where: { slug },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    res.json(toPublicPost(post, req));
  } catch (error: unknown) {
    console.error('Error fetching post:', error);
    res.status(500).json({ error: 'Failed to fetch post' });
  }
});

app.post('/api/posts', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const body: CreatePostBody = isRecord(req.body)
      ? {
          title: asOptionalString(req.body.title),
          slug: asOptionalString(req.body.slug),
          content: asOptionalString(req.body.content),
          featuredImage: asOptionalNullableString(req.body.featuredImage),
          status: asOptionalString(req.body.status),
        }
      : {};

    const { title, slug, content, featuredImage, status } = body;

    if (!title || !slug || !content) {
      res.status(400).json({
        error: 'Missing required fields: title, slug, and content are required',
      });
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!existingUser) {
      res.status(400).json({
        error: 'User not found. Call /api/users/sync after sign-in first.',
      });
      return;
    }

    const existingPost = await prisma.post.findUnique({ where: { slug } });
    if (existingPost) {
      res.status(400).json({ error: 'A post with this slug already exists' });
      return;
    }

    const post = await prisma.post.create({
      data: {
        title,
        slug,
        content,
        featuredImage: featuredImage ?? null,
        status: status || 'active',
        userId,
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    res.status(201).json(toPublicPost(post, req));
  } catch (error: unknown) {
    console.error('Error creating post:', error);
    if (isPrismaKnownError(error) && error.code === 'P2002') {
      res.status(400).json({ error: 'A post with this slug already exists' });
      return;
    }
    res.status(500).json({ error: 'Failed to create post. Please try again.' });
  }
});

app.put('/api/posts/:slug', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const slug = req.params.slug;
    const body: UpdatePostBody = isRecord(req.body)
      ? {
          title: asOptionalString(req.body.title),
          content: asOptionalString(req.body.content),
          featuredImage: asOptionalNullableString(req.body.featuredImage),
          status: asOptionalString(req.body.status),
          slug: asOptionalString(req.body.slug),
        }
      : {};

    const existing = await prisma.post.findUnique({ where: { slug } });
    if (!existing) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    if (existing.userId !== userId) {
      res.status(403).json({ error: 'You can only edit your own posts' });
      return;
    }

    const data: Prisma.PostUpdateInput = {};
    if (body.title !== undefined) data.title = body.title;
    if (body.content !== undefined) data.content = body.content;
    if (body.featuredImage !== undefined) data.featuredImage = body.featuredImage;
    if (body.status !== undefined) data.status = body.status;
    if (body.slug && body.slug !== existing.slug) data.slug = body.slug;

    const post = await prisma.post.update({
      where: { slug },
      data,
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    res.json(toPublicPost(post, req));
  } catch (error: unknown) {
    console.error('Error updating post:', error);
    if (isPrismaKnownError(error) && error.code === 'P2002') {
      res.status(400).json({ error: 'A post with this slug already exists' });
      return;
    }
    res.status(500).json({ error: 'Failed to update post' });
  }
});

app.delete(
  '/api/posts/:slug',
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const slug = req.params.slug;
      const existing = await prisma.post.findUnique({ where: { slug } });
      if (!existing) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }
      if (existing.userId !== userId) {
        res.status(403).json({ error: 'You can only delete your own posts' });
        return;
      }

      if (existing.featuredImage && !existing.featuredImage.startsWith('http')) {
        const filePath = path.join(uploadsDir, existing.featuredImage);
        void fs.promises.unlink(filePath).catch(() => undefined);
      }

      await prisma.post.delete({ where: { slug } });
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
        url: `${publicBaseUrl(req)}/uploads/${req.file.filename}`,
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
  if (err instanceof Error && err.message === 'Only image uploads are allowed') {
    res.status(400).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Internal Server Error' });
};

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`BloomBlog API running on port ${PORT}`);
  if (!clerkSecretKey) {
    console.warn(
      'CLERK_SECRET_KEY is not set — write routes will decode JWT payload without full verification (dev only).'
    );
  }
});
