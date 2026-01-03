// @ts-nocheck - отключаем проверку типов для этого файла
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth-utils";
import { decrypt, isEncrypted } from "@/lib/encryption";
import bcrypt from "bcryptjs";

/**
 * Эта функция проверяет и исправляет проблемы с паролями пользователей
 * Доступ только через тайный ключ для безопасности
 *
 * В production по умолчанию отключена, чтобы избежать случайного использования.
 */
export async function GET(request: NextRequest) {
  // Полностью блокируем ручные исправления паролей в production
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: "This maintenance endpoint is disabled in production" }, { status: 403 });
  }

  const secretKey = request.nextUrl.searchParams.get("secret");

  // Защита конечной точки с помощью секретного ключа
  if (secretKey !== process.env.ADMIN_SECRET_KEY) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        password: true,
      },
    });

    const results = [];

    for (const user of users) {
      const result = { id: user.id, email: user.email, status: 'ok' };

      // Проверяем наличие пароля
      if (!user.password) {
        result.status = 'no_password';
        results.push(result);
        continue;
      }

      // Проверяем тип шифрования пароля
      let isPasswordValid = false;
      let needsFix = false;
      let decryptedPassword = null;

      try {
        // Проверяем, зашифрован ли пароль через AES
        if (isEncrypted(user.password)) {
          decryptedPassword = decrypt(user.password);
          result.encrypted = true;

          // Проверяем, является ли расшифрованный пароль bcrypt-хешем
          if (decryptedPassword && decryptedPassword.startsWith('$2')) {
            // Это нормальный случай - пароль bcrypt зашифрован с AES
            isPasswordValid = true;
          } else {
            // Пароль зашифрован AES, но не захеширован bcrypt
            needsFix = true;
            result.status = 'need_hash';
          }
        } else if (user.password.startsWith('$2')) {
          // Пароль уже захеширован bcrypt без AES шифрования
          isPasswordValid = true;
        } else {
          // Ни то, ни другое - простой текстовый пароль
          needsFix = true;
          result.status = 'plain_text';
        }

        // Исправляем пароли, которые нуждаются в исправлении
        if (needsFix && request.nextUrl.searchParams.get("fix") === "true") {
          // Решаем, какой пароль хешировать
          const passwordToHash = decryptedPassword || user.password;
          // Хешируем пароль с bcrypt
          const hashedPassword = await hashPassword(passwordToHash);

          // Обновляем пароль пользователя
          await prisma.user.update({
            where: { id: user.id },
            data: {
              password: hashedPassword,
              updatedAt: new Date()
            }
          });

          result.status = 'fixed';
        }
      } catch (error) {
        console.error(`Error processing user ${user.id}:`, error);
        result.status = 'error';
        result.error = error.message;
      }

      results.push(result);
    }

    return NextResponse.json({
      total: users.length,
      results
    });
  } catch (error) {
    console.error("Error checking user passwords:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
} 