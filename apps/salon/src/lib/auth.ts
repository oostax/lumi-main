// @ts-nocheck - Отключаем проверку типов для этого файла из-за конфликта версий пакетов

import { PrismaAdapter } from "@auth/prisma-adapter";
import { DefaultSession, NextAuthConfig } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { JWT } from "next-auth/jwt";
import NextAuth from "next-auth";
import { User as PrismaUser } from "@/generated/client";
import { User } from "next-auth";
import type { Adapter, AdapterUser } from "@auth/core/adapters";

import { prisma } from "@/lib/prisma";
import { verifyPassword } from "./auth-utils";
import { UserRole } from "@/generated/client";
import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { AdapterAccount, AdapterSession } from "next-auth/adapters";
import { enforceSessionLimit } from "@/lib/security/session-manager";

// Определяем интерфейс для учетных данных
interface Credentials {
  email: string;
  password: string;
  telegramId?: string;
  forceEmployee?: string;
}

// Расширяем типы NextAuth
declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string;
      role: string;
      telegramId?: string;
    } & DefaultSession["user"];
  }

  interface User {
    role: string;
    telegramId?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: string;
    telegramId?: string;
  }
}

// Define type for data with emailVerified field
interface UserDataWithEmailVerified {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  emailVerified?: Date | null;
  [key: string]: any;
}

// Create a custom PrismaAdapter to handle the emailVerified field
// @ts-ignore - Игнорируем ошибки типов для адаптера, так как они связаны с конфликтом версий пакетов
const customPrismaAdapter = (p = prisma): Adapter => {
  const standardAdapter = PrismaAdapter(p);

  return {
    ...standardAdapter,
    createUser: (data: UserDataWithEmailVerified) => {
      // Remove emailVerified field as it doesn't exist in our schema
      const { emailVerified, ...userData } = data;
      // Return as AdapterUser to satisfy the type constraints
      return p.user.create({
        data: userData
      }).then(user => {
        // Cast to AdapterUser by adding the missing field
        return {
          ...user,
          emailVerified: null
        } as AdapterUser;
      });
    },
  };
};

// Создаем адаптер с учетом нашей схемы Prisma
const adapter = PrismaAdapter(prisma) as Adapter;

// Расширяем адаптер для поддержки дополнительных полей
const extendedAdapter: Adapter = {
  ...adapter,
  createUser: async (data) => {
    // Создаем пользователя с ролью CLIENT по умолчанию
    const user = await prisma.user.create({
      data: {
        ...data,
        role: "CLIENT",
      },
    });

    return {
      ...user,
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      name: user.name,
      image: user.image,
      role: user.role,
    };
  },
};

