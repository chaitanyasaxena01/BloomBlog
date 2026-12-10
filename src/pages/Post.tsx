import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import parse from 'html-react-parser';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Edit3,
  Eye,
  Link2,
  ListTree,
  Trash2,
} from 'lucide-react';
import apiService from '../lib/api';
import { Container, PostCard } from '../components';
import { useSession } from '../lib/sessionContext';
import { getErrorMessage, type PostDTO } from '../types';
import { renderSafeHtml } from '../lib/markdown';
import {
  exportPostAsMarkdown,
  extractHeadings,
  isPublishedStatus,
} from '../shared/blog';

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Post() {
  const [post, setPost] = useState<PostDTO | null>(null);
  const [related, setRelated] = useState<PostDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeHeading, setActiveHeading] = useState('');

  const articleRef = useRef<HTMLDivElement>(null);
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useSession();

  const isAuthor = post && user ? post.userId === user.id : false;

  useEffect(() => {
    if (!slug) {
      navigate('/');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    setConfirmDelete(false);

    apiService
      .getPost(slug)
      .then((data) => {
        if (cancelled) return;
        setPost(data);
        document.title = `${data.title} — BloomBlog`;
        if (isPublishedStatus(data.status)) {
          void apiService
            .recordView(data.slug)
            .then(({ views }) => {
              if (!cancelled) {
                setPost((prev) => (prev ? { ...prev, views } : prev));
              }
            })
            .catch(() => undefined);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Article not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    apiService
      .getPosts({ status: 'published', limit: 4 })
      .then((items) => {
        if (!cancelled) {
          setRelated(items.filter((item) => item.slug !== slug).slice(0, 3));
        }
      })
      .catch(() => {
        if (!cancelled) setRelated([]);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, navigate]);

  const headings = useMemo(
    () => (post ? extractHeadings(post.content) : []),
    [post]
  );

  const safeHtml = useMemo(
    () => (post ? renderSafeHtml(post.content) : ''),
    [post]
  );

  useEffect(() => {
    const updateScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0);

      if (headings.length === 0) return;
      let current = headings[0].id;
      for (const h of headings) {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top <= 130) {
          current = h.id;
        }
      }
      setActiveHeading(current);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, [headings]);

  useEffect(() => {
    const container = articleRef.current;
    if (!container) return;

    const pres = Array.from(container.querySelectorAll('pre'));
    const cleanups: Array<() => void> = [];

    for (const pre of pres) {
      if (pre.querySelector('[data-copy-code]')) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-copy-code', 'true');
      btn.textContent = 'Copy';
      btn.className =
        'absolute right-3 top-3 rounded-md border border-secondary-700 bg-secondary-800/90 px-2 py-1 font-sans text-[11px] font-medium text-secondary-200 hover:bg-secondary-700 transition-colors';

      const onClick = () => {
        const codeText = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
        void navigator.clipboard?.writeText(codeText.trim());
        btn.textContent = 'Copied';
        window.setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1500);
      };

      btn.addEventListener('click', onClick);
      pre.appendChild(btn);
      cleanups.push(() => {
        btn.removeEventListener('click', onClick);
        btn.remove();
      });
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [safeHtml]);

  const handleCopyLink = () => {
    void navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleExport = () => {
    if (!post) return;
    const md = exportPostAsMarkdown(post);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${post.slug}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const deletePost = async () => {
    if (!post) return;
    setDeleting(true);
    setError('');
    try {
      await apiService.deletePost(post.slug);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to delete post'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-secondary-200 dark:border-secondary-700 border-t-primary-600 mx-auto" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-20 text-center">
        <Container>
          <p className="font-serif text-2xl text-secondary-800 dark:text-secondary-100 mb-3">
            {error || 'Article not found'}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to all stories
          </Link>
        </Container>
      </div>
    );
  }

  const imageSrc =
    post.featuredImageUrl || apiService.getFilePreview(post.featuredImage);
  const authorName = post.author?.name || 'BloomBlog Author';
  const published = isPublishedStatus(post.status);

  return (
    <>
      <div
        className="fixed left-0 top-0 z-50 h-0.5 bg-primary-600 transition-[width] duration-75"
        style={{ width: `${progress}%` }}
        aria-hidden="true"
      />

      <article className="py-8 sm:py-12">
        <Container>
          <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-500 dark:text-secondary-400 hover:text-secondary-900 dark:hover:text-secondary-100 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Explore
              </Link>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 px-3 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-primary-600" />
                      Link copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Share link
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 px-3 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  .md
                </button>

                {isAuthor && (
                  <>
                    <Link
                      to={`/edit-post/${post.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-secondary-900 dark:bg-secondary-100 px-3 py-1.5 text-xs font-medium text-white dark:text-secondary-900 hover:opacity-90 transition-opacity"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Link>

                    {confirmDelete ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-2.5 py-1 text-xs">
                        <span className="font-medium text-red-700 dark:text-red-300">
                          Delete?
                        </span>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => {
                            void deletePost();
                          }}
                          className="rounded bg-red-600 px-2 py-0.5 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {deleting ? '...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-1.5 text-secondary-600 dark:text-secondary-300 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {error && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <header className="max-w-3xl mb-8">
              <div className="flex flex-wrap items-center gap-2 mb-4">
                {!published && (
                  <span className="rounded-full bg-amber-100 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-800 px-3 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Private Draft
                  </span>
                )}
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-primary-50 dark:bg-primary-950/70 px-3 py-0.5 text-xs font-medium text-primary-700 dark:text-primary-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight text-secondary-900 dark:text-secondary-50">
                {post.title}
              </h1>

              {post.excerpt && (
                <p className="mt-4 text-lg sm:text-xl leading-relaxed text-secondary-600 dark:text-secondary-400">
                  {post.excerpt}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-4 border-y border-secondary-200/80 dark:border-secondary-800 py-4 text-sm text-secondary-500 dark:text-secondary-400">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900/70 font-semibold text-primary-700 dark:text-primary-300">
                    {authorName.charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <p className="font-medium text-secondary-900 dark:text-secondary-100">
                      {authorName}
                    </p>
                    <p className="text-xs">
                      {formatDate(post.publishedAt || post.createdAt)}
                    </p>
                  </div>
                </div>
                <span className="h-4 w-px bg-secondary-200 dark:bg-secondary-800" />
                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                  <Clock className="h-3.5 w-3.5" />
                  {post.readingTime || 1} min read
                </span>
                {published && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <Eye className="h-3.5 w-3.5" />
                    {post.views} {post.views === 1 ? 'read' : 'reads'}
                  </span>
                )}
              </div>
            </header>

            {imageSrc && (
              <figure className="mb-10 overflow-hidden rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-secondary-100 dark:bg-secondary-900">
                <img
                  src={imageSrc}
                  alt={post.title}
                  className="max-h-[520px] w-full object-cover"
                />
              </figure>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div
                ref={articleRef}
                className={
                  headings.length >= 2
                    ? 'lg:col-span-8'
                    : 'lg:col-span-10 max-w-3xl'
                }
              >
                <div className="editorial-prose prose prose-lg prose-stone dark:prose-invert max-w-none font-serif leading-[1.8] prose-headings:font-serif prose-headings:tracking-tight prose-p:text-secondary-800 dark:prose-p:text-secondary-200">
                  {parse(safeHtml)}
                </div>
              </div>

              {headings.length >= 2 && (
                <aside className="hidden lg:block lg:col-span-4">
                  <div className="sticky top-24 rounded-2xl border border-secondary-200/80 dark:border-secondary-800 bg-white/80 dark:bg-secondary-900/70 p-5">
                    <h2 className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-500 dark:text-secondary-400">
                      <ListTree className="h-3.5 w-3.5" />
                      On this page
                    </h2>
                    <nav aria-label="Table of contents">
                      <ul className="space-y-2 text-sm">
                        {headings.map((h) => (
                          <li key={h.id} className={h.level === 3 ? 'pl-3' : ''}>
                            <a
                              href={`#${h.id}`}
                              className={`block leading-snug transition-colors ${
                                activeHeading === h.id
                                  ? 'font-semibold text-primary-700 dark:text-primary-400'
                                  : 'text-secondary-600 dark:text-secondary-400 hover:text-secondary-900 dark:hover:text-secondary-100'
                              }`}
                            >
                              {h.text}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </nav>
                  </div>
                </aside>
              )}
            </div>

            {related.length > 0 && (
              <section className="mt-16 border-t border-secondary-200 dark:border-secondary-800 pt-10">
                <div className="mb-6 flex items-center justify-between">
                  <h2 className="font-serif text-2xl font-semibold text-secondary-900 dark:text-secondary-50">
                    Continue reading
                  </h2>
                  <Link
                    to="/"
                    className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline"
                  >
                    View all stories
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {related.map((item) => (
                    <PostCard key={item.id} post={item} />
                  ))}
                </div>
              </section>
            )}
          </div>
        </Container>
      </article>
    </>
  );
}
