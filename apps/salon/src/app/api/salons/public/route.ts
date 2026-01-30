import { NextResponse } from "next/server";
import { CacheProvider } from "@/lib/cache-provider";
import { logger } from '@/lib/production-logger';


// Get all salons (public endpoint)
export async function GET() {
  try {
    const salons = await CacheProvider.getAllSalons();
    
    // Return JSON response
    const response = NextResponse.json(salons);
    response.headers.set('X-Data-Available', 'true');
    response.headers.set('X-Salon-Count', String(salons.length));
    
    return response;
  } catch (error) {
    logger.error("[PUBLIC_SALONS_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 