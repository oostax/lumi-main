"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Credentials } from "./Credentials";
import { AnimatedCard } from "@/components/animated-card";
import { DeploymentProgress, type DeploymentStep } from "@/components/deployment-progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { DeploymentWizard, Step } from "@/components/deployment-wizard";
import { AdminCredentialsDialog, type AdminCredentials } from "@/components/admin-credentials-dialog";
import {
  Cloud,
  Server,
  Loader2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  Settings,
  ArrowLeft,
  Trash2,
} from "lucide-react";

interface DeploymentStatus {
  deployed: boolean;
  state?: string;
  url?: string;
  deploymentId?: string;
}

interface MigrationStatus {
  status: string;
  progress: number;
  logs: string[];
  error?: string;
}

type DeploymentStatusType = "PENDING" | "DEPLOYING" | "DEPLOYED" | "FAILED" | "MIGRATING" | null;

type DeploymentTargetType = "VERCEL" | "VPS" | null;

export default function DeploymentPage() {
  const params = useParams();
  const router = useRouter();
  const companyId = params.id as string;

  const [deploymentStatus, setDeploymentStatus] = useState<DeploymentStatusType>(null);
  const [loading, setLoading] = useState(true);
  const [showDeploymentWizard, setShowDeploymentWizard] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deploymentUrl, setDeploymentUrl] = useState<string | null>(null);
  const [showCredentialsDialog, setShowCredentialsDialog] = useState(false);
  const [credentials, setCredentials] = useState<AdminCredentials | null>(null);
  const [companyName, setCompanyName] = useState('');

  const loadDeploymentStatus = useCallback(async () => {
    try {
      const response = await fetch(`/api/companies/${companyId}`);
      if (response.ok) {
        const data = await response.json();
        setDeploymentStatus((data.deploymentStatus ?? null) as DeploymentStatusType);
        setCompanyName(data.name || '');
        if (data.instanceUrl) {
          setDeploymentUrl(data.instanceUrl);
        }
      }
    } catch (error) {
      console.error("Error loading deployment status:", error);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    void loadDeploymentStatus();
  }, [loadDeploymentStatus]);

  // Deployment wizard steps
  const wizardSteps: Step[] = [
    {
      id: "supabase-config",
      title: "Supabase конфигурация",
      description: "Укажите Supabase данные компании",
      fields: [
        {
          name: "supabaseProjectUrl",
          label: "Supabase Project URL *",
          type: "text",
          placeholder: "https://xxx.supabase.co",
          required: true,
          description: "URL Supabase проекта. Получите в https://app.supabase.com/projects",
        },
        {
          name: "supabaseDbPassword",
          label: "Supabase DB Password *",
          type: "password",
          placeholder: "database password from Database Settings",
          required: true,
          description: "Пароль базы из Settings → Database → Reset password. Нужен для создания схемы и пользователя.",
        },
        {
          name: "supabasePoolerHost",
          label: "Supabase Pooler Host (опционально)",
          type: "text",
          placeholder: "aws-0-us-west-1.pooler.supabase.com",
          description: "Хост pooler-а из Connect → Pooler → Session mode (port 5432). Если не указано, будет использован стандартный формат.",
        },
      ],
    },
    {
      id: "vercel-config",
      title: "Vercel конфигурация",
      description: "Vercel данные для прод-раскатки салон-приложения",
      fields: [
        {
          name: "vercelToken",
          label: "Vercel Access Token *",
          type: "password",
          placeholder: "vercel_xxxxxxxxxxxxx",
          required: true,
          description:
            "Обязательный персональный токен Vercel (Account Settings → Tokens). Используется только для этой панели.",
        },
        {
          name: "vercelTeamId",
          label: "Team ID (опционально)",
          type: "text",
          placeholder: "team_xxxxxxxxxxxxx",
          description: "Если используете команду или организацию в Vercel.",
        },
      ],
    },
  ];

  const canStartDeployment =
    deploymentStatus === null ||
    deploymentStatus === "PENDING" ||
    deploymentStatus === "FAILED";

  const handleDeploy = async (data: Record<string, any>) => {
    if (!canStartDeployment) {
      alert("Деплой нельзя запустить в текущем статусе компании.");
      return;
    }
    setIsDeploying(true);
    try {
      const response = await fetch("/api/deploy/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          supabaseProjectUrl: data.supabaseProjectUrl,
          supabaseDbPassword: data.supabaseDbPassword,
          supabasePoolerHost: data.supabasePoolerHost || undefined,
          vercelToken: data.vercelToken || undefined,
          vercelTeamId: data.vercelTeamId || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || error.details || "Ошибка деплоя");
      }

      const result = await response.json();
      setShowDeploymentWizard(false);
      setDeploymentUrl(result.deploymentUrl);
      
      // Show credentials dialog if demo credentials were generated
      if (result.demoAdminEmail && result.demoAdminPassword) {
        setCredentials({
          email: result.demoAdminEmail,
          password: result.demoAdminPassword,
          createdAt: new Date(),
        });
        setShowCredentialsDialog(true);
      }
      
      await loadDeploymentStatus();
    } catch (error) {
      alert(`❌ Ошибка: ${error instanceof Error ? error.message : "Неизвестная ошибка"}`);
    } finally {
      setIsDeploying(false);
    }
  };

  const handleDelete = async () => {
    const confirmDelete = window.confirm(
      "Удалить развертывание? Будет удалён проект на Vercel и схема БД этой компании."
    );
    if (!confirmDelete) return;

    const tokenInput = window.prompt(
      "Vercel Access Token (оставьте пустым, чтобы использовать сохранённый в компании)",
      ""
    );
    const teamInput = window.prompt(
      "Team ID (опционально, если используете команду). Оставьте пустым для значения по умолчанию.",
      ""
    );

    setIsDeleting(true);
    try {
      const resp = await fetch("/api/deploy/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          vercelToken: tokenInput || undefined,
          vercelTeamId: teamInput || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Не удалось удалить развертывание");
      }
      await loadDeploymentStatus();
      setDeploymentUrl(null);
      alert("✅ Развертывание удалено. Можно запускать заново.");
    } catch (error) {
      alert(`❌ Ошибка удаления: ${error instanceof Error ? error.message : "Неизвестная ошибка"}`);
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (showDeploymentWizard) {
    return (
      <div className="space-y-6">
        <Link href={`/companies/${companyId}/deployment`}>
          <Button variant="ghost" size="sm" className="mb-4">
            ← Назад
          </Button>
        </Link>
        <DeploymentWizard
          steps={wizardSteps}
          onComplete={handleDeploy}
          onCancel={() => setShowDeploymentWizard(false)}
          title="Развертывание компании"
          description="Полные развертывание: создание БД, миграции, развертывание приложения"
        />
      </div>
    );
  }

  const deploymentSteps: DeploymentStep[] = [
    {
      id: "database",
      label: "Создание БД",
      status: deploymentStatus === "DEPLOYING" ? "loading" : deploymentStatus === "DEPLOYED" ? "completed" : "pending",
      description: "Инициализация базы данных",
    },
    {
      id: "migrations",
      label: "Применение миграций",
      status: deploymentStatus === "DEPLOYING" ? "loading" : deploymentStatus === "DEPLOYED" ? "completed" : "pending",
      description: "Структура таблиц и схема",
    },
    {
      id: "vercel",
      label: "Деплой на Vercel",
      status: deploymentStatus === "DEPLOYED" ? "completed" : deploymentStatus === "DEPLOYING" ? "loading" : "pending",
      description: "Развертывание приложения",
    },
    {
      id: "admin",
      label: "Создание админа",
      status: deploymentStatus === "DEPLOYED" ? "completed" : "pending",
      description: "Учетная запись администратора",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Credentials Dialog */}
      {credentials && (
        <AdminCredentialsDialog
          open={showCredentialsDialog}
          onOpenChange={setShowCredentialsDialog}
          credentials={credentials}
          companyId={companyId}
          companyName={companyName}
          onRegenerateSuccess={(newCreds) => setCredentials(newCreds)}
        />
      )}
      
      <div>
        <Link href={`/companies/${companyId}`}>
          <Button variant="ghost" size="sm" className="mb-4 gap-2">
            <ArrowLeft className="w-4 h-4" />
            Назад к компании
          </Button>
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Развертывание компании</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Однокликовое полное развертывание с мониторингом процесса
        </p>
      </div>

      {/* Полное развертывание */}
      <AnimatedCard variant="gradient" className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <Cloud className="h-6 w-6 text-blue-500" />
              Основное развертывание
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Готовая система: создание БД, миграции, основной админ, Vercel и email
            </p>
          </div>
          <Badge 
            variant={deploymentStatus === "DEPLOYED" ? "default" : deploymentStatus === "DEPLOYING" ? "secondary" : "outline"}
            className="px-3 py-1 text-xs font-medium"
          >
            {deploymentStatus === "DEPLOYED" && "✓ Развернуто"}
            {deploymentStatus === "DEPLOYING" && "⏳ В процессе"}
            {(!deploymentStatus || deploymentStatus === "PENDING" || deploymentStatus === "FAILED") && "○ Ожидание"}
          </Badge>
        </div>

        {/* Deployment Progress */}
        {deploymentStatus === "DEPLOYING" && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-900">
            <DeploymentProgress steps={deploymentSteps} currentStep={1} />
          </div>
        )}

        {deploymentUrl && (
          <div className="p-4 bg-muted/50 rounded-lg space-y-2 mb-6 border border-green-200 dark:border-green-900">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm text-green-700 dark:text-green-400 mb-1">✓ Приложение развернуто</p>
                <a
                  href={deploymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline flex items-center gap-1 font-mono"
                >
                  {deploymentUrl}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
            {/* Доступы для передачи заказчику */}
            <Credentials companyId={companyId} />
          </div>
        )}

        <div className="grid gap-3">
          <Button
            onClick={() => setShowDeploymentWizard(true)}
            disabled={isDeploying || !canStartDeployment}
            className="w-full h-11 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 gap-2"
          >
            {isDeploying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Развертывание в процессе...
              </>
            ) : (
              <>
                <Cloud className="h-4 w-4" />
                Начать развертывание
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={loadDeploymentStatus}
            disabled={isDeploying}
            className="w-full h-11 gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isDeploying ? "animate-spin" : ""}`} />
            Обновить статус
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeploying || isDeleting}
            className="w-full h-11 gap-2"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Удаляем развертывание...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                Удалить развертывание
              </>
            )}
          </Button>
        </div>
      </AnimatedCard>
    </div>
  );
}
