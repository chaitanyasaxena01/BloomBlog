# BloomBlog

A full-stack blogging app built with **React + Vite + TypeScript**, **Clerk** authentication, **Express**, and **Prisma / PostgreSQL**.

## Features

- Sign up / sign in with Clerk
- Create, edit, and delete blog posts (author-only)
- Featured image uploads (stored by the API)
- Rich text editing with TinyMCE
- Public feed of active posts + personal dashboard

## Architecture

```
Browser (React SPA)  ──HTTP──►  Express API (src/server)
                                      │
                                      ▼
                               Prisma → PostgreSQL (Neon)
```

Prisma runs **only on the server**. The Vite app never imports `@prisma/client`.

## Prerequisites

- **Node.js 24.x** (see `.nvmrc` / `package.json` `engines`)
- **pnpm** 10+ (`corepack enable && corepack prepare pnpm@10.32.1 --activate`)
- NeonDB (or any PostgreSQL) database
- Clerk application
- TinyMCE API key (optional but recommended)

## Setup

### 1. Clone and install

```bash
git clone https://github.com/chaitanyasaxena01/BloomBlog.git
cd BloomBlog
pnpm install
```

`postinstall` runs `prisma generate` for the shared client used by the Express API.

### Deploying the frontend on Vercel

Vercel hosts the **Vite SPA** only. Point the project at this repo and keep:

- **Node.js Version:** `24.x` (Project Settings → General)
- **Install Command:** `pnpm install` (set in `vercel.json`)
- **Build Command:** `pnpm run build`
- **Output Directory:** `dist`

#### Required environment variables (Production + Preview)

| Variable | Required | Notes |
|----------|----------|--------|
| `VITE_CLERK_PUBLISHABLE_KEY` | **Yes** | Must start with `pk_test_` or `pk_live_`. Without it the app shows a setup screen (previously a blank page). |
| `VITE_API_URL` | Yes for posts | Your Express API base, e.g. `https://your-api.example.com/api` |
| `VITE_TINYMCE_API_KEY` | Optional | Rich text editor |

**Important:** Vite bakes `VITE_*` values into the JS bundle at **build** time. After adding or changing env vars in Vercel, you must **Redeploy** (Deployments → ⋮ → Redeploy). Saving env alone does nothing until the next build.

Also add your Vercel domain under Clerk Dashboard → **Configure → Domains / Allowed origins**.

The Express API in `src/server` needs a Node host (Railway, Render, Fly.io, etc.) — not Vercel’s static SPA output.

### 2. Environment variables

Copy `.env.example` to `.env` in the project root and fill in values:

```bash
cp .env.example .env
# Also used by the API when started from src/server:
cp .env.example src/server/.env
```

| Variable | Where | Purpose |
|----------|--------|---------|
| `VITE_CLERK_PUBLISHABLE_KEY` | Frontend | Clerk public key |
| `VITE_TINYMCE_API_KEY` | Frontend | TinyMCE |
| `VITE_API_URL` | Frontend | API base (default `http://localhost:9000/api`) |
| `CLERK_SECRET_KEY` | Server only | Verify JWTs (**never** prefix with `VITE_`) |
| `DATABASE_URL` | Server / Prisma | Postgres connection string |
| `PORT` | Server | API port (default `9000`) |

### 3. Database

```bash
npx prisma generate
npx prisma migrate deploy
# or during development:
# npx prisma migrate dev
```

### 4. Run

Two terminals:

```bash
# Terminal 1 — API
pnpm dev:server

# Terminal 2 — frontend
pnpm dev
```

- App: http://localhost:5173  
- API: http://localhost:9000  

## API overview

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | No | Health + DB check |
| POST | `/api/users/sync` | Yes | Upsert Clerk user into Postgres |
| GET | `/api/posts` | No | List posts (`?status=active\|all`, `?authorId=`) |
| GET | `/api/posts/:slug` | No | Get one post |
| POST | `/api/posts` | Yes | Create post |
| PUT | `/api/posts/:slug` | Yes (author) | Update post |
| DELETE | `/api/posts/:slug` | Yes (author) | Delete post |
| POST | `/api/upload` | Yes | Upload featured image (`multipart` field `image`) |

Protected routes expect `Authorization: Bearer <Clerk session JWT>`.

## Project structure

```
prisma/                 # Single source of truth for schema + migrations
src/
  components/           # UI components
  pages/                # Route pages
  lib/api.js            # Frontend HTTP client
  lib/storage.js        # Upload helpers → API
  server/               # Express API
    index.js
    uploads/            # Local image storage (gitignored contents)
  store/                # Redux (auth mirror of Clerk)
```

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Vite frontend |
| `pnpm dev:server` | Express API (`tsx watch`) |
| `pnpm build` | Typecheck + production frontend build |
| `pnpm typecheck` | Strict TypeScript (`noImplicitAny`) for app + server |
| `pnpm prisma:generate` | Generate Prisma client |
| `pnpm prisma:migrate` | Dev migrations |

## License

Private / educational project.
