import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';

const ENCRYPTION_SECRET = process.env.ENCRYPTION_SECRET_KEY || '';

if (!ENCRYPTION_SECRET) {
  console.warn('WARNING: ENCRYPTION_SECRET_KEY not set. Credentials will not be encrypted.');
}

/**
 * Generate a secure random password
 * Requirements:
 * - Minimum 12 characters
 * - Mix of uppercase, lowercase, numbers, special chars
 * - No ambiguous characters (O, 0, I, 1, l)
 */
export function generateSecurePassword(length: number = 14): string {
  const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // No O, I
  const lowercase = 'abcdefghjkmnpqrstuvwxyz'; // No i, l, o
  const numbers = '23456789'; // No 0, 1
  const special = '!@#$%^&*-_+='; // Safe special chars

  const allChars = uppercase + lowercase + numbers + special;
  let password = '';

  // Ensure we have at least one from each category
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];

  // Fill the rest randomly
  for (let i = password.length; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Shuffle the password
  return password
    .split('')
    .sort(() => Math.random() - 0.5)
    .join('');
}

/**
 * Generate demo admin email based on company slug
 * Format: demo-{slug}@salon.local
 * This ensures:
 * - Unique per company
 * - Recognizable as demo account
 * - Not a real email (uses .local TLD)
 */
export function generateDemoAdminEmail(companySlug: string): string {
  return `demo-${companySlug}@salon.local`;
}

/**
 * Hash password for secure storage
 * Uses bcrypt with salt rounds = 10
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Encrypt sensitive data using AES-256-GCM
 * Returns: base64(iv + authTag + encryptedData)
 * This ensures the password is encrypted at rest
 */
export function encryptSensitive(data: string): string {
  if (!ENCRYPTION_SECRET) {
    console.warn('Encryption not available, returning plaintext');
    return data;
  }

  try {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      Buffer.from(ENCRYPTION_SECRET.padEnd(32).slice(0, 32)),
      iv
    );

    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();
    const combined = Buffer.concat([iv, authTag, Buffer.from(encrypted, 'hex')]);

    return combined.toString('base64');
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt credentials');
  }
}

/**
 * Decrypt sensitive data
 * Expects: base64(iv + authTag + encryptedData)
 */
export function decryptSensitive(encrypted: string): string {
  if (!ENCRYPTION_SECRET) {
    console.warn('Encryption not available, returning input as-is');
    return encrypted;
  }

  try {
    const combined = Buffer.from(encrypted, 'base64');

    // Extract components
    const iv = combined.slice(0, 16);
    const authTag = combined.slice(16, 32);
    const encryptedData = combined.slice(32);

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(ENCRYPTION_SECRET.padEnd(32).slice(0, 32)),
      iv
    );

    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedData.toString('hex'), 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Failed to decrypt credentials');
  }
}

/**
 * Generate complete demo admin credentials
 * Returns object with email, plaintext password, and encrypted password
 * SECURITY: plaintext password should be sent to user immediately
 * and never stored in plaintext in database
 */
export async function generateDemoAdminCredentials(companySlug: string) {
  const email = generateDemoAdminEmail(companySlug);
  const plainPassword = generateSecurePassword(14);
  const encryptedPassword = encryptSensitive(plainPassword);

  return {
    email,
    plainPassword, // Return plaintext only for immediate display to admin
    encryptedPassword, // Store this in database
    createdAt: new Date(),
  };
}

/**
 * Verify demo admin login
 * Decrypts stored password and compares with provided password
 */
export function verifyDemoAdminPassword(
  providedPassword: string,
  encryptedStoredPassword: string
): boolean {
  try {
    const storedPassword = decryptSensitive(encryptedStoredPassword);
    return providedPassword === storedPassword;
  } catch (error) {
    console.error('Demo admin password verification error:', error);
    return false;
  }
}
