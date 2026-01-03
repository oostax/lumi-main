import { NextRequest, NextResponse } from 'next/server';

declare global {
  // Расширяем типы для API-маршрутов
  namespace NextApiRoutes {
    interface RouteParams {
      [key: string]: string | string[] | undefined;
    }

    interface RouteContext {
      params: RouteParams;
    }
  }
}

// Типы для API-маршрутов с параметрами
export type RouteHandler = (
  req: NextRequest,
  context: NextApiRoutes.RouteContext
) => Promise<NextResponse> | NextResponse;

// Типы для API-маршрутов без параметров
export type SimpleRouteHandler = (
  req: NextRequest
) => Promise<NextResponse> | NextResponse;

// Экспортируем пустой объект, чтобы TypeScript считал это модулем
export {}; 