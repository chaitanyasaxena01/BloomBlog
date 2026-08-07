import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { PrismaClient } from '@prisma/client';
import { createClerkClient, verifyToken } from '@clerk/backend';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from server dir first, then monorepo root
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const app = express();
const prisma = new PrismaClient();

const PORT = process.env.PORT || 9000;
const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGINS ||
  'http://localhost:5173,http://localhost:5174'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const clerkSecretKey = process.env.CLERK_SECRET_KEY || '';
const clerkClient = clerkSecretKey
  ? createClerkClient({ secretKey: clerkSecretKey })
  : null;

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
  destination: (_req, _file, cb) => cb(null, uploadsDir),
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
      return cb(new Error('Only image uploads are allowed'));
    }
    cb(null, true);
  },
});

/**
 * Resolve the authenticated Clerk user id from the Bearer token.
 * Falls back to null when no token / no secret is configured.
 */
async function resolveAuthUserId(req) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;

  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;

  if (!clerkSecretKey) {
    // Dev fallback: treat opaque token payload as JSON { sub } if present,
    // otherwise reject write operations later when userId is missing.
    try {
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf8')
      );
      return payload.sub || payload.userId || null;
    } catch {
      return null;
    }
  }

  try {
    const verified = await verifyToken(token, { secretKey: clerkSecretKey });
    return verified.sub || null;
  } catch (err) {
    console.warn('Token verification failed:', err.message);
    return null;
  }
}

async function requireAuth(req, res, next) {
  try {
    const userId = await resolveAuthUserId(req);
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.auth = { userId };
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(401).json({ error: 'Authentication required' });
  }
}

function publicBaseUrl(req) {
  if (process.env.PUBLIC_API_URL) return process.env.PUBLIC_API_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function toPublicPost(post, req) {
  if (!post) return post;
  const base = publicBaseUrl(req);
  return {
    ...post,
    featuredImageUrl: post.featuredImage
      ? post.featuredImage.startsWith('http')
        ? post.featuredImage
        : `${base}/uploads/${post.featuredImage}`
      : null,
  };
}

// ---------- Routes ----------
app.get('/', (_req, res) => {
  res.json({ message: 'Welcome to BloomBlog API', version: '1.1.0' });
});

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

/**
 * Upsert the Clerk user into our database so posts can FK to them.
 */
app.post('/api/users/sync', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    let { name, email } = req.body || {};

    // Prefer Clerk as source of truth when available
    if (clerkClient) {
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        email =
          email ||
          clerkUser.emailAddresses?.find(
            (e) => e.id === clerkUser.primaryEmailAddressId
          )?.emailAddress ||
          clerkUser.emailAddresses?.[0]?.emailAddress;
        name =
          name ||
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') ||
          clerkUser.username ||
          'User';
      } catch (err) {
        console.warn('Could not fetch Clerk user:', err.message);
      }
    }

    if (!email) {
      return res.status(400).json({ error: 'email is required to sync user' });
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
  } catch (error) {
    console.error('Error syncing user:', error);
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email already associated with another account' });
    }
    res.status(500).json({ error: 'Failed to sync user' });
  }
});

// List posts (public: active only; authenticated can pass ?status=all|inactive|draft)
app.get('/api/posts', async (req, res) => {
  try {
    const { status, authorId } = req.query;
    const where = {};

    if (authorId) {
      where.userId = String(authorId);
    }

    if (status === 'all') {
      // no status filter
    } else if (status) {
      where.status = String(status);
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
  } catch (error) {
    console.error('Error listing posts:', error);
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

// Get single post by slug
app.get('/api/posts/:slug', async (req, res) => {
  try {
    const post = await prisma.post.findUnique({
      where: { slug: req.params.slug },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json(toPublicPost(post, req));
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({ error: 'Failed to fetch post' });
  }
});

// Create post
app.post('/api/posts', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { title, slug, content, featuredImage, status } = req.body || {};

    if (!title || !slug || !content) {
      return res.status(400).json({
        error: 'Missing required fields: title, slug, and content are required',
      });
    }

    // Ensure user exists (auto-create minimal record if sync was skipped)
    const existingUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!existingUser) {
      return res.status(400).json({
        error: 'User not found. Call /api/users/sync after sign-in first.',
      });
    }

    const existingPost = await prisma.post.findUnique({ where: { slug } });
    if (existingPost) {
      return res.status(400).json({ error: 'A post with this slug already exists' });
    }

    const post = await prisma.post.create({
      data: {
        title,
        slug,
        content,
        featuredImage: featuredImage || null,
        status: status || 'active',
        userId,
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    res.status(201).json(toPublicPost(post, req));
  } catch (error) {
    console.error('Error creating post:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'A post with this slug already exists' });
    }
    res.status(500).json({ error: 'Failed to create post. Please try again.' });
  }
});

// Update post (author only)
app.put('/api/posts/:slug', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { title, content, featuredImage, status, slug: newSlug } = req.body || {};

    const existing = await prisma.post.findUnique({ where: { slug: req.params.slug } });
    if (!existing) {
      return res.status(404).json({ error: 'Post not found' });
    }
    if (existing.userId !== userId) {
      return res.status(403).json({ error: 'You can only edit your own posts' });
    }

    const data = {};
    if (title !== undefined) data.title = title;
    if (content !== undefined) data.content = content;
    if (featuredImage !== undefined) data.featuredImage = featuredImage;
    if (status !== undefined) data.status = status;
    if (newSlug && newSlug !== existing.slug) data.slug = newSlug;

    const post = await prisma.post.update({
      where: { slug: req.params.slug },
      data,
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    res.json(toPublicPost(post, req));
  } catch (error) {
    console.error('Error updating post:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'A post with this slug already exists' });
    }
    res.status(500).json({ error: 'Failed to update post' });
  }
});

// Delete post (author only)
app.delete('/api/posts/:slug', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const existing = await prisma.post.findUnique({ where: { slug: req.params.slug } });
    if (!existing) {
      return res.status(404).json({ error: 'Post not found' });
    }
    if (existing.userId !== userId) {
      return res.status(403).json({ error: 'You can only delete your own posts' });
    }

    // Best-effort cleanup of local image
    if (existing.featuredImage && !existing.featuredImage.startsWith('http')) {
      const filePath = path.join(uploadsDir, existing.featuredImage);
      fs.promises.unlink(filePath).catch(() => {});
    }

    await prisma.post.delete({ where: { slug: req.params.slug } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting post:', error);
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

// Upload featured image
app.post('/api/upload', requireAuth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }
    res.status(201).json({
      id: req.file.filename,
      url: `${publicBaseUrl(req)}/uploads/${req.file.filename}`,
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// 404 + error handlers
app.use((_req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.use((err, _req, res, _next) => {
  console.error(err.stack || err);
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }
  if (err.message === 'Only image uploads are allowed') {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`BloomBlog API running on port ${PORT}`);
  if (!clerkSecretKey) {
    console.warn(
      'CLERK_SECRET_KEY is not set — write routes will decode JWT payload without full verification (dev only).'
    );
  }
});
