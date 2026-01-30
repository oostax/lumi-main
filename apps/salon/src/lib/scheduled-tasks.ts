import { prisma } from "@/lib/prisma";
import { NotificationService } from "@/lib/notification-service";
import { addDays, subDays, startOfDay, endOfDay, startOfWeek, endOfWeek, format } from "date-fns";
import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
// These modules need to be implemented or imported from the correct location
// import { sendEmail } from '@/lib/email-provider';
// import { notifyAdminAboutImportantEvent } from '@/lib/admin-notifier';
// import { serverCache } from '@/lib/server-cache';
import { Appointment } from '@/generated/client';

export async function setupScheduledTasks() {
  console.log("[Scheduler] Setting up scheduled tasks...");
  
  // Run immediately and then at the specified interval
  setupDailyReportTask();
  setupWeeklyReportTask();
  setupAppointmentReminderTask();
  
  // Check every 30 minutes
  setInterval(async () => {
    await runScheduledTasks();
  }, 30 * 60 * 1000);
}

async function runScheduledTasks() {
  try {
    await setupAppointmentReminderTask();
    await maybeRunDailyReport();
    await maybeRunWeeklyReport();
  } catch (error) {
    console.error("[Scheduler] Error running scheduled tasks:", error);
  }
}

async function setupAppointmentReminderTask() {
  try {
    // Load all notification settings
    const settings = await prisma.$queryRaw`
      SELECT * FROM "NotificationSettings" 
      WHERE "appointmentReminderAlert" = true
    `;
    
    if (!Array.isArray(settings) || settings.length === 0) return;
    
    // For each salon with reminders enabled
    for (const salon of settings) {
      const notificationService = new NotificationService({ salonId: salon.salonId });
      await notificationService.init();
      
      // Calculate time range for reminders
      const now = new Date();
      const reminderHours = salon.reminderTimeHours || 24;
      const reminderStart = addDays(now, 0);
      const reminderEnd = addDays(now, 1);
      
      // Find upcoming appointments where reminders should be sent
      const upcomingAppointments = await prisma.appointment.findMany({
        where: {
          salonId: salon.salonId,
          date: {
            gte: reminderStart,
            lte: reminderEnd
          },
          status: 'CONFIRMED',
        },
        include: {
          employee: true,
          service: true,
          user: true
        }
      });
      
      // Send reminders for each appointment
      for (const appointment of upcomingAppointments) {
        // Calculate hours until appointment
        const hoursUntil = (appointment.date.getTime() - now.getTime()) / (1000 * 60 * 60);
        
        // Send reminder if it's time (within 30 minutes of the target reminder time)
        if (Math.abs(hoursUntil - reminderHours) <= 0.5) {
          await notificationService.notifyAppointmentReminder(appointment);
        }
      }
    }
  } catch (error) {
    console.error("[Scheduler] Error in appointment reminder task:", error);
  }
}

