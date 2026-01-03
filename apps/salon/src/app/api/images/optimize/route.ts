// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from 'next/server';
import { ImageService } from '@/lib/image-service';
import sharp from 'sharp';
import { put } from '@vercel/blob';
import { serverCache } from '@/lib/server-cache';
import crypto from 'crypto';

// Параметры кэша
const CACHE_KEY_PREFIX = 'optimized_image:';
const CACHE_TTL = 60 * 60 * 24 * 7; // 7 дней

/**
 * Создает ключ кэша для оптимизации изображения
 */
function createCacheKey(imageUrl: string, width?: number, height?: number, format?: string): string {
  const params = `${width || 'auto'}-${height || 'auto'}-${format || 'webp'}`;
  const urlHash = crypto.createHash('md5').update(imageUrl).digest('hex');
  return `${CACHE_KEY_PREFIX}${urlHash}-${params}`;
}

/**
 * GET /api/images/optimize
 * Оптимизация изображения по URL
 */
export async function GET(request: NextRequest) {
  try {
    // Получаем параметры оптимизации
    const searchParams = request.nextUrl.searchParams;
    const imageUrl = searchParams.get('url');
    const width = searchParams.get('width') ? parseInt(searchParams.get('width')!) : undefined;
    const height = searchParams.get('height') ? parseInt(searchParams.get('height')!) : undefined;
    const format = searchParams.get('format') || 'webp';
    const skipCache = searchParams.get('skip_cache') === 'true';

    // Проверяем наличие URL
    if (!imageUrl) {
      return NextResponse.json({ error: 'URL изображения не указан' }, { status: 400 });
    }

    // Создаем ключ кэша для данного изображения и параметров
    const cacheKey = createCacheKey(imageUrl, width, height, format);

    // Проверяем кэш, если не требуется пропустить
    if (!skipCache) {
      const cachedImage = await serverCache.get<{ url: string }>(
        cacheKey,
        async () => {
          // Функция не будет вызвана, если данные есть в кэше
          return { url: '' }; // Заглушка, которая не используется
        },
        { ttl: CACHE_TTL }
      );

      if (cachedImage && cachedImage.url) {
        console.log(`[IMAGE_OPTIMIZE] Cache hit for ${imageUrl}`);
        return NextResponse.json(cachedImage, {
          headers: {
            'Cache-Control': 'public, max-age=604800', // 7 дней
          }
        });
      }
    }

    console.log(`[IMAGE_OPTIMIZE] Processing image: ${imageUrl}`);
    
    // Получаем изображение по URL
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      return NextResponse.json({ error: 'Не удалось загрузить изображение по указанному URL' }, { status: 400 });
    }

    // Извлекаем двоичные данные изображения
    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

    // Обрабатываем изображение с помощью sharp
    let sharpInstance = sharp(imageBuffer);

    // Метаданные изображения для умного кадрирования
    const metadata = await sharpInstance.metadata();
    const originalWidth = metadata.width || 800;
    const originalHeight = metadata.height || 600;

    // Изменяем размер, если указаны ширина или высота
    if (width || height) {
      // Вычисляем наилучший способ изменения размера с учетом соотношения сторон
      const resizeOptions: sharp.ResizeOptions = {
        fit: 'inside',
        withoutEnlargement: true,
        position: 'centre'
      };
      
      // Если оба измерения указаны и значительно отличаются, используем умное кадрирование
      if (width && height) {
        const originalRatio = originalWidth / originalHeight;
        const targetRatio = width / height;
        
        // Если соотношения сторон сильно отличаются, используем cover вместо inside
        if (Math.abs(originalRatio - targetRatio) > 0.2) {
          resizeOptions.fit = 'cover';
        }
      }
      
      sharpInstance = sharpInstance.resize(width, height, resizeOptions);
    }

    // Преобразуем формат с оптимальными настройками
    if (format === 'webp') {
      sharpInstance = sharpInstance.webp({ 
        quality: 80,
        effort: 4 // Баланс между скоростью и качеством сжатия (0-6)
      });
    } else if (format === 'jpeg') {
      sharpInstance = sharpInstance.jpeg({ 
        quality: 80,
        progressive: true, // Для постепенной загрузки
        mozjpeg: true // Использовать улучшенный алгоритм mozjpeg
      });
    } else if (format === 'png') {
      sharpInstance = sharpInstance.png({ 
        quality: 80,
        compressionLevel: 8, // 0-9, выше - больше сжатие
        palette: true // Для оптимизации PNG
      });
    } else if (format === 'avif') {
      sharpInstance = sharpInstance.avif({ 
        quality: 75,
        effort: 7 // 0-9, баланс между качеством и скоростью
      });
    }

    // Получаем обработанное изображение в виде буфера
    const optimizedBuffer = await sharpInstance.toBuffer();

    // Формируем имя нового файла на основе исходного URL и параметров оптимизации
    const urlParts = new URL(imageUrl);
    const pathParts = urlParts.pathname.split('/');
    const originalFileName = pathParts[pathParts.length - 1];
    
    const newFileName = `optimized/${width || 'auto'}x${height || 'auto'}_${format}_${originalFileName}`;

    // Загружаем оптимизированное изображение
    const contentType = `image/${format === 'jpeg' ? 'jpeg' : format}`;
    const blob = await put(newFileName, optimizedBuffer, {
      access: 'public' as const,
      contentType,
      addRandomSuffix: false,
    });

    // Сохраняем результат в кэш
    const result = { url: blob.url };
    await serverCache.set(
      cacheKey, 
      result, 
      undefined, // Нет необходимости сохранять в БД
      { ttl: CACHE_TTL }
    );

    // Возвращаем URL оптимизированного изображения
    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'public, max-age=604800', // 7 дней
      }
    });
  } catch (error) {
    console.error('Error optimizing image:', error);
    return NextResponse.json({ error: 'Не удалось оптимизировать изображение' }, { status: 500 });
  }
} 