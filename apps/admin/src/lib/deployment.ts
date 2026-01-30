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

  // NOTE: Admin user creation is now handled automatically by the salon app
  // on first login using the generated credentials stored in company record
  // See: apps/salon/src/app/api/auth for auto-creation logic

  console.log(`👤 Admin user credentials generated for ${adminEmail}`);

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
  // NOTE: Email sending requires SMTP configuration
  // For production, configure SMTP_* environment variables
  // Email service can be integrated with nodemailer or SendGrid
  console.log(`📧 Welcome email prepared for ${adminEmail}`);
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
