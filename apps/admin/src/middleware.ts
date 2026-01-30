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
  // Add CORS headers for API routes
  if (req.nextUrl.pathname.startsWith('/api/')) {
    const response = NextResponse.next();
    
    // Allow requests from configured origins only
    const origin = req.headers.get('origin');
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];
    
    // In development, be more permissive
    if (process.env.NODE_ENV === 'development') {
      response.headers.set('Access-Control-Allow-Origin', origin || '*');
    } else if (origin && allowedOrigins.includes(origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin);
    }
    
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    
    // Handle preflight
    if (req.method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: response.headers });
    }
  }
  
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

