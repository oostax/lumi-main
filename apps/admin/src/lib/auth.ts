import NextAuth, { NextAuthConfig } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";

// В production NEXTAUTH_SECRET обязателен, без дефолтов
const NEXTAUTH_SECRET = (() => {
  const secret = process.env.NEXTAUTH_SECRET;

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("[Admin Auth] NEXTAUTH_SECRET is not set in production environment");
    }
    console.warn("[Admin Auth] NEXTAUTH_SECRET is not set, using weak dev-only fallback. DO NOT USE IN PRODUCTION.");
    return "dev-only-nextauth-secret";
  }

  return secret;
})();

const BOOTSTRAP_ADMIN_EMAIL = process.env.BOOTSTRAP_ADMIN_EMAIL;
const BOOTSTRAP_ADMIN_PASSWORD = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const BOOTSTRAP_ADMIN_NAME = process.env.BOOTSTRAP_ADMIN_NAME ?? "Lumi Admin";

export const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma as any) as any,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  secret: NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email as string;
        const password = credentials.password as string;

        const user = await prisma.user.findUnique({
          where: {
            email,
          },
        });

        // 1) Обычная авторизация для существующего пользователя
        if (user) {
          const isPasswordValid = await bcrypt.compare(password, user.password);

          if (!isPasswordValid) {
            return null;
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          };
        }

        // 2) Bootstrap-режим: создание первого админа из переменных окружения
        if (
          BOOTSTRAP_ADMIN_EMAIL &&
          BOOTSTRAP_ADMIN_PASSWORD &&
          email === BOOTSTRAP_ADMIN_EMAIL &&
          password === BOOTSTRAP_ADMIN_PASSWORD
        ) {
          const hashedPassword = await bcrypt.hash(password, 10);

          const newUser = await prisma.user.create({
            data: {
              email: BOOTSTRAP_ADMIN_EMAIL,
              password: hashedPassword,
              name: BOOTSTRAP_ADMIN_NAME,
              role: "ADMIN",
            },
          });

          return {
            id: newUser.id,
            email: newUser.email,
            name: newUser.name,
            role: newUser.role,
          };
        }

        // 3) Никаких совпадений — не пускаем
        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

