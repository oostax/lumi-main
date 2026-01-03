// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: { userId: string  } }
) {
  try {
    const session = await auth();
    
    // Check authentication
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const parameters = await params;
    const userId = parameters.userId;
    
    // Users can only check their own phone status unless they're an admin
    if (session.user.id !== userId && session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    
    // Get user phone status
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, email: true }
    });
    
    if (!user) {
      console.error(`[USER_PHONE_CHECK] User not found with ID: ${userId}`);
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    
    // Add additional logging to debug
    console.log(`[USER_PHONE_CHECK] Phone check for user ${userId} (${user.email}): ${user.phone || 'No phone'}`);
    
    const hasPhone = !!user.phone && user.phone.trim() !== '';
    
    return NextResponse.json({
      hasPhone: hasPhone,
      phoneVerified: hasPhone,
      phoneNumber: user.phone || null
    });
    
  } catch (error) {
    console.error("[USER_PHONE_CHECK]", error);
    return NextResponse.json(
      { error: "Failed to check phone verification status" },
      { status: 500 }
    );
  }
} 