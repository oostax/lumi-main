import { serverCache } from './server-cache';
import { getStorageAdapter } from './storage-adapter';

// Тип для метаданных изображения
interface ImageMetadata {
  fileName: string;
  url: string;
  uploadedAt: Date;
  size: number;
  contentType: string;
}


const CACHE_KEY_IMAGES = 'images_metadata';

/**
 * Сервис для работы с изображениями, оптимизированный для Vercel Blob Storage
 */
export const ImageService = {
  /**
   * Загрузить изображение в хранилище
   * @param file Файл изображения
   * @param options Дополнительные опции
   * @returns URL загруженного изображения и метаданные
   */
  async uploadImage(
    file: File | Buffer | ArrayBuffer,
    options: {
      fileName?: string;
      contentType?: string;
      access?: 'public' | 'private';
      folder?: string;
    } = {}
  ): Promise<{ url: string; metadata: ImageMetadata }> {
    try {
      const storage = getStorageAdapter();
      
      // Загружаем файл через адаптер хранилища
      const result = await storage.upload(file, {
        fileName: options.fileName,
        contentType: options.contentType,
        access: options.access,
        folder: options.folder,
      });
      
      // Создаем метаданные изображения
      const metadata: ImageMetadata = {
        fileName: result.pathname,
        url: result.url,
        uploadedAt: new Date(),
        size: result.size,
        contentType: result.contentType,
      };
      
      // Обновляем кэш метаданных изображений
      await this.updateImageMetadataCache(metadata);
      
      return { url: result.url, metadata };
    } catch (error) {
      console.error('Error uploading image:', error);
      throw new Error('Failed to upload image');
    }
  },
  
  /**
   * Удалить изображение из хранилища
   * @param url URL изображения
   */
  async deleteImage(url: string): Promise<void> {
    try {
      const storage = getStorageAdapter();
      await storage.delete(url);
      await this.removeImageFromCache(url);
    } catch (error) {
      console.error('Error deleting image:', error);
      throw new Error('Failed to delete image');
    }
  },
  
  /**
   * Получить список всех изображений в хранилище
   * @param options Опции для запроса
   * @returns Список изображений
   */
  async listImages(options: {
    limit?: number;
    prefix?: string;
    fromCache?: boolean;
  } = {}): Promise<ImageMetadata[]> {
    try {
      // Пытаемся получить из кэша, если разрешено
      if (options.fromCache !== false) {
        const cachedImages = await this.getImagesFromCache();
        if (cachedImages && cachedImages.length > 0) {
          // Фильтруем по префиксу, если он указан
          return options.prefix !== undefined
            ? cachedImages.filter(img => img.fileName.startsWith(options.prefix as string))
            : cachedImages;
        }
      }
      
      // Если кэш пуст или не используется, получаем из хранилища
      const storage = getStorageAdapter();
      const files = await storage.list({
        limit: options.limit || 100,
        prefix: options.prefix || '',
      });
      
      // Преобразуем данные в нашу структуру
      const images: ImageMetadata[] = files.map(file => ({
        fileName: file.pathname,
        url: file.url,
        uploadedAt: file.uploadedAt,
        size: file.size,
        contentType: file.contentType || 'image/jpeg',
      }));
      
      // Кэшируем результаты
      await this.cacheImageMetadata(images);
      
      return images;
    } catch (error) {
      console.error('Error listing images:', error);
      return [];
    }
  },
  
  /**
   * Кэширование метаданных изображений
   */
  async cacheImageMetadata(images: ImageMetadata[]): Promise<void> {
    try {
      await serverCache.set(CACHE_KEY_IMAGES, images, undefined, { ttl: 3600 });
    } catch (error) {
      console.error('Error caching image metadata:', error);
    }
  },
  
  /**
   * Обновление кэша метаданных при добавлении нового изображения
   */
  async updateImageMetadataCache(newImage: ImageMetadata): Promise<void> {
    try {
      const cachedImages = await this.getImagesFromCache() || [];
      const updatedCache = [...cachedImages, newImage];
      await this.cacheImageMetadata(updatedCache);
    } catch (error) {
      console.error('Error updating image metadata cache:', error);
    }
  },
  
  /**
   * Удаление изображения из кэша
   */
  async removeImageFromCache(url: string): Promise<void> {
    try {
      const cachedImages = await this.getImagesFromCache() || [];
      const updatedCache = cachedImages.filter(img => img.url !== url);
      await this.cacheImageMetadata(updatedCache);
    } catch (error) {
      console.error('Error removing image from cache:', error);
    }
  },
  
  /**
   * Получение кэшированных метаданных изображений
   */
  async getImagesFromCache(): Promise<ImageMetadata[] | null> {
    try {
      return await serverCache.get<ImageMetadata[]>(
        CACHE_KEY_IMAGES,
        async () => [], // Возвращаем пустой массив, если кэш отсутствует
        { ttl: 3600 }
      );
    } catch (error) {
      console.error('Error fetching image metadata from cache:', error);
      return null;
    }
  },
  
  /**
   * Инвалидация кэша изображений
   */
  invalidateImageCache(): void {
    serverCache.invalidate(CACHE_KEY_IMAGES);
  }
}; 