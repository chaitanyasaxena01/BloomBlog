import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';
import { createApp } from './app.js';
import {
  MemoryPostRepository,
  PrismaPostRepository,
  type PostRepository,
} from './repository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const PORT = Number(process.env.PORT) || 9000;
const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:5174'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const demoMode = String(process.env.DEMO_MODE || '').toLowerCase() === 'true';
const clerkSecretKey = process.env.CLERK_SECRET_KEY ?? '';
const uploadsDir = path.join(__dirname, 'uploads');

let prisma: PrismaClient | null = null;
let repository: PostRepository;

if (demoMode) {
  const memoryRepo = new MemoryPostRepository();
  memoryRepo.seedDemoData();
  repository = memoryRepo;
} else {
  prisma = new PrismaClient();
  repository = new PrismaPostRepository(prisma);
}

const app = createApp({
  repository,
  uploadsDir,
  clientOrigins: CLIENT_ORIGINS,
  clerkSecretKey,
  publicApiUrl: process.env.PUBLIC_API_URL,
  siteUrl: process.env.SITE_URL,
  demoMode,
});

const server = app.listen(PORT, () => {
  console.log(
    `BloomBlog API running on port ${PORT} (${demoMode ? 'demo in-memory store' : 'Prisma PostgreSQL'})`
  );
  if (!demoMode && !clerkSecretKey) {
    console.warn(
      'CLERK_SECRET_KEY is not set. Write routes decode JWT payloads without signature verification (local dev only).'
    );
  }
});

const shutdown = () => {
  server.close(() => {
    void prisma?.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
