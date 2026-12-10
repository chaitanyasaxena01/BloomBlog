import {
  ApiRequestError,
  type CreatePostInput,
  type DeletePostResponse,
  type GetPostsParams,
  type PostDTO,
  type SyncUserInput,
  type SyncUserResponse,
  type TagSummary,
  type UpdatePostInput,
  type UploadResult,
  isApiErrorBody,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:9000/api';

type TokenGetter = () => Promise<string | null>;

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  formData?: FormData;
  headers?: Record<string, string>;
}

class ApiService {
  private getToken: TokenGetter | null = null;

  setTokenGetter(fn: TokenGetter): void {
    this.getToken = fn;
  }

  private async authHeaders(
    extra: Record<string, string> = {}
  ): Promise<Record<string, string>> {
    const headers: Record<string, string> = { ...extra };
    if (this.getToken) {
      try {
        const token = await this.getToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch (err: unknown) {
        console.warn('Could not get auth token:', err);
      }
    }
    return headers;
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { body, headers: optHeaders, formData, ...rest } = options;
    const headers = await this.authHeaders(optHeaders ?? {});

    let finalBody: BodyInit | undefined;
    if (formData) {
      finalBody = formData;
      delete headers['Content-Type'];
    } else if (body !== undefined) {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      finalBody = typeof body === 'string' ? body : JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers,
      body: finalBody,
    });

    const contentType = response.headers.get('content-type') || '';
    let data: unknown;
    if (contentType.includes('application/json')) {
      data = await response.json().catch(() => ({}));
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      if (isApiErrorBody(data)) {
        message = data.error || data.message || message;
      } else if (typeof data === 'string' && data.length > 0) {
        message = data;
      }
      throw new ApiRequestError(message, response.status, data);
    }

    return data as T;
  }

  syncUser(input: SyncUserInput = {}): Promise<SyncUserResponse> {
    return this.request<SyncUserResponse>('/users/sync', {
      method: 'POST',
      body: input,
    });
  }

  getPosts(params: GetPostsParams = {}): Promise<PostDTO[]> {
    const search = new URLSearchParams();
    if (params.status) search.set('status', params.status);
    if (params.authorId) search.set('authorId', params.authorId);
    if (params.q) search.set('q', params.q);
    if (params.tag) search.set('tag', params.tag);
    if (params.limit !== undefined) search.set('limit', String(params.limit));
    if (params.offset !== undefined) search.set('offset', String(params.offset));
    const qs = search.toString();
    return this.request<PostDTO[]>(`/posts${qs ? `?${qs}` : ''}`);
  }

  getPost(slug: string): Promise<PostDTO> {
    return this.request<PostDTO>(`/posts/${encodeURIComponent(slug)}`);
  }

  getTags(): Promise<TagSummary[]> {
    return this.request<TagSummary[]>('/tags');
  }

  recordView(slug: string): Promise<{ views: number }> {
    return this.request<{ views: number }>(
      `/posts/${encodeURIComponent(slug)}/view`,
      { method: 'POST' }
    );
  }

  createPost(postData: CreatePostInput): Promise<PostDTO> {
    return this.request<PostDTO>('/posts', {
      method: 'POST',
      body: postData,
    });
  }

  updatePost(slug: string, postData: UpdatePostInput): Promise<PostDTO> {
    return this.request<PostDTO>(`/posts/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: postData,
    });
  }

  deletePost(slug: string): Promise<DeletePostResponse> {
    return this.request<DeletePostResponse>(
      `/posts/${encodeURIComponent(slug)}`,
      { method: 'DELETE' }
    );
  }

  uploadFile(file: File): Promise<UploadResult> {
    const formData = new FormData();
    formData.append('image', file);
    return this.request<UploadResult>('/upload', {
      method: 'POST',
      formData,
    });
  }

  getFeedUrl(): string {
    return `${API_BASE_URL}/feed.xml`;
  }

  getFilePreview(fileIdOrUrl: string | null | undefined): string {
    if (!fileIdOrUrl) return '';
    if (
      fileIdOrUrl.startsWith('http://') ||
      fileIdOrUrl.startsWith('https://')
    ) {
      return fileIdOrUrl;
    }
    const base = API_BASE_URL.replace(/\/api$/, '');
    return `${base}/uploads/${fileIdOrUrl}`;
  }
}

const apiService = new ApiService();
export default apiService;
