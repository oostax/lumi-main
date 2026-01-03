// @ts-nocheck - отключаем проверку типов для этого файла
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { auth } from "@/lib/auth";
import { db as prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import { viewport } from "../../viewport";

export { viewport };

import EmployeeScheduleClient from "./client";

export const metadata: Metadata = {
  title: "Моё расписание | Панель сотрудника",
  description: "Управление рабочим расписанием сотрудника",
};

export default async function EmployeeSchedulePage() {
  // Проверяем авторизацию
  const session = await auth();
  
  if (!session || !session.user || session.user.role !== "EMPLOYEE") {
    return notFound();
  }

  // Получаем данные сотрудника
  try {
    const employee = await prisma.employee.findUnique({
      where: {
        userId: session.user.id,
      },
      include: {
        employeeSalons: {
          include: {
            salon: {
              select: {
                id: true,
                name: true,
              }
            }
          }
        }
      }
    });

    if (!employee) {
      return (
        <Card className="m-6">
          <CardContent className="p-6">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Ошибка</AlertTitle>
              <AlertDescription>
                Не удалось найти данные сотрудника. Пожалуйста, обратитесь к администратору.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      );
    }

    // Передаем данные в клиентский компонент
    return <EmployeeScheduleClient employee={employee} />;
  } catch (error) {
    console.error("Ошибка при загрузке данных сотрудника:", error);
    
    return (
      <Card className="m-6">
        <CardContent className="p-6">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Ошибка</AlertTitle>
            <AlertDescription>
              Произошла ошибка при загрузке данных. Пожалуйста, попробуйте позже или обратитесь к администратору.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }
} 