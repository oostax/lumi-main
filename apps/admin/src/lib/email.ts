/**
 * Email service for sending notifications
 * Uses Nodemailer for SMTP integration
 */

import nodemailer, { Transporter } from 'nodemailer';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

let transporter: Transporter | null = null;

/**
 * Initialize email transporter
 * Supports both real SMTP and test mode
 */
function initializeTransporter(): Transporter {
  if (transporter) {
    return transporter;
  }

  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = parseInt(process.env.SMTP_PORT || '587');
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpFrom = process.env.SMTP_FROM || 'noreply@lumi.local';

  if (smtpHost && smtpUser && smtpPass) {
    // Real SMTP configuration
    transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465, // true for 465, false for other ports
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
  } else {
    // Test mode - logs emails to console
    console.warn('SMTP credentials not configured, using test transporter');
    transporter = nodemailer.createTestAccount().then((testAccount) => {
      return nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }) as any;
  }

  return transporter;
}

/**
 * Send email
 */
export async function sendEmail(options: EmailOptions): Promise<SendEmailResult> {
  try {
    const transporter = initializeTransporter();
    const smtpFrom = process.env.SMTP_FROM || 'noreply@lumi.local';

    const result = await transporter.sendMail({
      from: smtpFrom,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    return {
      success: true,
      messageId: result.messageId,
    };
  } catch (error) {
    console.error('Failed to send email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Send welcome email to company admin
 */
export async function sendWelcomeEmail(params: {
  adminEmail: string;
  adminName: string;
  companyName: string;
  adminPassword: string;
  deploymentUrl: string;
  supportEmail?: string;
}): Promise<SendEmailResult> {
  const supportEmail = params.supportEmail || 'support@lumi.local';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4f46e5; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
        .content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
        .credentials { background: white; padding: 15px; border-left: 4px solid #4f46e5; margin: 20px 0; }
        .button { display: inline-block; background: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .footer { font-size: 12px; color: #6b7280; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Добро пожаловать в Lumi! 🎉</h1>
        </div>
        <div class="content">
          <p>Привет, ${params.adminName}!</p>
          
          <p>Ваша компания <strong>${params.companyName}</strong> успешно развернута в Lumi!</p>
          
          <h2>Учетные данные для входа:</h2>
          <div class="credentials">
            <p><strong>Email:</strong> ${params.adminEmail}</p>
            <p><strong>Пароль:</strong> ${params.adminPassword}</p>
            <p style="color: #ef4444; font-weight: bold;">⚠️ Не забудьте изменить пароль при первом входе!</p>
          </div>
          
          <p>
            <a href="${params.deploymentUrl}" class="button">Перейти в приложение</a>
          </p>
          
          <h3>Что дальше?</h3>
          <ul>
            <li>Измените пароль администратора</li>
            <li>Добавьте салоны и сотрудников</li>
            <li>Настройте параметры компании</li>
            <li>Пригласите команду</li>
          </ul>
          
          <p>Если у вас есть вопросы, свяжитесь с нами:</p>
          <p><a href="mailto:${supportEmail}">${supportEmail}</a></p>
          
          <div class="footer">
            <p>© 2024 Lumi. Все права защищены.</p>
            <p>Это письмо было отправлено в результате развертывания вашей компании. Если вы не инициировали это развертывание, пожалуйста, свяжитесь с нами.</p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `
Добро пожаловать в Lumi!

Ваша компания ${params.companyName} успешно развернута!

Учетные данные для входа:
Email: ${params.adminEmail}
Пароль: ${params.adminPassword}

⚠️ Не забудьте изменить пароль при первом входе!

URL приложения: ${params.deploymentUrl}

Если у вас есть вопросы, свяжитесь с нами: ${supportEmail}

© 2024 Lumi
  `.trim();

  return sendEmail({
    to: params.adminEmail,
    subject: `Lumi: Ваша компания "${params.companyName}" развернута!`,
    html,
    text,
  });
}

/**
 * Send deployment status email
 */
export async function sendDeploymentStatusEmail(params: {
  adminEmail: string;
  companyName: string;
  status: 'success' | 'failed';
  message: string;
  errorDetails?: string;
  supportEmail?: string;
}): Promise<SendEmailResult> {
  const supportEmail = params.supportEmail || 'support@lumi.local';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { padding: 20px; border-radius: 8px 8px 0 0; text-align: center; color: white; }
        .header.success { background: #10b981; }
        .header.failed { background: #ef4444; }
        .content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
        .details { background: white; padding: 15px; border-radius: 6px; margin: 15px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header ${params.status}">
          <h1>${params.status === 'success' ? '✅ Развертывание успешно!' : '❌ Развертывание не удалось'}</h1>
        </div>
        <div class="content">
          <p>Статус развертывания компании <strong>${params.companyName}</strong>:</p>
          
          <div class="details">
            <p>${params.message}</p>
            ${params.errorDetails ? `<p><strong>Детали ошибки:</strong></p><pre>${params.errorDetails}</pre>` : ''}
          </div>
          
          <p>Если у вас есть вопросы, свяжитесь с нами: <a href="mailto:${supportEmail}">${supportEmail}</a></p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: params.adminEmail,
    subject: `Lumi: Развертывание "${params.companyName}" - ${params.status === 'success' ? 'успешно' : 'ошибка'}`,
    html,
  });
}
