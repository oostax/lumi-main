import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from '@/lib/logger';

// Глобальное хранилище для последних данных webhook с контактами
// В реальном приложении лучше использовать Redis или другое хранилище
const latestContacts = new Map<string, { phone: string, timestamp: number }>();

// Максимальное время хранения контакта (5 минут)
const MAX_STORAGE_TIME = 5 * 60 * 1000;

// Функция для сохранения контакта из webhook
export function saveContactFromWebhook(telegramId: string, phoneNumber: string) {
  latestContacts.set(telegramId, {
    phone: phoneNumber,
    timestamp: Date.now()
  });
  
  console.log(`Contact saved for telegramId ${telegramId}: ${phoneNumber}`);
  
  // Очистка старых данных
  cleanupOldContacts();
}

// Функция для очистки устаревших контактов
function cleanupOldContacts() {
  const now = Date.now();
  
  for (const [id, data] of latestContacts.entries()) {
    if (now - data.timestamp > MAX_STORAGE_TIME) {
      latestContacts.delete(id);
    }
  }
}

// Обработчик для запроса контакта пользователя по Telegram ID
export async function POST(req: NextRequest) {
  console.log("GET Contact API called");
  
  try {
    // Получаем тело запроса
    const body = await req.json();
    const { telegramId } = body;
    
    if (!telegramId) {
      console.log("Error: telegramId is required");
      return NextResponse.json(
        { error: "Отсутствует telegramId" },
        { status: 400 }
      );
    }
    
    console.log(`Getting contact for telegramId: ${telegramId}`);
    
    // Проверяем, есть ли уже пользователь с таким telegramId
    const user = await prisma.user.findFirst({
      where: { telegramId: String(telegramId) }
    });
    
    // Если пользователь найден и у него есть номер телефона, возвращаем его
    if (user?.phone) {
      console.log(`User found, returning phone: ${user.phone}`);
      return NextResponse.json({ phone: user.phone });
    }
    
    // Проверяем, есть ли сохраненный контакт для этого telegramId
    const savedContact = latestContacts.get(String(telegramId));
    
    if (savedContact && savedContact.phone) {
      console.log(`Found saved contact for telegramId ${telegramId}: ${savedContact.phone}`);
      
      // Сохраняем номер в базу данных для повторного использования
      if (user) {
        try {
          await prisma.user.update({
            where: { id: user.id },
            data: { phone: savedContact.phone }
          });
          console.log(`Updated user with actual phone number: ${savedContact.phone}`);
        } catch (error) {
          console.error("Error updating user with phone number:", error);
        }
      }
      
      return NextResponse.json({ phone: savedContact.phone });
    }
    
    // Если контакт не найден, сообщаем об этом клиенту
    return NextResponse.json(
      { error: "Номер телефона не найден. Пожалуйста, поделитесь своим контактом через бота." },
      { status: 404 }
    );
    
  } catch (error) {
    console.error("Error in get-contact API:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 