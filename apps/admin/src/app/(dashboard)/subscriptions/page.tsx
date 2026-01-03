import { prisma } from "@/lib/prisma";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Link from "next/link";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { PlanBadge } from "@/components/plan-badge";
import { Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";

async function getCompaniesWithSubscriptions() {
  try {
    const subscriptionService = new CompanySubscriptionService();
    const companies = await subscriptionService.getCompaniesWithSubscriptions();
    return companies;
  } catch (error) {
    console.error("Error fetching companies:", error);
    return [];
  }
}

export default async function SubscriptionsPage() {
  const companies = await getCompaniesWithSubscriptions();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Подписки</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Управление подписками компаний (план = подписка)
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Все подписки</CardTitle>
          <CardDescription>
            Список всех подписок компаний с фильтрацией и поиском
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Поиск по компании, email..."
                className="pl-9"
              />
            </div>
            <Button variant="outline" size="sm">
              <Filter className="mr-2 h-4 w-4" />
              Фильтры
            </Button>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Компания</TableHead>
                  <TableHead>План</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Период</TableHead>
                  <TableHead>Цена</TableHead>
                  <TableHead>Дата начала</TableHead>
                  <TableHead>Дата окончания / Триал до</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <p className="text-muted-foreground">
                        Компании не найдены
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  companies.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell>
                        <Link
                          href={`/companies/${company.id}`}
                          className="font-medium hover:underline"
                        >
                          {company.name}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {company.adminEmail}
                        </p>
                      </TableCell>
                      <TableCell>
                        <PlanBadge plan={company.plan} />
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            company.status === "ACTIVE"
                              ? "default"
                              : company.status === "TRIAL"
                              ? "secondary"
                              : company.status === "PAST_DUE" ||
                                company.status === "SUSPENDED"
                              ? "destructive"
                              : "outline"
                          }
                        >
                          {company.status === "ACTIVE" && "Активна"}
                          {company.status === "TRIAL" && "Триал"}
                          {company.status === "PAST_DUE" && "Просрочена"}
                          {company.status === "SUSPENDED" && "Приостановлена"}
                          {company.status === "CANCELED" && "Отменена"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {'billingPeriod' in company && company.billingPeriod === "MONTHLY"
                          ? "Ежемесячно"
                          : 'billingPeriod' in company && company.billingPeriod === "YEARLY"
                          ? "Ежегодно"
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {'subscriptionPrice' in company && company.subscriptionPrice ? (
                          <>
                            <div className="font-medium">
                              {(company.subscriptionPrice as any).toNumber().toLocaleString("ru-RU")}{" "}
                              {('subscriptionCurrency' in company && company.subscriptionCurrency) || "RUB"}
                            </div>
                            {'subscriptionDiscount' in company && company.subscriptionDiscount && (
                              <p className="text-xs text-muted-foreground">
                                Скидка: {(company.subscriptionDiscount as any).toNumber()}{" "}
                                {'subscriptionDiscountType' in company && company.subscriptionDiscountType === "PERCENTAGE" ? "%" : ('subscriptionCurrency' in company && company.subscriptionCurrency) || "RUB"}
                              </p>
                            )}
                          </>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {'subscriptionStartDate' in company && company.subscriptionStartDate
                          ? formatDateTime(company.subscriptionStartDate as Date)
                          : formatDateTime(company.createdAt)}
                      </TableCell>
                      <TableCell>
                        {'subscriptionEndDate' in company && company.subscriptionEndDate
                          ? formatDateTime(company.subscriptionEndDate as Date)
                          : company.trialEndsAt
                          ? formatDateTime(company.trialEndsAt)
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/companies/${company.id}`}>
                          <Button variant="ghost" size="sm">
                            Подробнее
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

