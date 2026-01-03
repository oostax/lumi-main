// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { generateVerificationCode, normalizePhone, saveVerificationCode } from "@/lib/verification";
import { bot } from "@/app/api/telegram/webhook/route";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { phone, telegramId } = await req.json();

    if (!phone) {
      return NextResponse.json(
        { error: "Номер телефона не указан" },
        { status: 400 }
      );
    }

    // Нормализация номера телефона
    const normalizedPhone = normalizePhone(phone);

    // Генерация кода
    const code = generateVerificationCode();
    
    // Сохранение кода в хранилище
    saveVerificationCode(normalizedPhone, code);
    
    console.log(`Verification code for ${normalizedPhone}: ${code}`);
    
    // Проверяем, есть ли telegramId для отправки сообщения
    if (telegramId) {
      try {
        // Отправляем код в Telegram
        await bot.telegram.sendMessage(
          telegramId,
          `Ваш код подтверждения: ${code}`
        );
        
        console.log(`Verification code sent to Telegram user ${telegramId}`);
        
        return NextResponse.json({
          success: true,
          message: "Код подтверждения отправлен в Telegram",
          sentToTelegram: true
        });
      } catch (telegramError) {
        console.error("Error sending code via Telegram:", telegramError);
        
        // Если отправка через Telegram не удалась, возвращаем код в ответе
        return NextResponse.json({
          success: true,
          message: "Не удалось отправить код в Telegram, используйте код из ответа",
          sentToTelegram: false,
          code: code // Как запасной вариант
        });
      }
    } else {
      // Пытаемся найти пользователя по номеру телефона
      try {
        const user = await prisma.user.findFirst({
          where: {
            phone: normalizedPhone
          },
          select: {
            telegramId: true
          }
        });
        
        if (user && user.telegramId) {
          try {
            // Отправляем код в Telegram
            await bot.telegram.sendMessage(
              user.telegramId,
              `Ваш код подтверждения: ${code}`
            );
            
            console.log(`Verification code sent to Telegram user ${user.telegramId} (found by phone)`);
            
            return NextResponse.json({
              success: true,
              message: "Код подтверждения отправлен в Telegram",
              sentToTelegram: true
            });
          } catch (telegramError) {
            console.error("Error sending code via Telegram (found by phone):", telegramError);
          }
        }
      } catch (dbError) {
        console.error("Error finding user by phone:", dbError);
      }
      
      // Возвращаем код в ответе, если не удалось отправить через Telegram
      return NextResponse.json({
        success: true,
        message: "Код подтверждения в ответе",
        code: code // Только для демонстрации
      });
    }
    
  } catch (error) {
    console.error("Error sending verification code:", error);
    return NextResponse.json(
      { error: "Ошибка при отправке кода подтверждения" },
      { status: 500 }
    );
  }
} 