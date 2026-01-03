// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { v4 as uuidv4 } from "uuid";
import { put } from '@vercel/blob';
import { uploadLogger as logger } from "@/lib/logger";

export async function POST(request: Request) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const formData = await request.formData();
    const file = formData.get("file") as File;
    
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    
    // Validate file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "File must be an image" }, { status: 400 });
    }
    
    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: "File size exceeds 2MB limit" }, { status: 400 });
    }
    
    // Get file extension
    const fileExtension = file.name.split(".").pop()?.toLowerCase();
    
    if (!fileExtension) {
      return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
    }
    
    // Generate unique filename
    const fileName = `${uuidv4()}.${fileExtension}`;

    try {
      // Используем Vercel Blob Storage для всех сред (включая development)
      const blob = await put(fileName, file, {
        access: 'public',
      });
      
      logger.info(`Successfully uploaded file: ${fileName}`, { url: blob.url });
      
      return NextResponse.json({ 
        success: true, 
        url: blob.url,
        fileName
      });
    } catch (error) {
      logger.error(`Failed to upload to storage: ${error}`);
      return NextResponse.json({ error: "Failed to upload file to storage" }, { status: 500 });
    }
  } catch (error) {
    logger.error("Error uploading file:", error);
    return NextResponse.json({ 
      error: "Failed to upload file", 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 });
  }
} 