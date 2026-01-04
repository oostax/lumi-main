import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconPlus, IconServer, IconCloud } from "@tabler/icons-react";

export default function AccountsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Аккаунты</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Управление подключениями к Vercel и Supabase
        </p>
      </div>

      {/* Vercel Section */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <IconCloud className="w-5 h-5 text-blue-600" />
            Vercel
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Управление аккаунтами для развертывания приложений
          </p>
        </div>

        <div className="grid gap-4">
          <Card className="p-6 border hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-semibold">Основной аккаунт Vercel</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  email@example.com
                </p>
              </div>
              <div className="flex items-center gap-2 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded text-xs font-medium">
                Активен
              </div>
            </div>
            <div className="space-y-3 mb-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Token</p>
                <p className="font-mono text-sm bg-muted/50 p-2 rounded truncate">
                  vercel_***************************
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Team ID</p>
                <p className="text-sm">team_12345 (опционально)</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                Изменить
              </Button>
              <Button variant="destructive" size="sm">
                Удалить
              </Button>
            </div>
          </Card>

          <Button className="w-full" variant="outline">
            <IconPlus className="w-4 h-4 mr-2" />
            Добавить аккаунт Vercel
          </Button>
        </div>
      </div>

      {/* Supabase Section */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <IconServer className="w-5 h-5 text-emerald-600" />
            Supabase
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Управление подключениями к базам данных
          </p>
        </div>

        <div className="grid gap-4">
          <Card className="p-6 border hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-semibold">Основной проект</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  acovglxapbdyyjbuzarg.supabase.co
                </p>
              </div>
              <div className="flex items-center gap-2 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded text-xs font-medium">
                Активен
              </div>
            </div>
            <div className="space-y-3 mb-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Project URL</p>
                <p className="font-mono text-sm bg-muted/50 p-2 rounded truncate">
                  https://acovglxapbdyyjbuzarg.supabase.co
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">API Key</p>
                <p className="font-mono text-sm bg-muted/50 p-2 rounded truncate">
                  eyJ***...***
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                Изменить
              </Button>
              <Button variant="destructive" size="sm">
                Удалить
              </Button>
            </div>
          </Card>

          <Button className="w-full" variant="outline">
            <IconPlus className="w-4 h-4 mr-2" />
            Добавить проект Supabase
          </Button>
        </div>
      </div>

      {/* Info Box */}
      <Card className="p-4 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/50">
        <h3 className="font-semibold text-blue-900 dark:text-blue-200 mb-2">
          Где найти учетные данные?
        </h3>
        <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-1">
          <li>
            • <strong>Vercel Token:</strong> Account Settings → Tokens → Create new personal token
          </li>
          <li>
            • <strong>Supabase URL:</strong> Project Settings → API → Project URL
          </li>
          <li>
            • <strong>Supabase Key:</strong> Project Settings → API → Project API keys
          </li>
        </ul>
      </Card>
    </div>
  );
}
