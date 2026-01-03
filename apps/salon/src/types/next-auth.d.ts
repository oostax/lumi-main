import { DefaultSession } from "next-auth";
import { UserRole } from "@/generated/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      telegramId?: string;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: UserRole;
    telegramId?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    telegramId?: string;
  }
} 