"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, ArrowLeft, CheckCircle2, XCircle, RefreshCw } from "lucide-react";

type DeploymentStatusType = "PENDING" | "DEPLOYING" | "DEPLOYED" | "FAILED" | null;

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

  const [formData, setFormData] = useState({
    supabaseProjectUrl: "",
    supabaseDbPassword: "",
    supabasePoolerHost: "",
    vercelToken: "",
    vercelTeamId: "",
  });

  const isDeployed = deploymentData.status === "DEPLOYED";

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

  const handleDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeploying(true);

    try {
      const response = await fetch("/api/deploy/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          supabaseProjectUrl: formData.supabaseProjectUrl,
          supabaseDbPassword: formData.supabaseDbPassword,
          supabasePoolerHost: formData.supabasePoolerHost || undefined,
          vercelToken: formData.vercelToken,
          vercelTeamId: formData.vercelTeamId || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Ошибка деплоя");
      }

      const result = await response.json();
      toast.success("Развертывание начато!");
      setFormData({
        supabaseProjectUrl: "",
        supabaseDbPassword: "",
        supabasePoolerHost: "",
        vercelToken: "",
        vercelTeamId: "",
      });
      await loadDeploymentData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ошибка");
    } finally {
      setDeploying(false);
    }
  };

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

      {/* Deployment Form - Show only if not deployed */}
      {!isDeployed ? (
        <Card className="p-6 border">
          <h3 className="font-semibold text-lg mb-6">Данные для развертывания</h3>
          <form onSubmit={handleDeploy} className="space-y-6">
            {/* Supabase Section */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Supabase</h4>

              <div>
                <Label className="text-sm font-medium">Project URL *</Label>
                <Input
                  placeholder="https://xxxxx.supabase.co"
                  value={formData.supabaseProjectUrl}
                  onChange={(e) => setFormData({ ...formData, supabaseProjectUrl: e.target.value })}
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <Label className="text-sm font-medium">DB Password *</Label>
                <Input
                  type="password"
                  placeholder="Database password"
                  value={formData.supabaseDbPassword}
                  onChange={(e) => setFormData({ ...formData, supabaseDbPassword: e.target.value })}
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <Label className="text-sm font-medium">Pooler Host (опционально)</Label>
                <Input
                  placeholder="aws-0-us-west-1.pooler.supabase.com"
                  value={formData.supabasePoolerHost}
                  onChange={(e) => setFormData({ ...formData, supabasePoolerHost: e.target.value })}
                  className="mt-2"
                />
              </div>
            </div>

            {/* Vercel Section */}
            <div className="space-y-4 pt-4 border-t">
              <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Vercel</h4>

              <div>
                <Label className="text-sm font-medium">Access Token *</Label>
                <Input
                  type="password"
                  placeholder="vercel_xxxxxx"
                  value={formData.vercelToken}
                  onChange={(e) => setFormData({ ...formData, vercelToken: e.target.value })}
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <Label className="text-sm font-medium">Team ID (опционально)</Label>
                <Input
                  placeholder="team_xxxxx"
                  value={formData.vercelTeamId}
                  onChange={(e) => setFormData({ ...formData, vercelTeamId: e.target.value })}
                  className="mt-2"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-6 border-t">
              <Button type="submit" disabled={deploying} className="flex-1">
                {deploying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Развертывание...
                  </>
                ) : (
                  "Развернуть приложение"
                )}
              </Button>
            </div>
          </form>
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
    </div>
  );
}
