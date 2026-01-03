import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// Лёгкая проверка авторизации по наличию session-cookie от NextAuth/Auth.js
// Это сильно уменьшает размер edge-функции по сравнению с импортом полноценных auth/prisma/bcrypt.
const AUTH_COOKIES = [
  "next-auth.session-token",
  "__Secure-authjs.session-token",
  "authjs.session-token",
];

function isLoggedIn(req: NextRequest): boolean {
  return AUTH_COOKIES.some((name) => req.cookies.get(name));
}

export function middleware(req: NextRequest) {
  const loggedIn = isLoggedIn(req);
  const isAuthPage = req.nextUrl.pathname === "/login";

  if (!loggedIn && !isAuthPage) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (loggedIn && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/companies/:path*",
    "/onboarding/:path*",
    "/api/companies/:path*",
    "/api/deploy/:path*",
    "/login",
  ],
};

