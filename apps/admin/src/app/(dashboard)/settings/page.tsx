import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings as SettingsIcon } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Настройки</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Конфигурация системы и интеграции
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Vercel Integration</CardTitle>
            <CardDescription>
              Настройки для автоматического деплоя
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vercel_token">Vercel API Token</Label>
              <Input
                id="vercel_token"
                type="password"
                placeholder="••••••••••••••••"
                disabled
              />
              <p className="text-xs text-muted-foreground">
                Настраивается через переменные окружения
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="vercel_team">Team ID</Label>
              <Input
                id="vercel_team"
                placeholder="team_xxxx"
                disabled
              />
            </div>
            <Button variant="outline" className="w-full" disabled>
              Сохранить
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Database Provider</CardTitle>
            <CardDescription>
              Настройки для создания новых БД
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="db_provider">Provider</Label>
              <Input
                id="db_provider"
                placeholder="neon"
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="neon_key">Neon API Key</Label>
              <Input
                id="neon_key"
                type="password"
                placeholder="••••••••••••••••"
                disabled
              />
            </div>
            <Button variant="outline" className="w-full" disabled>
              Сохранить
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Email Settings</CardTitle>
            <CardDescription>
              Настройки для отправки писем
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email_server">SMTP Server</Label>
              <Input
                id="email_server"
                placeholder="smtp://username:password@server:port"
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email_from">From Email</Label>
              <Input
                id="email_from"
                placeholder="noreply@salonapp.ru"
                disabled
              />
            </div>
            <Button variant="outline" className="w-full" disabled>
              Сохранить
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Система</CardTitle>
            <CardDescription>
              Общие настройки платформы
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8">
              <SettingsIcon className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-sm text-muted-foreground text-center">
                Настройки конфигурируются через<br />переменные окружения (.env)
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

