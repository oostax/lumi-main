// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { setupScheduledTasks } from "@/lib/scheduled-tasks";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Инициализируем планировщик при загрузке сервера
let isInitialized = false;
let dbInitialized = false;

// Функция для инициализации БД (запуск миграций при необходимости)
async function initializeDatabase() {
  if (dbInitialized) return;
  
  try {
    console.log("[API] Проверка инициализации БД...");
    // Пытаемся выполнить простой запрос к БД
    await prisma.siteSettings.findFirst();
    console.log("[API] БД уже инициализирована");
    dbInitialized = true;
  } catch (error) {
    // БД не инициализирована, попробуем запустить миграции
    const errorMsg = error instanceof Error ? error.message : String(error);
    if (errorMsg.includes('does not exist')) {
      console.log("[API] Таблицы не найдены, запускаем prisma db push...");
      try {
        const { execSync } = await import('child_process');
        execSync('npx prisma db push --accept-data-loss --skip-generate', {
          stdio: 'inherit',
          env: { ...process.env },
        });
        console.log("[API] Миграции успешно применены");
        dbInitialized = true;
      } catch (migrationError) {
        console.error("[API] Ошибка при запуске миграций:", migrationError);
        // Продолжаем все равно
      }
    }
  }
}

// Функция для инициализации планировщика
async function initializeScheduler() {
  if (!isInitialized) {
    console.log("[API] Автоматическая инициализация планировщика уведомлений...");
    await setupScheduledTasks();
    isInitialized = true;
    console.log("[API] Планировщик уведомлений успешно инициализирован");
  }
}

// Вызываем функции инициализации сразу при загрузке файла
Promise.all([
  initializeDatabase().catch(error => {
    console.error("[API] Ошибка при инициализации БД:", error);
  }),
  initializeScheduler().catch(error => {
    console.error("[API] Ошибка при автоматической инициализации планировщика:", error);
  })
]);

// API-маршрут для запуска планировщика вручную (если автоматический запуск не сработал)
export async function GET(request: Request) {
  try {
    // Only an admin can initialize the scheduler
    const session = await auth();

    if (!session || !session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Initialize scheduler if not already initialized
    if (!isInitialized) {
      await setupScheduledTasks();
      isInitialized = true;
      return NextResponse.json({ message: "Планировщик успешно инициализирован" });
    } else {
      return NextResponse.json({ message: "Планировщик уже был инициализирован ранее" });
    }
  } catch (error) {
    console.error("[INIT_SCHEDULER]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 