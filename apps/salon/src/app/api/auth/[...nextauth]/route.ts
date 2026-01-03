// This file is needed to handle API routes for NextAuth v5
import { handlers } from '@/lib/auth';

// Export the GET and POST handlers for API routes
export const { GET, POST } = handlers; 