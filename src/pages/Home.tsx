import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { PenSquare, Rss, Search, X } from 'lucide-react';
import { Container, PostCard } from '../components';
import apiService from '../lib/api';
import { useSession } from '../lib/sessionContext';
import { getErrorMessage, type PostDTO, type TagSummary } from '../types';

function Home() {
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [tags, setTags] = useState<TagSummary[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const { isSignedIn } = useSession();

  useEffect(() => {
    document.title = 'BloomBlog — Independent Publishing';
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.key === '/' && !isEditable) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiService
      .getTags()
      .then((data) => {
        if (!cancelled) setTags(data);
      })
      .catch(() => {
        if (!cancelled) setTags([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    apiService
      .getPosts({
        status: 'published',
        q: debouncedQuery || undefined,
        tag: selectedTag || undefined,
      })
      .then((data) => {
        if (!cancelled) setPosts(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err, 'Failed to load posts'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, selectedTag]);

  const isFiltered = Boolean(debouncedQuery || selectedTag);
  const leadPost = !isFiltered && posts.length > 0 ? posts[0] : null;
  const gridPosts = leadPost ? posts.slice(1) : posts;

  return (
    <div className="py-10 sm:py-14">
      <Container>
        <section className="mx-auto max-w-3xl text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-600 dark:text-primary-400 mb-3">
            Independent Publishing
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-secondary-900 dark:text-secondary-50">
            Ideas written clearly, built to last.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-secondary-600 dark:text-secondary-400 leading-relaxed">
            Read thoughtful essays and guides, or open the Markdown studio with slash commands, local draft safety, and instant RSS.
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-400" />
              <input
                ref={searchRef}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search essays, guides, or tags..."
                aria-label="Search articles"
                className="w-full rounded-xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 py-2.5 pl-10 pr-16 text-sm text-secondary-900 dark:text-secondary-100 placeholder:text-secondary-400 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-400 hover:text-secondary-700 dark:hover:text-secondary-200"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-block rounded border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-800 px-1.5 py-0.5 font-mono text-[11px] text-secondary-400">
                  /
                </kbd>
              )}
            </div>

            <a
              href={apiService.getFeedUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 px-4 py-2.5 text-sm font-medium text-secondary-700 dark:text-secondary-200 hover:border-primary-400 hover:text-primary-700 dark:hover:text-primary-300 transition-colors"
            >
              <Rss className="h-4 w-4 text-primary-600 dark:text-primary-400" />
              Subscribe via RSS
            </a>
          </div>
        </section>

        {tags.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedTag('')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selectedTag === ''
                  ? 'bg-secondary-900 text-white dark:bg-secondary-100 dark:text-secondary-900'
                  : 'bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 text-secondary-600 dark:text-secondary-300 hover:border-primary-400'
              }`}
            >
              All topics
            </button>
            {tags.map((item) => (
              <button
                key={item.tag}
                type="button"
                onClick={() =>
                  setSelectedTag((prev) => (prev === item.tag ? '' : item.tag))
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  selectedTag === item.tag
                    ? 'bg-primary-600 text-white'
                    : 'bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 text-secondary-600 dark:text-secondary-300 hover:border-primary-400'
                }`}
              >
                {item.tag}{' '}
                <span className="opacity-70">({item.count})</span>
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-6">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-80 rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-secondary-900 p-8 text-center">
            <h2 className="font-serif text-xl font-semibold text-secondary-900 dark:text-secondary-50 mb-2">
              Could not reach the publishing API
            </h2>
            <p className="text-sm text-secondary-600 dark:text-secondary-400 mb-4">
              {error}
            </p>
            <p className="text-xs text-secondary-500">
              Start the API with <code className="rounded bg-secondary-100 dark:bg-secondary-800 px-1.5 py-0.5">pnpm dev:server</code> or run <code className="rounded bg-secondary-100 dark:bg-secondary-800 px-1.5 py-0.5">pnpm dev:demo</code>.
            </p>
          </div>
        )}

        {!loading && !error && posts.length === 0 && (
          <div className="mx-auto max-w-lg rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-10 text-center">
            <h2 className="font-serif text-2xl font-semibold text-secondary-900 dark:text-secondary-50 mb-2">
              {isFiltered ? 'No matching articles' : 'Your publication awaits its first story'}
            </h2>
            <p className="text-sm text-secondary-600 dark:text-secondary-400 mb-6">
              {isFiltered
                ? 'Try clearing your search or choosing another topic.'
                : 'Open the writing studio to publish your first essay.'}
            </p>
            {isFiltered ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSelectedTag('');
                }}
                className="inline-flex items-center rounded-xl bg-secondary-900 dark:bg-secondary-100 px-5 py-2.5 text-sm font-medium text-white dark:text-secondary-900"
              >
                Reset filters
              </button>
            ) : (
              <Link
                to={isSignedIn ? '/add-post' : '/signup'}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-700 transition-colors"
              >
                <PenSquare className="h-4 w-4" />
                {isSignedIn ? 'Write your first post' : 'Start writing'}
              </Link>
            )}
          </div>
        )}

        {!loading && !error && posts.length > 0 && (
          <div className="space-y-10">
            {leadPost && (
              <PostCard
                post={leadPost}
                featured
                onTagClick={(tag) => setSelectedTag(tag)}
              />
            )}

            {gridPosts.length > 0 && (
              <section>
                {leadPost && (
                  <div className="mb-5 flex items-center justify-between">
                    <h2 className="font-serif text-2xl font-semibold text-secondary-900 dark:text-secondary-50">
                      Latest stories
                    </h2>
                    <span className="text-xs text-secondary-500">
                      {posts.length} published {posts.length === 1 ? 'article' : 'articles'}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {gridPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onTagClick={(tag) => setSelectedTag(tag)}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </Container>
    </div>
  );
}

export default Home;
