// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { CacheProvider } from "@/lib/cache-provider";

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
    console.error("[PUBLIC_SALONS_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 