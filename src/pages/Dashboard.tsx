import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Globe,
  Link2,
  PenSquare,
  Search,
  Trash2,
} from 'lucide-react';
import Container from '../components/container/Container';
import apiService from '../lib/api';
import {
  clearLocalDraft,
  draftKeyFor,
  loadNewUnsavedDraft,
  type LocalDraft,
} from '../lib/drafts';
import { useSession } from '../lib/sessionContext';
import {
  countWords,
  exportPostAsMarkdown,
  isPublishedStatus,
  slugify,
} from '../shared/blog';
import { getErrorMessage, type PostDTO } from '../types';

type FilterTab = 'all' | 'published' | 'draft';

function Dashboard() {
  const { user } = useSession();
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(
    null
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [localDraft, setLocalDraft] = useState<LocalDraft | null>(() =>
    loadNewUnsavedDraft()
  );

  useEffect(() => {
    document.title = 'Creator Studio — BloomBlog';
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiService
      .getPosts({ status: 'all', authorId: user.id })
      .then((data) => {
        if (!cancelled) setPosts(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err, 'Failed to load your posts'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const publishedCount = useMemo(
    () => posts.filter((p) => isPublishedStatus(p.status)).length,
    [posts]
  );
  const draftCount = posts.length - publishedCount;
  const totalViews = useMemo(
    () => posts.reduce((sum, p) => sum + (p.views || 0), 0),
    [posts]
  );
  const totalWords = useMemo(
    () => posts.reduce((sum, p) => sum + countWords(p.content), 0),
    [posts]
  );

  const visiblePosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const published = isPublishedStatus(p.status);
      if (tab === 'published' && !published) return false;
      if (tab === 'draft' && published) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, tab, search]);

  const handleToggleStatus = async (post: PostDTO) => {
    const nextStatus = isPublishedStatus(post.status) ? 'draft' : 'published';
    setBusySlug(post.slug);
    setError('');
    try {
      const updated = await apiService.updatePost(post.slug, {
        status: nextStatus,
      });
      setPosts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to update status'));
    } finally {
      setBusySlug(null);
    }
  };

  const handleDuplicate = async (post: PostDTO) => {
    setBusySlug(post.slug);
    setError('');
    try {
      const suffix = Date.now().toString().slice(-4);
      const created = await apiService.createPost({
        title: `${post.title} (Copy)`,
        slug: slugify(`${post.slug}-copy-${suffix}`),
        excerpt: post.excerpt,
        content: post.content,
        featuredImage: post.featuredImage,
        tags: post.tags,
        status: 'draft',
      });
      setPosts((prev) => [created, ...prev]);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to duplicate post'));
    } finally {
      setBusySlug(null);
    }
  };

  const handleDelete = async (slug: string) => {
    setBusySlug(slug);
    setError('');
    try {
      await apiService.deletePost(slug);
      setPosts((prev) => prev.filter((item) => item.slug !== slug));
      setConfirmDeleteSlug(null);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to delete post'));
    } finally {
      setBusySlug(null);
    }
  };

  const handleCopyUrl = (slug: string) => {
    const url = `${window.location.origin}/post/${slug}`;
    void navigator.clipboard?.writeText(url);
    setCopiedSlug(slug);
    window.setTimeout(() => setCopiedSlug(null), 1600);
  };

  const handleExport = (post: PostDTO) => {
    const md = exportPostAsMarkdown(post);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${post.slug}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="py-8 sm:py-12">
      <Container>
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 dark:text-primary-400">
                Creator Studio
              </p>
              <h1 className="font-serif text-3xl font-semibold text-secondary-900 dark:text-secondary-50 mt-1">
                {user?.name || 'Author'}&apos;s Desk
              </h1>
              <p className="text-sm text-secondary-500 dark:text-secondary-400 mt-0.5">
                {user?.email || 'Manage drafts, published essays, and portable exports.'}
              </p>
            </div>

            <Link
              to="/add-post"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 transition-colors"
            >
              <PenSquare className="h-4 w-4" />
              New Story
            </Link>
          </div>

          {localDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-200 dark:border-primary-800 bg-primary-50/70 dark:bg-primary-950/40 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-primary-900 dark:text-primary-200">
                  Unsaved local draft: &ldquo;{localDraft.title || 'Untitled story'}&rdquo;
                </p>
                <p className="text-xs text-primary-700 dark:text-primary-300 mt-0.5">
                  {countWords(localDraft.content)} words &middot; saved{' '}
                  {new Date(localDraft.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/add-post"
                  className="rounded-lg bg-primary-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-700 transition-colors"
                >
                  Resume draft
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    clearLocalDraft(draftKeyFor());
                    setLocalDraft(null);
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-primary-800 dark:text-primary-300 hover:underline"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm">
              <p className="text-xs font-medium text-secondary-500 dark:text-secondary-400">
                Published
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-secondary-900 dark:text-secondary-50">
                {loading ? '...' : publishedCount}
              </p>
            </div>
            <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm">
              <p className="text-xs font-medium text-secondary-500 dark:text-secondary-400">
                Drafts
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-amber-600 dark:text-amber-400">
                {loading ? '...' : draftCount}
              </p>
            </div>
            <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm">
              <p className="text-xs font-medium text-secondary-500 dark:text-secondary-400">
                Total Reads
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-primary-700 dark:text-primary-400">
                {loading ? '...' : totalViews.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm">
              <p className="text-xs font-medium text-secondary-500 dark:text-secondary-400">
                Words Written
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-secondary-900 dark:text-secondary-50">
                {loading ? '...' : totalWords.toLocaleString()}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 shadow-sm overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-secondary-200 dark:border-secondary-800 px-5 py-4">
              <div className="inline-flex rounded-lg border border-secondary-200 dark:border-secondary-800 bg-secondary-50 dark:bg-secondary-950 p-0.5 text-xs font-medium">
                {(
                  [
                    ['all', `All (${posts.length})`],
                    ['published', `Published (${publishedCount})`],
                    ['draft', `Drafts (${draftCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`rounded-md px-3 py-1.5 transition-colors ${
                      tab === key
                        ? 'bg-white dark:bg-secondary-800 text-secondary-900 dark:text-secondary-50 shadow-sm'
                        : 'text-secondary-600 dark:text-secondary-400 hover:text-secondary-900 dark:hover:text-secondary-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-secondary-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter your stories..."
                  className="w-full rounded-lg border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-950 py-1.5 pl-8 pr-3 text-xs text-secondary-900 dark:text-secondary-100 outline-none focus:border-primary-500"
                />
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-secondary-500">
                Loading your stories...
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="p-12 text-center">
                <FileText className="mx-auto h-8 w-8 text-secondary-300 dark:text-secondary-700 mb-3" />
                <p className="font-serif text-lg text-secondary-800 dark:text-secondary-100">
                  {posts.length === 0
                    ? 'No stories yet'
                    : 'No stories match this filter'}
                </p>
                <p className="mt-1 text-xs text-secondary-500">
                  {posts.length === 0
                    ? 'Start a draft in the writing studio and publish when ready.'
                    : 'Try switching tabs or clearing your filter.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-secondary-100 dark:divide-secondary-800">
                {visiblePosts.map((post) => {
                  const published = isPublishedStatus(post.status);
                  const isBusy = busySlug === post.slug;
                  return (
                    <li
                      key={post.id}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 hover:bg-secondary-50/70 dark:hover:bg-secondary-800/30 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/post/${post.slug}`}
                            className="font-serif text-lg font-semibold text-secondary-900 dark:text-secondary-50 hover:text-primary-700 dark:hover:text-primary-400 transition-colors truncate"
                          >
                            {post.title}
                          </Link>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              published
                                ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/70 dark:text-primary-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                            }`}
                          >
                            {published ? 'Published' : 'Draft'}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-secondary-500 dark:text-secondary-400">
                          <span>{countWords(post.content)} words</span>
                          <span>{post.readingTime || 1} min read</span>
                          {published && (
                            <span className="inline-flex items-center gap-1">
                              <Eye className="h-3 w-3" />
                              {post.views}
                            </span>
                          )}
                          <span>
                            Updated{' '}
                            {new Date(post.updatedAt).toLocaleDateString()}
                          </span>
                          {post.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded bg-secondary-100 dark:bg-secondary-800 px-1.5 py-0.5 text-[11px]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void handleToggleStatus(post);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-secondary-200 dark:border-secondary-700 px-2.5 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:border-primary-400 hover:text-primary-700 dark:hover:text-primary-300 disabled:opacity-50 transition-colors"
                          title={published ? 'Move back to drafts' : 'Publish live'}
                        >
                          <Globe className="h-3.5 w-3.5" />
                          {published ? 'Unpublish' : 'Publish'}
                        </button>

                        <Link
                          to={`/edit-post/${post.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-secondary-200 dark:border-secondary-700 px-2.5 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void handleDuplicate(post);
                          }}
                          title="Duplicate as draft"
                          aria-label={`Duplicate ${post.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-secondary-200 dark:border-secondary-700 text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 disabled:opacity-50 transition-colors"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyUrl(post.slug)}
                          title="Copy article link"
                          aria-label={`Copy link for ${post.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-secondary-200 dark:border-secondary-700 text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                        >
                          {copiedSlug === post.slug ? (
                            <Check className="h-3.5 w-3.5 text-primary-600" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleExport(post)}
                          title="Export Markdown (.md)"
                          aria-label={`Export ${post.title} as Markdown`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-secondary-200 dark:border-secondary-700 text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>

                        {confirmDeleteSlug === post.slug ? (
                          <div className="inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-2 py-1 text-xs">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                void handleDelete(post.slug);
                              }}
                              className="rounded bg-red-600 px-2 py-0.5 font-semibold text-white hover:bg-red-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlug(null)}
                              className="px-1 text-secondary-600 dark:text-secondary-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlug(post.slug)}
                            title="Delete post"
                            aria-label={`Delete ${post.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-secondary-200 dark:border-secondary-700 text-secondary-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}

export default Dashboard;
