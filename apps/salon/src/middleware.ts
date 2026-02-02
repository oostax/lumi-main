import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { TenantResolver } from '@lumi/tenant-core';

// Initialize tenant resolver
const tenantResolver = new TenantResolver({
  strategy: ['subdomain', 'domain', 'header'],
  baseDomain: process.env.NEXT_PUBLIC_BASE_DOMAIN || 'lumi.app',
  headerName: 'x-tenant-slug',
});

// Routes that don't require authentication
const publicRoutes = ['/', '/login', '/register', '/api/auth', '/reviews'];

// Routes that are allowed during phone entry
const phoneRoutes = ['/phone-entry', '/api/users'];

// Routes that should bypass middleware completely
const bypassRoutes = ['/_next', '/favicon.ico', '/images', '/api/health'];

export async function middleware(request: NextRequest) {
  // Get the pathname from the URL
  const path = request.nextUrl.pathname;
  
  // === TENANT RESOLUTION ===
  // Priority: Query param → Path → Cookie → Subdomain/Domain/Header
  const url = request.nextUrl;
  const tenantFromQuery = url.searchParams.get('tenant');
  const tenantFromCookie = request.cookies.get('x-tenant-slug')?.value;
  const hostname = request.headers.get('host') || '';
  
  let tenantSlug: string | undefined;
  let strategy: string;
  
  // 1. Check query parameter first
  if (tenantFromQuery) {
    tenantSlug = tenantFromQuery;
    strategy = 'query';
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Tenant] Resolved from query parameter: ${tenantSlug}`);
    }
  } 
  // 2. Check path-based routing: /tenant-slug/...
  else {
    // Extract tenant from first path segment
    // Pattern: /lux-beauty-studio OR /lux-beauty-studio/dashboard
    const pathMatch = path.match(/^\/([a-z][a-z0-9-]{2,62})(\/|$)/);
    
    if (pathMatch && pathMatch[1]) {
      const potentialTenant = pathMatch[1];
      
      // Check if it's NOT a system/app route
      const systemRoutes = [
        'api', 'login', 'register', 'about', 'contact', 'terms', 'privacy',
        'dashboard', 'admin', 'booking', 'appointments', 'stylists', 
        'employee', 'employee-dashboard', 'phone-entry', 'forgot-password',
        'services', 'examples', 'reviews', '_next', 'favicon.ico', 'images'
      ];
      
      if (!systemRoutes.includes(potentialTenant)) {
        tenantSlug = potentialTenant;
        strategy = 'path';
        if (process.env.NODE_ENV === 'development') {
          console.log(`[Tenant] Resolved from path: ${tenantSlug}`);
        }
      }
    }
    
    // 3. Fall back to cookie if path doesn't contain tenant
    if (!tenantSlug && tenantFromCookie) {
      tenantSlug = tenantFromCookie;
      strategy = 'cookie';
      if (process.env.NODE_ENV === 'development') {
        console.log(`[Tenant] Resolved from cookie: ${tenantSlug}`);
      }
    }
    
    // 4. Last resort: subdomain/domain/header
    if (!tenantSlug) {
      const resolved = tenantResolver.resolve({
        hostname,
        headers: Object.fromEntries(request.headers),
        pathname: path,
      });
      tenantSlug = resolved.tenantSlug;
      strategy = resolved.strategy || 'unknown';
    }
  }

  // Create response (will be modified)
  let response = NextResponse.next();
  
  // Set tenant cookie for persistence (expires in 24 hours)
  // Only set cookie if tenantSlug is a valid slug (not a full domain)
  if (tenantSlug && !tenantSlug.includes('.') && tenantSlug !== hostname) {
    response.cookies.set('x-tenant-slug', tenantSlug, {
      maxAge: 60 * 60 * 24, // 24 hours
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  }

  // Add tenant information to headers for API routes and pages
  // Only set header if tenantSlug is valid (not a domain name)
  const validTenantSlug = tenantSlug && !tenantSlug.includes('.') && tenantSlug !== hostname ? tenantSlug : null;
  
  if (validTenantSlug) {
    response.headers.set('x-tenant-slug', validTenantSlug);
    response.headers.set('x-tenant-resolution-strategy', strategy || 'unknown');
    
    // Log tenant resolution in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Tenant] Resolved: ${validTenantSlug} via ${strategy} from ${hostname}`);
    }
  } else if (!path.startsWith('/_next') && !path.startsWith('/api/health')) {
    // No tenant found for non-system routes - this might be an error
    if (process.env.NODE_ENV === 'development') {
      console.warn(`[Tenant] No tenant resolved for: ${hostname}${path} (tenantSlug=${tenantSlug})`);
    }
  }
  
  // Add CORS headers for API routes
  if (path.startsWith('/api/')) {
    // Allow requests from the same origin and configured allowed origins
    const origin = request.headers.get('origin');
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];
    
    // In development, allow localhost
    if (process.env.NODE_ENV === 'development' || !origin) {
      response.headers.set('Access-Control-Allow-Origin', origin || '*');
    } else if (allowedOrigins.includes(origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin);
    }
    
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Telegram-Bot-Api-Secret-Token, X-Tenant-Slug');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    
    // Handle preflight requests
    if (request.method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: response.headers });
    }
  }
  
  // Skip middleware for bypass routes
  if (bypassRoutes.some(route => path.startsWith(route))) {
    return response;
  }
  
  // Skip middleware for public routes (but keep tenant headers)
  if (publicRoutes.some(route => path.startsWith(route))) {
    return response;
  }
  
  // Allow phone entry related paths
  if (phoneRoutes.some(route => path.startsWith(route))) {
    return response;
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
      return response;
    }
    
    // Preserve tenant headers in redirect
    const redirectResponse = NextResponse.redirect(url);
    if (validTenantSlug) {
      redirectResponse.headers.set('x-tenant-slug', validTenantSlug);
    }
    return redirectResponse;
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
      
      // Add tenant headers to response
      if (validTenantSlug) {
        response.headers.set('x-tenant-slug', validTenantSlug);
      }
      
      // Token is valid, proceed with tenant headers
      return response;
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