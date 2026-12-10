# BloomBlog

BloomBlog is a full-stack publishing platform built with React, Vite, TypeScript, Clerk authentication, Express, and Prisma on PostgreSQL.

## What bloggers get

- Key-free Markdown studio with Write, Split, and Preview modes
- Slash commands (`/`) for headings, pull quotes, code blocks, checklists, tables, dividers, and image uploads
- Starter templates (Essay, Technical Guide, Newsletter Issue, Changelog)
- Automatic local draft persistence in `localStorage` with crash recovery
- Portable `.md` import and export with YAML frontmatter
- Optional cover images (file upload or external URL), topic tags, custom slugs, and live search preview
- Editorial reader with dark mode, reading progress bar, auto-generated table of contents, copyable code blocks, and `DOMPurify` sanitization
- Creator Studio dashboard with one-click Publish/Unpublish, Duplicate, Copy Link, Export, and word/view counts
- Built-in search (`/`), topic filters, and RSS 2.0 feed at `/api/feed.xml`

## Quick start (zero-config local demo)

Run the seeded in-memory API and Vite frontend together without configuring Postgres or Clerk:

```bash
pnpm install
pnpm dev:demo
```

- App: http://localhost:5173
- API: http://localhost:9000
- RSS Feed: http://localhost:9000/api/feed.xml

## Production setup

### 1. Environment variables

Copy `.env.example` to `.env` and fill in your Clerk and PostgreSQL credentials:

```bash
cp .env.example .env
```

| Variable | Side | Purpose |
|----------|------|---------|
| `VITE_CLERK_PUBLISHABLE_KEY` | Frontend | Clerk public key (`pk_test_` or `pk_live_`) |
| `VITE_API_URL` | Frontend | Express API base URL (default `http://localhost:9000/api`) |
| `CLERK_SECRET_KEY` | Server | Verifies Clerk session JWTs |
| `DATABASE_URL` | Server | PostgreSQL connection string |
| `PORT` | Server | API port (default `9000`) |
| `CLIENT_ORIGINS` | Server | Comma-separated allowed CORS origins |
| `SITE_URL` | Server | Public site URL used in RSS links |

### 2. Database migrations

```bash
pnpm prisma:generate
pnpm prisma:deploy
```

### 3. Run API and frontend

```bash
pnpm dev:server
pnpm dev
```

## API routes

| Method | Path | Auth | Behavior |
|--------|------|------|----------|
| GET | `/api/health` | No | API and database health |
| GET | `/api/feed.xml` | No | RSS 2.0 feed of published posts |
| GET | `/api/tags` | No | Topic counts across published posts |
| GET | `/api/posts` | Optional | List published posts (`?q=`, `?tag=`, `?limit=`, `?offset=`); returns drafts only for the authenticated author |
| GET | `/api/posts/:slug` | Optional | Read a published post, or a draft when authenticated as its author |
| POST | `/api/posts/:slug/view` | No | Increment view count on a published post |
| POST | `/api/users/sync` | Yes | Upsert signed-in user record |
| POST | `/api/posts` | Yes | Create a draft or published post |
| PUT | `/api/posts/:slug` | Author | Update post fields or toggle draft/published |
| DELETE | `/api/posts/:slug` | Author | Delete post and local cover image |
| POST | `/api/upload` | Yes | Upload image (`multipart` field `image`, max 5 MB) |

## Verification

Run the full typecheck, ESLint, Vitest unit/API suite, and production Vite build:

```bash
pnpm verify
```
