import dotenv from "dotenv";
import path from "path";
import { PrismaClient } from "../src/generated/client";
import bcrypt from "bcryptjs";

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting salon seed...");

  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@salon.local";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "TestPassword123!";
  const name = process.env.SEED_ADMIN_NAME ?? "Salon Admin";

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    console.log(`✓ Admin user already exists: ${email}`);
    console.log(`📧 Email: ${email}`);
    console.log(`⚠️  Use your existing password or reset it`);
    console.log("");
    console.log("Login URL: http://localhost:3000/login");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      role: "ADMIN",
    },
  });

  console.log("✅ Admin user created successfully!");
  console.log("📧 Email:", email);
  console.log("🔐 Password:", password);
  console.log("⚠️  CHANGE THIS PASSWORD IN PRODUCTION!");
  console.log("");
  console.log("Login URL: http://localhost:3000/login");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
