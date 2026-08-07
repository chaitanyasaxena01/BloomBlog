const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:9000/api';

/**
 * Thin HTTP client for the BloomBlog Express API.
 * All database access goes through this layer (never Prisma in the browser).
 */
class ApiService {
  constructor() {
    this.getToken = null;
  }

  /**
   * Register a function that returns a Clerk session JWT (or null).
   * Call once from App after Clerk loads: apiService.setTokenGetter(() => getToken())
   */
  setTokenGetter(fn) {
    this.getToken = fn;
  }

  async #authHeaders(extra = {}) {
    const headers = { ...extra };
    if (this.getToken) {
      try {
        const token = await this.getToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch (err) {
        console.warn('Could not get auth token:', err);
      }
    }
    return headers;
  }

  async #request(path, options = {}) {
    const { body, headers: optHeaders, formData, ...rest } = options;
    const headers = await this.#authHeaders(optHeaders || {});

    let finalBody = body;
    if (formData) {
      finalBody = formData;
      // Let the browser set multipart boundary
      delete headers['Content-Type'];
    } else if (body !== undefined && !(body instanceof FormData)) {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      finalBody = typeof body === 'string' ? body : JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers,
      body: finalBody,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : await response.text();

    if (!response.ok) {
      const message =
        (data && data.error) ||
        (data && data.message) ||
        (typeof data === 'string' && data) ||
        `Request failed (${response.status})`;
      const err = new Error(message);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  // ---- Users ----
  syncUser({ name, email } = {}) {
    return this.#request('/users/sync', {
      method: 'POST',
      body: { name, email },
    });
  }

  // ---- Posts ----
  getPosts({ status, authorId } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (authorId) params.set('authorId', authorId);
    const qs = params.toString();
    return this.#request(`/posts${qs ? `?${qs}` : ''}`);
  }

  getPost(slug) {
    return this.#request(`/posts/${encodeURIComponent(slug)}`);
  }

  createPost(postData) {
    return this.#request('/posts', {
      method: 'POST',
      body: postData,
    });
  }

  updatePost(slug, postData) {
    return this.#request(`/posts/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: postData,
    });
  }

  deletePost(slug) {
    return this.#request(`/posts/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
    });
  }

  // ---- Uploads ----
  async uploadFile(file) {
    const formData = new FormData();
    formData.append('image', file);
    return this.#request('/upload', {
      method: 'POST',
      formData,
    });
  }

  /**
   * Resolve a featured image id/path to a displayable URL.
   */
  getFilePreview(fileIdOrUrl) {
    if (!fileIdOrUrl) return '';
    if (fileIdOrUrl.startsWith('http://') || fileIdOrUrl.startsWith('https://')) {
      return fileIdOrUrl;
    }
    const base = API_BASE_URL.replace(/\/api$/, '');
    return `${base}/uploads/${fileIdOrUrl}`;
  }
}

const apiService = new ApiService();
export default apiService;
