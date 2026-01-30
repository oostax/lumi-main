import { NextRequest, NextResponse } from "next/server";
import { Telegraf } from "telegraf";
import { saveContactFromWebhook } from "./get-contact/route";
import { logger } from '@/lib/production-logger';


export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Инициализируем бота
export const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN || "");

// Обработчик команды /start
bot.start(async (ctx) => {
  try {
    const user = ctx.from;
    
    if (!user) {
      return ctx.reply("Не удалось получить данные пользователя.");
    }

    // Отправляем простое приветственное сообщение с кнопкой
    await ctx.reply(
      `Добро пожаловать!`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "Открыть приложение", web_app: { url: process.env.NEXTAUTH_URL || "http://localhost:3000" } }]
          ]
        }
      }
    );
  } catch (error) {
    logger.error("Error handling /start command:", error);
    ctx.reply("Произошла ошибка. Пожалуйста, попробуйте позже.");
  }
});

// Обработчик получения контакта
bot.on("contact", async (ctx) => {
  try {
    if (ctx.message && "contact" in ctx.message) {
      const contact = ctx.message.contact;
      logger.info("Received contact:", contact);
      
      if (contact.phone_number && contact.user_id) {
        // Сохраняем номер телефона для последующего использования
        saveContactFromWebhook(contact.user_id.toString(), contact.phone_number);
        
        // Получаем messageId и chatId для последующего удаления
        const messageId = ctx.message.message_id;
        const chatId = ctx.message.chat.id;
        
        // Не отправляем сообщение пользователю
        // await ctx.reply("Спасибо! Номер телефона получен.");
        
        // Запланировать удаление сообщения через 30 секунд
        setTimeout(async () => {
          try {
            // Пытаемся удалить сообщение с контактом
            await bot.telegram.deleteMessage(chatId, messageId);
            logger.info(`Successfully deleted contact message ${messageId} in chat ${chatId}`);
          } catch (deleteError) {
            logger.error(`Failed to delete contact message: ${deleteError}`);
          }
        }, 1000); // 1 секунда (было 30000 - 30 секунд)
      } else {
        // Также убираем сообщение об ошибке
        logger.info("Failed to get phone number from contact");
        // await ctx.reply("Не удалось получить номер телефона из контакта.");
      }
    }
  } catch (error) {
    logger.error("Error handling contact:", error);
    // ctx.reply("Произошла ошибка при обработке контакта.");
  }
});

// Обработчик открытия веб-приложения
bot.on("web_app_data", async (ctx) => {
  try {
    // Используем правильный тип данных из Telegraf
    if (ctx.webAppData) {
      // В Telegraf, webAppData.data это объект, который имеет метод text() для получения строки
      const dataStr = ctx.webAppData.data.text();
      logger.info("Received web app data:", dataStr);
      
      try {
        // Пробуем распарсить как JSON, если это возможно
        const jsonData = ctx.webAppData.data.json();
        logger.info("Parsed web app data:", jsonData);
      } catch (e) {
        logger.info("Data is not valid JSON");
      }
      
      await ctx.reply("Данные успешно получены!");
    } else {
      await ctx.reply("Не удалось получить данные из веб-приложения.");
    }
  } catch (error) {
    logger.error("Error handling web app data:", error);
    ctx.reply("Произошла ошибка при обработке данных.");
  }
});

// HTTP обработчик для webhook
export async function POST(req: NextRequest) {
  try {
    // Проверка Telegram webhook signature для безопасности
    const secretToken = req.headers.get('X-Telegram-Bot-Api-Secret-Token');
    
    if (secretToken !== process.env.TELEGRAM_WEBHOOK_SECRET) {
      logger.error('Invalid Telegram webhook secret token');
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    const body = await req.json();
    logger.info("Received webhook:", JSON.stringify(body));
    
    // Проверяем наличие данных контакта напрямую в данных webhook
    try {
      if (body && body.message && body.message.contact) {
        const contact = body.message.contact;
        const userId = body.message.from?.id || contact.user_id;
        
        if (contact.phone_number && userId) {
          logger.info(`Saving contact from webhook directly: ${userId} -> ${contact.phone_number}`);
          saveContactFromWebhook(userId.toString(), contact.phone_number);
          
          // Также быстро удаляем сообщение с контактом
          try {
            const messageId = body.message.message_id;
            const chatId = body.message.chat.id;
            
            if (messageId && chatId) {
              // Удаляем сообщение сразу, без задержки
              setTimeout(async () => {
                try {
                  await bot.telegram.deleteMessage(chatId, messageId);
                  logger.info(`Deleted contact message ${messageId} in chat ${chatId} from POST handler`);
                } catch (deleteError) {
                  logger.error(`Failed to delete contact message from POST handler:`, deleteError);
                }
              }, 500); // Минимальная задержка для стабильности
            }
          } catch (deleteError) {
            logger.error("Error while trying to delete contact message:", deleteError);
          }
        }
      }
    } catch (e) {
      logger.error("Error processing contact from webhook:", e);
    }
    
    // Обрабатываем update через телеграф
    await bot.handleUpdate(body);
    
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error("Error handling webhook:", error);
    return NextResponse.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}

// Для настройки webhook или тестирования
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const secret = searchParams.get("secret");
  
  // Проверка secret token для setup операций
  if (secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  
  const action = searchParams.get("action");
  
  if (action === "set_webhook") {
    // Правильно формируем URL без двойных слешей
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const webhookUrl = `${baseUrl.replace(/\/$/, "")}/api/telegram/webhook`;
    
    try {
      await bot.telegram.setWebhook(webhookUrl);
      return NextResponse.json({ 
        ok: true, 
        message: `Webhook set to: ${webhookUrl}` 
      });
    } catch (error) {
      logger.error("Error setting webhook:", error);
      return NextResponse.json(
        { error: "Failed to set webhook" },
        { status: 500 }
      );
    }
  }
  
  return NextResponse.json({ 
    ok: true, 
    message: "Telegram webhook endpoint" 
  });
} 