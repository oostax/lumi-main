/**
 * Сервис миграции данных между окружениями
 */

import 'server-only';
import { PrismaClient } from '@/generated/client';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';

const execAsync = promisify(exec);

export interface MigrationStatus {
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress: number; // 0-100
  logs: string[];
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
}

export interface DatabaseDump {
  schema: string;
  data: string;
  timestamp: Date;
}

export class MigrationService {
  /**
   * Экспортирует данные из БД источника
   */
  async exportDatabase(sourceDatabaseUrl: string): Promise<DatabaseDump> {
    const timestamp = new Date();
    const dumpDir = path.join(process.cwd(), '.migrations', timestamp.toISOString());
    await fs.mkdir(dumpDir, { recursive: true });

    try {
      // Экспорт схемы
      const schemaFile = path.join(dumpDir, 'schema.sql');
      await execAsync(
        `pg_dump "${sourceDatabaseUrl}" --schema-only --no-owner --no-acl > "${schemaFile}"`
      );

      // Экспорт данных
      const dataFile = path.join(dumpDir, 'data.sql');
      await execAsync(
        `pg_dump "${sourceDatabaseUrl}" --data-only --no-owner --no-acl > "${dataFile}"`
      );

      const schema = await fs.readFile(schemaFile, 'utf-8');
      const data = await fs.readFile(dataFile, 'utf-8');

      return {
        schema,
        data,
        timestamp,
      };
    } catch (error) {
      throw new Error(`Failed to export database: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Импортирует данные в БД назначения
   */
  async importDatabase(
    targetDatabaseUrl: string,
    dump: DatabaseDump
  ): Promise<void> {
    const dumpDir = path.join(process.cwd(), '.migrations', dump.timestamp.toISOString());
    await fs.mkdir(dumpDir, { recursive: true });

    try {
      // Сохраняем дампы во временные файлы
      const schemaFile = path.join(dumpDir, 'schema.sql');
      const dataFile = path.join(dumpDir, 'data.sql');

      await fs.writeFile(schemaFile, dump.schema);
      await fs.writeFile(dataFile, dump.data);

      // Применяем схему
      await execAsync(
        `psql "${targetDatabaseUrl}" < "${schemaFile}"`
      );

      // Импортируем данные
      await execAsync(
        `psql "${targetDatabaseUrl}" < "${dataFile}"`
      );
    } catch (error) {
      throw new Error(`Failed to import database: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Валидирует целостность данных после миграции
   */
  async validateMigration(
    sourceDatabaseUrl: string,
    targetDatabaseUrl: string
  ): Promise<{
    valid: boolean;
    errors: string[];
    stats: {
      sourceTables: number;
      targetTables: number;
      sourceRows: number;
      targetRows: number;
    };
  }> {
    const errors: string[] = [];
    const stats = {
      sourceTables: 0,
      targetTables: 0,
      sourceRows: 0,
      targetRows: 0,
    };

    try {
      // Получаем список таблиц из источника
      const sourceTablesResult = await execAsync(
        `psql "${sourceDatabaseUrl}" -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"`
      );
      stats.sourceTables = parseInt(sourceTablesResult.stdout.trim()) || 0;

      // Получаем список таблиц из назначения
      const targetTablesResult = await execAsync(
        `psql "${targetDatabaseUrl}" -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"`
      );
      stats.targetTables = parseInt(targetTablesResult.stdout.trim()) || 0;

      if (stats.sourceTables !== stats.targetTables) {
        errors.push(`Table count mismatch: source has ${stats.sourceTables}, target has ${stats.targetTables}`);
      }

      // Проверяем количество строк в основных таблицах
      const mainTables = ['User', 'Salon', 'Service', 'Appointment', 'Employee'];
      for (const table of mainTables) {
        try {
          const sourceCountResult = await execAsync(
            `psql "${sourceDatabaseUrl}" -t -c "SELECT COUNT(*) FROM \\"${table}\\";"`
          );
          const sourceCount = parseInt(sourceCountResult.stdout.trim()) || 0;
          stats.sourceRows += sourceCount;

          const targetCountResult = await execAsync(
            `psql "${targetDatabaseUrl}" -t -c "SELECT COUNT(*) FROM \\"${table}\\";"`
          );
          const targetCount = parseInt(targetCountResult.stdout.trim()) || 0;
          stats.targetRows += targetCount;

          if (sourceCount !== targetCount) {
            errors.push(`Row count mismatch in ${table}: source has ${sourceCount}, target has ${targetCount}`);
          }
        } catch (error) {
          // Таблица может не существовать, это нормально
        }
      }
    } catch (error) {
      errors.push(`Validation error: ${error instanceof Error ? error.message : String(error)}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      stats,
    };
  }

  /**
   * Обновляет URL в БД после миграции
   */
  async updateUrlsInDatabase(
    databaseUrl: string,
    oldUrl: string,
    newUrl: string
  ): Promise<void> {
    try {
      // Обновляем URL в таблице SiteSettings если есть
      await execAsync(
        `psql "${databaseUrl}" -c "UPDATE \\"SiteSettings\\" SET data = jsonb_set(data, '{baseUrl}', '"${newUrl}"'::jsonb) WHERE data->>'baseUrl' = '${oldUrl}';"`
      ).catch(() => {
        // Таблица может не существовать или не иметь такого поля
      });

      // Обновляем URL изображений в различных таблицах
      const imageFields = [
        { table: 'User', field: 'image' },
        { table: 'Salon', field: 'image' },
        { table: 'Service', field: 'image' },
        { table: 'Employee', field: 'image' },
      ];

      for (const { table, field } of imageFields) {
        await execAsync(
          `psql "${databaseUrl}" -c "UPDATE \\"${table}\\" SET \\"${field}\\" = REPLACE(\\"${field}\\", '${oldUrl}', '${newUrl}') WHERE \\"${field}\\" LIKE '%${oldUrl}%';"`
        ).catch(() => {
          // Игнорируем ошибки если таблица/поле не существует
        });
      }
    } catch (error) {
      throw new Error(`Failed to update URLs: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Полный процесс миграции БД
   */
  async migrateDatabase(
    sourceDatabaseUrl: string,
    targetDatabaseUrl: string,
    onProgress?: (progress: number, log: string) => void
  ): Promise<MigrationStatus> {
    const status: MigrationStatus = {
      status: 'in_progress',
      progress: 0,
      logs: [],
      startedAt: new Date(),
    };

    try {
      onProgress?.(0, 'Starting database migration...');
      status.logs.push('Starting database migration...');

      // Шаг 1: Экспорт данных (20%)
      onProgress?.(20, 'Exporting source database...');
      status.logs.push('Exporting source database...');
      const dump = await this.exportDatabase(sourceDatabaseUrl);
      status.progress = 20;

      // Шаг 2: Импорт схемы (40%)
      onProgress?.(40, 'Importing schema to target database...');
      status.logs.push('Importing schema to target database...');
      await this.importDatabase(targetDatabaseUrl, dump);
      status.progress = 60;

      // Шаг 3: Валидация (80%)
      onProgress?.(80, 'Validating migration...');
      status.logs.push('Validating migration...');
      const validation = await this.validateMigration(sourceDatabaseUrl, targetDatabaseUrl);
      status.progress = 80;

      if (!validation.valid) {
        status.logs.push(...validation.errors);
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      status.progress = 100;
      status.status = 'completed' as MigrationStatus['status'];
      status.completedAt = new Date();
      status.logs.push('Migration completed successfully!');

      return status;
    } catch (error) {
      status.status = 'failed' as MigrationStatus['status'];
      status.error = error instanceof Error ? error.message : String(error);
      status.logs.push(`Migration failed: ${status.error}`);
      status.completedAt = new Date();
      return status;
    }
  }
}

