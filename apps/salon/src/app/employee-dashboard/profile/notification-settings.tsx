"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquare,
  Star,
  AlertCircle,
  Loader2,
  Send
} from "lucide-react";

export type EmployeeNotificationSettings = {
  id?: string;
  employeeId?: string;
  telegramChatId: string | null;
  newAppointmentAlert: boolean;
  todayAppointmentsAlert: boolean;
  tomorrowAppointmentsAlert: boolean;
  upcomingAppointmentAlert: boolean;
  completeAppointmentReminder: boolean;
  newReviewAlert: boolean;
  morningBriefingTime: string;
  upcomingAlertMinutes: number;
};

export default function NotificationSettings() {
  const [settings, setSettings] = useState<EmployeeNotificationSettings>({
    telegramChatId: null,
    newAppointmentAlert: true,
    todayAppointmentsAlert: true,
    tomorrowAppointmentsAlert: true,
    upcomingAppointmentAlert: true,
    completeAppointmentReminder: true,
    newReviewAlert: true,
    morningBriefingTime: "08:00",
    upcomingAlertMinutes: 30
  });

  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Загрузка настроек при инициализации
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await fetch('/api/employees/me/notifications');
        if (response.ok) {
          const data = await response.json();
          setSettings(data);
        }
      } catch (error) {
        console.error("Ошибка при загрузке настроек уведомлений:", error);
        toast.error("Не удалось загрузить настройки уведомлений");
      } finally {
        setInitialLoading(false);
      }
    };

    loadSettings();
  }, []);

  const handleToggle = (field: keyof EmployeeNotificationSettings) => {
    setSettings(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handleTimeChange = (value: string) => {
    setSettings(prev => ({
      ...prev,
      morningBriefingTime: value
    }));
  };

  const handleMinutesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value);
    if (isNaN(value) || value < 5 || value > 120) return;
    
    setSettings(prev => ({
      ...prev,
      upcomingAlertMinutes: value
    }));
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      // Исключаем telegramChatId из запроса, так как он берется из БД
      const { telegramChatId, ...settingsData } = settings;
      
      const response = await fetch('/api/employees/me/notifications', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(settingsData)
      });

      if (response.ok) {
        const data = await response.json();
        setSettings(data);
        toast.success("Настройки уведомлений сохранены");
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при сохранении настроек");
      }
    } catch (error) {
      console.error("Ошибка при сохранении настроек:", error);
      toast.error("Не удалось сохранить настройки уведомлений");
    } finally {
      setSaving(false);
    }
  };

  const testNotification = async () => {
    setTesting(true);
    try {
      const response = await fetch('/api/employees/me/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(data.message || "Тестовое сообщение отправлено");
      } else {
        toast.error(data.message || "Ошибка при отправке тестового сообщения");
      }
    } catch (error) {
      console.error("Ошибка при тестировании уведомлений:", error);
      toast.error("Не удалось отправить тестовое сообщение");
    } finally {
      setTesting(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="flex justify-center items-center w-full py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          Настройки уведомлений
        </CardTitle>
        <CardDescription>
          Настройте уведомления для получения информации о записях и событиях
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Telegram Settings */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Настройки Telegram</h3>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MessageSquare className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">Telegram-уведомления</p>
                  <p className="text-sm text-muted-foreground">
                    {settings.telegramChatId 
                      ? "Ваш аккаунт подключен к Telegram" 
                      : "Подключите бота для уведомлений в Telegram"}
                  </p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={testNotification}
                disabled={testing || !settings.telegramChatId}
                className="transition-all duration-200"
              >
                {testing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" /> 
                    Тестирование...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Тест
                  </>
                )}
              </Button>
            </div>
            
            {!settings.telegramChatId && (
              <div className="mt-2 text-sm p-3 rounded-md bg-muted">
                <p className="font-medium mb-1">Как подключить Telegram:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Найдите бота <strong>@{process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || "SalonBeautyBot"}</strong> в Telegram</li>
                  <li>Отправьте боту команду <code>/start</code></li>
                  <li>Следуйте инструкциям для подключения вашего аккаунта</li>
                </ol>
                <div className="mt-3 text-xs text-muted-foreground flex items-center">
                  <AlertCircle className="h-3.5 w-3.5 mr-1" />
                  Если у вас возникли проблемы при подключении, обратитесь к администратору салона
                </div>
              </div>
            )}
          </div>
        </div>

        <Separator />

        {/* Appointment Notifications */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Уведомления о записях</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="font-medium">Новые записи</p>
                  <p className="text-sm text-muted-foreground">Уведомлять о новых записях, ожидающих подтверждения</p>
                </div>
              </div>
              <Switch
                checked={settings.newAppointmentAlert}
                onCheckedChange={() => handleToggle('newAppointmentAlert')}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="font-medium">Записи на сегодня</p>
                  <p className="text-sm text-muted-foreground">Ежедневная сводка о записях на текущий день</p>
                </div>
              </div>
              <Switch
                checked={settings.todayAppointmentsAlert}
                onCheckedChange={() => handleToggle('todayAppointmentsAlert')}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="font-medium">Записи на завтра</p>
                  <p className="text-sm text-muted-foreground">Вечерняя сводка о записях на следующий день</p>
                </div>
              </div>
              <Switch
                checked={settings.tomorrowAppointmentsAlert}
                onCheckedChange={() => handleToggle('tomorrowAppointmentsAlert')}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="font-medium">Ближайшие записи</p>
                  <p className="text-sm text-muted-foreground">Уведомлять перед началом записи</p>
                </div>
              </div>
              <Switch
                checked={settings.upcomingAppointmentAlert}
                onCheckedChange={() => handleToggle('upcomingAppointmentAlert')}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="font-medium">Завершение записей</p>
                  <p className="text-sm text-muted-foreground">Напоминать о необходимости завершить запись</p>
                </div>
              </div>
              <Switch
                checked={settings.completeAppointmentReminder}
                onCheckedChange={() => handleToggle('completeAppointmentReminder')}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                <Star className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="font-medium">Новые отзывы</p>
                  <p className="text-sm text-muted-foreground">Уведомлять о новых отзывах клиентов</p>
                </div>
              </div>
              <Switch
                checked={settings.newReviewAlert}
                onCheckedChange={() => handleToggle('newReviewAlert')}
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Additional Settings */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Дополнительные настройки</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="morningBriefingTime">Время ежедневной сводки</Label>
              <Input
                id="morningBriefingTime"
                type="time"
                value={settings.morningBriefingTime}
                onChange={(e) => handleTimeChange(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Время, когда вам будет приходить сводка о записях на день
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="upcomingAlertMinutes">Время напоминания (минуты)</Label>
              <Input
                id="upcomingAlertMinutes"
                type="number"
                min={5}
                max={120}
                value={settings.upcomingAlertMinutes}
                onChange={handleMinutesChange}
              />
              <p className="text-sm text-muted-foreground">
                За сколько минут до записи получать уведомление (от 5 до 120 минут)
              </p>
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button 
          onClick={saveSettings} 
          disabled={saving} 
          className="ml-auto"
        >
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Сохранение...
            </>
          ) : (
            "Сохранить настройки"
          )}
        </Button>
      </CardFooter>
    </Card>
  );
} 