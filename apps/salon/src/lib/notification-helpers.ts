/**
 * Helper functions for Telegram notification handling
 */

/**
 * Validate a Telegram bot token format
 * @param token The token to validate
 * @returns True if the token is in a valid format
 */
export function isValidBotToken(token?: string): boolean {
  if (!token) return false;
  
  // Bot tokens are in the format: 123456789:ABCDefGhIJKlmNoPQRsTUVwxyZ
  const botTokenRegex = /^\d+:[A-Za-z0-9_-]{35}$/;
  return botTokenRegex.test(token);
}

/**
 * Validate a Telegram chat ID format
 * @param chatId The chat ID to validate
 * @returns True if the chat ID is in a valid format
 */
export function isValidChatId(chatId?: string): boolean {
  if (!chatId) return false;
  
  // Chat IDs can be numeric (positive or negative) for groups/channels
  // Or they can be usernames starting with @
  const chatIdRegex = /^-?\d+$|^@[A-Za-z0-9_]{5,}$/;
  return chatIdRegex.test(chatId);
}

/**
 * Helper function to determine if environment is properly configured for Telegram
 * @returns True if Telegram configuration is valid
 */
export function hasValidTelegramEnvironment(): boolean {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  return isValidBotToken(botToken);
}

/**
 * Send a test message to Telegram to verify the connection
 */
export async function sendTestTelegramMessage(chatId: string): Promise<boolean> {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!isValidBotToken(botToken) || !isValidChatId(chatId)) {
      return false;
    }
    
    const testMessage = `🔔 Тест соединения\n\nЭто тестовое сообщение для проверки настроек уведомлений. Если вы его видите, значит все настроено правильно.`;
    
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: testMessage,
        parse_mode: "HTML",
      }),
    });
    
    const result = await response.json();
    return result.ok === true;
  } catch (error) {
    console.error("Failed to send test message to Telegram:", error);
    return false;
  }
} 