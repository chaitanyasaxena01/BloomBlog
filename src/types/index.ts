export type PostStatus = 'published' | 'draft' | 'active' | 'inactive';

export interface AuthorSummary {
  id: string;
  name: string;
  email: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface PostDTO {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string | null;
  featuredImageUrl?: string | null;
  tags: string[];
  status: string;
  readingTime: number;
  views: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
  author?: AuthorSummary | null;
}

export interface TagSummary {
  tag: string;
  count: number;
}

export interface CreatePostInput {
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  featuredImage?: string | null;
  tags?: string[];
  status?: PostStatus;
}

export interface UpdatePostInput {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string | null;
  tags?: string[];
  status?: PostStatus;
}

export interface SyncUserInput {
  name?: string;
  email?: string;
}

export interface SyncUserResponse {
  id: string;
  name: string;
  email: string;
}

export interface UploadResult {
  id: string;
  url: string;
}

export interface DeletePostResponse {
  success: boolean;
}

export interface GetPostsParams {
  status?: string;
  authorId?: string;
  q?: string;
  tag?: string;
  limit?: number;
  offset?: number;
}

export interface ApiErrorBody {
  error?: string;
  message?: string;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.data = data;
  }
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null;
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return fallback;
}
