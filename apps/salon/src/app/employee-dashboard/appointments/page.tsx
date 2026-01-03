import { Metadata } from "next";
import { auth } from "@/lib/auth";
import { isSameDay, isAfter, isBefore, addDays } from "date-fns";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppointmentsClientPage } from "@/components/employee/appointments-client-page";
import { Appointment } from "@/generated/client";

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Управление записями",
  description: "Управление записями клиентов и расписанием",
};

// Define the type for appointments with their relations
type AppointmentWithRelations = Appointment & {
  user: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  service: {
    id: string;
    name: string;
  };
};

// This wrapper function helps avoid the searchParams issue in Next.js 14+
export default function AppointmentsPageWrapper(props: {
  searchParams?: { [key: string]: string | string[] | undefined };
}) {
  return AppointmentsPage(props);
}

// Безопасно создает простой объект с параметрами без использования Object.keys или перечисления
function createSafeParams(searchParams?: { [key: string]: string | string[] | undefined }) {
  if (!searchParams) return null;
  
  // Мы явно указываем каждое свойство, которое хотим передать
  return {
    tab: typeof searchParams.tab === 'string' ? searchParams.tab : undefined,
    filter: typeof searchParams.filter === 'string' ? searchParams.filter : undefined,
    action: typeof searchParams.action === 'string' ? searchParams.action : undefined,
    id: typeof searchParams.id === 'string' ? searchParams.id : undefined
  };
}

async function AppointmentsPage({
  searchParams,
}: {
  searchParams?: { [key: string]: string | string[] | undefined };
}) {
  const session = await auth();
  
  // Check authentication and role
  if (!session || !session.user) {
    return redirect("/auth/login?callbackUrl=/employee-dashboard/appointments");
  }
  
  // Only employees (role === "EMPLOYEE") can access this page
  if (session.user.role !== "EMPLOYEE") {
    return redirect("/");
  }
  
  // First find the employee record for this user
  const employee = await prisma.employee.findFirst({
    where: {
      userId: session.user.id
    }
  });
  
  if (!employee) {
    // If no employee record is found, show an error
    console.error("No employee record found for user", session.user.id);
    return (
      <div className="p-8 text-center">
        <h1 className="text-2xl font-bold text-red-600 mb-4">Ошибка доступа</h1>
        <p>Не удалось найти данные сотрудника. Пожалуйста, обратитесь к администратору.</p>
      </div>
    );
  }
  
  console.log("Found employee:", employee.id, employee.name);
  
  // Get appointments data from database using employee.id instead of session.user.id
  const allAppointments = await prisma.appointment.findMany({
    where: {
      employeeId: employee.id,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      service: {
        select: {
          id: true,
          name: true,
        },
      },
      salon: {
        select: {
          id: true,
          name: true,
        }
      },
    },
    orderBy: {
      date: "asc",
    },
  });
  
  console.log(`Found ${allAppointments.length} total appointments for employee ${employee.id}`);
  
  // Get today's date at the beginning of the day
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // Get tomorrow's date
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  // Filter appointments into different categories
  const pendingAppointments = allAppointments.filter(
    (appointment: AppointmentWithRelations) => appointment.status === "PENDING" && isAfter(new Date(appointment.date), today)
  );
  
  const todayAppointments = allAppointments.filter(
    (appointment: AppointmentWithRelations) => 
      isSameDay(new Date(appointment.date), today) && 
      appointment.status !== "CANCELLED"
  );
  
  const tomorrowAppointments = allAppointments.filter(
    (appointment: AppointmentWithRelations) => 
      isSameDay(new Date(appointment.date), tomorrow) && 
      appointment.status !== "CANCELLED"
  );
  
  // Исправляем фильтр истории записей: включаем все завершенные, отмененные, неявки
  // И записи с датой в прошлом
  const historyAppointments = allAppointments.filter(
    (appointment: AppointmentWithRelations) => 
      appointment.status === "COMPLETED" || 
      appointment.status === "CANCELLED" ||
      appointment.status === "NO_SHOW" || 
      isBefore(new Date(appointment.date), today)
  );
  
  console.log(`History appointments count: ${historyAppointments.length}`);
  console.log("History statuses:", historyAppointments.map(a => a.status).join(', '));
  
  // These are completed but need to be marked as completed
  const allNeedCompletionAppointments = allAppointments.filter(
    (appointment: AppointmentWithRelations) => 
      appointment.status === "CONFIRMED" && 
      isBefore(new Date(appointment.date), new Date())
  );
  
  // Pass data and searchParams to the client component
  // Из-за ограничений Next.js не работаем с searchParams в серверном компоненте
  // Вместо этого передаем все данные в клиентский компонент
  return (
    <AppointmentsClientPage
      searchParamsString={JSON.stringify({
        tab: "pending", 
        filter: "all",
        action: null,
        id: null
      })}
      hasSearchParams={searchParams ? true : false}
      pendingAppointments={pendingAppointments}
      todayAppointments={todayAppointments}
      tomorrowAppointments={tomorrowAppointments}
      historyAppointments={historyAppointments}
      allNeedCompletionAppointments={allNeedCompletionAppointments}
    />
  );
} 