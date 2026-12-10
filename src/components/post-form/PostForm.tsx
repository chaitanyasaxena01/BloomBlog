import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Download,
  FileText,
  Globe,
  ImagePlus,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import MarkdownStudio from '../MarkdownStudio';
import apiService from '../../lib/api';
import {
  clearLocalDraft,
  draftKeyFor,
  loadLocalDraft,
  saveLocalDraft,
} from '../../lib/drafts';
import { WRITING_TEMPLATES } from '../../lib/templates';
import {
  exportPostAsMarkdown,
  extractExcerpt,
  extractHeadings,
  normalizePostStatus,
  normalizeTags,
  parseMarkdownImport,
  slugify,
  type CanonicalPostStatus,
} from '../../shared/blog';
import { useSession } from '../../lib/sessionContext';
import { getErrorMessage, type PostDTO } from '../../types';

export interface PostFormProps {
  post?: PostDTO;
}

const SUGGESTED_TAGS = ['Writing', 'Engineering', 'Design', 'Product', 'Indie Web'];

export default function PostForm({ post }: PostFormProps) {
  const navigate = useNavigate();
  const { user } = useSession();
  const draftKey = draftKeyFor(post?.slug);

  const initialDraft = useMemo(() => {
    const saved = loadLocalDraft(draftKey);
    if (!saved) return null;
    if (!post) return saved;
    const savedTime = new Date(saved.updatedAt).getTime();
    const postTime = new Date(post.updatedAt).getTime();
    return Number.isFinite(savedTime) && savedTime > postTime ? saved : null;
  }, [post, draftKey]);

  const [title, setTitle] = useState(initialDraft?.title ?? post?.title ?? '');
  const [slug, setSlug] = useState(initialDraft?.slug ?? post?.slug ?? '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(post || initialDraft?.slug)
  );
  const [excerpt, setExcerpt] = useState(
    initialDraft?.excerpt ?? post?.excerpt ?? ''
  );
  const [content, setContent] = useState(
    initialDraft?.content ?? post?.content ?? ''
  );
  const [tags, setTags] = useState<string[]>(
    initialDraft?.tags ?? post?.tags ?? []
  );
  const [tagInput, setTagInput] = useState('');
  const [featuredImage, setFeaturedImage] = useState<string | null>(
    initialDraft?.featuredImage ?? post?.featuredImage ?? null
  );
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [zenMode, setZenMode] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [submittingStatus, setSubmittingStatus] =
    useState<CanonicalPostStatus | null>(null);
  const [error, setError] = useState('');
  const [autosaveTime, setAutosaveTime] = useState<string | null>(
    initialDraft?.updatedAt ?? null
  );
  const [restoredBanner, setRestoredBanner] = useState(Boolean(initialDraft));

  const coverInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = post
      ? `Editing: ${title || post.title} — BloomBlog`
      : `${title || 'New Story'} — BloomBlog Studio`;
  }, [post, title]);

  useEffect(() => {
    if (!slugManuallyEdited && !post) {
      setSlug(slugify(title));
    }
  }, [title, slugManuallyEdited, post]);

  useEffect(() => {
    if (!title.trim() && !content.trim() && !excerpt.trim()) return;
    const timer = window.setTimeout(() => {
      const updatedAt = new Date().toISOString();
      const saved = saveLocalDraft(draftKey, {
        title,
        slug,
        excerpt,
        content,
        tags,
        featuredImage,
        status: post ? normalizePostStatus(post.status) : 'draft',
        updatedAt,
      });
      if (saved) setAutosaveTime(updatedAt);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [draftKey, title, slug, excerpt, content, tags, featuredImage, post]);

  const headings = useMemo(() => extractHeadings(content), [content]);
  const previewExcerpt = useMemo(
    () => excerpt.trim() || extractExcerpt(content, 150) || 'Your article summary appears in search results and reader cards.',
    [excerpt, content]
  );

  const coverPreviewUrl = useMemo(() => {
    if (!featuredImage) return '';
    return apiService.getFilePreview(featuredImage);
  }, [featuredImage]);

  const addTag = (raw: string) => {
    const next = normalizeTags([...tags, raw]);
    setTags(next);
    setTagInput('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagInput.trim()) addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const handleCoverUpload = async (file: File) => {
    setError('');
    setUploadingCover(true);
    try {
      const uploaded = await apiService.uploadFile(file);
      setFeaturedImage(uploaded.id);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to upload cover image'));
    } finally {
      setUploadingCover(false);
    }
  };

  const handleInlineImageUpload = useCallback(async (file: File) => {
    const uploaded = await apiService.uploadFile(file);
    return uploaded.url;
  }, []);

  const handleImportMarkdown = async (file: File) => {
    const raw = await file.text();
    const parsed = parseMarkdownImport(raw);
    if (parsed.title) setTitle(parsed.title);
    if (parsed.excerpt) setExcerpt(parsed.excerpt);
    if (parsed.tags && parsed.tags.length > 0) setTags(parsed.tags);
    setContent(parsed.content);
  };

  const handleExportMarkdown = () => {
    const md = exportPostAsMarkdown({
      title: title || 'Untitled Post',
      slug: slug || slugify(title) || 'untitled',
      excerpt: excerpt.trim() || extractExcerpt(content),
      tags,
      status: post ? post.status : 'draft',
      createdAt: post?.createdAt ?? new Date().toISOString(),
      content,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || slugify(title) || 'bloomblog-post'}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const savePost = useCallback(
    async (targetStatus: CanonicalPostStatus) => {
      setError('');
      if (!user?.id) {
        setError('Sign in before saving or publishing.');
        return;
      }
      if (!title.trim()) {
        setError('Add a title before saving.');
        return;
      }
      if (!content.trim()) {
        setError('Write some content before saving.');
        return;
      }

      const resolvedSlug = slugify(slug || title);
      if (!resolvedSlug) {
        setError('Enter a valid URL slug using letters or numbers.');
        return;
      }

      setSubmittingStatus(targetStatus);
      try {
        const payload = {
          title: title.trim(),
          slug: resolvedSlug,
          excerpt: excerpt.trim() || extractExcerpt(content),
          content: content.trim(),
          featuredImage,
          tags,
          status: targetStatus,
        };

        const saved = post
          ? await apiService.updatePost(post.slug, payload)
          : await apiService.createPost(payload);

        clearLocalDraft(draftKey);
        navigate(targetStatus === 'published' ? `/post/${saved.slug}` : '/dashboard');
      } catch (err: unknown) {
        setError(getErrorMessage(err, 'Failed to save post. Please try again.'));
      } finally {
        setSubmittingStatus(null);
      }
    },
    [user?.id, title, content, slug, excerpt, featuredImage, tags, post, draftKey, navigate]
  );

  const discardRestoredDraft = () => {
    clearLocalDraft(draftKey);
    setTitle(post?.title ?? '');
    setSlug(post?.slug ?? '');
    setSlugManuallyEdited(Boolean(post));
    setExcerpt(post?.excerpt ?? '');
    setContent(post?.content ?? '');
    setTags(post?.tags ?? []);
    setFeaturedImage(post?.featuredImage ?? null);
    setAutosaveTime(null);
    setRestoredBanner(false);
  };

  const formattedSaveTime = autosaveTime
    ? new Date(autosaveTime).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className={zenMode ? 'mx-auto max-w-4xl' : ''}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Studio
          </Link>
          <span className="h-4 w-px bg-secondary-200 dark:bg-secondary-800" />
          <span className="inline-flex items-center gap-1.5 text-xs text-secondary-500 dark:text-secondary-400">
            {formattedSaveTime ? (
              <>
                <Check className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
                Draft saved locally &middot; {formattedSaveTime}
              </>
            ) : post ? (
              `Editing ${normalizePostStatus(post.status)} post`
            ) : (
              'New draft'
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-secondary-200 dark:border-secondary-800 px-3 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
            title="Import Markdown (.md)"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .md
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".md,.markdown,text/markdown,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportMarkdown(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={!title && !content}
            className="inline-flex items-center gap-1.5 rounded-lg border border-secondary-200 dark:border-secondary-800 px-3 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 disabled:opacity-40 transition-colors"
            title="Export Markdown (.md)"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>

          <button
            type="button"
            onClick={() => setZenMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-secondary-200 dark:border-secondary-800 px-3 py-1.5 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
            title={zenMode ? 'Exit Zen Mode' : 'Focus Zen Mode'}
          >
            {zenMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Show Sidebar
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Zen Mode
              </>
            )}
          </button>

          <button
            type="button"
            disabled={submittingStatus !== null}
            onClick={() => {
              void savePost('draft');
            }}
            className="rounded-lg border border-secondary-300 dark:border-secondary-700 bg-white dark:bg-secondary-900 px-3.5 py-1.5 text-sm font-medium text-secondary-800 dark:text-secondary-100 hover:bg-secondary-100 dark:hover:bg-secondary-800 disabled:opacity-60 transition-colors"
          >
            {submittingStatus === 'draft' ? 'Saving...' : 'Save Draft'}
          </button>

          <button
            type="button"
            disabled={submittingStatus !== null}
            onClick={() => {
              void savePost('published');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-60 transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            {submittingStatus === 'published'
              ? 'Publishing...'
              : post
                ? 'Publish Update'
                : 'Publish'}
          </button>
        </div>
      </div>

      {restoredBanner && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary-200 dark:border-primary-800 bg-primary-50/80 dark:bg-primary-950/50 px-4 py-2.5 text-xs text-primary-900 dark:text-primary-200">
          <span>Restored your unsaved local draft automatically.</span>
          <button
            type="button"
            onClick={discardRestoredDraft}
            className="font-semibold underline hover:opacity-80"
          >
            Start fresh
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div
        className={`grid grid-cols-1 gap-6 ${
          zenMode ? '' : 'lg:grid-cols-12'
        }`}
      >
        <div className={zenMode ? 'space-y-4' : 'lg:col-span-8 space-y-4'}>
          {!post && !content.trim() && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-secondary-200/80 dark:border-secondary-800 bg-white dark:bg-secondary-900 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-500 dark:text-secondary-400 mr-1">
                <Sparkles className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
                Start from a template:
              </span>
              {WRITING_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setContent(tpl.content);
                    if (tags.length === 0) setTags(tpl.tags);
                  }}
                  title={tpl.description}
                  className="rounded-lg bg-secondary-100 dark:bg-secondary-800 px-2.5 py-1 text-xs font-medium text-secondary-700 dark:text-secondary-200 hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300 transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 sm:p-6 shadow-sm space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Article title..."
              aria-label="Article title"
              className="w-full bg-transparent font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-secondary-900 dark:text-secondary-50 placeholder:text-secondary-300 dark:placeholder:text-secondary-600 outline-none"
            />
            <input
              type="text"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Optional subtitle or summary (auto-generated if left blank)..."
              aria-label="Subtitle or excerpt"
              className="w-full bg-transparent text-base text-secondary-600 dark:text-secondary-300 placeholder:text-secondary-400 dark:placeholder:text-secondary-500 outline-none"
            />
          </div>

          <MarkdownStudio
            value={content}
            onChange={setContent}
            onUploadImage={handleInlineImageUpload}
            onSaveShortcut={() => {
              void savePost(post ? normalizePostStatus(post.status) : 'draft');
            }}
          />
        </div>

        {!zenMode && (
          <aside className="lg:col-span-4 space-y-5">
            <section className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-secondary-500 dark:text-secondary-400">
                Cover Image (Optional)
              </h2>

              {coverPreviewUrl ? (
                <div className="relative overflow-hidden rounded-xl border border-secondary-200 dark:border-secondary-800">
                  <img
                    src={coverPreviewUrl}
                    alt={title || 'Cover preview'}
                    className="h-44 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFeaturedImage(null)}
                    aria-label="Remove cover image"
                    className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary-900/80 text-white hover:bg-red-600 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => coverInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-secondary-200 dark:border-secondary-700 py-7 text-center hover:border-primary-400 transition-colors"
                >
                  <ImagePlus className="h-6 w-6 text-secondary-400" />
                  <span className="text-xs font-medium text-secondary-600 dark:text-secondary-300">
                    {uploadingCover ? 'Uploading...' : 'Click to upload cover image'}
                  </span>
                  <span className="text-[11px] text-secondary-400">
                    PNG, JPG, WebP up to 5 MB
                  </span>
                </button>
              )}

              <input
                ref={coverInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleCoverUpload(file);
                  e.target.value = '';
                }}
              />

              <div className="flex gap-2">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste an image URL..."
                  className="flex-1 rounded-lg border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-950 px-3 py-1.5 text-xs text-secondary-900 dark:text-secondary-100 outline-none focus:border-primary-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = imageUrlInput.trim();
                    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
                      setFeaturedImage(trimmed);
                      setImageUrlInput('');
                    }
                  }}
                  className="rounded-lg bg-secondary-900 dark:bg-secondary-100 px-3 py-1.5 text-xs font-medium text-white dark:text-secondary-900 hover:opacity-90"
                >
                  Use URL
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-500 dark:text-secondary-400">
                  <Tag className="h-3.5 w-3.5" />
                  Topics ({tags.length}/5)
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-800 px-2.5 py-0.5 text-xs font-medium text-primary-700 dark:text-primary-300"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        setTags((prev) => prev.filter((item) => item !== tag))
                      }
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              {tags.length < 5 && (
                <>
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    placeholder="Type a topic and press Enter..."
                    className="w-full rounded-lg border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-950 px-3 py-2 text-xs text-secondary-900 dark:text-secondary-100 outline-none focus:border-primary-500"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_TAGS.filter(
                      (s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase())
                    ).map((suggested) => (
                      <button
                        key={suggested}
                        type="button"
                        onClick={() => addTag(suggested)}
                        className="rounded-full border border-secondary-200 dark:border-secondary-700 px-2.5 py-0.5 text-[11px] text-secondary-600 dark:text-secondary-400 hover:border-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
                      >
                        + {suggested}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm space-y-3">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-500 dark:text-secondary-400">
                <Globe className="h-3.5 w-3.5" />
                URL & Search Preview
              </h2>

              <div>
                <label className="block text-xs text-secondary-500 mb-1" htmlFor="post-slug-input">
                  Permalink slug
                </label>
                <div className="flex items-center rounded-lg border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-950 px-2.5 py-1.5 text-xs">
                  <span className="text-secondary-400 select-none">/post/</span>
                  <input
                    id="post-slug-input"
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="your-story-slug"
                    className="w-full bg-transparent font-mono text-secondary-900 dark:text-secondary-100 outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-secondary-200/80 dark:border-secondary-800 bg-secondary-50/70 dark:bg-secondary-950/60 p-3.5 space-y-1">
                <p className="text-[11px] text-secondary-500 truncate">
                  bloomblog.app &rsaquo; post &rsaquo; {slug || 'your-story-slug'}
                </p>
                <p className="text-sm font-semibold text-primary-700 dark:text-primary-400 line-clamp-1">
                  {title || 'Untitled Article'}
                </p>
                <p className="text-xs text-secondary-600 dark:text-secondary-400 line-clamp-2 leading-relaxed">
                  {previewExcerpt}
                </p>
              </div>
            </section>

            {headings.length > 0 && (
              <section className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-5 shadow-sm">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-500 dark:text-secondary-400 mb-3">
                  <FileText className="h-3.5 w-3.5" />
                  Live Outline
                </h2>
                <ul className="space-y-1.5 text-xs text-secondary-600 dark:text-secondary-300">
                  {headings.map((h) => (
                    <li
                      key={h.id}
                      className={h.level === 3 ? 'pl-3 text-secondary-500' : 'font-medium'}
                    >
                      {h.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
