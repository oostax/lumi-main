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
  // Note: Cookies are now set by middleware, not here
  // This layout just passes through the children
  return <>{children}</>;
}
