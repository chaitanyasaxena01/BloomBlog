# BloomBlog Setup Guide

## Stack

- **Frontend:** React, Vite, Tailwind, Redux, React Router, TinyMCE
- **Auth:** Clerk (`@clerk/clerk-react` + server-side JWT verify)
- **API:** Express in `src/server`
- **Database:** PostgreSQL via Prisma (NeonDB recommended)

## 1. Environment

```bash
cp .env.example .env
cp .env.example src/server/.env
```

Fill in:

1. **Clerk** — [clerk.com](https://clerk.com) → API Keys  
   - Publishable → `VITE_CLERK_PUBLISHABLE_KEY`  
   - Secret → `CLERK_SECRET_KEY` (server only — never `VITE_`)

2. **NeonDB** — [neon.tech](https://neon.tech) → connection string → `DATABASE_URL`

3. **TinyMCE** — [tiny.cloud](https://www.tiny.cloud) → `VITE_TINYMCE_API_KEY`

4. **API URL** — default `VITE_API_URL=http://localhost:9000/api`

## 2. Install

```bash
npm install
```

## 3. Database migrations

```bash
npx prisma generate
npx prisma migrate deploy
```

If you have old Appwrite-era data with password columns, the migration  
`20260326120000_clerk_user_no_password` drops `User.password` and uses Clerk user ids.

## 4. Run locally

```bash
# API
npm run dev:server

# Frontend (separate terminal)
npm run dev
```

On first successful sign-in, the app calls `POST /api/users/sync` so your Clerk user exists in Postgres before you create posts.

## 5. Troubleshooting

| Symptom | Fix |
|---------|-----|
| Posts fail to load | Ensure API is on port 9000 and `DATABASE_URL` is valid |
| Create post → “User not found” | Sign out/in so user sync runs; check `CLERK_SECRET_KEY` |
| 401 on write | Clerk session JWT missing; confirm `VITE_CLERK_PUBLISHABLE_KEY` |
| Images 404 | Files live under `src/server/uploads` and are served at `/uploads/...` |

## Clerk dashboard tips

In Clerk, add allowed redirect URLs for local dev:

- `http://localhost:5173/*`
