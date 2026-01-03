/**
 * Сервис миграции файлов из Vercel Blob Storage на VPS
 * 
 * Этот файл используется только на сервере (API routes)
 */

import 'server-only';
import { list, del } from '@vercel/blob';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

export interface FileMigrationStatus {
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress: number; // 0-100
  filesProcessed: number;
  totalFiles: number;
  logs: string[];
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
}

export interface FileInfo {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: Date;
}

export class FileMigrationService {
  private blobToken: string;
  private vpsStoragePath: string;

  constructor(blobToken: string, vpsStoragePath: string = '/var/www/salon-app/public/uploads') {
    this.blobToken = blobToken;
    this.vpsStoragePath = vpsStoragePath;
  }

  /**
   * Получает список всех файлов из Vercel Blob Storage
   */
  async listAllFiles(prefix?: string): Promise<FileInfo[]> {
    try {
      const allFiles: FileInfo[] = [];
      let cursor: string | undefined;

      do {
        const result = await list({
          token: this.blobToken,
          prefix,
          cursor,
          limit: 1000,
        });

        for (const blob of result.blobs) {
          allFiles.push({
            url: blob.url,
            pathname: blob.pathname,
            size: blob.size,
            uploadedAt: new Date(blob.uploadedAt),
          });
        }

        cursor = result.cursor;
      } while (cursor);

      return allFiles;
    } catch (error) {
      throw new Error(`Failed to list files: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Скачивает файл с Vercel Blob Storage
   */
  async downloadFile(fileUrl: string, localPath: string): Promise<void> {
    try {
      const response = await fetch(fileUrl);
      if (!response.ok) {
        throw new Error(`Failed to download file: ${response.statusText}`);
      }

      // Создаем директорию если не существует
      const dir = path.dirname(localPath);
      await fs.mkdir(dir, { recursive: true });

      // Скачиваем файл
      const fileStream = createWriteStream(localPath);
      if (!response.body) {
        throw new Error('Response body is null');
      }

      await pipeline(response.body as any, fileStream);
    } catch (error) {
      throw new Error(`Failed to download file: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Загружает файл на VPS (локальное хранилище)
   */
  async uploadToVPS(filePath: string, vpsPath: string): Promise<void> {
    try {
      // В реальной реализации здесь будет SSH соединение и загрузка файла
      // Для начала просто копируем локально
      const targetDir = path.dirname(vpsPath);
      await fs.mkdir(targetDir, { recursive: true });
      await fs.copyFile(filePath, vpsPath);
    } catch (error) {
      throw new Error(`Failed to upload to VPS: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Мигрирует файлы с Vercel Blob на VPS
   */
  async migrateFiles(
    files: FileInfo[],
    vpsBaseUrl: string,
    onProgress?: (progress: number, log: string) => void
  ): Promise<{
    migratedFiles: number;
    failedFiles: string[];
    urlMappings: Map<string, string>; // oldUrl -> newUrl
  }> {
    const status: FileMigrationStatus = {
      status: 'in_progress',
      progress: 0,
      filesProcessed: 0,
      totalFiles: files.length,
      logs: [],
      startedAt: new Date(),
    };

    const urlMappings = new Map<string, string>();
    const failedFiles: string[] = [];
    let migratedFiles = 0;

    try {
      onProgress?.(0, `Starting file migration: ${files.length} files to migrate...`);
      status.logs.push(`Starting file migration: ${files.length} files to migrate...`);

      // Создаем временную директорию для скачивания
      const tempDir = path.join(process.cwd(), '.migrations', 'files', Date.now().toString());
      await fs.mkdir(tempDir, { recursive: true });

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const progress = Math.floor((i / files.length) * 100);

        try {
          onProgress?.(progress, `Migrating file ${i + 1}/${files.length}: ${file.pathname}`);
          status.logs.push(`Migrating file ${i + 1}/${files.length}: ${file.pathname}`);

          // Скачиваем файл
          const tempFilePath = path.join(tempDir, file.pathname);
          await this.downloadFile(file.url, tempFilePath);

          // Загружаем на VPS
          const vpsFilePath = path.join(this.vpsStoragePath, file.pathname);
          await this.uploadToVPS(tempFilePath, vpsFilePath);

          // Создаем новый URL
          const newUrl = `${vpsBaseUrl}/uploads/${file.pathname}`;
          urlMappings.set(file.url, newUrl);

          migratedFiles++;
          status.filesProcessed = migratedFiles;
          status.progress = progress;
        } catch (error) {
          const errorMsg = `Failed to migrate file ${file.pathname}: ${error instanceof Error ? error.message : String(error)}`;
          status.logs.push(errorMsg);
          failedFiles.push(file.pathname);
        }
      }

      // Удаляем временную директорию
      await fs.rm(tempDir, { recursive: true, force: true });

      status.status = 'completed';
      status.progress = 100;
      status.completedAt = new Date();
      status.logs.push(`File migration completed: ${migratedFiles} files migrated, ${failedFiles.length} failed`);

      return {
        migratedFiles,
        failedFiles,
        urlMappings,
      };
    } catch (error) {
      status.status = 'failed';
      status.error = error instanceof Error ? error.message : String(error);
      status.logs.push(`File migration failed: ${status.error}`);
      status.completedAt = new Date();

      return {
        migratedFiles,
        failedFiles,
        urlMappings,
      };
    }
  }

  /**
   * Обновляет URL файлов в БД
   */
  async updateFileUrlsInDatabase(
    databaseUrl: string,
    urlMappings: Map<string, string>
  ): Promise<void> {
    try {
      // Обновляем URL в таблицах с изображениями
      const imageFields = [
        { table: 'User', field: 'image' },
        { table: 'Salon', field: 'image' },
        { table: 'Service', field: 'image' },
        { table: 'Employee', field: 'image' },
      ];

      for (const [oldUrl, newUrl] of urlMappings.entries()) {
        for (const { table, field } of imageFields) {
          // Используем psql для обновления
          const { exec } = require('child_process');
          const { promisify } = require('util');
          const execAsync = promisify(exec);

          await execAsync(
            `psql "${databaseUrl}" -c "UPDATE \\"${table}\\" SET \\"${field}\\" = '${newUrl}' WHERE \\"${field}\\" = '${oldUrl}';"`
          ).catch(() => {
            // Игнорируем ошибки если таблица/поле не существует или значение не найдено
          });
        }
      }
    } catch (error) {
      throw new Error(`Failed to update file URLs in database: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Полный процесс миграции файлов
   */
  async migrateAllFiles(
    vpsBaseUrl: string,
    prefix?: string,
    onProgress?: (progress: number, log: string) => void
  ): Promise<FileMigrationStatus & { urlMappings: Map<string, string> }> {
    try {
      // Получаем список всех файлов
      onProgress?.(0, 'Fetching file list from Vercel Blob Storage...');
      const files = await this.listAllFiles(prefix);

      if (files.length === 0) {
        return {
          status: 'completed',
          progress: 100,
          filesProcessed: 0,
          totalFiles: 0,
          logs: ['No files to migrate'],
          completedAt: new Date(),
          urlMappings: new Map(),
        };
      }

      // Мигрируем файлы
      const result = await this.migrateFiles(files, vpsBaseUrl, onProgress);

      return {
        status: 'completed',
        progress: 100,
        filesProcessed: result.migratedFiles,
        totalFiles: files.length,
        logs: [`Migration completed: ${result.migratedFiles} files migrated, ${result.failedFiles.length} failed`],
        completedAt: new Date(),
        urlMappings: result.urlMappings,
      };
    } catch (error) {
      return {
        status: 'failed',
        progress: 0,
        filesProcessed: 0,
        totalFiles: 0,
        logs: [`Migration failed: ${error instanceof Error ? error.message : String(error)}`],
        error: error instanceof Error ? error.message : String(error),
        completedAt: new Date(),
        urlMappings: new Map(),
      };
    }
  }
}

