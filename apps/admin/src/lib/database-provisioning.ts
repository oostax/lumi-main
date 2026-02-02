/**
 * Database Provisioning Service
 * Handles creating schemas, running migrations, and seeding data for new tenants
 */

import { PrismaClient, TenantStrategy } from '@/generated/client';
import { logger } from './logger';

const adminPrisma = new PrismaClient();

/**
 * Get Prisma client for demo database (where tenant schemas are created)
 */
function getDemoPrismaClient(): PrismaClient {
  const demoUrl = process.env.DEMO_DATABASE_URL;
  if (!demoUrl) {
    console.warn('[DB Provisioning] DEMO_DATABASE_URL not set, using DATABASE_URL');
    return adminPrisma;
  }
  
  // Create new client for demo database
  return new PrismaClient({
    datasources: {
      db: {
        url: demoUrl,
      },
    },
  });
}

/**
 * Get the connection URL for admin database
 */
function getAdminDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return url;
}

/**
 * Create a new schema for a tenant in the shared database
 */
export async function createTenantSchema(schemaName: string): Promise<void> {
  const demoPrisma = getDemoPrismaClient();
  
  try {
    console.log(`[DB Provisioning] Creating schema: ${schemaName} in DEMO database`);
    logger.info(`Creating schema: ${schemaName} in DEMO database`);
    
    // Create schema in demo database
    await demoPrisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
    
    console.log(`[DB Provisioning] ✓ Schema created: ${schemaName}`);
    logger.info(`✓ Schema created: ${schemaName}`);
  } catch (error) {
    console.error(`[DB Provisioning] Failed to create schema ${schemaName}:`, error);
    logger.error(`Failed to create schema ${schemaName}:`, error);
    throw error;
  } finally {
    if (demoPrisma !== adminPrisma) {
      await demoPrisma.$disconnect();
    }
  }
}

/**
 * Drop a tenant schema (used for cleanup)
 */
export async function dropTenantSchema(schemaName: string): Promise<void> {
  const demoPrisma = getDemoPrismaClient();
  
  try {
    logger.info(`Dropping schema: ${schemaName} from DEMO database`);
    
    await demoPrisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
    
    logger.info(`✓ Schema dropped: ${schemaName}`);
  } catch (error) {
    logger.error(`Failed to drop schema ${schemaName}:`, error);
    throw error;
  } finally {
    if (demoPrisma !== adminPrisma) {
      await demoPrisma.$disconnect();
    }
  }
}

/**
 * Run migrations for a tenant schema
 */
export async function runTenantMigrations(schemaName: string): Promise<void> {
  try {
    console.log(`[DB Provisioning] Running migrations for schema: ${schemaName}`);
    logger.info(`Running migrations for schema: ${schemaName}`);
    
    // Set search path first
    await adminPrisma.$executeRawUnsafe(`SET search_path TO "${schemaName}"`);
    
    // Get salon schema SQL
    const salonSchema = getSalonSchemaSQL();
    
    // Execute each statement separately
    const statements = salonSchema
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);
    
    console.log(`[DB Provisioning] Executing ${statements.length} SQL statements...`);
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (statement) {
        try {
          await adminPrisma.$executeRawUnsafe(statement);
        } catch (error) {
          console.error(`[DB Provisioning] Failed at statement ${i + 1}:`, statement.substring(0, 100));
          throw error;
        }
      }
    }
    
    console.log(`[DB Provisioning] ✓ Migrations completed for schema: ${schemaName}`);
    logger.info(`✓ Migrations completed for schema: ${schemaName}`);
  } catch (error) {
    console.error(`[DB Provisioning] Failed to run migrations for ${schemaName}:`, error);
    logger.error(`Failed to run migrations for ${schemaName}:`, error);
    throw error;
  }
}

/**
 * Get the salon schema SQL
 * This is the schema that will be created for each tenant
 */
