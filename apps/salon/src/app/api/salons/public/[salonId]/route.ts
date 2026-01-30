import { NextResponse } from "next/server";
import { CacheProvider } from "@/lib/cache-provider";
import { logger } from '@/lib/production-logger';


// Получить один салон по ID (публичный эндпоинт)
export async function GET(
  req: Request,
  { params }: { params: { salonId: string } }
) {
  try {
    const parameters = params;
    const salonId = parameters.salonId;

    if (!salonId) {
      return new NextResponse("Salon ID is required", { status: 400 });
    }

    // Получаем салон через кэш-провайдер
    const salon = await CacheProvider.getSalonById(salonId);
    
    if (!salon) {
      return new NextResponse("Salon not found", { status: 404 });
    }

    // Return JSON response
    const response = NextResponse.json(salon);
    response.headers.set('X-Data-Available', 'true');
    response.headers.set('Cache-Control', 'public, max-age=300, s-maxage=600'); // 5 минут для клиента, 10 минут для CDN
    
    return response;
  } catch (error) {
    logger.error("[PUBLIC_SALON_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 