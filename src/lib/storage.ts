import apiService from './api';
import type { UploadResult } from '../types';

export class StorageService {
  uploadFile(file: File): Promise<UploadResult> {
    return apiService.uploadFile(file);
  }

  async deleteFile(_fileId: string): Promise<boolean> {
    return true;
  }

  getFilePreview(fileId: string | null | undefined): string {
    return apiService.getFilePreview(fileId);
  }
}

const storageService = new StorageService();
export default storageService;