function getSalonSchemaSQL(): string {
  return `
    -- Enable extensions
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    -- Enums
    CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN', 'SUPER_ADMIN', 'EMPLOYEE');
    CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELED', 'NO_SHOW');
    CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'ONLINE', 'SPLIT');
    CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'REFUNDED');
    CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FIXED');
    CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY');
    CREATE TYPE "NotificationChannel" AS ENUM ('EMAIL', 'SMS', 'TELEGRAM', 'PUSH');
    CREATE TYPE "NotificationPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

    -- Users table
    CREATE TABLE "User" (
      "id" TEXT NOT NULL,
      "name" TEXT,
      "phone" TEXT,
      "email" TEXT,
      "password" TEXT,
      "role" "Role" NOT NULL DEFAULT 'USER',
      "isVerified" BOOLEAN NOT NULL DEFAULT false,
      "verificationToken" TEXT,
      "verificationExpires" TIMESTAMP(3),
      "lastLoginAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      "gender" "Gender",
      "birthDate" TIMESTAMP(3),
      "telegramId" TEXT,
      "telegramUsername" TEXT,
      "notes" TEXT,
      CONSTRAINT "User_pkey" PRIMARY KEY ("id")
    );

    -- Salons table
    CREATE TABLE "Salon" (
      "id" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "description" TEXT,
      "address" TEXT,
      "latitude" DOUBLE PRECISION,
      "longitude" DOUBLE PRECISION,
      "phone" TEXT,
      "email" TEXT,
      "website" TEXT,
      "logoUrl" TEXT,
      "bannerUrl" TEXT,
      "openingHours" JSONB,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      "socialMedia" JSONB,
      "amenities" TEXT[],
      CONSTRAINT "Salon_pkey" PRIMARY KEY ("id")
    );

    -- Employees table
    CREATE TABLE "Employee" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "bio" TEXT,
      "specialization" TEXT,
      "experience" INTEGER,
      "photoUrl" TEXT,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "rating" DOUBLE PRECISION DEFAULT 0,
      "reviewsCount" INTEGER DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      "salary" DECIMAL(10,2),
      "commissionRate" DECIMAL(5,2),
      "hireDate" TIMESTAMP(3),
      "color" TEXT DEFAULT '#3B82F6',
      CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
    );

    -- ServiceCategories table
    CREATE TABLE "ServiceCategory" (
      "id" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "description" TEXT,
      "icon" TEXT,
      "displayOrder" INTEGER NOT NULL DEFAULT 0,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("id")
    );

    -- Services table
    CREATE TABLE "Service" (
      "id" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "description" TEXT,
      "price" DECIMAL(10,2) NOT NULL,
      "duration" INTEGER NOT NULL,
      "categoryId" TEXT,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "imageUrl" TEXT,
      "displayOrder" INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
    );

    -- Appointments table
    CREATE TABLE "Appointment" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "salonId" TEXT NOT NULL,
      "serviceId" TEXT NOT NULL,
      "startTime" TIMESTAMP(3) NOT NULL,
      "endTime" TIMESTAMP(3) NOT NULL,
      "status" "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
      "notes" TEXT,
      "totalPrice" DECIMAL(10,2) NOT NULL,
      "paymentMethod" "PaymentMethod",
      "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
      "paidAmount" DECIMAL(10,2),
      "reminderSent" BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      "canceledAt" TIMESTAMP(3),
      "cancelReason" TEXT,
      CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
    );

    -- Reviews table
    CREATE TABLE "Review" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "salonId" TEXT NOT NULL,
      "rating" INTEGER NOT NULL,
      "comment" TEXT,
      "isVerified" BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
    );

    -- EmployeeReviews table
    CREATE TABLE "EmployeeReview" (
      "id" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "appointmentId" TEXT,
      "rating" INTEGER NOT NULL,
      "comment" TEXT,
      "isVerified" BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "EmployeeReview_pkey" PRIMARY KEY ("id")
    );

    -- EmployeeSalon junction table
    CREATE TABLE "EmployeeSalon" (
      "id" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "salonId" TEXT NOT NULL,
      "isPrimary" BOOLEAN NOT NULL DEFAULT false,
      "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "endDate" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "EmployeeSalon_pkey" PRIMARY KEY ("id")
    );

    -- ServiceEmployee junction table
    CREATE TABLE "ServiceEmployee" (
      "id" TEXT NOT NULL,
      "serviceId" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "ServiceEmployee_pkey" PRIMARY KEY ("id")
    );

    -- ServiceSalon junction table
    CREATE TABLE "ServiceSalon" (
      "id" TEXT NOT NULL,
      "serviceId" TEXT NOT NULL,
      "salonId" TEXT NOT NULL,
      "price" DECIMAL(10,2),
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "ServiceSalon_pkey" PRIMARY KEY ("id")
    );

    -- EmployeeSchedule table
    CREATE TABLE "EmployeeSchedule" (
      "id" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "salonId" TEXT NOT NULL,
      "date" TIMESTAMP(3) NOT NULL,
      "dayOfWeek" INTEGER NOT NULL,
      "startTime" TEXT NOT NULL,
      "endTime" TEXT NOT NULL,
      "isAvailable" BOOLEAN NOT NULL DEFAULT true,
      "breakStartTime" TEXT,
      "breakEndTime" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "EmployeeSchedule_pkey" PRIMARY KEY ("id")
    );

    -- SpecialDay table
    CREATE TABLE "SpecialDay" (
      "id" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "date" TIMESTAMP(3) NOT NULL,
      "isAvailable" BOOLEAN NOT NULL DEFAULT false,
      "startTime" TEXT,
      "endTime" TEXT,
      "reason" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "SpecialDay_pkey" PRIMARY KEY ("id")
    );

    -- PromoCode table
    CREATE TABLE "PromoCode" (
      "id" TEXT NOT NULL,
      "code" TEXT NOT NULL,
      "description" TEXT,
      "discountType" "DiscountType" NOT NULL DEFAULT 'PERCENTAGE',
      "discountValue" DECIMAL(10,2) NOT NULL,
      "validFrom" TIMESTAMP(3) NOT NULL,
      "validUntil" TIMESTAMP(3),
      "maxUses" INTEGER,
      "currentUses" INTEGER NOT NULL DEFAULT 0,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "minPurchaseAmount" DECIMAL(10,2),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "PromoCode_pkey" PRIMARY KEY ("id")
    );

    -- UserPromoCode table
    CREATE TABLE "UserPromoCode" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "promoCodeId" TEXT NOT NULL,
      "usedAt" TIMESTAMP(3),
      "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "UserPromoCode_pkey" PRIMARY KEY ("id")
    );

    -- SiteSettings table
    CREATE TABLE "SiteSettings" (
      "id" TEXT NOT NULL,
      "siteName" TEXT NOT NULL DEFAULT 'Beauty Salon',
      "siteDescription" TEXT,
      "logoUrl" TEXT,
      "faviconUrl" TEXT,
      "primaryColor" TEXT DEFAULT '#3B82F6',
      "secondaryColor" TEXT DEFAULT '#8B5CF6',
      "fontFamily" TEXT DEFAULT 'Inter',
      "enableBooking" BOOLEAN NOT NULL DEFAULT true,
      "enableReviews" BOOLEAN NOT NULL DEFAULT true,
      "enableBlog" BOOLEAN NOT NULL DEFAULT false,
      "socialLinks" JSONB,
      "contactEmail" TEXT,
      "contactPhone" TEXT,
      "address" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
    );

    -- Create indexes
    CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
    CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
    CREATE UNIQUE INDEX "User_telegramId_key" ON "User"("telegramId");
    CREATE INDEX "User_phone_idx" ON "User"("phone");
    CREATE INDEX "User_email_idx" ON "User"("email");
    
    CREATE UNIQUE INDEX "Employee_userId_key" ON "Employee"("userId");
    CREATE INDEX "Employee_userId_idx" ON "Employee"("userId");
    
    CREATE INDEX "Service_categoryId_idx" ON "Service"("categoryId");
    
    CREATE INDEX "Appointment_userId_idx" ON "Appointment"("userId");
    CREATE INDEX "Appointment_employeeId_idx" ON "Appointment"("employeeId");
    CREATE INDEX "Appointment_salonId_idx" ON "Appointment"("salonId");
    CREATE INDEX "Appointment_serviceId_idx" ON "Appointment"("serviceId");
    CREATE INDEX "Appointment_startTime_idx" ON "Appointment"("startTime");
    CREATE INDEX "Appointment_status_idx" ON "Appointment"("status");
    
    CREATE INDEX "Review_userId_idx" ON "Review"("userId");
    CREATE INDEX "Review_salonId_idx" ON "Review"("salonId");
    
    CREATE INDEX "EmployeeReview_employeeId_idx" ON "EmployeeReview"("employeeId");
    CREATE INDEX "EmployeeReview_userId_idx" ON "EmployeeReview"("userId");
    
    CREATE UNIQUE INDEX "EmployeeSalon_employeeId_salonId_key" ON "EmployeeSalon"("employeeId", "salonId");
    
    CREATE UNIQUE INDEX "ServiceEmployee_serviceId_employeeId_key" ON "ServiceEmployee"("serviceId", "employeeId");
    
    CREATE UNIQUE INDEX "ServiceSalon_serviceId_salonId_key" ON "ServiceSalon"("serviceId", "salonId");
    
    CREATE INDEX "EmployeeSchedule_employeeId_idx" ON "EmployeeSchedule"("employeeId");
    CREATE INDEX "EmployeeSchedule_date_idx" ON "EmployeeSchedule"("date");
    
    CREATE INDEX "SpecialDay_employeeId_idx" ON "SpecialDay"("employeeId");
    CREATE INDEX "SpecialDay_date_idx" ON "SpecialDay"("date");
    
    CREATE UNIQUE INDEX "PromoCode_code_key" ON "PromoCode"("code");
    
    CREATE UNIQUE INDEX "UserPromoCode_userId_promoCodeId_key" ON "UserPromoCode"("userId", "promoCodeId");

    -- Add foreign keys
    ALTER TABLE "Employee" ADD CONSTRAINT "Employee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "Service" ADD CONSTRAINT "Service_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ServiceCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "Review" ADD CONSTRAINT "Review_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "EmployeeReview" ADD CONSTRAINT "EmployeeReview_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "EmployeeReview" ADD CONSTRAINT "EmployeeReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "EmployeeReview" ADD CONSTRAINT "EmployeeReview_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    ALTER TABLE "EmployeeSalon" ADD CONSTRAINT "EmployeeSalon_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "EmployeeSalon" ADD CONSTRAINT "EmployeeSalon_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "ServiceEmployee" ADD CONSTRAINT "ServiceEmployee_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "ServiceEmployee" ADD CONSTRAINT "ServiceEmployee_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "ServiceSalon" ADD CONSTRAINT "ServiceSalon_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "ServiceSalon" ADD CONSTRAINT "ServiceSalon_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "EmployeeSchedule" ADD CONSTRAINT "EmployeeSchedule_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "EmployeeSchedule" ADD CONSTRAINT "EmployeeSchedule_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "SpecialDay" ADD CONSTRAINT "SpecialDay_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "UserPromoCode" ADD CONSTRAINT "UserPromoCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "UserPromoCode" ADD CONSTRAINT "UserPromoCode_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  `;
}

