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
import { PlanBadge } from "@/components/plan-badge";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { prisma } from "@/lib/prisma";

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
            ← Назад к списку
          </Button>
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{company.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Детальная информация о компании
            </p>
          </div>
          <div className="flex gap-2">
            <Link href={`/companies/${company.id}/edit`}>
              <Button variant="outline">Редактировать</Button>
            </Link>
            <Button variant="destructive">Удалить</Button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Основная информация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div>
              <div className="text-sm text-muted-foreground mb-1">
                Название
              </div>
              <div className="font-medium">{company.name}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Slug</div>
              <div className="font-mono text-sm">{company.slug}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Отрасль</div>
              <div className="font-medium">
                {company.industry === "BEAUTY" && "Бьюти / SPA"}
                {company.industry === "MEDICINE" && "Медицина / стоматология"}
                {company.industry === "FITNESS" && "Фитнес / спорт"}
                {company.industry === "EDUCATION" && "Образование / курсы"}
                {company.industry === "SERVICES" && "Услуги"}
                {company.industry === "GENERAL" && "Общие услуги"}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Тип компании</div>
              <div className="font-medium">
                {company.companyType === "SOLO" && "Одна точка"}
                {company.companyType === "MULTI_LOCATION" && "Несколько точек"}
                {company.companyType === "NETWORK" && "Сеть / холдинг"}
                {company.companyType === "FRANCHISE" && "Франчизная сеть"}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">План</div>
              <PlanBadge plan={company.plan} />
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Статус</div>
              <StatusBadge status={company.status} />
            </div>
            {company.trialEndsAt && (
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Триал до
                </div>
                <div className="font-medium">
                  {formatDateTime(company.trialEndsAt)}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Контактная информация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div>
              <div className="text-sm text-muted-foreground mb-1">
                Имя администратора
              </div>
              <div className="font-medium">{company.adminName}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Email</div>
              <div className="font-medium">
                <a
                  href={`mailto:${company.adminEmail}`}
                  className="text-primary hover:underline"
                >
                  {company.adminEmail}
                </a>
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Телефон</div>
              <div className="font-medium">
                <a
                  href={`tel:${company.adminPhone}`}
                  className="text-primary hover:underline"
                >
                  {company.adminPhone}
                </a>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Развертывание</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div>
              <div className="text-sm text-muted-foreground mb-1">
                Статус развертывания
              </div>
              <Badge
                variant={
                  company.deploymentStatus === "DEPLOYED"
                    ? "default"
                    : company.deploymentStatus === "DEPLOYING"
                    ? "secondary"
                    : company.deploymentStatus === "FAILED"
                    ? "destructive"
                    : "outline"
                }
              >
                {company.deploymentStatus === "DEPLOYED" && "Развернуто"}
                {company.deploymentStatus === "DEPLOYING" &&
                  "Идет развертывание..."}
                {company.deploymentStatus === "PENDING" &&
                  "Ожидает развертывания"}
                {company.deploymentStatus === "FAILED" &&
                  "Ошибка развертывания"}
                {company.deploymentStatus === "MIGRATING" &&
                  "Миграция..."}
              </Badge>
            </div>
            {company.instanceUrl && (
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  URL инстанса
                </div>
                <div className="font-medium">
                  <a
                    href={company.instanceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {company.instanceUrl}
                  </a>
                </div>
              </div>
            )}
            {company.databaseUrl && (
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Database URL
                </div>
                <div className="font-mono text-xs bg-muted p-2 rounded">
                  {company.databaseUrl.replace(
                    /postgresql:\/\/[^:]+:[^@]+@/,
                    "postgresql://***:***@"
                  )}
                </div>
              </div>
            )}
            {company.deploymentTarget && (
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Целевая платформа
                </div>
                <Badge variant="outline">
                  {company.deploymentTarget === "VERCEL" ? "Vercel" : "VPS"}
                </Badge>
              </div>
            )}
            {company.vercelDeploymentUrl && (
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Vercel URL
                </div>
                <div className="font-medium">
                  <a
                    href={company.vercelDeploymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline text-sm"
                  >
                    {company.vercelDeploymentUrl}
                  </a>
                </div>
              </div>
            )}
            {company.vpsServerUrl && (
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  VPS URL
                </div>
                <div className="font-medium">
                  <a
                    href={company.vpsServerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline text-sm"
                  >
                    {company.vpsServerUrl}
                  </a>
                </div>
              </div>
            )}
            <Link href={`/companies/${company.id}/deployment`}>
              <Button className="w-full">Управление развертыванием</Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Статистика</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Салонов
                </div>
                <div className="text-2xl font-bold">
                  {company.salonsCount}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Сотрудников
                </div>
                <div className="text-2xl font-bold">
                  {company.employeesCount}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  Клиентов
                </div>
                <div className="text-2xl font-bold">
                  {company.clientsCount}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Системная информация</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-sm text-muted-foreground mb-1">
                ID компании
              </div>
              <div className="font-mono text-sm">{company.id}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">
                Дата создания
              </div>
              <div className="font-medium">
                {formatDateTime(company.createdAt)}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">
                Последнее обновление
              </div>
              <div className="font-medium">
                {formatDateTime(company.updatedAt)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

