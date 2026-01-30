import { NextRequest, NextResponse } from "next/server";
import { CacheProvider } from "@/lib/cache-provider";
import { logger } from '@/lib/production-logger';
import { getPrismaForTenant } from "@/lib/db";
import { serverCache } from "@/lib/server-cache";


// Get all salons (public endpoint)
export async function GET(request: NextRequest) {
  try {
    // Получаем tenant из headers или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    logger.info(`[PUBLIC_SALONS_GET] Request for tenant: ${tenantSlug || 'default'}`);

    // Получаем Prisma клиент для tenant
    const tenantPrisma = getPrismaForTenant(tenantSlug);

    // Используем tenant-specific cache key
    const cacheKey = tenantSlug ? `salons_public_${tenantSlug}` : 'salons_public';

    // Получаем данные с кэшированием
    const salons = await serverCache.get(cacheKey, async () => {
      return await tenantPrisma.salon.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' }
      });
    }, { ttl: 60 * 5 }); // Кэшируем на 5 минут
    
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