import { generatePassword } from './utils';
import bcrypt from 'bcryptjs';

/**
 * Creates admin user credentials and sends welcome email
 * NOTE: Direct database creation is now handled by orchestrate endpoint with Management API
 */
export async function createAdminUser(
  databaseUrl: string,
  adminEmail: string,
  adminName: string
): Promise<string> {
  const tempPassword = generatePassword(12);
  const hashedPassword = await bcrypt.hash(tempPassword, 10);

  // TODO: Подключиться к tenant БД и создать пользователя
  // Для этого нужно использовать отдельный Prisma Client с динамическим datasource

  console.log(`👤 Creating admin user ${adminEmail} with temp password`);

  return tempPassword;
}

/**
 * Sends welcome email to admin
 */
export async function sendWelcomeEmail(
  adminEmail: string,
  adminName: string,
  companyName: string,
  instanceUrl: string,
  tempPassword: string
): Promise<void> {
  // TODO: Реализовать отправку email через nodemailer
  console.log(`📧 Sending welcome email to ${adminEmail}`);
  console.log(`
    ========================================
    Добро пожаловать в ${companyName}!
    
    URL: ${instanceUrl}
    Email: ${adminEmail}
    Временный пароль: ${tempPassword}
    
    Пожалуйста, смените пароль после первого входа.
    ========================================
  `);
}
