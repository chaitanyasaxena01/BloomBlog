import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app';
import { MemoryPostRepository } from '../src/server/repository';

function fakeJwt(sub: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub })).toString('base64url');
  return `${header}.${payload}.sig`;
}

describe('BloomBlog Express API', () => {
  let repo: MemoryPostRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repo = new MemoryPostRepository();
    repo.seedDemoData();
    app = createApp({
      repository: repo,
      uploadsDir: path.join(os.tmpdir(), 'bloomblog-test-uploads'),
      clientOrigins: ['http://localhost:5173'],
      siteUrl: 'https://bloomblog.test',
      demoMode: true,
    });
  });

  it('returns health status and published posts only for anonymous callers', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const res = await request(app).get('/api/posts?status=all');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(3);
    expect(res.body.every((p: { status: string }) => p.status === 'published')).toBe(true);
  });

  it('protects unpublished drafts from anonymous and other signed-in users', async () => {
    const anonDraft = await request(app).get(
      '/api/posts/notes-on-building-a-weekly-newsletter-cadence'
    );
    expect(anonDraft.status).toBe(404);

    const otherUserDraft = await request(app)
      .get('/api/posts/notes-on-building-a-weekly-newsletter-cadence')
      .set('Authorization', `Bearer ${fakeJwt('guest-author')}`);
    expect(otherUserDraft.status).toBe(404);

    const ownerDraft = await request(app)
      .get('/api/posts/notes-on-building-a-weekly-newsletter-cadence')
      .set('Authorization', 'Bearer demo-token');
    expect(ownerDraft.status).toBe(200);
    expect(ownerDraft.body.status).toBe('draft');

    const ownerList = await request(app)
      .get('/api/posts?status=all&authorId=demo-author')
      .set('Authorization', 'Bearer demo-token');
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.some((p: { status: string }) => p.status === 'draft')).toBe(true);
  });

  it('supports search query, tag filtering, and aggregated tag counts', async () => {
    const searchRes = await request(app).get('/api/posts?q=wysiwyg');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.length).toBe(1);
    expect(searchRes.body[0].slug).toBe('designing-a-distraction-free-markdown-studio');

    const tagRes = await request(app).get('/api/posts?tag=Engineering');
    expect(tagRes.status).toBe(200);
    expect(tagRes.body.length).toBe(1);
    expect(tagRes.body[0].slug).toBe('practical-checklist-for-technical-tutorials');

    const tagsRes = await request(app).get('/api/tags');
    expect(tagsRes.status).toBe(200);
    expect(tagsRes.body[0]).toEqual({ tag: 'Writing', count: 2 });
  });

  it('creates, updates, increments views, and deletes posts with author ownership checks', async () => {
    const createRes = await request(app)
      .post('/api/posts')
      .set('Authorization', 'Bearer demo-token')
      .send({
        title: 'Shipping Clean Essays Fast',
        content: '## Why speed helps\n\nWrite one clear idea and ship it today.',
        tags: ['#Writing', 'Productivity', 'writing'],
        status: 'draft',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.slug).toBe('shipping-clean-essays-fast');
    expect(createRes.body.status).toBe('draft');
    expect(createRes.body.tags).toEqual(['Writing', 'Productivity']);
    expect(createRes.body.readingTime).toBe(1);
    expect(createRes.body.excerpt).toContain('Write one clear idea');

    const forbiddenEdit = await request(app)
      .put('/api/posts/shipping-clean-essays-fast')
      .set('Authorization', `Bearer ${fakeJwt('guest-author')}`)
      .send({ title: 'Hijacked' });
    expect(forbiddenEdit.status).toBe(403);

    const publishRes = await request(app)
      .put('/api/posts/shipping-clean-essays-fast')
      .set('Authorization', 'Bearer demo-token')
      .send({ status: 'published' });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.status).toBe('published');
    expect(publishRes.body.publishedAt).toBeTruthy();

    const viewRes = await request(app).post(
      '/api/posts/shipping-clean-essays-fast/view'
    );
    expect(viewRes.status).toBe(200);
    expect(viewRes.body.views).toBe(1);

    const delRes = await request(app)
      .delete('/api/posts/shipping-clean-essays-fast')
      .set('Authorization', 'Bearer demo-token');
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);
  });

  it('rejects duplicate slugs with 409 and serves a valid RSS feed', async () => {
    const dup = await request(app)
      .post('/api/posts')
      .set('Authorization', 'Bearer demo-token')
      .send({
        title: 'Duplicate',
        slug: 'why-independent-writing-feels-alive-again',
        content: 'Body text.',
      });
    expect(dup.status).toBe(409);

    const rss = await request(app).get('/api/feed.xml');
    expect(rss.status).toBe(200);
    expect(rss.headers['content-type']).toContain('application/rss+xml');
    expect(rss.text).toContain('<rss version="2.0">');
    expect(rss.text).toContain('Why Independent Writing Feels Alive Again');
    expect(rss.text).not.toContain('Notes on Building a Weekly Newsletter Cadence');
  });

  it('fails closed on authenticated writes when CLERK_SECRET_KEY is unset outside demo mode', async () => {
    const prodApp = createApp({
      repository: repo,
      uploadsDir: path.join(os.tmpdir(), 'bloomblog-test-uploads'),
      clientOrigins: ['http://localhost:5173'],
      clerkSecretKey: '',
      demoMode: false,
    });

    const res = await request(prodApp)
      .post('/api/posts')
      .set('Authorization', `Bearer ${fakeJwt('demo-author')}`)
      .send({ title: 'Forged', content: 'Should fail' });

    expect(res.status).toBe(401);
  });

  it('rejects SVG uploads, accepts PNG uploads, and cleans up local files safely on delete', async () => {
    const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bloomblog-upload-'));
    const uploadApp = createApp({
      repository: repo,
      uploadsDir,
      clientOrigins: ['http://localhost:5173'],
      demoMode: true,
    });

    const svgRes = await request(uploadApp)
      .post('/api/upload')
      .set('Authorization', 'Bearer demo-token')
      .attach('image', Buffer.from('<svg onload=alert(1)></svg>'), {
        filename: 'evil.svg',
        contentType: 'image/svg+xml',
      });
    expect(svgRes.status).toBe(400);

    const pngRes = await request(uploadApp)
      .post('/api/upload')
      .set('Authorization', 'Bearer demo-token')
      .attach('image', Buffer.from([137, 80, 78, 71]), {
        filename: 'cover.png',
        contentType: 'image/png',
      });
    expect(pngRes.status).toBe(201);
    expect(typeof pngRes.body.id).toBe('string');

    const uploadedPath = path.join(uploadsDir, pngRes.body.id);
    expect(fs.existsSync(uploadedPath)).toBe(true);

    const created = await request(uploadApp)
      .post('/api/posts')
      .set('Authorization', 'Bearer demo-token')
      .send({
        title: 'Uploaded Cover Test',
        content: 'Body content.',
        featuredImage: pngRes.body.id,
      });
    expect(created.status).toBe(201);

    const deleted = await request(uploadApp)
      .delete(`/api/posts/${created.body.slug}`)
      .set('Authorization', 'Bearer demo-token');
    expect(deleted.status).toBe(200);

    await new Promise((r) => setTimeout(r, 30));
    expect(fs.existsSync(uploadedPath)).toBe(false);
    fs.rmSync(uploadsDir, { recursive: true, force: true });
  });
});
