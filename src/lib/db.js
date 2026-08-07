// Compatibility shim: previously used Prisma in the browser (broken).
// All data access now goes through the Express API.
import apiService from './api.js';

export class DatabaseService {
  createPost(data) {
    return apiService.createPost(data);
  }

  updatePost(slug, data) {
    return apiService.updatePost(slug, data);
  }

  deletePost(slug) {
    return apiService.deletePost(slug);
  }

  getPost(slug) {
    return apiService.getPost(slug);
  }

  getPosts(active = true) {
    if (active === true) return apiService.getPosts({ status: 'active' });
    if (active === false) return apiService.getPosts({ status: 'all' });
    return apiService.getPosts({ status: active });
  }
}

const databaseService = new DatabaseService();
export default databaseService;
