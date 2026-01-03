import { Session } from 'next-auth';

export interface CustomSession extends Session {
  user?: {
    id?: string;
    name?: string;
    email?: string;
    image?: string;
    role?: string;
  };
}

export function auth(): Promise<CustomSession | null>; 