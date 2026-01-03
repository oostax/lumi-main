import { NextRequest, NextResponse } from "next/server";
import { handlers } from "@/lib/auth";
import { loginLimiter, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

// Wrap POST handler with rate limiting for signin
const originalPost = handlers.POST;

const POST = async (req: NextRequest) => {
  const url = new URL(req.url);
  // Apply rate limiting only to signin endpoint
  if (url.pathname.includes("signin")) {
    const clientIp = getClientIp(req);
    const limit = loginLimiter(clientIp);
    
    if (!limit.allowed) {
      return rateLimitResponse(limit.remaining);
    }
  }
  
  return originalPost(req);
};

export const GET = handlers.GET;
export { POST };

