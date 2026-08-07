import apiService from './api';
import type { CreatePostInput, PostDTO, UpdatePostInput } from '../types';

/** Compatibility shim — all data access goes through the Express API. */
export class DatabaseService {
  createPost(data: CreatePostInput): Promise<PostDTO> {
    return apiService.createPost(data);
  }

  updatePost(slug: string, data: UpdatePostInput): Promise<PostDTO> {
    return apiService.updatePost(slug, data);
  }

  deletePost(slug: string): Promise<{ success: boolean }> {
    return apiService.deletePost(slug);
  }

  getPost(slug: string): Promise<PostDTO> {
    return apiService.getPost(slug);
  }

  getPosts(active: boolean | string = true): Promise<PostDTO[]> {
    if (active === true) return apiService.getPosts({ status: 'active' });
    if (active === false) return apiService.getPosts({ status: 'all' });
    return apiService.getPosts({ status: active });
  }
}

const databaseService = new DatabaseService();
export default databaseService;
