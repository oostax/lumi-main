import { NextRequest, NextResponse } from "next/server";
import { validatePasswordResetToken } from "@/lib/password-reset";
import { logger } from '@/lib/production-logger';


export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return NextResponse.json(
      { error: "Token is required" },
      { status: 400 }
    );
  }

  try {
    // Проверяем токен с помощью нашей функции
    const resetToken = validatePasswordResetToken(token);

    // Если токен не найден или недействителен
    if (!resetToken) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 404 }
      );
    }

    return NextResponse.json({ valid: true });
  } catch (error) {
    logger.error("Error validating token:", error);
    return NextResponse.json(
      { error: "An error occurred while validating the token" },
      { status: 500 }
    );
  }
} 