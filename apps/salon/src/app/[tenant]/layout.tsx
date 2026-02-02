/**
 * Layout for tenant-specific routes
 * Sets tenant cookie for the session
 */

import { cookies } from 'next/headers';
import { ReactNode } from 'react';

interface TenantLayoutProps {
  children: ReactNode;
  params: {
    tenant: string;
  };
}

export default async function TenantLayout({ children, params }: TenantLayoutProps) {
  const cookieStore = await cookies();
  
  // Set tenant cookie for 24 hours
  cookieStore.set('x-tenant-slug', params.tenant, {
    maxAge: 60 * 60 * 24, // 24 hours
    path: '/',
    httpOnly: false, // Allow client-side access if needed
    sameSite: 'lax',
  });

  return <>{children}</>;
}
