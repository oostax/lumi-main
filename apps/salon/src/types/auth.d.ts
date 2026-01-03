declare module '@/lib/auth' {
  import { NextAuthConfig } from 'next-auth';
  import { NextRequest } from 'next/server';
  
  // Define the handler type
  export interface AuthHandler {
    GET: (request: NextRequest) => Promise<Response>;
    POST: (request: NextRequest) => Promise<Response>;
  }

  export const authConfig: NextAuthConfig;
  export const handlers: AuthHandler;
  export function auth(): Promise<any>;
  export function signIn(): Promise<any>;
  export function signOut(): Promise<any>;
} 