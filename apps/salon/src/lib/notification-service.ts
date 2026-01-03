import { prisma } from "@/lib/prisma";
import { Appointment, Employee, Service, User } from "@/generated/client";

type AppointmentWithDetails = Appointment & {
  employee: Employee;
  service: Service;
  user: User;
  salon?: {
    id: string;
    name: string;
  };
};

type NotificationConfig = {
  salonId?: string;
};

export class NotificationService {
  private salonId: string;
  private settings: Record<string, unknown> | null = null;
  private telegramBotToken: string | null = null;
  
  constructor(config: NotificationConfig = {}) {
    this.salonId = config.salonId || "default";
    // Получаем токен из переменной окружения
    this.telegramBotToken = process.env.TELEGRAM_BOT_TOKEN || null;
  }
  
  /**
   * Initialize the notification service by loading settings
   */
  async init() {
    try {
      // Используем raw query для получения настроек
      const settingsResult = await prisma.$queryRaw`
        SELECT * FROM "NotificationSettings" 
        WHERE "salonId" = ${this.salonId}
        LIMIT 1
      `;
      
      // Convert result to single object
      if (Array.isArray(settingsResult) && settingsResult.length > 0) {
        this.settings = settingsResult[0];
        return true;
      }
      
      return false;
    } catch (error) {
      console.error("Error initializing notification service:", error);
      return false;
    }
  }
  
  /**
   * Правильное форматирование времени с учетом часового пояса MSK (UTC+3)
   */
  private formatTimeWithTimeZone(date: Date): string {
    // Получаем часы и минуты напрямую из UTC даты
    // так как время в базе уже хранится в UTC+3 (Москва)
    const hours = date.getUTCHours();
    const minutes = date.getUTCMinutes();
    
    // Форматируем время вручную
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
  
  /**
   * Get base URL for links in notifications
   */
  private getBaseUrl(): string {
    return process.env.NEXTAUTH_URL || process.env.VERCEL_URL || 'http://localhost:3000';
  }
  
  /**
   * Send a message to all salon administrators
   */
  private async sendAdminTelegramMessage(message: string): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }
    
