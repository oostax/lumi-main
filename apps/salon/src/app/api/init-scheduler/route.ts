// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { setupScheduledTasks } from "@/lib/scheduled-tasks";
import { auth } from "@/lib/auth";

// Инициализируем планировщик при загрузке сервера
let isInitialized = false;

// Функция для инициализации планировщика
async function initializeScheduler() {
  if (!isInitialized) {
    console.log("[API] Автоматическая инициализация планировщика уведомлений...");
    await setupScheduledTasks();
    isInitialized = true;
    console.log("[API] Планировщик уведомлений успешно инициализирован");
  }
}

// Вызываем функцию инициализации сразу при загрузке файла
initializeScheduler().catch(error => {
  console.error("[API] Ошибка при автоматической инициализации планировщика:", error);
});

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