// Create auth config conforming to the expected type
export const authConfig: NextAuthConfig = {
  adapter: extendedAdapter,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  // Секрет аутентификации: в production обязателен, без дефолтов
  secret: (() => {
    const secret = process.env.NEXTAUTH_SECRET;

    if (!secret) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("[Auth] NEXTAUTH_SECRET is not set in production environment");
      }
      console.warn('[Auth] NEXTAUTH_SECRET is not set, using weak dev-only fallback. DO NOT USE IN PRODUCTION.');
      return "dev-only-nextauth-secret";
    }

    return secret;
  })(),
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        telegramId: { label: "TelegramID", type: "text" },
        forceEmployee: { label: "Force Employee", type: "text" },
      },
      async authorize(credentials) {
        try {
          // Авторизация по Telegram ID (если указан)
          if (credentials?.telegramId) {
            // Нормализация telegramId
            const telegramIdStr = String(credentials.telegramId).trim();

            // Проверка на принудительную авторизацию сотрудника
            const forceEmployee = credentials?.forceEmployee === "true";

            // Создание возможных вариантов telegramId для поиска
            const telegramIdVariants = [
              telegramIdStr,
              telegramIdStr.split(":")[0], // Без части после двоеточия
              telegramIdStr.replace(/[^0-9]/g, "") // Только цифры
            ].filter(Boolean).filter((value, index, self) => self.indexOf(value) === index);

            // Ищем пользователя по вариантам telegramId
            const user = await prisma.user.findFirst({
              where: {
                OR: telegramIdVariants.map(id => ({ telegramId: id }))
              },
              include: {
                employee: forceEmployee ? true : undefined
              }
            });

            if (!user) {
              return null;
            }

            // Если требуется принудительная авторизация сотрудника, проверяем наличие связанного сотрудника
            if (forceEmployee && !user.employee) {
              return null;
            }

            // Обновляем telegramId, если он не соответствует нормализованному
            if (user.telegramId !== telegramIdStr) {
              await prisma.user.update({
                where: { id: user.id },
                data: { telegramId: telegramIdStr }
              });
            }

            return {
              id: user.id,
              email: user.email,
              name: user.name,
              role: user.role,
              telegramId: user.telegramId
            } as User;
          }

          // Стандартная авторизация по email и паролю
          if (!credentials?.email || !credentials?.password) {
            return null;
          }

          // Приводим credentials к типу Credentials
          const { email, password } = credentials as unknown as Credentials;

          // Поиск пользователя по email с учетом возможного шифрования
          let user = null;

          // Сначала пробуем прямой поиск по email
          user = await prisma.user.findUnique({
            where: { email },
          });

          // Если пользователь не найден и email может быть зашифрован
          if (!user) {
            // Используем индексированный поиск по всем пользователям с ограничением
            const potentialUsers = await prisma.user.findMany({
              take: 100, // Ограничиваем количество результатов для безопасности
              select: {
                id: true,
                email: true,
                password: true,
                name: true,
                role: true,
                telegramId: true
              }
            });

            // Находим пользователя с совпадающим email (без учета регистра)
            const matchedUser = potentialUsers.find(u =>
              u.email && u.email.toLowerCase() === email.toLowerCase()
            );

            if (matchedUser) {
              user = matchedUser;
            } else {
              return null;
            }
          }

          if (!user) {
            // Bootstrap mode: if user not found and credentials match bootstrap env vars,
            // create the admin user on first login
            const bootstrapEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
            const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
            const bootstrapName = process.env.BOOTSTRAP_ADMIN_NAME || 'Admin';

            if (bootstrapEmail && bootstrapPassword && email === bootstrapEmail && password === bootstrapPassword) {
              console.log('[Auth Bootstrap] Creating first admin user:', email);
              const hashedPassword = await (async () => {
                const { hash } = await import('bcryptjs');
                return hash(password, 10);
              })();

              const newUser = await prisma.user.create({
                data: {
                  email,
                  name: bootstrapName,
                  password: hashedPassword,
                  role: 'ADMIN',
                },
              });

              return {
                id: newUser.id,
                email: newUser.email,
                name: newUser.name,
                role: newUser.role,
                telegramId: newUser.telegramId
              } as User;
            }
            return null;
          }

          if (!user.password) {
            return null;
          }

          // Проверяем пароль
          const isValid = await verifyPassword(password, user.password);

          if (!isValid) {
            return null;
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            telegramId: user.telegramId
          } as User;
        } catch (error) {
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.telegramId = user.telegramId;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.telegramId = token.telegramId;
      }
      return session;
    },
    async signIn({ user }) {
      // ✨ Ограничиваем количество одновременных сессий
      if (user?.id) {
        try {
          await enforceSessionLimit(user.id);
        } catch (error) {
          console.error('Error enforcing session limit:', error);
          // Не блокируем вход, даже если произошла ошибка
        }
      }
      return true;
    },
    async redirect({ url, baseUrl }) {
      console.log("Redirect callback called with URL:", url);

      // Проверка на циклические перенаправления
      if (url.includes('/login') && url.includes('callbackUrl=/login')) {
        console.log("Detected potential redirect loop, redirecting to root");
        return baseUrl;
      }

      // Handle custom redirects based on user state
      if (url.startsWith(baseUrl)) {
        // Basic redirect handling
        // (Google-specific redirects removed)
      }

      // Добавляем безопасное перенаправление
      // Если URL не абсолютный и не начинается с baseUrl, добавляем baseUrl
      if (!url.startsWith('http') && !url.startsWith('/')) {
        console.log(`URL is not absolute, prefixing with baseUrl: ${url}`);
        return `${baseUrl}/${url}`;
      }

      // Если это внешний URL, не разрешаем перенаправления
      if (url.startsWith('http') && !url.startsWith(baseUrl)) {
        console.log(`External redirect attempted, redirecting to root: ${url}`);
        return baseUrl;
      }

      console.log(`Proceeding with redirect to: ${url}`);
      return url;
    }
  },
  trustHost: true,
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
};

// Create and export the auth function
export const { handlers, auth, signIn, signOut } = NextAuth(authConfig); 