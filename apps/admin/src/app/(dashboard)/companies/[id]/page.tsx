import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { prisma } from "@/lib/prisma";
import { CompanyActions } from "./CompanyActions";

async function getCompany(id: string) {
  try {
    const company = await prisma.company.findUnique({
      where: { id },
    });
    return company;
  } catch (error) {
    console.error("Error fetching company:", error);
    return null;
  }
}

export default async function CompanyDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const company = await getCompany(id);

  if (!company) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/companies">
          <Button variant="ghost" size="sm" className="mb-4">
            ← Назад
          </Button>
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{company.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {company.slug}.salonapp.ru
            </p>
          </div>
          <CompanyActions companyId={company.id} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Core Company Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Основная информация</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                    Отрасль
                  </div>
                  <div className="font-medium">
                    {company.industry === "BEAUTY" && "Бьюти / SPA"}
                    {company.industry === "MEDICINE" && "Медицина"}
                    {company.industry === "FITNESS" && "Фитнес"}
                    {company.industry === "EDUCATION" && "Образование"}
                    {company.industry === "SERVICES" && "Услуги"}
                    {company.industry === "GENERAL" && "Общие услуги"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                    Тип
                  </div>
                  <div className="font-medium">
                    {company.companyType === "SOLO" && "Одна точка"}
                    {company.companyType === "MULTI_LOCATION" && "Несколько точек"}
                    {company.companyType === "NETWORK" && "Сеть"}
                    {company.companyType === "FRANCHISE" && "Франшиза"}
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                  Slug
                </div>
                <div className="font-mono text-sm bg-muted p-2 rounded">
                  {company.slug}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Администратор</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                  Имя
                </div>
                <div className="font-medium">{company.adminName || "—"}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                  Email
                </div>
                <div className="font-medium">
                  <a
                    href={`mailto:${company.adminEmail}`}
                    className="text-primary hover:underline break-all"
                  >
                    {company.adminEmail}
                  </a>
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                  Телефон
                </div>
                <div className="font-medium">
                  {company.adminPhone ? (
                    <a
                      href={`tel:${company.adminPhone}`}
                      className="text-primary hover:underline"
                    >
                      {company.adminPhone}
                    </a>
                  ) : (
                    "—"
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Statistics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Статистика</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-muted rounded-lg text-center">
                  <div className="text-xs text-muted-foreground mb-1">Салонов</div>
                  <div className="text-2xl font-bold">{company.salonsCount}</div>
                </div>
                <div className="p-3 bg-muted rounded-lg text-center">
                  <div className="text-xs text-muted-foreground mb-1">Сотрудников</div>
                  <div className="text-2xl font-bold">{company.employeesCount}</div>
                </div>
                <div className="p-3 bg-muted rounded-lg text-center">
                  <div className="text-xs text-muted-foreground mb-1">Клиентов</div>
                  <div className="text-2xl font-bold">{company.clientsCount}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* System Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Система</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                  Создана
                </div>
                <div className="font-medium">{formatDateTime(company.createdAt)}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                  Обновлена
                </div>
                <div className="font-medium">{formatDateTime(company.updatedAt)}</div>
              </div>
              <div className="pt-2 border-t">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                  ID
                </div>
                <div className="font-mono text-xs bg-muted p-2 rounded break-all">
                  {company.id}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Actions & Status */}
        <div className="space-y-6">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Статус</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="p-3 bg-muted rounded-lg">
                <StatusBadge status={company.status} />
              </div>
              {company.trialEndsAt && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                    Триал до
                  </div>
                  <div className="text-sm font-medium">
                    {formatDateTime(company.trialEndsAt)}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Deployment Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Развертывание</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="p-3 bg-muted rounded-lg text-sm">
                {company.deploymentStatus === "DEPLOYED" ? (
                  <div className="space-y-1">
                    <div className="font-medium text-green-600">Приложение развернуто</div>
                    {company.instanceUrl && (
                      <a
                        href={company.instanceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-primary hover:underline break-all"
                      >
                        {company.instanceUrl}
                      </a>
                    )}
                  </div>
                ) : company.deploymentStatus === "DEPLOYING" ? (
                  <div className="font-medium text-blue-600">Развертывание в процессе…</div>
                ) : company.deploymentStatus === "FAILED" ? (
                  <div className="font-medium text-red-600">Ошибка развертывания</div>
                ) : (
                  <div className="text-muted-foreground">Приложение еще не развернуто</div>
                )}
              </div>
              <Link href={`/companies/${company.id}/deployment`} className="block">
                <Button className="w-full">Управлять</Button>
              </Link>
            </CardContent>
          </Card>

          {/* Quick Links */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Действия</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              <Link href={`/companies/${company.id}/edit`} className="block">
                <Button variant="outline" className="w-full">Редактировать</Button>
              </Link>
              <Link href={`/companies/${company.id}/deployment`} className="block">
                <Button variant="outline" className="w-full">Развертывание</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

