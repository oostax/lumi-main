// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from 'next/server';
import { ImageService } from '@/lib/image-service';

/**
 * GET /api/images
 * Получение списка изображений
 */
export async function GET(request: NextRequest) {
  try {
    // Получаем параметры запроса
    const searchParams = request.nextUrl.searchParams;
    const prefix = searchParams.get('prefix') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined;

    // Получаем список изображений
    const images = await ImageService.listImages({
      prefix,
      limit,
      fromCache: true
    });

    return NextResponse.json(images);
  } catch (error) {
    console.error('Error getting images:', error);
    return NextResponse.json({ error: 'Не удалось получить список изображений' }, { status: 500 });
  }
}

/**
 * POST /api/images
 * Загрузка нового изображения
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Файл не найден' }, { status: 400 });
    }

    // Получаем дополнительные параметры
    const folder = formData.get('folder') ? formData.get('folder')!.toString() : undefined;
    const fileName = formData.get('fileName') ? formData.get('fileName')!.toString() : undefined;
    
    // Проверяем тип файла
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Недопустимый тип файла. Разрешены только изображения (JPEG, PNG, GIF, WEBP)' },
        { status: 400 }
      );
    }
    
    // Загружаем изображение
    const result = await ImageService.uploadImage(file, {
      fileName,
      contentType: file.type,
      access: 'public',
      folder
    });
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error uploading image:', error);
    return NextResponse.json({ error: 'Не удалось загрузить изображение' }, { status: 500 });
  }
}

/**
 * DELETE /api/images
 * Удаление изображения
 */
export async function DELETE(request: NextRequest) {
  try {
    const { url } = await request.json();
    
    if (!url) {
      return NextResponse.json({ error: 'URL изображения не указан' }, { status: 400 });
    }
    
    await ImageService.deleteImage(url);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting image:', error);
    return NextResponse.json({ error: 'Не удалось удалить изображение' }, { status: 500 });
  }
} 