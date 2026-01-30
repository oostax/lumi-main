import { Suspense } from "react";
import { MetricCard } from "@/components/admin/dashboard/metric-card";
import { AccountInsightsCard } from "@/components/admin/dashboard/account-insights-card";
import { 
  Users, 
  Calendar, 
  DollarSign, 
  Activity,
  UserCheck,
  Clock,
  Star,
  Zap,
  Target
} from "lucide-react";

async function getDashboardData() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  
  try {
    const [statsRes, metricsRes] = await Promise.all([
      fetch(`${baseUrl}/api/admin/dashboard/stats`, { cache: "no-store" }),
      fetch(`${baseUrl}/api/admin/dashboard/crm-metrics`, { cache: "no-store" }),
    ]);

    const stats = statsRes.ok ? await statsRes.json() : null;
    const metrics = metricsRes.ok ? await metricsRes.json() : null;

    return { stats, metrics };
  } catch (error) {
    console.error("Dashboard data fetch error:", error);
    return { stats: null, metrics: null };
  }
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-48 bg-gray-200 dark:bg-slate-800 rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-64 bg-gray-200 dark:bg-slate-800 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

async function DashboardContent() {
  const { stats, metrics } = await getDashboardData();

  const totalRevenue = stats?.totalRevenue || 0;
  const totalClients = stats?.totalClients || 0;
  const totalAppointments = stats?.totalAppointments || 0;
  const averageRating = stats?.averageRating || 0;
  
  const conversionRate = metrics?.conversionRate || 0;
  const newClientsThisMonth = metrics?.newClientsThisMonth || 0;
  const repeatClientRate = metrics?.repeatClientRate || 0;
  const avgSessionDuration = metrics?.avgSessionDuration || 0;

  return (
    <div className="space-y-8">
      {/* Заголовок панели */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Панель Управления
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Полный обзор вашего бизнеса в режиме реального времени
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
            Обновлено сейчас
          </span>
        </div>
      </div>

      {/* Account Insights Card - слоистая карточка */}
      <AccountInsightsCard />

      {/* Главные KPI карточки - БОЛЬШИЕ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Общий доход"
          value={`${Math.floor(totalRevenue / 1000)},${Math.floor((totalRevenue % 1000) / 10)}`}
          subtitle="за последние 30 дней"
          icon={<DollarSign className="w-6 h-6 text-emerald-600" />}
          trend={12.5}
          details={[
            { label: "Средний чек", value: `₽${Math.floor(totalRevenue / Math.max(totalAppointments, 1))}` },
            { label: "Прогноз", value: `₽${Math.floor(totalRevenue * 1.125 / 1000)}к` },
          ]}
        />

        <MetricCard
          title="Активные клиенты"
          value={totalClients}
          subtitle="уникальных пользователей"
          icon={<Users className="w-6 h-6 text-blue-600" />}
          trend={8.3}
          details={[
            { label: "Новые", value: newClientsThisMonth },
            { label: "Вернулись", value: `${repeatClientRate}%` },
          ]}
          miniChart
        />

        <MetricCard
          title="Записи"
          value={totalAppointments}
          subtitle="всего визитов"
          icon={<Calendar className="w-6 h-6 text-purple-600" />}
          trend={-2.1}
          details={[
            { label: "Сегодня", value: Math.floor(totalAppointments / 30) },
            { label: "Завтра", value: Math.floor(totalAppointments / 28) },
          ]}
        />

        <MetricCard
          title="Рейтинг"
          value={averageRating.toFixed(1)}
          subtitle="средняя оценка"
          icon={<Star className="w-6 h-6 text-amber-600" />}
          trend={5.2}
          details={[
            { label: "Отзывы", value: Math.floor(totalClients * 0.3) },
            { label: "5 звёзд", value: `${Math.floor(averageRating * 18)}%` },
          ]}
        />
      </div>

      {/* Вторичные метрики - КОМПАКТНЫЕ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <MetricCard
          title="Конверсия"
          value={`${conversionRate}%`}
          icon={<Target className="w-5 h-5 text-emerald-600" />}
          trend={3.7}
        />
        
        <MetricCard
          title="Посещаемость"
          value={`${Math.floor(totalAppointments * 0.85)}`}
          subtitle="из запланированных"
          icon={<UserCheck className="w-5 h-5 text-blue-600" />}
          trend={1.2}
        />

        <MetricCard
          title="Среднее время"
          value={`${avgSessionDuration}м`}
          subtitle="на сеанс"
          icon={<Clock className="w-5 h-5 text-purple-600" />}
          trend={-0.5}
        />
      </div>

      {/* Секция производительности */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Карточка активности */}
        <div className="bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 rounded-2xl p-8 text-white relative overflow-hidden shadow-xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-400/20 rounded-full -ml-24 -mb-24" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                <Activity className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold">Активность системы</h3>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                <p className="text-emerald-100 text-sm mb-2">Обработано записей</p>
                <p className="text-4xl font-bold tabular-nums">18,4к</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                <p className="text-emerald-100 text-sm mb-2">Синхронизация</p>
                <p className="text-4xl font-bold tabular-nums">99,8%</p>
              </div>
            </div>
            <div className="mt-6 pt-6 border-t border-white/30">
              <div className="flex items-center justify-between">
                <span className="text-emerald-100 font-medium">Аномалий обнаружено</span>
                <span className="text-2xl font-bold">0</span>
              </div>
            </div>
          </div>
        </div>

        {/* Карточка эффективности */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-3 mb-6">
            <Zap className="w-8 h-8 text-amber-500" />
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Эффективность</h3>
          </div>
          <div className="space-y-6">
            {[
              { label: "Загрузка сотрудников", value: 87, color: "bg-emerald-500" },
              { label: "Использование времени", value: 92, color: "bg-blue-500" },
              { label: "Удовлетворённость", value: 95, color: "bg-purple-500" },
            ].map((item, idx) => (
              <div key={idx}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    {item.label}
                  </span>
                  <span className="text-lg font-bold text-gray-900 dark:text-white">
                    {item.value}%
                  </span>
                </div>
                <div className="h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.color} rounded-full transition-all duration-1000`}
                    style={{ width: `${item.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-emerald-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 p-8">
      <div className="max-w-[1600px] mx-auto">
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardContent />
        </Suspense>
      </div>
    </div>
  );
}
