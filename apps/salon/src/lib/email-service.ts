/**
 * Email Service for Salon Application
 * 
 * Handles email notifications including:
 * - Password reset emails
 * - Appointment confirmations
 * - Appointment reminders
 * - Promotional emails
 */

import nodemailer from 'nodemailer';
import { logger } from './production-logger';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private isConfigured: boolean = false;

  constructor() {
    this.initialize();
  }

  private initialize() {
    const {
      SMTP_HOST,
      SMTP_PORT,
      SMTP_USER,
      SMTP_PASSWORD,
      SMTP_FROM_EMAIL,
      SMTP_FROM_NAME,
    } = process.env;

    // Check if SMTP is configured
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD) {
      logger.warn('SMTP not configured. Email sending will be disabled.');
      this.isConfigured = false;
      return;
    }

    try {
      this.transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: parseInt(SMTP_PORT),
        secure: parseInt(SMTP_PORT) === 465, // true for 465, false for other ports
        auth: {
          user: SMTP_USER,
          pass: SMTP_PASSWORD,
        },
      });

      this.isConfigured = true;
      logger.info('Email service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize email service', error);
      this.isConfigured = false;
    }
  }

  /**
   * Send an email
   */
  async sendEmail(options: EmailOptions): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      logger.warn('Email service not configured. Email not sent.', { to: options.to });
      return false;
    }

    try {
      const info = await this.transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || 'Salon'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });

      logger.info('Email sent successfully', { 
        to: options.to, 
        subject: options.subject,
        messageId: info.messageId 
      });
      
      return true;
    } catch (error) {
      logger.error('Failed to send email', error, { to: options.to });
      return false;
    }
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(email: string, resetLink: string, userName?: string): Promise<boolean> {
    const subject = 'Сброс пароля';
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .container {
              background-color: #f9f9f9;
              border-radius: 10px;
              padding: 30px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .header h1 {
              color: #4F46E5;
              margin: 0;
            }
            .content {
              background-color: white;
              padding: 25px;
              border-radius: 8px;
              margin-bottom: 20px;
            }
            .button {
              display: inline-block;
              padding: 12px 30px;
              background-color: #4F46E5;
              color: white;
              text-decoration: none;
              border-radius: 6px;
              font-weight: bold;
              margin: 20px 0;
            }
            .button:hover {
              background-color: #4338CA;
            }
            .footer {
              text-align: center;
              font-size: 12px;
              color: #666;
              margin-top: 20px;
            }
            .warning {
              background-color: #FEF3C7;
              border-left: 4px solid #F59E0B;
              padding: 15px;
              margin: 20px 0;
              border-radius: 4px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔐 Сброс пароля</h1>
            </div>
            
            <div class="content">
              <p>Здравствуйте${userName ? `, ${userName}` : ''}!</p>
              
              <p>Мы получили запрос на сброс пароля для вашей учетной записи.</p>
              
              <p>Чтобы создать новый пароль, нажмите на кнопку ниже:</p>
              
              <div style="text-align: center;">
                <a href="${resetLink}" class="button">Сбросить пароль</a>
              </div>
              
              <p>Или скопируйте и вставьте эту ссылку в браузер:</p>
              <p style="word-break: break-all; color: #4F46E5; font-size: 12px;">
                ${resetLink}
              </p>
              
              <div class="warning">
                <strong>⚠️ Важно:</strong> Эта ссылка действительна в течение 1 часа.
              </div>
              
              <p>Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо. Ваш пароль останется без изменений.</p>
            </div>
            
            <div class="footer">
              <p>Это автоматическое сообщение, пожалуйста, не отвечайте на него.</p>
              <p>&copy; ${new Date().getFullYear()} Salon App. Все права защищены.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const text = `
Здравствуйте${userName ? `, ${userName}` : ''}!

Мы получили запрос на сброс пароля для вашей учетной записи.

Чтобы создать новый пароль, перейдите по ссылке:
${resetLink}

Эта ссылка действительна в течение 1 часа.

Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.

---
Это автоматическое сообщение, пожалуйста, не отвечайте на него.
    `;

    return this.sendEmail({ to: email, subject, html, text });
  }

  /**
   * Send appointment confirmation email
   */
  async sendAppointmentConfirmation(
    email: string,
    appointmentDetails: {
      customerName: string;
      serviceName: string;
      employeeName: string;
      date: string;
      time: string;
      salonName: string;
      salonAddress: string;
    }
  ): Promise<boolean> {
    const subject = 'Подтверждение записи';
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #4F46E5; color: white; padding: 20px; text-align: center; }
            .content { background: #f9f9f9; padding: 20px; margin: 20px 0; }
            .detail { margin: 10px 0; }
            .label { font-weight: bold; color: #4F46E5; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✅ Запись подтверждена!</h1>
            </div>
            
            <div class="content">
              <p>Здравствуйте, ${appointmentDetails.customerName}!</p>
              
              <p>Ваша запись успешно подтверждена:</p>
              
              <div class="detail">
                <span class="label">Услуга:</span> ${appointmentDetails.serviceName}
              </div>
              <div class="detail">
                <span class="label">Мастер:</span> ${appointmentDetails.employeeName}
              </div>
              <div class="detail">
                <span class="label">Дата:</span> ${appointmentDetails.date}
              </div>
              <div class="detail">
                <span class="label">Время:</span> ${appointmentDetails.time}
              </div>
              <div class="detail">
                <span class="label">Салон:</span> ${appointmentDetails.salonName}
              </div>
              <div class="detail">
                <span class="label">Адрес:</span> ${appointmentDetails.salonAddress}
              </div>
              
              <p>Ждем вас! 😊</p>
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({ to: email, subject, html });
  }

  /**
   * Check if email service is configured
   */
  isEmailConfigured(): boolean {
    return this.isConfigured;
  }
}

// Export singleton instance
export const emailService = new EmailService();