    try {
      // Ищем всех пользователей с ролью ADMIN в системе
      
      // Используем прямой SQL запрос для поиска админов
      const adminUsers = await prisma.$queryRaw`
        SELECT id, name, "telegramId"
        FROM "User"
        WHERE role = 'ADMIN'
        AND "telegramId" IS NOT NULL
      `;
      
      if (!Array.isArray(adminUsers) || adminUsers.length === 0) {
        return false;
      }
      
      // Отправляем сообщение каждому администратору
      let successCount = 0;
      
      for (const admin of adminUsers) {
        try {
          const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              chat_id: admin.telegramId,
              text: message,
              parse_mode: 'HTML'
            }),
            cache: 'no-store'
          });
          
          const result = await response.json();
          
          if (result.ok) {
            successCount++;
          }
        } catch (sendError) {
          // Логируем ошибку отправки сообщения конкретному админу
          console.error(`Error sending message to admin ${admin.id}:`, sendError);
        }
      }
      
      return successCount > 0;
    } catch (error) {
      console.error("Error sending admin telegram message:", error);
      return false;
    }
  }
  
  /**
   * Send a notification about a new appointment
   */
  async notifyNewAppointment(appointment: AppointmentWithDetails) {
    try {
      // Проверка базовых настроек и разрешений
      if (!this.settings) {
        console.error("No notification settings found for salon", { salonId: this.salonId });
        return false;
      }
      
      if (!this.telegramBotToken) {
        console.error("No Telegram bot token found in environment variables");
        return false;
      }
      
      // Проверка настройки включения уведомлений о новых записях
      if (!this.settings.newAppointmentAlert) {
        console.info("New appointment alerts are disabled in settings", { salonId: this.salonId });
        return false;
      }
      
      // Форматируем данные о записи
      const appointmentDate = new Date(appointment.date);
      const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const formattedTime = this.formatTimeWithTimeZone(appointmentDate);
      
      const formattedPrice = new Intl.NumberFormat('ru-RU', { 
        style: 'currency', 
        currency: 'RUB',
        maximumFractionDigits: 0
      }).format(appointment.price);
      
      // Формируем сообщение для администраторов
      const adminMessage = `🆕 Новая запись
📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}

💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}
💰 Стоимость: ${formattedPrice}
⏱️ Длительность: ${appointment.duration} мин.
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}`;
      
      // Находим активных админов с Telegram-аккаунтами
      const adminUsers = await prisma.$queryRaw`
        SELECT id, name, "telegramId"
        FROM "User"
        WHERE role = 'ADMIN'
        AND "telegramId" IS NOT NULL
      `;
      
      // Если нет админов с привязанными Telegram-аккаунтами, логируем и завершаем
      if (!Array.isArray(adminUsers) || adminUsers.length === 0) {
        console.error("No admin users with Telegram IDs found");
        return false;
      }
      
      // Получаем базовый URL для ссылок
      const baseUrl = this.getBaseUrl();
      
      // Отправляем уведомления всем найденным администраторам
      let successCount = 0;
      const errors = [];
      
      for (const admin of adminUsers) {
        if (!admin.telegramId) continue;
        
        try {
          // Отправляем сообщение с кнопкой для просмотра записей
          const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              chat_id: admin.telegramId,
              text: adminMessage,
              parse_mode: 'HTML'
            }),
            cache: 'no-store'
          });
          
          const result = await response.json();
          
          if (result.ok) {
            successCount++;
          } else {
            errors.push({
              adminId: admin.id,
              error: result.description || 'Unknown Telegram API error'
            });
          }
        } catch (error) {
          errors.push({
            adminId: admin.id,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
      
      // Если хотя бы одному админу отправили, считаем успехом
      if (successCount > 0) {
        if (errors.length > 0) {
          console.warn(`Notification sent to ${successCount}/${adminUsers.length} admins with some errors`, { errors });
        }
        return true;
      }
      
      // Если не удалось отправить ни одному админу, логируем все ошибки
      console.error(`Failed to send notifications to any admin (${adminUsers.length} total)`, { errors });
      return false;
    } catch (error) {
      console.error("Error in notifyNewAppointment", error);
      return false;
    }
  }
  
  /**
   * Send a notification about an appointment status change
   */
  async notifyAppointmentChange(appointment: AppointmentWithDetails, oldStatus: string) {
    if (!this.settings || !this.settings.appointmentChangeAlert) return false;
    
    const statusMap: Record<string, string> = {
      PENDING: "Ожидает подтверждения",
      CONFIRMED: "Подтверждена",
      COMPLETED: "Завершена",
      CANCELLED: "Отменена",
      NO_SHOW: "Клиент не пришел"
    };
    
    const message = this.formatAppointmentMessage(
      `📝 <b>Статус записи изменен</b>\nСтарый статус: ${statusMap[oldStatus] || oldStatus}\nНовый статус: ${statusMap[appointment.status] || appointment.status}`,
      appointment
    );
    
    return this.sendTelegramMessage(message);
  }
  
  /**
   * Send a notification about an appointment cancellation
   */
  async notifyAppointmentCancellation(appointment: AppointmentWithDetails) {
    if (!this.settings || !this.settings.appointmentCancelAlert) return false;
    
    const appointmentDate = new Date(appointment.date);
    const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric' 
    });
    const formattedTime = appointmentDate.toLocaleTimeString('ru-RU', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    const message = `❌ Запись отменена клиентом

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}
💇 Услуга: ${appointment.service.name}
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}
${appointment.notes ? `📝 Причина отмены: ${appointment.notes}` : ''}`;
    
    // Отправляем уведомление администраторам с кнопкой для просмотра всех записей
    return this.sendAdminTelegramMessageWithButton(
      message,
      "Все записи",
      `${process.env.NEXTAUTH_URL}/admin/appointments`
    );
  }
  
  /**
   * Send a reminder about an upcoming appointment
   */
  async notifyAppointmentReminder(appointment: AppointmentWithDetails) {
    if (!this.settings || !this.settings.appointmentReminderAlert) return false;
    
    const message = this.formatAppointmentMessage(
      "⏰ <b>Напоминание о записи</b>",
      appointment
    );
    
    return this.sendTelegramMessage(message);
  }
  
  /**
   * Send a daily financial report
   */
  async notifyDailyReport(date: Date, totalRevenue: number, appointmentsCount: number) {
    if (!this.settings || !this.settings.dailyReportAlert) return false;
    
    const formattedDate = date.toLocaleDateString('ru-RU', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric' 
    });
    
    const formattedRevenue = new Intl.NumberFormat('ru-RU', { 
      style: 'currency', 
      currency: 'RUB',
      maximumFractionDigits: 0
    }).format(totalRevenue);
    
    const message = `
📊 <b>Ежедневный отчет за ${formattedDate}</b>

💰 <b>Общая выручка:</b> ${formattedRevenue}
📝 <b>Количество записей:</b> ${appointmentsCount}
${appointmentsCount > 0 ? `💵 <b>Средний чек:</b> ${new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(totalRevenue / appointmentsCount)}` : ''}

<i>Полный отчет доступен в панели администратора</i>
`;
    
    return this.sendTelegramMessage(message);
  }
  
  /**
   * Send a weekly financial report
   */
  async notifyWeeklyReport(startDate: Date, endDate: Date, totalRevenue: number, appointmentsCount: number) {
    if (!this.settings || !this.settings.weeklyReportAlert) return false;
    
    const formatDate = (date: Date) => date.toLocaleDateString('ru-RU', { 
      day: '2-digit', 
      month: '2-digit'
    });
    
    const formattedRevenue = new Intl.NumberFormat('ru-RU', { 
      style: 'currency', 
      currency: 'RUB',
      maximumFractionDigits: 0
    }).format(totalRevenue);
    
    const message = `
📈 <b>Еженедельный отчет (${formatDate(startDate)} - ${formatDate(endDate)})</b>

💰 <b>Общая выручка:</b> ${formattedRevenue}
📝 <b>Количество записей:</b> ${appointmentsCount}
${appointmentsCount > 0 ? `💵 <b>Средний чек:</b> ${new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(totalRevenue / appointmentsCount)}` : ''}

<i>Полный отчет доступен в панели администратора</i>
`;
    
    return this.sendTelegramMessage(message);
  }
  
  /**
   * Send a custom financial alert
   */
  async notifyFinancialAlert(title: string, message: string) {
    if (!this.settings || !this.settings.financialAlert) return false;
    
    const formattedMessage = `
💲 <b>${title}</b>

${message}
`;
    
    return this.sendTelegramMessage(formattedMessage);
  }
  
  /**
   * Format appointment message with details
   */
  private formatAppointmentMessage(prefix: string, appointment: AppointmentWithDetails): string {
    const appointmentDate = new Date(appointment.date);
    const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric' 
    });
    const formattedTime = this.formatTimeWithTimeZone(appointmentDate);
    
    const formattedPrice = new Intl.NumberFormat('ru-RU', { 
      style: 'currency', 
      currency: 'RUB',
      maximumFractionDigits: 0
    }).format(appointment.price);
    
    return `${prefix}
📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}

💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}
💰 Стоимость: ${formattedPrice}
⏱️ Длительность: ${appointment.duration} мин.
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}`;
  }
  
  /**
   * Send a message to Telegram
   */
  private async sendTelegramMessage(message: string): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }
    
    try {
      const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: this.settings?.telegramChatId,
          text: message,
          parse_mode: 'HTML'
        }),
        cache: 'no-store'
      });
      
      const result = await response.json();
      
      if (!result.ok) {
        return false;
      }
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Send a message to employee via Telegram
   */
  private async sendEmployeeTelegramMessage(employeeId: string, message: string): Promise<boolean> {
    if (!this.settings?.telegramBotToken) {
      return false;
    }
    
    try {
      // Получаем данные о настройках уведомлений сотрудника
      const employeeSettings = await prisma.$queryRaw`
        SELECT * FROM "EmployeeNotificationSettings"
        WHERE "employeeId" = ${employeeId}
        LIMIT 1
      `;
      
      if (!Array.isArray(employeeSettings) || employeeSettings.length === 0) {
        return false;
      }
      
      const settings = employeeSettings[0];
      
      // Проверяем наличие telegramChatId и настройки newAppointmentAlert
      if (!settings.telegramChatId || !settings.newAppointmentAlert) {
        return false;
      }
      
      // Отправляем сообщение сотруднику
      const response = await fetch(`https://api.telegram.org/bot${this.settings.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: settings.telegramChatId,
          text: message,
          parse_mode: 'HTML'
        }),
        cache: 'no-store'
      });
      
      const result = await response.json();
      
      if (!result.ok) {
        return false;
      }
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Notify employee about a new appointment
   */
  async notifyEmployeeNewAppointment(appointment: AppointmentWithDetails): Promise<boolean> {
    try {
      // Проверка обязательных данных
      if (!appointment.employeeId || !this.settings?.telegramBotToken) {
        console.error("Missing required data for employee notification", { 
          hasEmployeeId: !!appointment.employeeId,
          hasBotToken: !!this.settings?.telegramBotToken
        });
        return false;
      }

      // Получаем данные сотрудника, включая связанного пользователя
      const employee = await prisma.employee.findUnique({
        where: { id: appointment.employeeId },
        include: { user: true }
      });

      if (!employee) {
        console.error("Employee not found for notification", { employeeId: appointment.employeeId });
        return false;
      }

      // Получаем настройки уведомлений сотрудника
      const employeeSettings = await prisma.$queryRaw`
        SELECT * FROM "EmployeeNotificationSettings"
        WHERE "employeeId" = ${appointment.employeeId}
        LIMIT 1
      `;
      
      // Проверяем, есть ли у сотрудника настройки и telegramChatId в них
      const hasSettings = Array.isArray(employeeSettings) && employeeSettings.length > 0;
      const settings = hasSettings ? employeeSettings[0] : null;
      
      // Проверяем источники telegramId - из настроек или из модели пользователя
      const telegramChatId = settings?.telegramChatId || employee.user?.telegramId;
      
      // Проверяем, есть ли telegramId для отправки сообщения и включены ли уведомления
      if (!telegramChatId || (hasSettings && !settings.newAppointmentAlert)) {
        console.error("Missing telegramId or notifications disabled", { 
          hasTelegramId: !!telegramChatId, 
          notificationsEnabled: hasSettings ? settings.newAppointmentAlert : 'no settings'
        });
        return false;
      }
      
      // Формируем сообщение в нужном формате
      const appointmentDate = new Date(appointment.date);
      const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const formattedTime = this.formatTimeWithTimeZone(appointmentDate);
      
      const formattedPrice = new Intl.NumberFormat('ru-RU', { 
        style: 'currency', 
        currency: 'RUB',
        maximumFractionDigits: 0
      }).format(appointment.price);
      
      const appointmentMessage = `🆕 Новая запись

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}

💇 Услуга: ${appointment.service.name}
💰 Стоимость: ${formattedPrice}
⏱️ Длительность: ${appointment.duration} мин.
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}`;
      
      // Получаем базовый URL для ссылок
      const baseUrl = this.getBaseUrl();
      
      // Отправляем уведомление прямо по telegramChatId, минуя дополнительные проверки
      try {
        const response = await fetch(`https://api.telegram.org/bot${this.settings.telegramBotToken}/sendMessage`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            chat_id: telegramChatId,
            text: appointmentMessage,
            parse_mode: 'HTML'
          }),
          cache: 'no-store'
        });
        
        const result = await response.json();
        
        if (!result.ok) {
          console.error("Failed to send telegram message", { error: result.description });
          return false;
        }
        
        return true;
      } catch (error) {
        console.error("Error sending direct telegram message to employee", error);
        return false;
      }
    } catch (error) {
      console.error("Error in notifyEmployeeNewAppointment", error);
      return false;
    }
  }

  /**
   * Notify employee about appointment cancellation
   */
  async notifyEmployeeCancellation(appointment: AppointmentWithDetails): Promise<boolean> {
    try {
      // Формируем сообщение в нужном формате
      const appointmentDate = new Date(appointment.date);
      const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const formattedTime = appointmentDate.toLocaleTimeString('ru-RU', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      
      const message = `❌ Запись отменена клиентом

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}
💇 Услуга: ${appointment.service.name}
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}
${appointment.notes ? `📝 Причина отмены: ${appointment.notes}` : ''}`;
      
      // Отправляем уведомление сотруднику с кнопками для просмотра всех записей
      return await this.sendEmployeeTelegramMessageWithButtons(
        appointment.employeeId, 
        message,
        [
          {
            text: "Все записи",
            url: `/employee-dashboard/appointments`
          }
        ]
      );
    } catch (error) {
      return false;
    }
  }

  /**
   * Get telegram bot token
   */
  getTelegramBotToken(): string | null {
    return this.telegramBotToken;
  }
  
  /**
   * Send message to salon administrators
   */
  async sendMessageToAdmins(message: string): Promise<boolean> {
    return this.sendAdminTelegramMessage(message);
  }

  /**
   * Notify about appointment date change
   */
  async notifyAppointmentDateChange(appointment: AppointmentWithDetails, oldDate: Date): Promise<boolean> {
    try {
      // Форматируем старую дату
      const oldAppointmentDate = new Date(oldDate);
      const oldFormattedDate = oldAppointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const oldFormattedTime = this.formatTimeWithTimeZone(oldAppointmentDate);

      // Форматируем новую дату
      const newAppointmentDate = new Date(appointment.date);
      const newFormattedDate = newAppointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const newFormattedTime = this.formatTimeWithTimeZone(newAppointmentDate);

      // Получаем базовый URL для ссылок
      const baseUrl = this.getBaseUrl();

      // Сообщение для администраторов с кнопкой
      const adminMessage = `📅 Перенос записи

⬅️ Старая дата: ${oldFormattedDate}
⬅️ Старое время: ${oldFormattedTime}

➡️ Новая дата: ${newFormattedDate}
➡️ Новое время: ${newFormattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}
💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}`;

      // Отправляем уведомление администраторам с кнопкой для просмотра всех записей
      await this.sendAdminTelegramMessageWithButton(
        adminMessage,
        "Все записи",
        `${baseUrl}/admin/appointments`
      );

      // Сообщение для сотрудника
      const employeeMessage = `📅 Перенос записи

⬅️ Старая дата: ${oldFormattedDate}
⬅️ Старое время: ${oldFormattedTime}

➡️ Новая дата: ${newFormattedDate}
➡️ Новое время: ${newFormattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}
💇 Услуга: ${appointment.service.name}`;

      // Отправляем уведомление сотруднику
      await this.sendEmployeeTelegramMessageWithButtons(
        appointment.employeeId,
        employeeMessage,
        [
          {
            text: "Подтвердить запись",
            url: `${baseUrl}/employee-dashboard/appointments?action=confirm&id=${appointment.id}`
          }
        ]
      );

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Remind employee to complete appointment
   */
  async notifyEmployeeToCompleteAppointment(appointment: AppointmentWithDetails): Promise<boolean> {
    try {
      // Форматируем дату и время
      const appointmentDate = new Date(appointment.date);
      const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const formattedTime = this.formatTimeWithTimeZone(appointmentDate);

      // Сообщение для сотрудника
      const employeeMessage = `⏰ Напоминание о завершении записи

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}
💇 Услуга: ${appointment.service.name}
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}

Пожалуйста, отметьте, что клиент был обслужен или не явился.`;

      // Отправляем уведомление сотруднику с кнопками
      return await this.sendEmployeeTelegramMessageWithButtons(
        appointment.employeeId,
        employeeMessage,
        [
          {
            text: "Завершить запись",
            url: `/employee-dashboard/appointments?action=complete&id=${appointment.id}`
          },
          {
            text: "Клиент не пришел",
            url: `/employee-dashboard/appointments?action=noshow&id=${appointment.id}`
          }
        ]
      );
    } catch (error) {
      return false;
    }
  }

  /**
   * Send a message to Telegram chat with inline button
   */
  private async sendTelegramMessageWithButton(
    chatId: string, 
    message: string, 
    buttonText: string, 
    buttonUrl: string
  ): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }

    try {
      // Проверим, что URL имеет правильный формат (содержит домен)
      if (buttonUrl && !buttonUrl.startsWith('http')) {
        // Добавляем базовый URL, если URL относительный
        const baseUrl = this.getBaseUrl();
        buttonUrl = `${baseUrl}${buttonUrl.startsWith('/') ? '' : '/'}${buttonUrl}`;
      }
      
      const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [
              [{ text: buttonText, url: buttonUrl }]
            ]
          }
        }),
        cache: 'no-store'
      });
      
      const result = await response.json();
      
      if (!result.ok) {
        console.error("Failed to send telegram message with button", { 
          error: result.description,
          buttonUrl: buttonUrl
        });
        return false;
      }
      
      return true;
    } catch (error) {
      console.error("Error sending telegram message with button", error);
      return false;
    }
  }

  /**
   * Send a message to Telegram chat with multiple inline buttons
   */
  private async sendTelegramMessageWithButtons(
    chatId: string, 
    message: string, 
    buttons: { text: string; url: string }[]
  ): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }

    try {
      // Убедимся, что все URL для кнопок имеют правильный формат
      const baseUrl = this.getBaseUrl();
      const formattedButtons = buttons.map(button => ({
        text: button.text,
        url: button.url.startsWith('http') 
          ? button.url 
          : `${baseUrl}${button.url.startsWith('/') ? '' : '/'}${button.url}`
      }));
      
      // Преобразуем кнопки, чтобы они открывались в Telegram с обычным URL
      const inlineKeyboard = formattedButtons.map(button => [{ 
        text: button.text, 
        url: button.url 
      }]);
      
      const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: inlineKeyboard
          }
        }),
        cache: 'no-store'
      });
      
      const result = await response.json();
      
      if (!result.ok) {
        console.error("Failed to send telegram message with buttons", {
          error: result.description,
          buttons: formattedButtons
        });
        return false;
      }
      
      return true;
    } catch (error) {
      console.error("Error sending telegram message with buttons", error);
      return false;
    }
  }

  /**
   * Send a message to admin with inline button
   */
  private async sendAdminTelegramMessageWithButton(
    message: string,
    buttonText: string,
    buttonUrl: string
  ): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }
    
    try {
      // Получаем всех администраторов с Telegram ID
      
      // Используем прямой SQL запрос для поиска админов
      const adminUsers = await prisma.$queryRaw`
        SELECT id, name, "telegramId"
        FROM "User"
        WHERE role = 'ADMIN'
        AND "telegramId" IS NOT NULL
      `;
      
      if (!Array.isArray(adminUsers) || adminUsers.length === 0) {
        return false;
      }
      
      // Проверим, что URL имеет правильный формат (содержит домен)
      if (buttonUrl && !buttonUrl.startsWith('http')) {
        // Добавляем базовый URL, если URL относительный
        const baseUrl = this.getBaseUrl();
        buttonUrl = `${baseUrl}${buttonUrl.startsWith('/') ? '' : '/'}${buttonUrl}`;
      }
      
      // Отправляем сообщение каждому администратору
      let successCount = 0;
      
      for (const admin of adminUsers) {
        try {
          const success = await this.sendTelegramMessageWithButton(
            admin.telegramId,
            message,
            buttonText,
            buttonUrl
          );
          
          if (success) {
            successCount++;
          }
        } catch (error) {
          // Error handling without logs
        }
      }
      
      return successCount > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Send a message to employee with inline buttons
   */
  private async sendEmployeeTelegramMessageWithButtons(
    employeeId: string,
    message: string,
    buttons: { text: string; url: string }[]
  ): Promise<boolean> {
    if (!this.settings?.telegramBotToken) {
      return false;
    }
    
    try {
      // Получаем данные о настройках уведомлений сотрудника
      const employeeSettings = await prisma.$queryRaw`
        SELECT * FROM "EmployeeNotificationSettings"
        WHERE "employeeId" = ${employeeId}
        LIMIT 1
      `;
      
      if (!Array.isArray(employeeSettings) || employeeSettings.length === 0) {
        return false;
      }
      
      const settings = employeeSettings[0];
      
      // Проверяем наличие telegramChatId
      if (!settings.telegramChatId) {
        return false;
      }
      
      // Добавляем базовый URL к относительным URL для кнопок
      const baseUrl = this.getBaseUrl();
      const formattedButtons = buttons.map(button => ({
        text: button.text,
        url: button.url.startsWith('http') 
          ? button.url 
          : `${baseUrl}${button.url.startsWith('/') ? '' : '/'}${button.url}`
      }));
      
      // Отправляем сообщение сотруднику с кнопками
      return await this.sendTelegramMessageWithButtons(
        settings.telegramChatId,
        message,
        formattedButtons
      );
    } catch (error) {
      return false;
    }
  }

  /**
   * Send a message to client
   */
  private async sendClientTelegramMessage(telegramId: string, message: string): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }
    
    try {
      const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: telegramId,
          text: message,
          parse_mode: 'HTML'
        }),
        cache: 'no-store'
      });
      
      const result = await response.json();
      
      if (!result.ok) {
        return false;
      }
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Отправляет уведомление о подтверждении записи
   */
  async notifyAppointmentConfirmation(appointment: AppointmentWithDetails): Promise<void> {
    try {
      if (!this.telegramBotToken) {
        console.error("Telegram bot token not found in environment variables");
        return;
      }

      // Форматируем данные о записи
      const appointmentDate = new Date(appointment.date);
      const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const formattedTime = this.formatTimeWithTimeZone(appointmentDate);
      
      const formattedPrice = new Intl.NumberFormat('ru-RU', { 
        style: 'currency', 
        currency: 'RUB',
        maximumFractionDigits: 0
      }).format(appointment.price);

      // 1. Сообщение для администратора
      const adminMessage = `✅ Запись подтверждена
📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}

💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}
💰 Стоимость: ${formattedPrice}
⏱️ Длительность: ${appointment.duration} мин.
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}`;

      // Отправляем уведомление администраторам и ждем результат
      const adminNotified = await this.sendAdminTelegramMessage(adminMessage);
      console.log(`Admin notification ${adminNotified ? 'sent successfully' : 'failed'}`);

      // 2. Сообщение для клиента (если у него есть Telegram ID)
      if (appointment.user.telegramId) {
        const clientMessage = `✅ Ваша запись подтверждена!
📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}
💰 Стоимость: ${formattedPrice}
⏱️ Длительность: ${appointment.duration} мин.
${appointment.salon ? `🏢 Салон: ${appointment.salon.name}` : ''}

Ждем вас в нашем салоне!
Если у вас возникнут вопросы или вам потребуется перенести запись, 
вы можете сделать это в личном кабинете.`;

        // Отправляем уведомление клиенту и ждем результат
        const clientNotified = await this.sendClientTelegramMessage(appointment.user.telegramId, clientMessage);
        console.log(`Client notification ${clientNotified ? 'sent successfully' : 'failed'} to ID: ${appointment.user.telegramId}`);
      } else {
        console.log("Client has no Telegram ID, skipping notification");
      }
    } catch (error) {
      console.error("Error in notifyAppointmentConfirmation:", error);
    }
  }

  /**
   * Отправляет уведомление о завершении записи клиенту и администратору
   */
  async notifyAppointmentCompleted(appointment: AppointmentWithDetails): Promise<boolean> {
    if (!this.telegramBotToken) {
      console.error("Telegram bot token not found in environment variables");
      return false;
    }

    try {
      // Форматируем данные о записи
      const appointmentDate = new Date(appointment.date);
      const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
      });
      const formattedTime = this.formatTimeWithTimeZone(appointmentDate);
      
      const formattedPrice = new Intl.NumberFormat('ru-RU', { 
        style: 'currency', 
        currency: 'RUB',
        maximumFractionDigits: 0
      }).format(appointment.price);

      // 1. Сообщение для администратора
      const adminMessage = `✅ Запись завершена
📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${appointment.user.name || 'Имя не указано'}
☎️ Телефон: ${appointment.user.phone || 'Не указан'}

💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}
💰 Стоимость: ${formattedPrice}
⏱️ Длительность: ${appointment.duration} мин.`;

      // Отправляем уведомление администраторам
      this.sendAdminTelegramMessage(adminMessage)
        .catch(error => console.error("Error sending admin completion notification", error));

      // 2. Сообщение для клиента (если у него есть Telegram ID)
      if (appointment.user.telegramId) {
        const clientMessage = `✨ Ваша запись завершена!
📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

💇 Услуга: ${appointment.service.name}
👩‍💼 Мастер: ${appointment.employee.name}
💰 Стоимость: ${formattedPrice}

Благодарим вас за визит в наш салон! Будем рады видеть вас снова! 💖
Вы можете оставить отзыв о работе мастера в разделе "Мои записи" в личном кабинете.`;

        // Отправляем уведомление клиенту без кнопок
        return await this.sendClientTelegramMessage(appointment.user.telegramId, clientMessage);
      }

      return true;
    } catch (error) {
      console.error("Error in notifyAppointmentCompleted", error);
      return false;
    }
  }

  /**
   * Отправляет уведомление администраторам о новом отзыве, который нужно одобрить
   */
  async notifyAdminNewReview(review: unknown): Promise<boolean> {
    try {
      if (!this.telegramBotToken) {
        console.error("Telegram bot token not found in environment variables");
        return false;
      }

      // Получаем детали отзыва
      const reviewData = await prisma.$queryRaw`
        SELECT r.*, 
               a.id as appointment_id,
               s.name as service_name,
               e.name as employee_name,
               u.name as user_name
        FROM "Review" r
        JOIN "Appointment" a ON r."appointmentId" = a.id
        JOIN "Service" s ON a."serviceId" = s.id
        JOIN "Employee" e ON a."employeeId" = e.id
        JOIN "User" u ON a."userId" = u.id
        WHERE r.id = ${(review as { id: string }).id}
        LIMIT 1
      `;

      if (!Array.isArray(reviewData) || reviewData.length === 0) {
        console.error("Review data not found", { reviewId: (review as { id: string }).id });
        return false;
      }

      const reviewItem = reviewData[0];
      
      // Форматируем сообщение с деталями отзыва
      const stars = "⭐".repeat(reviewItem.rating);
      let message = `📝 <b>Новый отзыв от клиента</b>\n\n`;
      message += `👤 Клиент: ${reviewItem.user_name || 'Имя не указано'}\n`;
      message += `💇 Услуга: ${reviewItem.service_name}\n`;
      message += `👩‍💼 Мастер: ${reviewItem.employee_name}\n\n`;
      message += `${stars} (${reviewItem.rating}/5)\n\n`;
      
      if (reviewItem.comment) {
        message += `"<i>${reviewItem.comment}</i>"\n\n`;
      }
      
      message += `Статус: <b>${reviewItem.approved ? 'Одобрен' : 'Ожидает проверки'}</b>`;
      
      // Отправляем сообщение администраторам
      return await this.sendAdminTelegramMessage(message);
    } catch (error) {
      console.error("Error in notifyAdminNewReview", error);
      return false;
    }
  }

  /**
   * Отправляет уведомление сотруднику об одобренном отзыве
   */
  async notifyEmployeeReviewApproved(employeeId: string, review: unknown): Promise<boolean> {
    try {
      if (!this.telegramBotToken) {
        console.error("Telegram bot token not found in environment variables");
        return false;
      }

      // Получаем данные о сотруднике, включая настройки уведомлений
      const employeeData = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          notificationSettings: true
        }
      });

      if (!employeeData || !employeeData.notificationSettings?.telegramChatId) {
        console.error("Employee not found or has no telegram ID", { employeeId });
        return false;
      }

      // Получаем детали отзыва
      const reviewData = await prisma.$queryRaw`
        SELECT r.*, 
               a.id as appointment_id,
               s.name as service_name,
               u.name as user_name
        FROM "Review" r
        JOIN "Appointment" a ON r."appointmentId" = a.id
        JOIN "Service" s ON a."serviceId" = s.id
        JOIN "User" u ON a."userId" = u.id
        WHERE r.id = ${(review as { id: string }).id}
        LIMIT 1
      `;

      if (!Array.isArray(reviewData) || reviewData.length === 0) {
        console.error("Review data not found", { reviewId: (review as { id: string }).id });
        return false;
      }

      const reviewItem = reviewData[0];

      // Форматируем сообщение для сотрудника
      const stars = "⭐".repeat(reviewItem.rating);
      let message = `✨ <b>Новый отзыв на вашу работу</b> ✨\n\n`;
      message += `👤 <b>Клиент:</b> ${reviewItem.user_name || 'Аноним'}\n`;
      message += `💇 <b>Услуга:</b> ${reviewItem.service_name}\n\n`;
      message += `${stars} (${reviewItem.rating}/5)\n\n`;
      
      if (reviewItem.comment) {
        message += `"<i>${reviewItem.comment}</i>"\n\n`;
      }
      
      message += `Спасибо за отличную работу! 👏`;

      // Отправляем сообщение сотруднику без кнопки
      const chatId = employeeData.notificationSettings.telegramChatId;
      
      try {
        const response = await fetch(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            parse_mode: 'HTML'
          }),
          cache: 'no-store'
        });
        
        const result = await response.json();
        return result.ok;
      } catch (error) {
        console.error("Error sending employee review notification", error);
        return false;
      }
    } catch (error) {
      console.error("Error in notifyEmployeeReviewApproved", error);
      return false;
    }
  }

  /**
   * Отправляет уведомления о новом общем промокоде всем пользователям,
   * у которых включены уведомления о специальных предложениях (specialOffers: true)
   * @param promoCode Данные о промокоде
   */
  async notifyNewGeneralPromoCode(promoCode: {
    code: string;
    description?: string;
    discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
    discountValue: number;
    startDate: Date;
    endDate?: Date;
  }): Promise<{ success: boolean; sentCount: number }> {
    try {
      // Проверка наличия настроек и токена
      if (!this.telegramBotToken) {
        console.error("Telegram bot token not found in environment variables");
        return { success: false, sentCount: 0 };
      }

      // Найти всех пользователей с подключенным Telegram и включенными уведомлениями о спецпредложениях
      const eligibleUsers = await prisma.$queryRaw`
        SELECT u.id, u.name, u."telegramId", uns."specialOffers"
        FROM "User" u
        LEFT JOIN "UserNotificationSettings" uns ON u.id = uns."userId"
        WHERE u."telegramId" IS NOT NULL
        AND uns."specialOffers" = true
      `;

      if (!Array.isArray(eligibleUsers) || eligibleUsers.length === 0) {
        console.log("No eligible users found for promo code notification");
        return { success: true, sentCount: 0 };
      }

      // Форматируем данные промокода
      const formattedDiscount = promoCode.discountType === 'PERCENTAGE'
        ? `${promoCode.discountValue}%`
        : new Intl.NumberFormat('ru-RU', { 
            style: 'currency', 
            currency: 'RUB',
            maximumFractionDigits: 0
          }).format(promoCode.discountValue);

      // Форматируем срок действия
      const startDate = promoCode.startDate.toLocaleDateString('ru-RU');
      const endDate = promoCode.endDate 
        ? promoCode.endDate.toLocaleDateString('ru-RU')
        : 'Бессрочно';

      // Формируем сообщение
      const message = `🎁 <b>Новый промокод!</b>

Промокод: <b>${promoCode.code}</b>
${promoCode.description ? `\n${promoCode.description}\n` : ''}
💰 Скидка: ${formattedDiscount}
📅 Срок действия: с ${startDate} ${promoCode.endDate ? `по ${endDate}` : ''}

Используйте промокод при оформлении записи для получения скидки!`;

      // Отправляем уведомления всем подходящим пользователям
      let successCount = 0;
      for (const user of eligibleUsers) {
        try {
          const sent = await this.sendClientTelegramMessage(user.telegramId, message);
          if (sent) successCount++;
        } catch (error) {
          console.error(`Error sending promo notification to user ${user.id}:`, error);
        }
      }

      return { 
        success: successCount > 0, 
        sentCount: successCount 
      };
    } catch (error) {
      console.error("Error in notifyNewGeneralPromoCode:", error);
      return { success: false, sentCount: 0 };
    }
  }

  /**
   * Отправляет уведомление о новом персональном промокоде конкретному пользователю
   * @param userId ID пользователя
   * @param promoCode Данные о промокоде
   */
  async notifyNewPersonalPromoCode(
    userId: string,
    promoCode: {
      code: string;
      description?: string;
      discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
      discountValue: number;
      startDate: Date;
      endDate?: Date;
    }
  ): Promise<boolean> {
    try {
      // Проверка наличия настроек и токена
      if (!this.telegramBotToken) {
        console.error("Telegram bot token not found in environment variables");
        return false;
      }

      // Получаем данные пользователя
      const userResult = await prisma.$queryRaw`
        SELECT u.id, u.name, u."telegramId", uns."specialOffers"
        FROM "User" u
        LEFT JOIN "UserNotificationSettings" uns ON u.id = uns."userId"
        WHERE u.id = ${userId}
        AND u."telegramId" IS NOT NULL
      `;
      
      if (!Array.isArray(userResult) || userResult.length === 0) {
        console.log(`User ${userId} not found or has no Telegram ID`);
        return false;
      }
      
      const user = userResult[0];
      
      // Проверяем, подписан ли пользователь на уведомления о специальных предложениях
      if (user.specialOffers === false) {
        console.log(`User ${userId} has disabled special offers notifications`);
        return false;
      }

      // Форматируем данные промокода
      const formattedDiscount = promoCode.discountType === 'PERCENTAGE'
        ? `${promoCode.discountValue}%`
        : new Intl.NumberFormat('ru-RU', { 
            style: 'currency', 
            currency: 'RUB',
            maximumFractionDigits: 0
          }).format(promoCode.discountValue);

      // Форматируем срок действия
      const startDate = promoCode.startDate.toLocaleDateString('ru-RU');
      const endDate = promoCode.endDate 
        ? promoCode.endDate.toLocaleDateString('ru-RU')
        : 'Бессрочно';

      // Формируем сообщение
      const message = `🎁 <b>Персональный промокод специально для Вас!</b>

Промокод: <b>${promoCode.code}</b>
${promoCode.description ? `\n${promoCode.description}\n` : ''}
💰 Скидка: ${formattedDiscount}
📅 Срок действия: с ${startDate} ${promoCode.endDate ? `по ${endDate}` : ''}

Это персональный промокод только для Вас! Используйте его при оформлении записи для получения скидки!`;

      // Отправляем уведомление пользователю
      return await this.sendClientTelegramMessage(user.telegramId, message);
    } catch (error) {
      console.error(`Error in notifyNewPersonalPromoCode for user ${userId}:`, error);
      return false;
    }
  }
} 