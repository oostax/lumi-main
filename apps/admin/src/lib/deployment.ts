import { generatePassword } from "./utils";
import bcrypt from "bcryptjs";

/**
 * Создает новую БД PostgreSQL для компании
 * В production будет использовать Neon или Supabase API
 */
export async function createCompanyDatabase(companySlug: string): Promise<string> {
  const provider = process.env.DB_PROVIDER || "neon";
  
  if (provider === "neon" && process.env.NEON_API_KEY) {
    return await createNeonDatabase(companySlug);
  } else if (provider === "supabase" && process.env.SUPABASE_API_KEY) {
    return await createSupabaseDatabase(companySlug);
  } else {
    // Для локальной разработки возвращаем тестовый URL
    console.warn("⚠️ Database provider not configured, using mock database URL");
    return `postgresql://user:password@localhost:5432/tenant_${companySlug}`;
  }
}

/**
 * Создает БД через Neon API
 */
async function createNeonDatabase(companySlug: string): Promise<string> {
  const apiKey = process.env.NEON_API_KEY;
  
  try {
    // Создание проекта в Neon
    const response = await fetch("https://console.neon.tech/api/v2/projects", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        project: {
          name: `tenant_${companySlug}`,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Neon API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.connection_uris[0].connection_uri;
  } catch (error) {
    console.error("Error creating Neon database:", error);
    throw error;
  }
}

/**
 * Создает БД через Supabase API
 */
async function createSupabaseDatabase(companySlug: string): Promise<string> {
  const apiKey = process.env.SUPABASE_API_KEY;
  
  try {
    const response = await fetch("https://api.supabase.com/v1/projects", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: `tenant_${companySlug}`,
        organization_id: process.env.SUPABASE_ORG_ID,
        plan: "free",
        region: "eu-central-1",
      }),
    });

    if (!response.ok) {
      throw new Error(`Supabase API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.database.connection_string;
  } catch (error) {
    console.error("Error creating Supabase database:", error);
    throw error;
  }
}

/**
 * Применяет миграции к новой БД
 */
export async function applyMigrations(databaseUrl: string): Promise<void> {
  // В production здесь будет вызов prisma migrate deploy
  // Для начала - просто логирование
  console.log(`📦 Applying migrations to ${databaseUrl.replace(/postgresql:\/\/[^:]+:[^@]+@/, "postgresql://***:***@")}`);
  
  // TODO: Реализовать запуск миграций
  // Можно использовать prisma CLI программно или через exec
  // const { exec } = require('child_process');
  // exec(`DATABASE_URL="${databaseUrl}" npx prisma migrate deploy`, ...);
}

/**
 * Создает проект на Vercel и деплоит salon_app
 * @deprecated Используйте VercelAPI напрямую через API endpoints
 */
export async function deployToVercel(
  companySlug: string,
  databaseUrl: string
): Promise<string> {
  try {
    const { createVercelAPI } = await import("./vercel-api");
    const vercelAPI = createVercelAPI();

    // 1. Создание проекта
    const project = await vercelAPI.createProject({
      name: `salon-${companySlug}`,
      framework: "nextjs",
    });

    // 2. Настройка переменных окружения
    const envVars = [
      {
        key: "DATABASE_URL",
        value: databaseUrl,
        type: "encrypted" as const,
        target: ["production", "preview", "development"] as const,
      },
      {
        key: "NEXTAUTH_SECRET",
        value: generatePassword(32),
        type: "encrypted" as const,
        target: ["production", "preview", "development"] as const,
      },
      {
        key: "NEXTAUTH_URL",
        value: `https://${companySlug}.vercel.app`,
        type: "encrypted" as const,
        target: ["production"] as const,
      },
      {
        key: "STORAGE_TYPE",
        value: "vercel",
        type: "encrypted" as const,
        target: ["production", "preview", "development"] as const,
      },
    ];

    for (const envVar of envVars) {
      await vercelAPI.addEnvironmentVariable(project.id, envVar);
    }

    // 3. Деплой (требует подключение к Git репозиторию)
    // В production нужно настроить webhook или использовать Vercel CLI
    
    return `https://${companySlug}.vercel.app`;
  } catch (error) {
    console.error("Error deploying to Vercel:", error);
    throw error;
  }
}


/**
 * Создает первого ADMIN пользователя в tenant БД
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
 * Отправляет email админу компании с доступами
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

/**
 * Полный цикл развертывания компании
 */
export async function deployCompany(companyId: string, companyData: {
  slug: string;
  name: string;
  adminEmail: string;
  adminName: string;
}): Promise<{
  instanceUrl: string;
  databaseUrl: string;
  tempPassword: string;
}> {
  try {
    console.log(`🚀 Starting deployment for company: ${companyData.name}`);

    // 1. Создать БД
    console.log("📦 Step 1: Creating database...");
    const databaseUrl = await createCompanyDatabase(companyData.slug);

    // 2. Применить миграции
    console.log("🔄 Step 2: Applying migrations...");
    await applyMigrations(databaseUrl);

    // 3. Деплоить на Vercel
    console.log("☁️ Step 3: Deploying to Vercel...");
    const instanceUrl = await deployToVercel(companyData.slug, databaseUrl);

    // 4. Создать admin пользователя
    console.log("👤 Step 4: Creating admin user...");
    const tempPassword = await createAdminUser(
      databaseUrl,
      companyData.adminEmail,
      companyData.adminName
    );

    // 5. Отправить welcome email
    console.log("📧 Step 5: Sending welcome email...");
    await sendWelcomeEmail(
      companyData.adminEmail,
      companyData.adminName,
      companyData.name,
      instanceUrl,
      tempPassword
    );

    console.log(`✅ Deployment completed for ${companyData.name}`);

    return {
      instanceUrl,
      databaseUrl,
      tempPassword,
    };
  } catch (error) {
    console.error(`❌ Deployment failed for ${companyData.name}:`, error);
    throw error;
  }
}

