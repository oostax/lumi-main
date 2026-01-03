// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { PrismaClient } from "@/generated/client";
import { NotificationService } from "@/lib/notification-service";

/**
 * Получение списка промокодов
 * GET /api/promo-codes
 */
export async function GET() {
  try {
    // Получаем текущую сессию пользователя
    const session = await auth();

    // Проверяем, авторизован ли пользователь как администратор
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Недостаточно прав для доступа" },
        { status: 403 }
      );
    }

    // Check if the PromoCode table exists, if not create it
    let tableWasCreated = false;
    try {
      // Try to query the table
      await prisma.$executeRaw`SELECT 1 FROM "PromoCode" LIMIT 1`;
    } catch (e) {
      if ((e as any)?.message?.includes('relation "PromoCode" does not exist')) {
        // The table doesn't exist, create it
        tableWasCreated = true;
        await prisma.$executeRaw`
          -- Create enum type for discount type if it doesn't exist
          DO $$
          BEGIN
              IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DiscountType') THEN
                  CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FIXED_AMOUNT');
              END IF;
          END$$;

          -- Create PromoCode table
          CREATE TABLE "PromoCode" (
            "id" TEXT NOT NULL,
            "code" TEXT NOT NULL,
            "description" TEXT,
            "discountType" "DiscountType" NOT NULL,
            "discountValue" DOUBLE PRECISION NOT NULL,
            "maxUses" INTEGER,
            "usedCount" INTEGER NOT NULL DEFAULT 0,
            "isPersonal" BOOLEAN NOT NULL DEFAULT false,
            "startDate" TIMESTAMP(3) NOT NULL,
            "endDate" TIMESTAMP(3),
            "isActive" BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL,
            
            CONSTRAINT "PromoCode_pkey" PRIMARY KEY ("id")
          );

          -- Create unique index for promo code
          CREATE UNIQUE INDEX "PromoCode_code_key" ON "PromoCode"("code");
        `;

        // Also create the UsedPromoCode table
        await prisma.$executeRaw`
          -- Create UsedPromoCode table
          CREATE TABLE "UsedPromoCode" (
            "id" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "promoCodeId" TEXT NOT NULL,
            "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            
            CONSTRAINT "UsedPromoCode_pkey" PRIMARY KEY ("id")
          );

          -- Create unique constraint on UsedPromoCode
          CREATE UNIQUE INDEX "UsedPromoCode_userId_promoCodeId_key" ON "UsedPromoCode"("userId", "promoCodeId");

          -- Add foreign key relationships
          ALTER TABLE "UsedPromoCode" 
            ADD CONSTRAINT "UsedPromoCode_userId_fkey" 
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

          ALTER TABLE "UsedPromoCode"
            ADD CONSTRAINT "UsedPromoCode_promoCodeId_fkey" 
            FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
            
          -- Create AssignedPromoCode table for personal promo codes
          CREATE TABLE "AssignedPromoCode" (
            "id" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "promoCodeId" TEXT NOT NULL,
            "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            
            CONSTRAINT "AssignedPromoCode_pkey" PRIMARY KEY ("id")
          );

          -- Create unique constraint on AssignedPromoCode
          CREATE UNIQUE INDEX "AssignedPromoCode_userId_promoCodeId_key" ON "AssignedPromoCode"("userId", "promoCodeId");

          -- Add foreign key relationships
          ALTER TABLE "AssignedPromoCode" 
            ADD CONSTRAINT "AssignedPromoCode_userId_fkey" 
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

          ALTER TABLE "AssignedPromoCode"
            ADD CONSTRAINT "AssignedPromoCode_promoCodeId_fkey" 
            FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        `;
      } else {
        // It's another error, rethrow it
        throw e;
      }
    }

    // If the table was just created, return empty array
    if (tableWasCreated) {
      return NextResponse.json([]);
    }
    
    // Otherwise, get all promo codes
    try {
      const promoCodes = await prisma.$queryRaw`
        SELECT * FROM "PromoCode" ORDER BY "createdAt" DESC
      `;
      return NextResponse.json(promoCodes);
    } catch (err) {
      console.error("Error querying promo codes:", err);
      return NextResponse.json([]);
    }
  } catch (error) {
    console.error("[PROMO_CODES_GET]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}

/**
 * Создание нового промокода
 * POST /api/promo-codes
 */
export async function POST(request: NextRequest) {
  try {
    // Получаем текущую сессию пользователя
    const session = await auth();

    // Проверяем, авторизован ли пользователь как администратор
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Недостаточно прав для выполнения операции" },
        { status: 403 }
      );
    }

    // Получаем данные из запроса
    const body = await request.json();
    
    // Генерируем уникальный идентификатор для промокода
    const id = `promo_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    const code = body.code.toUpperCase();
    const now = new Date();
    
    try {
      // First check if the PromoCode table exists
      try {
        await prisma.$executeRaw`SELECT 1 FROM "PromoCode" LIMIT 1`;
      } catch (e) {
        // Table doesn't exist error will be handled by the GET method
        await GET();
      }
      
      // Создаем промокод с использованием прямого SQL-запроса
      await prisma.$executeRaw`
        INSERT INTO "PromoCode" (
          "id", "code", "description", "discountType", 
          "discountValue", "maxUses", "usedCount", "isPersonal", 
          "startDate", "endDate", "isActive", "createdAt", "updatedAt"
        ) VALUES (
          ${id}, ${code}, ${body.description || null}, ${body.discountType}::"DiscountType", 
          ${body.discountValue}, ${body.maxUses || null}, 0, ${body.isPersonal || false}, 
          ${new Date(body.startDate)}, ${body.endDate ? new Date(body.endDate) : null}, 
          ${body.isActive !== undefined ? body.isActive : true}, ${now}, ${now}
        )
      `;
      
      // Получаем созданный промокод
      const result = await prisma.$queryRaw`
        SELECT * FROM "PromoCode" WHERE "id" = ${id}
      `;
      
      const promoCode = Array.isArray(result) && result.length > 0 ? result[0] : null;
      
      // Отправляем уведомления о новом промокоде, если это общий промокод (не персональный)
      if (promoCode && promoCode.isActive && !promoCode.isPersonal) {
        try {
          // Инициализируем сервис уведомлений
          const notificationService = new NotificationService();
          await notificationService.init();
          
          // Отправляем уведомления о новом общем промокоде
          const notificationResult = await notificationService.notifyNewGeneralPromoCode({
            code: promoCode.code,
            description: promoCode.description,
            discountType: promoCode.discountType,
            discountValue: promoCode.discountValue,
            startDate: new Date(promoCode.startDate),
            endDate: promoCode.endDate ? new Date(promoCode.endDate) : undefined
          });
          
          console.log(`Promo code notification sent to ${notificationResult.sentCount} users`);
        } catch (notifyError) {
          console.error("Failed to send promo code notifications:", notifyError);
          // Не прерываем выполнение, так как промокод уже создан успешно
        }
      }
      
      return NextResponse.json(promoCode);
    } catch (e) {
      console.error("Error creating promo code:", e);
      throw e;
    }
  } catch (error) {
    console.error("[PROMO_CODES_POST]", error);
    
    // Проверяем, если ошибка связана с уникальностью кода
    if ((error as any).code === "23505") { // PostgreSQL duplicate key value violation
      return NextResponse.json(
        { error: "Промокод с таким кодом уже существует" },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 