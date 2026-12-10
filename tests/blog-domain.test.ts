import { describe, expect, it } from 'vitest';
import {
  buildRssXml,
  countWords,
  estimateReadingTime,
  exportPostAsMarkdown,
  extractExcerpt,
  extractHeadings,
  isPublishedStatus,
  normalizePostStatus,
  normalizeTags,
  parseMarkdownImport,
  slugify,
} from '../src/shared/blog';

describe('blog domain helpers', () => {
  it('normalizes legacy and canonical post statuses', () => {
    expect(normalizePostStatus('active')).toBe('published');
    expect(normalizePostStatus('published')).toBe('published');
    expect(normalizePostStatus('inactive')).toBe('draft');
    expect(normalizePostStatus('draft')).toBe('draft');
    expect(normalizePostStatus(undefined)).toBe('published');
    expect(isPublishedStatus('active')).toBe(true);
    expect(isPublishedStatus('published')).toBe(true);
    expect(isPublishedStatus('draft')).toBe(false);
    expect(isPublishedStatus('inactive')).toBe(false);
  });

  it('builds URL-safe slugs with diacritic stripping and length caps', () => {
    expect(slugify('  Café & Modern Blogging 2026!! ')).toBe('cafe-modern-blogging-2026');
    expect(slugify('---hello___world---')).toBe('hello-world');
    expect(slugify('a'.repeat(120)).length).toBe(96);
  });

  it('counts words and computes reading time for both Markdown and legacy HTML', () => {
    const markdown = '# Heading\n\n' + 'word '.repeat(410);
    expect(countWords(markdown)).toBe(411);
    expect(estimateReadingTime(markdown)).toBe(3);

    const html = '<p>Hello <strong>world</strong> from HTML.</p><script>alert(1)</script>';
    expect(countWords(html)).toBe(4);
    expect(estimateReadingTime(html)).toBe(1);
  });

  it('extracts concise excerpts from body prose without heading noise', () => {
    const excerpt = extractExcerpt('## Intro\n\nThis is **clean** [linked text](https://example.com) for readers today.', 38);
    expect(excerpt).toBe('This is clean linked text for readers...');
  });

  it('deduplicates, strips hashtags, and caps tags at 5', () => {
    expect(normalizeTags(['#Design', 'design', ' Engineering ', 'AI', 'Writing', 'Tools', 'Extra'])).toEqual([
      'Design',
      'Engineering',
      'AI',
      'Writing',
      'Tools',
    ]);
    expect(normalizeTags('indie, #web, Indie')).toEqual(['indie', 'web']);
  });

  it('extracts table of contents headings from Markdown and HTML while skipping code fences', () => {
    const md = [
      '## Setup',
      '```md',
      '## Not a heading',
      '```',
      '### Step One',
      '## Setup',
    ].join('\n');
    expect(extractHeadings(md)).toEqual([
      { id: 'setup', text: 'Setup', level: 2 },
      { id: 'step-one', text: 'Step One', level: 3 },
      { id: 'setup-2', text: 'Setup', level: 2 },
    ]);

    const html = '<h2>Overview</h2><p>Body</p><h3>Details &amp; Notes</h3>';
    expect(extractHeadings(html)).toEqual([
      { id: 'overview', text: 'Overview', level: 2 },
      { id: 'details-notes', text: 'Details & Notes', level: 3 },
    ]);

    expect(extractHeadings('### Details & Notes')).toEqual([
      { id: 'details-notes', text: 'Details & Notes', level: 3 },
    ]);
  });

  it('round-trips Markdown frontmatter export and import', () => {
    const exported = exportPostAsMarkdown({
      title: 'Writing Faster in 2026',
      slug: 'writing-faster-2026',
      excerpt: 'A short guide to calmer publishing.',
      tags: ['Writing', 'Workflow'],
      status: 'published',
      createdAt: '2026-12-10T10:00:00.000Z',
      content: '## Start small\n\nShip one essay a week.',
    });

    const imported = parseMarkdownImport(exported);
    expect(imported.title).toBe('Writing Faster in 2026');
    expect(imported.excerpt).toBe('A short guide to calmer publishing.');
    expect(imported.tags).toEqual(['Writing', 'Workflow']);
    expect(imported.content).toBe('## Start small\n\nShip one essay a week.');
  });

  it('parses H1 heading as title when frontmatter is absent', () => {
    const imported = parseMarkdownImport('# Calm Tools\n\nParagraph text.');
    expect(imported.title).toBe('Calm Tools');
    expect(imported.content).toBe('Paragraph text.');
  });

  it('generates XML-escaped RSS 2.0 feeds', () => {
    const xml = buildRssXml({
      title: 'BloomBlog & Friends',
      siteUrl: 'https://bloomblog.example/',
      description: 'Independent writing',
      posts: [
        {
          title: 'A <Guide> & Notes',
          slug: 'guide-notes',
          excerpt: 'Use "quotes" safely.',
          authorName: 'Ada',
          publishedAt: '2026-12-10T10:00:00.000Z',
          tags: ['Craft & Code'],
        },
      ],
    });
    expect(xml).toContain('<rss version="2.0">');
    expect(xml).toContain('<title>BloomBlog &amp; Friends</title>');
    expect(xml).toContain('<title>A &lt;Guide&gt; &amp; Notes</title>');
    expect(xml).toContain('<link>https://bloomblog.example/post/guide-notes</link>');
    expect(xml).toContain('<category>Craft &amp; Code</category>');
  });
});
