// Type definitions for Next.js pages

import { ReactNode } from 'react';

/**
 * Next.js params type compatible with both Promise and direct object access
 */
declare global {
  namespace NextPage {
    // Common params interfaces
    interface PageParams {
      [key: string]: string | string[] | undefined;
    }

    interface EmployeeParams {
      employeeId: string;
    }

    interface CategoryParams {
      categoryId: string;
    }

    interface SalonParams {
      salonId: string;
    }

    interface ServiceParams {
      serviceId: string;
    }

    interface AppointmentParams {
      appointmentId: string;
    }

    // Common page props interface
    interface PageProps<P = {}> {
      params: P | Promise<P>;
      searchParams?: { [key: string]: string | string[] | undefined } | Promise<{ [key: string]: string | string[] | undefined }>;
      children?: ReactNode;
    }
  }
}

export {}; 