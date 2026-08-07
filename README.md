# BloomBlog

A full-stack blogging app built with **React + Vite**, **Clerk** authentication, **Express**, and **Prisma / PostgreSQL**.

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

- Node.js 18+
- NeonDB (or any PostgreSQL) database
- Clerk application
- TinyMCE API key (optional but recommended)

## Setup

### 1. Clone and install

```bash
git clone https://github.com/chaitanyasaxena01/BloomBlog.git
cd BloomBlog
npm install
```

`postinstall` runs `prisma generate` for the shared client used by the Express API.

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
npm run dev:server

# Terminal 2 — frontend
npm run dev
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
| `npm run dev` | Vite frontend |
| `npm run dev:server` | Express API with reload |
| `npm run build` | Production frontend build |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Dev migrations |

## License

Private / educational project.