async function maybeRunDailyReport() {
  try {
    // Load all notification settings with daily reports enabled
    const settings = await prisma.$queryRaw`
      SELECT * FROM "NotificationSettings" 
      WHERE "dailyReportAlert" = true
    `;
    
    if (!Array.isArray(settings) || settings.length === 0) return;
    
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // For each salon with daily reports enabled
    for (const salon of settings) {
      // Parse report time settings
      const [hour, minute] = (salon.dailyReportTime || '20:00').split(':').map(Number);
      
      // Check if it's time to send the report (within 30 minutes of target time)
      if (currentHour === hour && Math.abs(currentMinute - minute) <= 30) {
        const notificationService = new NotificationService({ salonId: salon.salonId });
        await notificationService.init();
        
        // Calculate yesterday's date range
        const yesterday = subDays(now, 1);
        const dayStart = startOfDay(yesterday);
        const dayEnd = endOfDay(yesterday);
        
        // Get financial data for yesterday
        const appointments = await prisma.appointment.findMunknown({
          where: {
            salonId: salon.salonId,
            date: {
              gte: dayStart,
              lte: dayEnd
            },
            status: {
              in: ['COMPLETED', 'CONFIRMED']
            }
          }
        });
        
        // Calculate total revenue
        const totalRevenue = appointments.reduce((sum, appointment) => sum + appointment.price, 0);
        
        // Send the report
        await notificationService.notifyDailyReport(yesterday, totalRevenue, appointments.length);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Error in daily report task:", error);
  }
}

async function maybeRunWeeklyReport() {
  try {
    // Load all notification settings with weekly reports enabled
    const settings = await prisma.$queryRaw`
      SELECT * FROM "NotificationSettings" 
      WHERE "weeklyReportAlert" = true
    `;
    
    if (!Array.isArray(settings) || settings.length === 0) return;
    
    const now = new Date();
    const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const currentHour = now.getHours();
    
    // For each salon with weekly reports enabled
    for (const salon of settings) {
      // Check if it's time to send the weekly report
      // Send on the specified day of the week at 9 AM
      const reportDay = salon.weeklyReportDay || 1; // Default to Monday
      
      if (currentDay === reportDay && currentHour === 9) {
        const notificationService = new NotificationService({ salonId: salon.salonId });
        await notificationService.init();
        
        // Calculate last week's date range
        const lastWeekDate = subDays(now, 7);
        const weekStart = startOfWeek(lastWeekDate, { weekStartsOn: 1 }); // Start on Monday
        const weekEnd = endOfWeek(lastWeekDate, { weekStartsOn: 1 }); // End on Sunday
        
        // Get financial data for last week
        const appointments = await prisma.appointment.findMany({
          where: {
            salonId: salon.salonId,
            date: {
              gte: weekStart,
              lte: weekEnd
            },
            status: {
              in: ['COMPLETED', 'CONFIRMED']
            }
          }
        });
        
        // Calculate total revenue
        const totalRevenue = appointments.reduce((sum, appointment) => sum + appointment.price, 0);
        
        // Send the report
        await notificationService.notifyWeeklyReport(weekStart, weekEnd, totalRevenue, appointments.length);
      }
    }
  } catch (error) {
    console.error("[Scheduler] Error in weekly report task:", error);
  }
}

async function setupDailyReportTask() {
  // This is typically run once per day, but we'll check every time the scheduler runs
}

async function setupWeeklyReportTask() {
  // This is typically run once per week, but we'll check every time the scheduler runs
}

// Setup recurrent tasks with CRON-like syntax
// Format: minute hour day-of-month month day-of-week
// * means any value
// Example: '0 0 * * *' - run at midnight every day
const TASKS = {
  // Daily appointment reminder - run at 8 AM
  DAILY_APPOINTMENT_REMINDER: '0 8 * * *',
  
  // End-of-day report - run at 9 PM
  END_OF_DAY_REPORT: '0 21 * * *',
  
  // No-show checking - run every hour during work hours
  NO_SHOW_CHECK: '0 10-22 * * *',
  
  // Weekly statistics - run at 10 AM on Monday
  WEEKLY_STATS: '0 10 * * 1',
  
  // Cache cleanup - run at 3 AM daily
  CACHE_CLEANUP: '0 3 * * *',
};

/**
 * Handler for scheduled tasks
 */
export async function scheduledTasksHandler(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const taskName = searchParams.get('task');
    const auth = searchParams.get('auth');
    
    // Simple auth check - in production use a more secure method
    if (auth !== process.env.CRON_SECRET) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    if (!taskName) {
      return NextResponse.json(
        { success: false, error: 'Missing task name' },
        { status: 400 }
      );
    }
    
    let result;
    
    // Execute the requested task
    switch (taskName) {
      case 'daily-appointment-reminder':
        result = await sendAppointmentReminders();
        break;
      
      case 'end-of-day-report':
        result = await generateEndOfDayReport();
        break;
      
      case 'no-show-check':
        result = await checkForNoShows();
        break;
      
      case 'weekly-stats':
        result = await generateWeeklyStats();
        break;
      
      case 'cache-cleanup':
        result = await cleanupCache();
        break;
      
      default:
        return NextResponse.json(
          { success: false, error: 'Unknown task' },
          { status: 400 }
        );
    }
    
    return NextResponse.json({ success: true, result });
  } catch (error) {
    logger.error('Error in scheduled task:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Send reminders for appointments scheduled today
 */
async function sendAppointmentReminders() {
  try {
    const today = new Date();
    const startTime = startOfDay(today);
    const endTime = endOfDay(today);
    
    // Get all appointments for today
    const appointments = await prisma.appointment.findMany({
      where: {
        date: {
          gte: startTime,
          lte: endTime
        },
        status: 'CONFIRMED', // Only send reminders for confirmed appointments
      },
      include: {
        user: true,
        employee: true,
        service: true,
        salon: true,
      }
    });
    
    logger.info(`Sending reminders for ${appointments.length} appointments scheduled today`);
    
    // Process each appointment
    const results = [];
    for (const appointment of appointments) {
      try {
        // Send reminder using the notification service
        const { NotificationService } = await import('@/lib/notification-service');
        const notificationService = new NotificationService();
        await notificationService.sendAppointmentReminder(appointment);
        results.push({ id: appointment.id, status: 'success' });
      } catch (error) {
        logger.error(`Failed to send reminder for appointment ${appointment.id}:`, error);
        results.push({ id: appointment.id, status: 'error', error });
      }
    }
    
    return { processed: appointments.length, results };
  } catch (error) {
    logger.error('Error sending appointment reminders:', error);
    throw error;
  }
}

/**
 * Generate end-of-day report for all salons
 */
async function generateEndOfDayReport() {
  try {
    const today = new Date();
    const startTime = startOfDay(today);
    const endTime = endOfDay(today);
    
    // Get all completed appointments for today
    const appointments = await prisma.appointment.findMany({
      where: {
        date: {
          gte: startTime,
          lte: endTime
        },
        status: {
          in: ['COMPLETED', 'NO_SHOW', 'CANCELLED'] // Include all final statuses
        }
      },
      include: {
        service: true,
        employee: true,
        salon: true,
        user: true,
      }
    });
    
    // Calculate statistics
    const totalRevenue = appointments.reduce((sum: number, appointment: Appointment) => sum + appointment.price, 0);
    const completedCount = appointments.filter(a => a.status === 'COMPLETED').length;
    const noShowCount = appointments.filter(a => a.status === 'NO_SHOW').length;
    const cancelledCount = appointments.filter(a => a.status === 'CANCELLED').length;
    
    // Group by salon
    const salonStats: Record<string, { 
      name: string,
      revenue: number, 
      completed: number, 
      noShow: number, 
      cancelled: number 
    }> = {};
    
    appointments.forEach(appointment => {
      const salonId = appointment.salonId;
      
      if (!salonStats[salonId]) {
        salonStats[salonId] = { 
          name: appointment.salon.name,
          revenue: 0, 
          completed: 0, 
          noShow: 0, 
          cancelled: 0 
        };
      }
      
      salonStats[salonId].revenue += appointment.price;
      
      if (appointment.status === 'COMPLETED') {
        salonStats[salonId].completed++;
      } else if (appointment.status === 'NO_SHOW') {
        salonStats[salonId].noShow++;
      } else if (appointment.status === 'CANCELLED') {
        salonStats[salonId].cancelled++;
      }
    });
    
    // Format the report
    const dateStr = format(today, 'yyyy-MM-dd');
    const subject = `Ежедневный отчёт за ${dateStr}`;
    
    const report = {
      date: dateStr,
      totalRevenue,
      appointments: {
        total: appointments.length,
        completed: completedCount,
        noShow: noShowCount,
        cancelled: cancelledCount,
      },
      salons: Object.values(salonStats),
    };
    
    // Send the report to admins
    const adminEmails = await getAdminEmails();
    
    if (adminEmails.length > 0) {
      // Email sending functionality needs to be implemented
      // await sendEmail({
      //   to: adminEmails.join(','),
      //   subject,
      //   templateName: 'daily-report',
      //   variables: { report: JSON.stringify(report) }
      // });
      console.log('Would send email to:', adminEmails, 'with subject:', subject);
    }
    
    // Store the report for historical data
    // Note: 'dailyReport' model needs to be added to Prisma schema
    // await prisma.dailyReport.create({
    //   data: {
    //     date: today,
    //     totalAppointments: appointments.length,
    //     completedAppointments: completedCount,
    //     noShowAppointments: noShowCount,
    //     cancelledAppointments: cancelledCount,
    //     revenue: totalRevenue,
    //     reportData: report
    //   }
    // });
    console.log('Report generated:', report);

    return report;
  } catch (error) {
    logger.error('Error generating end-of-day report:', error);
    throw error;
  }
}

/**
 * Check for appointments that should be marked as no-shows
 */
async function checkForNoShows() {
  try {
    const now = new Date();
    // Look for appointments that were scheduled to start between 30 minutes and 2 hours ago
    const startTime = subDays(now, 0);
    startTime.setHours(now.getHours() - 2);
    
    const endTime = subDays(now, 0);
    endTime.setHours(now.getHours() - 0.5);
    
    // Get all appointments in the time range that are still in CONFIRMED status
    const appointments = await prisma.appointment.findMany({
      where: {
        date: {
          gte: startTime,
          lte: endTime
        },
        status: 'CONFIRMED', // Only check confirmed appointments
      },
      include: {
        user: true,
        employee: true,
        service: true,
        salon: true,
      }
    });
    
    logger.info(`Checking ${appointments.length} appointments for no-shows`);
    
    // Process each appointment
    const results = [];
    for (const appointment of appointments) {
      try {
        // Mark as no-show
        await prisma.appointment.update({
          where: { id: appointment.id },
          data: { status: 'NO_SHOW' }
        });
        
        // Send notification
        const { NotificationService } = await import('@/lib/notification-service');
        const notificationService = new NotificationService();
        await notificationService.notifyAppointmentChange(appointment, 'CONFIRMED');
        
        results.push({ id: appointment.id, status: 'marked-no-show' });
      } catch (error) {
        logger.error(`Failed to process no-show for appointment ${appointment.id}:`, error);
        results.push({ id: appointment.id, status: 'error', error });
      }
    }
    
    return { processed: appointments.length, results };
  } catch (error) {
    logger.error('Error checking for no-shows:', error);
    throw error;
  }
}

/**
 * Generate weekly statistics report
 */
async function generateWeeklyStats() {
  try {
    const today = new Date();
    const oneWeekAgo = subDays(today, 7);
    
    // Get all appointments for the past week
    const appointments = await prisma.appointment.findMany({
      where: {
        date: {
          gte: oneWeekAgo,
          lte: today
        }
      },
      include: {
        service: {
          select: {
            name: true,
            categoryId: true // Use categoryId instead of category
          }
        },
        employee: {
          select: {
            name: true,
            id: true
          }
        },
        salon: {
          select: {
            name: true,
            id: true
          }
        }
      }
    });
    
    // Generate statistics
    const stats = calculateWeeklyStatistics(appointments);
    
    // Send report to admins
    const adminEmails = await getAdminEmails();
    
    if (adminEmails.length > 0) {
      // Email sending functionality needs to be implemented
      // await sendEmail({
      //   to: adminEmails.join(','),
      //   subject: 'Еженедельный отчёт о работе салонов',
      //   templateName: 'weekly-report',
      //   variables: { report: JSON.stringify(stats) }
      // });
      console.log('Would send weekly report email to admins:', adminEmails);
    }
    
    return stats;
  } catch (error) {
    logger.error('Error generating weekly statistics:', error);
    throw error;
  }
}

/**
 * Clean up expired cache entries
 */
async function cleanupCache() {
  try {
    // Cache implementation needs to be added
    // const stats = serverCache.getStats();
    // const entriesBefore = stats.keys || 0;
    // 
    // serverCache.prune();
    // 
    // const statsAfter = serverCache.getStats();
    // const entriesAfter = statsAfter.keys || 0;
    
    console.log("Cache cleanup function called - implementation needed");
    
    return {
      entriesBefore: 0,
      entriesAfter: 0,
      cleaned: 0
    };
  } catch (error) {
    logger.error('Error cleaning up cache:', error);
    throw error;
  }
}

/**
 * Get all admin email addresses
 */
async function getAdminEmails(): Promise<string[]> {
  const adminUsers = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: { email: true }
  });
  
  return adminUsers
    .map(admin => admin.email)
    .filter((email): email is string => email !== null);
}

/**
 * Calculate weekly statistics
 */
function calculateWeeklyStatistics(appointments: unknown[]): any {
  // Group by service category
  const serviceCategories: Record<string, { 
    count: number, 
    revenue: number, 
    services: Record<string, { count: number, revenue: number }>
  }> = {};
  
  // Group by employee
  const employees: Record<string, { 
    name: string, 
    count: number, 
    revenue: number,
    services: Record<string, number>
  }> = {};
  
  // Group by salon
  const salons: Record<string, { 
    name: string, 
    count: number, 
    revenue: number
  }> = {};
  
  // Daily breakdown
  const dailyStats: Record<string, { 
    count: number, 
    revenue: number,
    completed: number
  }> = {};
  
  // Calculate statistics
  appointments.forEach(appointment => {
    const { service, employee, salon, date, status, price } = appointment;
    const categoryName = service.category?.name || 'Uncategorized';
    const serviceName = service.name;
    const employeeId = employee.id;
    const employeeName = employee.name;
    const salonId = salon.id;
    const salonName = salon.name;
    const dayKey = format(new Date(date), 'yyyy-MM-dd');
    const isCompleted = status === 'COMPLETED';
    
    // Service categories
    if (!serviceCategories[categoryName]) {
      serviceCategories[categoryName] = { count: 0, revenue: 0, services: {} };
    }
    serviceCategories[categoryName].count++;
    if (isCompleted) {
      serviceCategories[categoryName].revenue += price;
    }
    
    if (!serviceCategories[categoryName].services[serviceName]) {
      serviceCategories[categoryName].services[serviceName] = { count: 0, revenue: 0 };
    }
    serviceCategories[categoryName].services[serviceName].count++;
    if (isCompleted) {
      serviceCategories[categoryName].services[serviceName].revenue += price;
    }
    
    // Employees
    if (!employees[employeeId]) {
      employees[employeeId] = { 
        name: employeeName, 
        count: 0, 
        revenue: 0,
        services: {}
      };
    }
    employees[employeeId].count++;
    if (isCompleted) {
      employees[employeeId].revenue += price;
      
      if (!employees[employeeId].services[serviceName]) {
        employees[employeeId].services[serviceName] = 0;
      }
      employees[employeeId].services[serviceName]++;
    }
    
    // Salons
    if (!salons[salonId]) {
      salons[salonId] = { name: salonName, count: 0, revenue: 0 };
    }
    salons[salonId].count++;
    if (isCompleted) {
      salons[salonId].revenue += price;
    }
    
    // Daily stats
    if (!dailyStats[dayKey]) {
      dailyStats[dayKey] = { count: 0, revenue: 0, completed: 0 };
    }
    dailyStats[dayKey].count++;
    if (isCompleted) {
      dailyStats[dayKey].revenue += price;
      dailyStats[dayKey].completed++;
    }
  });
  
  // Total revenue and counts
  const totalAppointments = appointments.length;
  const completedAppointments = appointments.filter(a => a.status === 'COMPLETED').length;
  const cancelledAppointments = appointments.filter(a => a.status === 'CANCELLED').length;
  const noShowAppointments = appointments.filter(a => a.status === 'NO_SHOW').length;
  const totalRevenue = appointments
    .filter(a => a.status === 'COMPLETED')
    .reduce((sum, appointment) => sum + appointment.price, 0);
  
  return {
    period: {
      from: format(subDays(new Date(), 7), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd')
    },
    totals: {
      appointments: totalAppointments,
      completed: completedAppointments,
      cancelled: cancelledAppointments,
      noShow: noShowAppointments,
      revenue: totalRevenue,
      conversionRate: Math.round((completedAppointments / totalAppointments) * 100)
    },
    categories: Object.entries(serviceCategories).map(([name, data]) => ({
      name,
      count: data.count,
      revenue: data.revenue,
      services: Object.entries(data.services).map(([name, service]) => ({
        name,
        count: service.count,
        revenue: service.revenue
      }))
    })),
    employees: Object.values(employees)
      .sort((a, b) => b.revenue - a.revenue) // Sort by revenue (descending)
      .map(emp => ({
        name: emp.name,
        appointments: emp.count,
        revenue: emp.revenue,
        topServices: Object.entries(emp.services)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, count]) => ({ name, count }))
      })),
    salons: Object.values(salons),
    dailyStats: Object.entries(dailyStats).map(([date, stats]) => ({
      date,
      ...stats,
      conversionRate: Math.round((stats.completed / stats.count) * 100)
    }))
  };
} 