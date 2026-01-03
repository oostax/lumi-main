import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart3 } from "lucide-react";

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Аналитика</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Статистика и отчеты по всем компаниям
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Выручка</CardTitle>
            <CardDescription>Общая выручка по подпискам</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">₽0</div>
            <p className="text-xs text-muted-foreground mt-2">
              Скоро здесь появятся данные
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Конверсия</CardTitle>
            <CardDescription>Триал → Активная подписка</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">0%</div>
            <p className="text-xs text-muted-foreground mt-2">
              Нет данных для расчета
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Churn Rate</CardTitle>
            <CardDescription>Отток клиентов</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">0%</div>
            <p className="text-xs text-muted-foreground mt-2">
              Нет данных для расчета
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16">
          <BarChart3 className="h-16 w-16 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">В разработке</h3>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            Здесь будет подробная аналитика: графики роста, метрики по компаниям,
            финансовые отчеты и многое другое.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

