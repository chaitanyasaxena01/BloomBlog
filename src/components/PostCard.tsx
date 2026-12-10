import { Link } from 'react-router-dom';
import { Clock, Feather } from 'lucide-react';
import apiService from '../lib/api';
import { extractExcerpt } from '../shared/blog';
import type { PostDTO } from '../types';

export interface PostCardProps {
  post: PostDTO;
  featured?: boolean;
  onTagClick?: (tag: string) => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function PostCard({ post, featured = false, onTagClick }: PostCardProps) {
  const imageSrc =
    post.featuredImageUrl || apiService.getFilePreview(post.featuredImage);
  const excerpt = post.excerpt || extractExcerpt(post.content, 150);
  const authorName = post.author?.name || 'BloomBlog Author';
  const dateLabel = formatDate(post.publishedAt || post.createdAt);
  const readingMinutes = post.readingTime || 1;

  if (featured) {
    return (
      <article className="group grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 rounded-2xl border border-secondary-200/90 dark:border-secondary-800 bg-white dark:bg-secondary-900/80 p-5 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <Link
          to={`/post/${post.slug}`}
          className="lg:col-span-7 overflow-hidden rounded-xl bg-secondary-100 dark:bg-secondary-800 aspect-[16/10]"
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={post.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-primary-50 to-secondary-100 dark:from-primary-950/60 dark:to-secondary-900 p-8 text-center">
              <Feather className="h-9 w-9 text-primary-600/70 dark:text-primary-400/70 mb-3" />
              <span className="font-serif text-lg text-secondary-500 dark:text-secondary-400">
                Featured Essay
              </span>
            </div>
          )}
        </Link>

        <div className="lg:col-span-5 flex flex-col justify-between py-1">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="rounded-full bg-primary-50 dark:bg-primary-950/80 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-primary-700 dark:text-primary-300">
                Featured
              </span>
              {post.tags.slice(0, 2).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick?.(tag)}
                  className="rounded-full bg-secondary-100 dark:bg-secondary-800 px-2.5 py-0.5 text-xs font-medium text-secondary-600 dark:text-secondary-300 hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300 transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>

            <Link to={`/post/${post.slug}`}>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight tracking-tight text-secondary-900 dark:text-secondary-50 group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">
                {post.title}
              </h2>
            </Link>

            {excerpt && (
              <p className="mt-3 text-base leading-relaxed text-secondary-600 dark:text-secondary-400 line-clamp-3">
                {excerpt}
              </p>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-secondary-100 dark:border-secondary-800 pt-4 text-xs text-secondary-500 dark:text-secondary-400">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900/70 font-semibold text-primary-700 dark:text-primary-300">
                {authorName.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-medium text-secondary-800 dark:text-secondary-200">
                  {authorName}
                </p>
                {dateLabel && <p>{dateLabel}</p>}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 font-medium">
              <Clock className="h-3.5 w-3.5" />
              {readingMinutes} min read
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-secondary-200/90 dark:border-secondary-800 bg-white dark:bg-secondary-900/80 shadow-sm hover:shadow-md transition-all">
      <Link
        to={`/post/${post.slug}`}
        className="block aspect-[16/10] w-full overflow-hidden bg-secondary-100 dark:bg-secondary-800"
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={post.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-secondary-100 to-primary-50/70 dark:from-secondary-800 dark:to-primary-950/40 p-6 text-center">
            <Feather className="h-6 w-6 text-primary-600/60 dark:text-primary-400/60 mb-2" />
            <span className="font-serif text-sm text-secondary-500 dark:text-secondary-400 line-clamp-1">
              {post.tags[0] || 'Essay'}
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {post.tags.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {post.tags.slice(0, 3).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick?.(tag)}
                  className="rounded-full bg-secondary-100 dark:bg-secondary-800 px-2.5 py-0.5 text-[11px] font-medium text-secondary-600 dark:text-secondary-300 hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300 transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          <Link to={`/post/${post.slug}`}>
            <h2 className="font-serif text-xl font-semibold leading-snug text-secondary-900 dark:text-secondary-50 group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors line-clamp-2">
              {post.title}
            </h2>
          </Link>

          {excerpt && (
            <p className="mt-2 text-sm leading-relaxed text-secondary-600 dark:text-secondary-400 line-clamp-2">
              {excerpt}
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-secondary-100 dark:border-secondary-800 pt-3.5 text-xs text-secondary-500 dark:text-secondary-400">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary-100 dark:bg-secondary-800 text-[11px] font-semibold text-secondary-700 dark:text-secondary-200">
              {authorName.charAt(0).toUpperCase()}
            </span>
            <span className="truncate font-medium text-secondary-700 dark:text-secondary-300">
              {authorName}
            </span>
            {dateLabel && <span className="hidden sm:inline">&middot; {dateLabel}</span>}
          </div>
          <span className="shrink-0 inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {readingMinutes} min
          </span>
        </div>
      </div>
    </article>
  );
}

export default PostCard;
