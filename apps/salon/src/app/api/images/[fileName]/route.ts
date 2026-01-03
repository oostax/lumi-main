import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Обработчик GET-запросов для изображений, служит изображения из временной директории
 * при работе на Vercel, где нет доступа к файловой системе для записи в public
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileName: string }> }
) {
  try {
    // Исправленная версия для Next.js App Router - params нужно использовать как свойство объекта и await Promise
    const parameters = await context.params;
    const { fileName } = parameters;
    
    // Проверяем безопасность имени файла
    if (!fileName || fileName.includes('..')) {
      return new NextResponse('Invalid filename', { status: 400 });
    }

    // Определяем путь к файлу в зависимости от окружения
    let filePath;
    if (process.env.VERCEL) {
      // На Vercel используем временную директорию
      filePath = path.join('/tmp', 'uploads', fileName);
    } else {
      // Локально используем стандартную директорию
      filePath = path.join(process.cwd(), 'public', 'uploads', fileName);
    }

    // Проверяем существование файла
    try {
      await fs.promises.access(filePath);
    } catch (error) {
      // Файл не найден, попробуем проверить, есть ли изображение в Vercel Blob
      // Если да, перенаправим на URL Vercel Blob
      if (process.env.BLOB_READ_WRITE_TOKEN) {
        // Перенаправляем клиента к странице ошибки с объяснением
        return new NextResponse('File not found in local storage. If this is an older image, it may need to be re-uploaded using the new Blob storage.', { status: 404 });
      }
      return new NextResponse('File not found', { status: 404 });
    }

    // Читаем файл
    const fileBuffer = await fs.promises.readFile(filePath);
    
    // Определяем MIME-тип на основе расширения файла
    const extname = path.extname(fileName).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    };
    
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    // Возвращаем файл с правильным Content-Type
    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Error serving image:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
} 