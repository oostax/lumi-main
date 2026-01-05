"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, ArrowLeft, CheckCircle2, XCircle, RefreshCw } from "lucide-react";

type DeploymentStatusType = "PENDING" | "DEPLOYING" | "DEPLOYED" | "FAILED" | null;

type DeploymentProgressStatus = "idle" | "running" | "success" | "error";

const deploymentSteps = [
  { id: "accounts", label: "Выбор аккаунтов Vercel и Supabase" },
  { id: "supabase-create", label: "Создание проекта Supabase" },
  { id: "supabase-wait", label: "Ожидание готовности Supabase" },
  { id: "db-setup", label: "Настройка схемы и подключения" },
  { id: "vercel", label: "Деплой на Vercel" },
  { id: "email", label: "Welcome-письмо администратору" },
] as const;

interface DeploymentData {
  status: DeploymentStatusType;
  url: string | null;
  credentials?: {
    supabaseProjectUrl: string;
    supabaseDbPassword: string;
    supabasePoolerHost?: string;
    vercelToken: string;
    vercelTeamId?: string;
  };
}

export default function DeploymentPage() {
  const params = useParams();
  const companyId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [deploying, setDeploying] = useState(false);
  const [redeploying, setRedeploying] = useState(false);
  const [deploymentData, setDeploymentData] = useState<DeploymentData>({
    status: null,
    url: null,
  });

  // Progress dialog state
  const [showProgress, setShowProgress] = useState(false);
  const [progressStatus, setProgressStatus] = useState<DeploymentProgressStatus>("idle");
  const [progressStepIndex, setProgressStepIndex] = useState(0);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [progressLogs, setProgressLogs] = useState<string[]>([]);
  const [deploymentJobId, setDeploymentJobId] = useState<string | null>(null);

  // Auto accounts mode - no manual input needed
  const [autoAccountsEnabled, setAutoAccountsEnabled] = useState(true);

  const isDeployed = deploymentData.status === "DEPLOYED";

  const inferStepIndexFromLogs = (logs: string[]): number => {
    if (!logs || logs.length === 0) return 0;

    let idx = 0;
    const has = (substr: string) => logs.some((line) => line.includes(substr));

    if (has("Selected new accounts")) idx = Math.max(idx, 0);
    if (has("Creating new Supabase project via Management API")) idx = Math.max(idx, 1);
    if (has("Supabase project is ready") || has("Supabase project is ready:")) idx = Math.max(idx, 2);
    if (has("Database schema created")) idx = Math.max(idx, 3);
    if (has("Vercel environment variables configured") || has("Vercel deployment URL")) idx = Math.max(idx, 4);
    if (has("Welcome email sent")) idx = Math.max(idx, 5);

    return idx;
  };

  const loadDeploymentData = useCallback(async () => {
    try {
      const response = await fetch(`/api/companies/${companyId}`);
      if (response.ok) {
        const data = await response.json();
        setDeploymentData({
          status: data.deploymentStatus || null,
          url: data.instanceUrl || null,
          credentials: data.deploymentCredentials || undefined,
        });
      }
    } catch (error) {
      console.error("Error loading deployment data:", error);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadDeploymentData();
  }, [loadDeploymentData]);

  const handleDeploy = async () => {
    setDeploying(true);
    setShowProgress(true);
    setProgressStatus("running");
    setProgressError(null);
    setProgressLogs([]);
    setProgressStepIndex(0);
    setDeploymentJobId(null);

    try {
      const response = await fetch("/api/deploy/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          useAutoAccounts: true,
        }),
      });

      const resultJson = await response.json().catch(() => ({}));

      const deploymentIdFromServer = (resultJson as any).deploymentId as string | undefined;
      if (deploymentIdFromServer) {
        setDeploymentJobId(deploymentIdFromServer);
      }

      const logs: string[] = (resultJson as any).logs || [];
      if (logs.length > 0) {
        setProgressLogs(logs);
        setProgressStepIndex(inferStepIndexFromLogs(logs));
      }

      // Treat non-2xx responses or explicit success === false as failure
      if (!response.ok || (resultJson as any).success === false) {
        const errorMessage =
          (resultJson as any).error ||
          (resultJson as any).message ||
          "Ошибка развертывания";

        setProgressStatus("error");
        setProgressError(errorMessage);
        toast.error(errorMessage);
        await loadDeploymentData();
        return;
      }

      // Успешный запуск оркестрации: дальше прогресс и финальный статус
      // будут приходить из /api/deploy/status по deploymentJobId.
      setProgressStatus("running");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setProgressStatus("error");
      setProgressError(message);
      toast.error(message);
    } finally {
      setDeploying(false);
    }
  };

  // Poll deployment job status for realtime progress
  useEffect(() => {
    // Стартуем polling, когда открыт диалог прогресса
    if (!showProgress) return;
    // Если нет ни deploymentJobId, ни companyId — опрашивать нечего
    if (!deploymentJobId && !companyId) return;

    let isCancelled = false;
    let intervalId: NodeJS.Timeout | null = null;

    const fetchStatus = async () => {
      try {
        const query = deploymentJobId
          ? `deploymentId=${deploymentJobId}`
          : `companyId=${companyId}`;
        const res = await fetch(`/api/deploy/status?${query}`);
        if (!res.ok) return;
        const data = await res.json();
        const job = data.job as any;
        if (!job) return;

        // Всегда обновляем логи, если они есть в джобе
        let logsFromJob: string[] = [];
        if (Array.isArray(job.logs)) {
          logsFromJob = job.logs as string[];
          setProgressLogs(logsFromJob);
        }

        // 1) Пытаемся вычислить текущий шаг на основе DeploymentJob.steps —
        // это основной источник правды для прогресса.
        let idxFromSteps: number | null = null;
        if (Array.isArray(job.steps)) {
          const steps = job.steps as { id: string; status: string }[];
          const order = deploymentSteps.map((s) => s.id);

          // Определяем текущий шаг: первый running/error, иначе последний done
          let idx = steps.findIndex((s) => s.status === 'running' || s.status === 'error');
          if (idx === -1) {
            const lastDone = [...steps].reverse().find((s) => s.status === 'done');
            if (lastDone) {
              idx = order.indexOf(lastDone.id as any);
            }
          }
          if (idx === -1) idx = 0;
          idxFromSteps = Math.max(0, Math.min(idx, deploymentSteps.length - 1));
        }

        // 2) Логи остаются дополнительным эвристическим источником
        let idxFromLogs: number | null = null;
        if (logsFromJob.length > 0) {
          idxFromLogs = inferStepIndexFromLogs(logsFromJob);
        }

        // 3) Берём максимально продвинутый индекс из двух источников
        const finalIdx =
          idxFromSteps !== null && idxFromLogs !== null
            ? Math.max(idxFromSteps, idxFromLogs)
            : idxFromSteps ?? idxFromLogs ?? 0;

        setProgressStepIndex(finalIdx);

        // Общий статус job
        if (job.status === 'RUNNING') {
          setProgressStatus('running');
        } else if (job.status === 'SUCCESS') {
          setProgressStatus('success');
          toast.success('Deployment completed!');
          await loadDeploymentData();
          return 'done';
        } else if (job.status === 'FAILED') {
          setProgressStatus('error');
          const err = job.error || 'Ошибка развертывания';
          setProgressError(err);
          toast.error(err);
          await loadDeploymentData();
          return 'done';
        }
      } catch (e) {
        console.error('Error polling deployment status', e);
      }
      return undefined;
    };

    // Первый запрос сразу
    fetchStatus();
    intervalId = setInterval(async () => {
      const res = await fetchStatus();
      if (res === 'done' && intervalId) {
        clearInterval(intervalId);
      }
    }, 5000);

    return () => {
      if (intervalId) clearInterval(intervalId);
      isCancelled = true;
    };
  }, [deploymentJobId, companyId, showProgress, loadDeploymentData]);

  const handleRedeploy = async () => {
    if (!window.confirm("Переразвернуть приложение?")) return;
    if (!deploymentData.credentials) {
      toast.error("Не найдены сохранённые данные для переразвертывания");
      return;
    }

    setRedeploying(true);

    try {
      const response = await fetch("/api/deploy/redeploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Ошибка переразвертывания");
      }

      toast.success("Переразвертывание начато!");
      await loadDeploymentData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ошибка");
    } finally {
      setRedeploying(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Удалить развертывание?")) return;

    try {
      const response = await fetch("/api/deploy/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
        }),
      });

      if (!response.ok) throw new Error("Ошибка удаления");
      toast.success("Развертывание удалено");
      await loadDeploymentData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ошибка");
    }
  };

  const overallProgress = ((progressStepIndex + 1) / deploymentSteps.length) * 100;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href={`/companies/${companyId}`}>
        <Button variant="ghost" size="sm" className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Назад
        </Button>
      </Link>

      <div>
        <h1 className="text-3xl font-bold">Развертывание приложения</h1>
        <p className="text-sm text-muted-foreground mt-2">Настройка и управление развертыванием</p>
      </div>

      {/* Status Card */}
      <Card className="p-6 border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">Статус</h3>
          <div className="flex items-center gap-2">
            {isDeployed ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-green-600">Развернуто</span>
              </>
            ) : deploymentData.status === "DEPLOYING" ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                <span className="text-sm font-medium text-blue-600">В процессе</span>
              </>
            ) : (
              <>
                <XCircle className="w-5 h-5 text-amber-600" />
                <span className="text-sm font-medium text-amber-600">Не развернуто</span>
              </>
            )}
          </div>
        </div>

        {deploymentData.url && (
          <div className="p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-900/50">
            <p className="text-xs text-muted-foreground mb-1">URL приложения</p>
            <a
              href={deploymentData.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-mono text-primary hover:underline break-all"
            >
              {deploymentData.url}
            </a>
          </div>
        )}
      </Card>

      {/* Deployment Button */}
      {!isDeployed ? (
        <Card className="p-6 border space-y-4">
          <div>
            <h3 className="font-semibold text-lg mb-2">Deploy Application</h3>
            <p className="text-sm text-muted-foreground">
              Make sure you have added Vercel and Supabase accounts in the <strong>Accounts</strong> section. 
              Each account can host up to 3 projects.
            </p>
          </div>
          <Button onClick={handleDeploy} disabled={deploying} className="w-full" size="lg">
            {deploying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Deploying...
              </>
            ) : (
              "Deploy with Auto-Accounts"
            )}
          </Button>
        </Card>
      ) : (
        /* Deployed State - Show redeploy and delete buttons */
        <Card className="p-6 border">
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-900/50">
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-green-900 dark:text-green-200">Приложение развернуто и готово к работе</p>
                <p className="text-xs text-green-700 dark:text-green-300 mt-0.5">Пользователи могут начинать использовать систему</p>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                onClick={handleRedeploy}
                disabled={redeploying}
                className="flex-1"
                variant="outline"
              >
                {redeploying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                    Переразвертывание...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Переразвернуть
                  </>
                )}
              </Button>
              <Button
                onClick={handleDelete}
                variant="destructive"
                className="flex-1"
              >
                Удалить
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Deployment progress dialog */}
      <Dialog
        open={showProgress}
        onOpenChange={(open) => {
          // Блокируем закрытие диалога, пока идёт активный деплой
          if (progressStatus === "running" && deploying) return;
          setShowProgress(open);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Прогресс развертывания</DialogTitle>
          </DialogHeader>

          <div className="space-y-6 mt-2">
            {/* Progress bar */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-muted-foreground">
                  Шаг {progressStepIndex + 1} из {deploymentSteps.length}
                </span>
                <span className="text-xs text-muted-foreground">
                  {Math.round(overallProgress)}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-muted overflow-hidden border border-border/40">
                <div
                  className="h-full bg-primary/80 transition-all duration-500 ease-out rounded-full"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>

            {/* Steps list */}
            <div className="space-y-2">
              {deploymentSteps.map((step, index) => {
                const isDone = index < progressStepIndex || progressStatus === "success";
                const isActive = index === progressStepIndex && progressStatus === "running";

                return (
                  <div
                    key={step.id}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm bg-card"
                  >
                    <div className="flex items-center gap-2">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-green-600" />
                      ) : isActive ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border border-muted-foreground/40" />
                      )}
                      <span>{step.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Status text */}
            <div className="text-sm">
              {progressStatus === "running" && (
                <p className="text-muted-foreground">
                  Развертывание выполняется… Это может занять несколько минут, пока Supabase и Vercel
                  поднимают инфраструктуру.
                </p>
              )}
              {progressStatus === "success" && (
                <p className="text-green-600">
                  Развертывание успешно завершено. Приложение готово к использованию.
                </p>
              )}
              {progressStatus === "error" && (
                <p className="text-red-600">
                  Ошибка развертывания: {progressError || "неизвестная ошибка"}
                </p>
              )}
            </div>

            {/* Logs */}
            {progressLogs && progressLogs.length > 0 && (
              <div className="border rounded-md bg-muted/40 max-h-64 overflow-auto text-xs font-mono p-3 space-y-1">
                {progressLogs.map((line, idx) => (
                  <div key={idx} className="whitespace-pre-wrap break-words">
                    {line}
                  </div>
                ))}
              </div>
            )}

            {/* Footer */}
            <div className="flex justify-end gap-2 pt-2">
              {progressStatus !== "running" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowProgress(false)}
                >
                  Закрыть
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
