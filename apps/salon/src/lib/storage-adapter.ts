/**
 * Абстракция хранилища файлов
 * Поддерживает Vercel Blob Storage и локальное хранилище на VPS
 */

export interface StorageAdapter {
  upload(file: File | Buffer | ArrayBuffer, options: UploadOptions): Promise<UploadResult>;
  delete(url: string): Promise<void>;
  list(options?: ListOptions): Promise<FileInfo[]>;
  getUrl(path: string): string;
}

export interface UploadOptions {
  fileName?: string;
  contentType?: string;
  access?: 'public' | 'private';
  folder?: string;
}

export interface UploadResult {
  url: string;
  pathname: string;
  size: number;
  contentType: string;
}

export interface FileInfo {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: Date;
  contentType?: string;
}

export interface ListOptions {
  limit?: number;
  prefix?: string;
  cursor?: string;
}

/**
 * Реализация для Vercel Blob Storage
 */
export class VercelBlobAdapter implements StorageAdapter {
  private token: string;
  private baseUrl: string;

  constructor(token: string) {
    this.token = token;
    this.baseUrl = 'https://blob.vercel-storage.com';
  }

  async upload(
    file: File | Buffer | ArrayBuffer,
    options: UploadOptions
  ): Promise<UploadResult> {
    const { put } = await import('@vercel/blob');
    
    const fileName = options.fileName || `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
    const folder = options.folder || 'uploads';
    const path = `${folder}/${fileName}`;

    const blob = await put(path, file, {
      access: (options.access || 'public') as 'public',
      contentType: options.contentType || 'image/jpeg',
      addRandomSuffix: false,
      token: this.token,
    });

    return {
      url: blob.url,
      pathname: blob.pathname,
      size: blob.size,
      contentType: blob.contentType || options.contentType || 'image/jpeg',
    };
  }

  async delete(url: string): Promise<void> {
    const { del } = await import('@vercel/blob');
    await del(url, { token: this.token });
  }

  async list(options?: ListOptions): Promise<FileInfo[]> {
    const { list } = await import('@vercel/blob');
    
    const result = await list({
      token: this.token,
      limit: options?.limit || 1000,
      prefix: options?.prefix || '',
      cursor: options?.cursor,
    });

    return result.blobs.map(blob => ({
      url: blob.url,
      pathname: blob.pathname,
      size: blob.size,
      uploadedAt: new Date(blob.uploadedAt),
      contentType: blob.contentType,
    }));
  }

  getUrl(path: string): string {
    // Vercel Blob URLs формируются автоматически
    return path.startsWith('http') ? path : `${this.baseUrl}/${path}`;
  }
}

/**
 * Реализация для локального хранилища на VPS
 */
export class LocalStorageAdapter implements StorageAdapter {
  private basePath: string;
  private baseUrl: string;

  constructor(basePath: string = 'public/uploads', baseUrl: string = '') {
    this.basePath = basePath;
    this.baseUrl = baseUrl;
  }

  async upload(
    file: File | Buffer | ArrayBuffer,
    options: UploadOptions
  ): Promise<UploadResult> {
    const fs = await import('fs/promises');
    const path = await import('path');
    
    const fileName = options.fileName || `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
    const folder = options.folder || 'uploads';
    const filePath = path.join(this.basePath, folder, fileName);
    const dir = path.dirname(filePath);

    // Создаем директорию если не существует
    await fs.mkdir(dir, { recursive: true });

    // Преобразуем файл в Buffer
    let buffer: Buffer;
    if (file instanceof File) {
      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else if (file instanceof Buffer) {
      buffer = file;
    } else {
      buffer = Buffer.from(file);
    }

    // Сохраняем файл
    await fs.writeFile(filePath, buffer);

    const relativePath = path.join(folder, fileName);
    const url = this.getUrl(relativePath);

    return {
      url,
      pathname: relativePath,
      size: buffer.length,
      contentType: options.contentType || 'image/jpeg',
    };
  }

  async delete(url: string): Promise<void> {
    const fs = await import('fs/promises');
    const path = await import('path');
    
    // Извлекаем путь из URL
    const urlPath = new URL(url).pathname;
    const relativePath = urlPath.replace(/^\/uploads\//, '');
    const filePath = path.join(this.basePath, relativePath);

    try {
      await fs.unlink(filePath);
    } catch (error) {
      // Игнорируем ошибки если файл не существует
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async list(options?: ListOptions): Promise<FileInfo[]> {
    const fs = await import('fs/promises');
    const path = await import('path');
    
    const files: FileInfo[] = [];
    const searchPath = options?.prefix 
      ? path.join(this.basePath, options.prefix)
      : this.basePath;

    try {
      await this.listFilesRecursive(searchPath, files, options?.limit || 1000);
    } catch (error) {
      // Директория может не существовать
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }

    return files;
  }

  private async listFilesRecursive(
    dir: string,
    files: FileInfo[],
    limit: number
  ): Promise<void> {
    const fs = await import('fs/promises');
    const path = await import('path');

    if (files.length >= limit) return;

    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (files.length >= limit) break;

      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await this.listFilesRecursive(fullPath, files, limit);
      } else if (entry.isFile()) {
        const stats = await fs.stat(fullPath);
        const relativePath = path.relative(this.basePath, fullPath);
        const url = this.getUrl(relativePath);

        files.push({
          url,
          pathname: relativePath,
          size: stats.size,
          uploadedAt: stats.birthtime,
        });
      }
    }
  }

  getUrl(path: string): string {
    if (path.startsWith('http')) {
      return path;
    }
    
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return this.baseUrl ? `${this.baseUrl}${cleanPath}` : cleanPath;
  }
}

/**
 * Фабрика для создания адаптера хранилища
 */
export function createStorageAdapter(): StorageAdapter {
  const storageType = process.env.STORAGE_TYPE || 'vercel';
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || '';

  if (storageType === 'local' || storageType === 'vps') {
    const basePath = process.env.STORAGE_PATH || 'public/uploads';
    return new LocalStorageAdapter(basePath, baseUrl);
  }

  // По умолчанию используем Vercel Blob
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new Error('BLOB_READ_WRITE_TOKEN is required for Vercel Blob Storage');
  }

  return new VercelBlobAdapter(token);
}

/**
 * Глобальный экземпляр адаптера
 */
let storageAdapterInstance: StorageAdapter | null = null;

export function getStorageAdapter(): StorageAdapter {
  if (!storageAdapterInstance) {
    storageAdapterInstance = createStorageAdapter();
  }
  return storageAdapterInstance;
}



