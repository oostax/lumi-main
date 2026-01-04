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
import { StatCard } from "@/components/stat-card";
import { formatDate } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import {
  IconUsers,
  IconTrendingUp,
  IconBolt,
  IconAlertTriangle,
  IconArrowRight,
} from "@tabler/icons-react";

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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 animate-in fade-in-50 duration-500">
          <StatCard
            label="Всего компаний"
            value={stats.totalCompanies}
            icon={<IconUsers className="w-6 h-6" />}
            color="primary"
          />
          <StatCard
            label="Активные"
            value={stats.activeCompanies}
            icon={<IconTrendingUp className="w-6 h-6" />}
            color="success"
          />
          <StatCard
            label="На триале"
            value={stats.trialCompanies}
            icon={<IconBolt className="w-6 h-6" />}
            color="info"
          />
          <StatCard
            label="Приостановлено"
            value={stats.suspendedCompanies}
            icon={<IconAlertTriangle className="w-6 h-6" />}
            color="destructive"
          />
        </div>
      )}

      {/* Recent Companies */}
      <Card className="border overflow-hidden transition-all duration-300 hover:shadow-lg">
        <div className="px-6 py-4 border-b border-border/50 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Последние компании</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Недавно добавленные в систему
            </p>
          </div>
          <Link href="/companies">
            <Button variant="ghost" size="sm" className="transition-colors duration-200">
              Все компании
              <IconArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
        <div className="overflow-x-auto">
          {recentCompanies.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="mb-4">Компании еще не добавлены</p>
              <Link href="/onboarding">
                <Button>Добавить первую компанию</Button>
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
      </Card>
    </div>
  );
}

