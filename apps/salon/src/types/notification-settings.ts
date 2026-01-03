export interface UserNotificationSettings {
  telegramEnabled: boolean;
  appointmentReminder: boolean;
  appointmentChange: boolean;
  appointmentCancellation: boolean;
  specialOffers: boolean;
}

export const defaultUserNotificationSettings: UserNotificationSettings = {
  telegramEnabled: true,
  appointmentReminder: true,
  appointmentChange: true,
  appointmentCancellation: true,
  specialOffers: false
};

export interface SystemNotificationSettings {
  id: string;
  salonId: string;
  newAppointmentAlert: boolean;
  appointmentChangeAlert: boolean;
  appointmentCancelAlert: boolean;
  appointmentReminderAlert: boolean;
  dailyReportAlert: boolean;
  weeklyReportAlert: boolean;
  financialAlert: boolean;
  reminderTimeHours: number;
  dailyReportTime: string;
  weeklyReportDay: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export const defaultSystemNotificationSettings: Omit<SystemNotificationSettings, "id" | "salonId" | "createdAt" | "updatedAt"> = {
  newAppointmentAlert: true,
  appointmentChangeAlert: true,
  appointmentCancelAlert: true,
  appointmentReminderAlert: true,
  dailyReportAlert: false,
  weeklyReportAlert: true,
  financialAlert: true,
  reminderTimeHours: 24,
  dailyReportTime: "20:00",
  weeklyReportDay: 1
}; 