/**
 * Seed demo data for a tenant
 */
export async function seedTenantDemoData(
  schemaName: string,
  companyName: string,
  industry?: string
): Promise<void> {
  try {
    console.log(`[DB Provisioning] Seeding demo data for schema: ${schemaName}`);
    logger.info(`Seeding demo data for schema: ${schemaName}`);
    
    // Set search path to tenant schema
    await demoPrisma.$executeRawUnsafe(`SET search_path TO "${schemaName}"`);
    
    // Execute each INSERT separately
  const demoPrisma = getDemoPrismaClient();

    const escapedName = companyName.replace(/'/g, "''");
    const tenantSlug = schemaName.replace('tenant_', '');
    
    // Generate industry-specific content
    const industryContent = getIndustryContent(industry || 'BEAUTY');
    
    // 1. Insert site settings
    await demoPrisma.$executeRawUnsafe(`
      INSERT INTO "SiteSettings" (id, "siteName", "siteDescription", "createdAt", "updatedAt")
      VALUES (
        gen_random_uuid()::text,
        '${escapedName}',
        '${industryContent.description.replace(/'/g, "''")}',
        NOW(),
        NOW()
      )
    `);

    // 2. Insert demo salon
    await demoPrisma.$executeRawUnsafe(`
      INSERT INTO "Salon" (id, name, description, address, phone, "isActive", "createdAt", "updatedAt")
      VALUES (
        gen_random_uuid()::text,
        '${escapedName} Main Location',
        'Our main salon location with experienced staff',
        '123 Beauty Street, City Center',
        '+1234567890',
        true,
        NOW(),
        NOW()
      )
    `);

    // 3. Insert demo admin user
    await demoPrisma.$executeRawUnsafe(`
      INSERT INTO "User" (id, name, email, phone, password, role, "isVerified", "createdAt", "updatedAt")
      VALUES (
        gen_random_uuid()::text,
        'Demo Admin',
        'admin@${tenantSlug}.demo',
        '+1000000000',
        '$2a$10$demo.hashed.password.placeholder',
        'ADMIN',
        true,
        NOW(),
        NOW()
      )
    `);

    // 4. Insert service categories (industry-specific)
    const categories = industryContent.categories;
    const categoryInserts = categories.map((cat, idx) => 
      `(gen_random_uuid()::text, '${cat.name.replace(/'/g, "''")}', '${cat.description.replace(/'/g, "''")}', '${cat.icon}', ${idx + 1}, true, NOW(), NOW())`
    ).join(',\n        ');
    
    await demoPrisma.$executeRawUnsafe(`
      INSERT INTO "ServiceCategory" (id, name, description, icon, "displayOrder", "isActive", "createdAt", "updatedAt")
      VALUES
        ${categoryInserts}
    `);

    // 5. Insert sample services (industry-specific)
    const services = industryContent.services;
    const serviceInserts = services.map((service, idx) => {
      const category = categories[service.categoryIndex];
      return `
      SELECT
        gen_random_uuid()::text,
        '${service.name.replace(/'/g, "''")}',
        '${service.description.replace(/'/g, "''")}',
        ${service.price},
        ${service.duration},
        (SELECT id FROM "ServiceCategory" WHERE name = '${category.name.replace(/'/g, "''")}' LIMIT 1),
        true,
        ${idx + 1},
        NOW(),
        NOW()`;
    }).join('\n      UNION ALL\n');
    
    await demoPrisma.$executeRawUnsafe(`
      INSERT INTO "Service" (id, name, description, price, duration, "categoryId", "isActive", "displayOrder", "createdAt", "updatedAt")
      ${serviceInserts}
    `);
    
    console.log(`[DB Provisioning] ✓ Demo data seeded for schema: ${schemaName}`);
    logger.info(`✓ Demo data seeded for schema: ${schemaName}`);
  } catch (error) {
    console.error(`[DB Provisioning] Failed to seed demo data for ${schemaName}:`, error);
    logger.error(`Failed to seed demo data for ${schemaName}:`, error);
    throw error;
  }
}

/**
 * Provision complete database for a tenant based on strategy
 */
export async function provisionTenantDatabase(
  companyId: string,
  slug: string,
  strategy: TenantStrategy,
  companyName: string,
  industry?: string
): Promise<{
  databaseUrl?: string;
  schemaName?: string;
  projectId?: string;
}> {
  try {
    console.log(`[DB Provisioning] Starting provisioning for: ${slug} with strategy: ${strategy}`);
    logger.info(`Provisioning database for tenant: ${slug} with strategy: ${strategy}`);
    
    switch (strategy) {
      case 'SHARED':
        // For SHARED strategy, no additional setup needed
        // RLS policies would be applied at application level
        logger.info(`✓ Tenant ${slug} using SHARED database (no provisioning needed)`);
        return {};
        
      case 'SCHEMA': {
        // Create dedicated schema
        const schemaName = `tenant_${slug}`;
        
        await createTenantSchema(schemaName);
        await runTenantMigrations(schemaName);
        await seedTenantDemoData(schemaName, companyName, industry);
        
        logger.info(`✓ Tenant ${slug} provisioned with SCHEMA strategy: ${schemaName}`);
        return { schemaName };
      }
        
      case 'DEDICATED': {
        // For DEDICATED strategy, create a new Supabase project
        console.log(`[DB Provisioning] DEDICATED strategy for tenant: ${slug}`);
        logger.info(`Creating dedicated Supabase project for tenant: ${slug}`);
        
        // This would require Supabase Management API
        // For now, return placeholder indicating dedicated DB is needed
        const projectName = `${slug}-prod`;
        
        logger.warn(`DEDICATED strategy requires manual Supabase project creation: ${projectName}`);
        console.log(`[DB Provisioning] ⚠️  DEDICATED strategy requires Supabase Management API`);
        console.log(`[DB Provisioning] Project name: ${projectName}`);
        
        // Return empty to indicate this needs to be completed manually
        // In production, this would call Supabase Management API:
        // const { createSupabaseProject } = await import('./supabase-management');
        // const project = await createSupabaseProject(slug, companyName);
        // return { databaseUrl: project.url, projectId: project.id };
        
        return { projectId: projectName };
      }
        
      default:
        throw new Error(`Unknown database strategy: ${strategy}`);
    }
  } catch (error) {
    logger.error(`Failed to provision database for tenant ${slug}:`, error);
    throw error;
  }
}

/**
 * Cleanup tenant database resources
 */
export async function cleanupTenantDatabase(
  slug: string,
  strategy: TenantStrategy,
  schemaName?: string,
  projectId?: string
): Promise<void> {
  try {
    logger.info(`Cleaning up database for tenant: ${slug}`);
    
    switch (strategy) {
      case 'SHARED':
        // For SHARED, would need to delete all tenant data
        logger.info(`Cleaning up SHARED data for tenant: ${slug}`);
        // TODO: Implement data deletion with tenant filter
        break;
        
      case 'SCHEMA':
        if (schemaName) {
          await dropTenantSchema(schemaName);
          logger.info(`✓ Schema dropped for tenant: ${slug}`);
        }
        break;
        
      case 'DEDICATED':
        // Would delete Supabase project
        logger.warn(`DEDICATED cleanup not yet implemented for tenant: ${slug}`);
        break;
    }
  } catch (error) {
    logger.error(`Failed to cleanup database for tenant ${slug}:`, error);
    throw error;
  }
}

/**
 * Get industry-specific content for demo data
 */
function getIndustryContent(industry: string) {
  switch (industry) {
    case 'BEAUTY':
      return {
        description: 'Welcome to our Beauty Salon - Your premier beauty destination',
        categories: [
          { name: 'Haircuts', description: 'Professional haircut services', icon: '✂️' },
          { name: 'Coloring', description: 'Hair coloring and highlights', icon: '🎨' },
          { name: 'Styling', description: 'Hair styling and treatments', icon: '💇' },
          { name: 'Nails', description: 'Manicure and pedicure services', icon: '💅' },
        ],
        services: [
          { name: 'Basic Haircut', description: 'Classic haircut with styling', price: 2500, duration: 30, categoryIndex: 0 },
          { name: 'Full Color', description: 'Complete hair coloring service', price: 7500, duration: 120, categoryIndex: 1 },
          { name: 'Manicure', description: 'Classic manicure with polish', price: 1500, duration: 45, categoryIndex: 3 },
        ],
      };
    
    case 'FITNESS':
      return {
        description: 'Welcome to our Fitness Club - Your path to health and strength',
        categories: [
          { name: 'Personal Training', description: 'Individual training sessions', icon: '💪' },
          { name: 'Group Classes', description: 'Group fitness classes', icon: '🏃' },
          { name: 'Yoga & Pilates', description: 'Mind-body wellness', icon: '🧘' },
          { name: 'Massage', description: 'Sports and recovery massage', icon: '💆' },
        ],
        services: [
          { name: 'Personal Training Session', description: '1-on-1 training with certified coach', price: 3000, duration: 60, categoryIndex: 0 },
          { name: 'Group Fitness Class', description: 'High-energy group workout', price: 800, duration: 45, categoryIndex: 1 },
          { name: 'Yoga Session', description: 'Relaxing yoga practice', price: 1000, duration: 60, categoryIndex: 2 },
        ],
      };
    
    case 'MEDICINE':
      return {
        description: 'Welcome to our Medical Clinic - Professional healthcare services',
        categories: [
          { name: 'Consultation', description: 'Doctor consultations', icon: '🩺' },
          { name: 'Diagnostics', description: 'Medical tests and diagnostics', icon: '🔬' },
          { name: 'Therapy', description: 'Treatment procedures', icon: '💉' },
          { name: 'Prevention', description: 'Preventive care', icon: '🛡️' },
        ],
        services: [
          { name: 'General Practitioner', description: 'Consultation with GP', price: 2000, duration: 30, categoryIndex: 0 },
          { name: 'Blood Test', description: 'Complete blood count', price: 1500, duration: 15, categoryIndex: 1 },
          { name: 'Physical Therapy', description: 'Therapeutic massage session', price: 2500, duration: 45, categoryIndex: 2 },
        ],
      };
    
    default:
      return getIndustryContent('BEAUTY');
  }
}
