import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { del } from '@vercel/blob';
import { logger } from '@/lib/production-logger';


export async function DELETE(request: Request) {
  try {
    // Проверка авторизации
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Получаем URL файла из запроса
    const { searchParams } = new URL(request.url);
    const fileUrl = searchParams.get('fileUrl');

    if (!fileUrl) {
      return NextResponse.json({ error: "No file URL provided" }, { status: 400 });
    }

    // Проверяем, является ли URL URL-ом Vercel Blob
    if (!fileUrl.includes('blob.vercel-storage.com')) {
      return NextResponse.json({ 
        success: true, 
        message: "Not a Vercel Blob URL, ignoring delete request" 
      });
    }

    // Удаляем файл из Vercel Blob
    await del(fileUrl);

    return NextResponse.json({
      success: true,
      message: "File deleted successfully"
    });
  } catch (error) {
    logger.error("Error deleting file:", error);
    return NextResponse.json(
      { error: "Failed to delete file", details: (error as Error).message },
      { status: 500 }
    );
  }
} 