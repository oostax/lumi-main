import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isEncrypted, decrypt } from "@/lib/encryption";
import { logger } from '@/lib/production-logger';


export async function POST(req: NextRequest) {
  try {
    const { phone, telegramId } = await req.json();

    if (!phone) {
      return NextResponse.json(
        { error: "Номер телефона не указан" },
        { status: 400 }
      );
    }

    // Нормализация номера телефона для поиска
    let normalizedPhone = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
    
    // Расширенная нормализация номера для российских телефонов
    // Преобразуем номера, начинающиеся с 8, в формат с кодом 7
    if (normalizedPhone.startsWith("8") && normalizedPhone.length === 11) {
      normalizedPhone = "7" + normalizedPhone.substring(1);
      logger.info(`Converted phone from 8-format to 7-format: ${normalizedPhone}`);
    }
    
    // Обеспечиваем, что telegramId — строка
    const telegramIdStr = telegramId ? String(telegramId) : undefined;
    logger.info(`[CHECK API] Checking user with phone: ${normalizedPhone}, telegramId: ${telegramIdStr || 'not provided'} (type: ${typeof telegramIdStr})`);

    // Создаем варианты номеров телефона для поиска
    const phoneVariants = [
      normalizedPhone,                                                   // Как есть
      normalizedPhone.startsWith("+") ? normalizedPhone.substring(1) : normalizedPhone, // Без +
      !normalizedPhone.startsWith("+") ? `+${normalizedPhone}` : normalizedPhone,      // С +
      normalizedPhone.startsWith("7") && normalizedPhone.length === 11 ? `+${normalizedPhone}` : normalizedPhone, // +7 формат
      normalizedPhone.startsWith("+7") && normalizedPhone.length === 12 ? normalizedPhone.substring(1) : normalizedPhone // без + для +7
    ].filter((v, i, a) => a.indexOf(v) === i); // Удаляем дубликаты
    
    logger.info(`[CHECK API] Generated phone variants for search: ${JSON.stringify(phoneVariants)}`);

    // Проверяем существует ли пользователь с таким telegramId
    let user = null;
    
    if (telegramIdStr) {
      user = await prisma.user.findFirst({
        where: { telegramId: telegramIdStr }
      });
      
      if (user) {
        logger.info(`[CHECK API] User found by telegramId: ${user.id}, ${user.name}`);
        return NextResponse.json({ 
          exists: true,
          userId: user.id,
          role: user.role
        });
      }
    }

    // Если пользователь не найден по telegramId, пробуем найти по телефону
    // Загружаем всех пользователей и делаем дешифрование на стороне клиента
    const allUsers = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        telegramId: true
      }
    });
    
    // Ищем пользователя с подходящим номером телефона
    for (const currentUser of allUsers) {
      if (currentUser.phone) {
        let userPhone = currentUser.phone;
        
        // Проверяем, зашифрован ли телефон и дешифруем при необходимости
        if (isEncrypted(userPhone)) {
          userPhone = decrypt(userPhone) || "";
        }
        
        // Нормализуем телефон пользователя
        userPhone = userPhone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
        
        // Проверяем, соответствует ли телефон одному из вариантов
        if (phoneVariants.some(variant => userPhone === variant)) {
          user = currentUser;
          logger.info(`[CHECK API] User found by phone: ${user.id}, ${user.name}, phone: ${userPhone}`);
          
          // Если пользователь имеет другой telegramId или не имеет его вообще, и новый telegramId предоставлен,
          // обновляем пользователя
          if (telegramIdStr && (!user.telegramId || user.telegramId !== telegramIdStr)) {
            logger.info(`[CHECK API] Updating user ${user.id} with new telegramId: ${telegramIdStr}`);
            await prisma.user.update({
              where: { id: user.id },
              data: { telegramId: telegramIdStr }
            });
          }
          
          // Если пользователь найден, возвращаем успешный ответ
          return NextResponse.json({ 
            exists: true,
            userId: user.id,
            role: user.role
          });
        }
      }
    }

    // Если пользователь не найден, проверяем, есть ли сотрудник с таким телефоном без связанного пользователя
    const employee = await prisma.employee.findFirst({
      where: {
        OR: phoneVariants.map(p => ({ phone: p })),
        userId: null // Сотрудник без связанного пользователя
      }
    });

    if (employee) {
      logger.info(`[CHECK API] Employee found without user account: ${employee.id}, name: ${employee.name}, phone: ${employee.phone}`);
      
      // Создаем пользователя с ролью EMPLOYEE и связываем с найденным сотрудником
      const newUser = await prisma.user.create({
        data: {
          name: employee.name,
          phone: normalizedPhone,
          email: employee.email,
          telegramId: telegramIdStr,
          role: "EMPLOYEE"
        }
      });
      
      // Связываем сотрудника с новым пользователем
      await prisma.employee.update({
        where: { id: employee.id },
        data: { userId: newUser.id }
      });
      
      logger.info(`[CHECK API] Created user account for employee and linked them: userId=${newUser.id}, employeeId=${employee.id}`);
      
      // Возвращаем информацию о созданном пользователе
      return NextResponse.json({
        exists: true,
        userId: newUser.id,
        role: "EMPLOYEE",
        newlyCreated: true
      });
    }

    logger.info(`[CHECK API] No user or employee found with phone variants: ${JSON.stringify(phoneVariants)}`);
    
    // Если не найден ни пользователь, ни сотрудник - 404
    return NextResponse.json(
      { error: "Пользователь не найден" },
      { status: 404 }
    );
  } catch (error) {
    logger.error("[CHECK API] Ошибка при проверке пользователя:", error);
    return NextResponse.json(
      { error: "Ошибка на сервере при проверке пользователя" },
      { status: 500 }
    );
  }
} 