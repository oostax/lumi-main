// @ts-nocheck - отключаем проверку типов для этого файла
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Employee, Salon, EmployeeService, Service } from "@/generated/client";
import EmployeeProfileClient from "./client";

type EmployeeWithRelations = Employee & {
  employeeSalons?: {
    salon: {
      id: string;
      name: string;
    }
  }[];
  employeeServices: (EmployeeService & {
    service: Service;
  })[];
  workingHours?: string | any;
};

import { viewport } from "../../viewport";

export { viewport };

export default async function EmployeeProfilePage() {
  const session = await auth();
  
  if (!session?.user) {
    redirect("/auth/signin");
  }
  
  const employee = await prisma.employee.findFirst({
    where: {
      userId: session.user.id
    },
    include: {
      employeeSalons: {
        include: {
          salon: true
        }
      },
      employeeServices: {
        include: {
          service: true
        }
      }
    }
  }) as EmployeeWithRelations | null;
  
  if (!employee) {
    return (
      <div className="flex flex-col min-h-screen">
        <div className="flex-1 space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">Профиль сотрудника</h1>
          </div>
          <div className="p-6 border rounded-lg bg-destructive/10 text-destructive">
            <h2 className="text-xl font-semibold mb-2">Ошибка доступа</h2>
            <p>Не удалось найти данные сотрудника. Пожалуйста, обратитесь к администратору.</p>
          </div>
        </div>
      </div>
    );
  }
  
  return <EmployeeProfileClient employee={employee} />;
} 