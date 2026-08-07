// File storage via BloomBlog API (local uploads served from /uploads)
import apiService from './api.js';

export class StorageService {
  async uploadFile(file) {
    const result = await apiService.uploadFile(file);
    // Normalize to a simple shape used by the form
    return {
      id: result.id,
      url: result.url,
    };
  }

  async deleteFile(_fileId) {
    // Server deletes images when the owning post is deleted.
    // Standalone delete endpoint can be added later if needed.
    return true;
  }

  getFilePreview(fileId) {
    return apiService.getFilePreview(fileId);
  }
}

const storageService = new StorageService();
export default storageService;
