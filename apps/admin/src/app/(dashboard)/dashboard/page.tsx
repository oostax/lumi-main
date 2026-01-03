import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { PlanBadge } from "@/components/plan-badge";
import { StatsCard } from "@/components/stats-card";
import { AnimatedCard } from "@/components/animated-card";
import { formatDate } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { Users, TrendingUp, Zap, AlertTriangle } from "lucide-react";

async function getStats() {
  try {
    const [
      totalCompanies,
      activeCompanies,
      trialCompanies,
      suspendedCompanies,
    ] = await Promise.all([
      prisma.company.count(),
      prisma.company.count({ where: { status: "ACTIVE" } }),
      prisma.company.count({ where: { status: "TRIAL" } }),
      prisma.company.count({ where: { status: "SUSPENDED" } }),
    ]);

    return {
      totalCompanies,
      activeCompanies,
      trialCompanies,
      suspendedCompanies,
      totalRevenue: 0,
    };
  } catch (error) {
    console.error("Error fetching stats:", error);
    return null;
  }
}

async function getRecentCompanies() {
  try {
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    return companies;
  } catch (error) {
    console.error("Error fetching companies:", error);
    return [];
  }
}

export default async function DashboardPage() {
  const stats = await getStats();
  const recentCompanies = await getRecentCompanies();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Управление компаниями и подписками
          </p>
        </div>
        <Link href="/onboarding">
          <Button size="lg" className="gap-2">
            <span className="text-lg">+</span>
            Добавить компанию
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatsCard
            label="Всего компаний"
            value={stats.totalCompanies}
            icon={<Users className="w-8 h-8" />}
            color="primary"
          />
          <StatsCard
            label="Активные"
            value={stats.activeCompanies}
            icon={<TrendingUp className="w-8 h-8" />}
            color="success"
          />
          <StatsCard
            label="На триале"
            value={stats.trialCompanies}
            icon={<Zap className="w-8 h-8" />}
            color="info"
          />
          <StatsCard
            label="Приостановлено"
            value={stats.suspendedCompanies}
            icon={<AlertTriangle className="w-8 h-8" />}
            color="destructive"
          />
        </div>
      )}

      {/* Recent Companies */}
      <AnimatedCard variant="gradient">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-semibold">Последние компании</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Недавно добавленные в систему
            </p>
          </div>
          <Link href="/companies">
            <Button variant="outline" size="sm">
              Все компании →
            </Button>
          </Link>
        </div>
        <div>
          {recentCompanies.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>Компании еще не добавлены</p>
              <Link href="/onboarding">
                <Button variant="link">Добавить первую компанию</Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Название</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>План</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Дата создания</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentCompanies.map((company: any) => (
                  <TableRow key={company.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/companies/${company.id}`}
                        className="hover:underline"
                      >
                        {company.name}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {company.slug}
                    </TableCell>
                    <TableCell>
                      <PlanBadge plan={company.plan} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={company.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(company.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </AnimatedCard>
    </div>
  );
}

