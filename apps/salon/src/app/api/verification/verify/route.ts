// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { normalizePhone, verifyCode } from "@/lib/verification";

export async function POST(req: NextRequest) {
  try {
    const { phone, code } = await req.json();

    if (!phone || !code) {
      return NextResponse.json(
        { error: "Номер телефона или код не указаны" },
        { status: 400 }
      );
    }

    // Проверяем код через общий модуль
    const verificationResult = verifyCode(phone, code);
    
    if (verificationResult.valid) {
      return NextResponse.json({
        success: true,
        verified: true,
        message: "Номер телефона подтвержден"
      });
    } else {
      return NextResponse.json(
        { error: verificationResult.error, verified: false },
        { status: 400 }
      );
    }
    
  } catch (error) {
    console.error("Error verifying code:", error);
    return NextResponse.json(
      { error: "Ошибка при проверке кода", verified: false },
      { status: 500 }
    );
  }
} 