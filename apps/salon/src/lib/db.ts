import { PrismaClient } from "@/generated/client";

declare global {
  // Using var is intentional here for global declaration
   
  var prisma: PrismaClient | undefined;
}

export const db = globalThis.prisma || new PrismaClient();
export const prisma = db;

if (process.env.NODE_ENV !== "production") globalThis.prisma = db; 