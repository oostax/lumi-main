// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasValidTelegramEnvironment, sendTestTelegramMessage } from "@/lib/notification-helpers";

// GET: Get notification settings
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session || !session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Get salon ID from request
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId") || "default";

    // Get settings from database using raw query
    const settingsResult = await prisma.$queryRaw`
      SELECT * FROM "NotificationSettings" 
      WHERE "salonId" = ${salonId}
      LIMIT 1
    `;

    // Check if settings exist
    let settings = null;
    if (Array.isArray(settingsResult) && settingsResult.length > 0) {
      settings = settingsResult[0];
    } else {
      // If no settings found, create default settings
      const defaultSettings = {
        salonId,
        newAppointmentAlert: true,
        appointmentChangeAlert: true,
        appointmentCancelAlert: true,
        appointmentReminderAlert: true,
        dailyReportAlert: false,
        weeklyReportAlert: true,
        financialAlert: true,
        reminderTimeHours: 24,
        dailyReportTime: "20:00",
        weeklyReportDay: 1,
      };

      // Insert default settings
      await prisma.$executeRaw`
        INSERT INTO "NotificationSettings" (
          "id", "salonId", "newAppointmentAlert", "appointmentChangeAlert", 
          "appointmentCancelAlert", "appointmentReminderAlert", "dailyReportAlert", 
          "weeklyReportAlert", "financialAlert", "reminderTimeHours", 
          "dailyReportTime", "weeklyReportDay", "createdAt", "updatedAt"
        ) VALUES (
          ${crypto.randomUUID()}, ${defaultSettings.salonId}, ${defaultSettings.newAppointmentAlert}, 
          ${defaultSettings.appointmentChangeAlert}, ${defaultSettings.appointmentCancelAlert}, 
          ${defaultSettings.appointmentReminderAlert}, ${defaultSettings.dailyReportAlert}, 
          ${defaultSettings.weeklyReportAlert}, ${defaultSettings.financialAlert}, 
          ${defaultSettings.reminderTimeHours}, ${defaultSettings.dailyReportTime}, 
          ${defaultSettings.weeklyReportDay}, NOW(), NOW()
        )
      `;

      // Get the newly created settings
      const newSettingsResult = await prisma.$queryRaw`
        SELECT * FROM "NotificationSettings" 
        WHERE "salonId" = ${salonId}
        LIMIT 1
      `;
      
      if (Array.isArray(newSettingsResult) && newSettingsResult.length > 0) {
        settings = newSettingsResult[0];
      } else {
        settings = defaultSettings;
      }
    }

    return NextResponse.json(settings);
  } catch (error) {
    console.error("[NOTIFICATION_SETTINGS_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// POST: Update notification settings
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session || !session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Get data from request
    const body = await request.json();
    const { 
      salonId = "default",
      newAppointmentAlert,
      appointmentChangeAlert,
      appointmentCancelAlert,
      appointmentReminderAlert,
      dailyReportAlert,
      weeklyReportAlert,
      financialAlert,
      reminderTimeHours,
      dailyReportTime,
      weeklyReportDay
    } = body;

    // Check required fields
    if (!salonId) {
      return new NextResponse("SalonId is required", { status: 400 });
    }

    // Find existing settings
    const existingSettingsResult = await prisma.$queryRaw`
      SELECT * FROM "NotificationSettings" 
      WHERE "salonId" = ${salonId}
      LIMIT 1
    `;

    let settings;
    if (Array.isArray(existingSettingsResult) && existingSettingsResult.length > 0) {
      const existingSettings = existingSettingsResult[0];
      
      // Update existing settings
      await prisma.$executeRaw`
        UPDATE "NotificationSettings"
        SET 
          "newAppointmentAlert" = ${newAppointmentAlert ?? existingSettings.newAppointmentAlert},
          "appointmentChangeAlert" = ${appointmentChangeAlert ?? existingSettings.appointmentChangeAlert},
          "appointmentCancelAlert" = ${appointmentCancelAlert ?? existingSettings.appointmentCancelAlert},
          "appointmentReminderAlert" = ${appointmentReminderAlert ?? existingSettings.appointmentReminderAlert},
          "dailyReportAlert" = ${dailyReportAlert ?? existingSettings.dailyReportAlert},
          "weeklyReportAlert" = ${weeklyReportAlert ?? existingSettings.weeklyReportAlert},
          "financialAlert" = ${financialAlert ?? existingSettings.financialAlert},
          "reminderTimeHours" = ${reminderTimeHours ?? existingSettings.reminderTimeHours},
          "dailyReportTime" = ${dailyReportTime ?? existingSettings.dailyReportTime},
          "weeklyReportDay" = ${weeklyReportDay ?? existingSettings.weeklyReportDay},
          "updatedAt" = NOW()
        WHERE "id" = ${existingSettings.id}
      `;
      
      // Get updated settings
      const updatedSettingsResult = await prisma.$queryRaw`
        SELECT * FROM "NotificationSettings" 
        WHERE "id" = ${existingSettings.id}
        LIMIT 1
      `;
      
      if (Array.isArray(updatedSettingsResult) && updatedSettingsResult.length > 0) {
        settings = updatedSettingsResult[0];
      }
    } else {
      // Create new settings
      const newSettings = {
        id: crypto.randomUUID(),
        salonId,
        newAppointmentAlert: newAppointmentAlert ?? true,
        appointmentChangeAlert: appointmentChangeAlert ?? true,
        appointmentCancelAlert: appointmentCancelAlert ?? true,
        appointmentReminderAlert: appointmentReminderAlert ?? true,
        dailyReportAlert: dailyReportAlert ?? false,
        weeklyReportAlert: weeklyReportAlert ?? true,
        financialAlert: financialAlert ?? true,
        reminderTimeHours: reminderTimeHours ?? 24,
        dailyReportTime: dailyReportTime ?? "20:00",
        weeklyReportDay: weeklyReportDay ?? 1
      };
      
      // Insert new settings
      await prisma.$executeRaw`
        INSERT INTO "NotificationSettings" (
          "id", "salonId", 
          "newAppointmentAlert", "appointmentChangeAlert", "appointmentCancelAlert", 
          "appointmentReminderAlert", "dailyReportAlert", "weeklyReportAlert", 
          "financialAlert", "reminderTimeHours", "dailyReportTime", 
          "weeklyReportDay", "createdAt", "updatedAt"
        ) VALUES (
          ${newSettings.id}, ${newSettings.salonId},
          ${newSettings.newAppointmentAlert}, 
          ${newSettings.appointmentChangeAlert}, ${newSettings.appointmentCancelAlert}, 
          ${newSettings.appointmentReminderAlert}, ${newSettings.dailyReportAlert}, 
          ${newSettings.weeklyReportAlert}, ${newSettings.financialAlert}, 
          ${newSettings.reminderTimeHours}, ${newSettings.dailyReportTime}, 
          ${newSettings.weeklyReportDay}, NOW(), NOW()
        )
      `;
      
      // Get the newly created settings
      const createdSettingsResult = await prisma.$queryRaw`
        SELECT * FROM "NotificationSettings" 
        WHERE "id" = ${newSettings.id}
        LIMIT 1
      `;
      
      if (Array.isArray(createdSettingsResult) && createdSettingsResult.length > 0) {
        settings = createdSettingsResult[0];
      } else {
        settings = newSettings;
      }
    }

    return NextResponse.json(settings);
  } catch (error) {
    console.error("[NOTIFICATION_SETTINGS_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 