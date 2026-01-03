import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

// Routes that don't require authentication
const publicRoutes = ['/', '/login', '/register', '/api/auth', '/reviews'];

// Routes that are allowed during phone entry
const phoneRoutes = ['/phone-entry', '/api/users'];

// Routes that should bypass middleware completely
const bypassRoutes = ['/_next', '/favicon.ico', '/images', '/api/health'];

export async function middleware(request: NextRequest) {
  // Get the pathname from the URL
  const path = request.nextUrl.pathname;
  
  // Skip middleware for bypass routes
  if (bypassRoutes.some(route => path.startsWith(route))) {
    return NextResponse.next();
  }
  
  // Skip middleware for public routes
  if (publicRoutes.some(route => path.startsWith(route))) {
    return NextResponse.next();
  }
  
  // Allow phone entry related paths
  if (phoneRoutes.some(route => path.startsWith(route))) {
    return NextResponse.next();
  }
  
  // Get the session token from cookies
  const sessionToken = request.cookies.get('next-auth.session-token')?.value;
  
  // If no session token, redirect to login
  if (!sessionToken) {
    // Add the callback URL to redirect back after login
    const url = new URL('/login', request.url);
    url.searchParams.set('callbackUrl', encodeURI(request.url));
    
    // Prevent redirect loops by checking if already on login page
    if (path.startsWith('/login')) {
      return NextResponse.next();
    }
    
    return NextResponse.redirect(url);
  }
  
  try {
    // Verify the JWT token
    const rawSecret = process.env.NEXTAUTH_SECRET;

    if (!rawSecret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('[Middleware] NEXTAUTH_SECRET is not set in production environment');
      }
      console.warn('[Middleware] NEXTAUTH_SECRET is not set, using weak dev-only fallback. DO NOT USE IN PRODUCTION.');
    }

    const secret = new TextEncoder().encode(rawSecret ?? 'dev-only-nextauth-secret');
    
    try {
      // Verify token signature and expiration
      await jwtVerify(sessionToken, secret, {
        clockTolerance: 15 // 15 seconds tolerance for clock skew
      });
      
      // Token is valid, proceed
      return NextResponse.next();
    } catch (jwtError) {
      // Token is invalid or expired
      // Redirect to login
      const url = new URL('/login', request.url);
      url.searchParams.set('error', 'SessionExpired');
      return NextResponse.redirect(url);
    }
  } catch (error) {
    // Something went wrong, redirect to login
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

// Skip middleware for static files and certain other routes
export const config = {
  matcher: ['/((?!_next/static|_next/image|images|favicon.ico|.*\\.css).*)'],
}; 