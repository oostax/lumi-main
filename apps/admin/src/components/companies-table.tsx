"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Search, Filter, AlertCircle, Calendar, Zap } from "lucide-react";
import { toast } from "sonner";

interface CompaniesTableProps {
  companies: any[];
}

function getDaysUntilTrialExpires(trialEndsAt: Date | null): number | null {
  if (!trialEndsAt) return null;
  const now = new Date();
  const trialEnd = new Date(trialEndsAt);
  const diffTime = trialEnd.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

function TrialProgressBar({ daysLeft }: { daysLeft: number | null }) {
  if (daysLeft === null || daysLeft < 0) return null;
  const percentage = Math.max(0, Math.min(100, (daysLeft / 7) * 100));
  const isWarning = daysLeft <= 1;
  const color = isWarning ? "bg-red-500" : daysLeft <= 3 ? "bg-yellow-500" : "bg-green-500";
  
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-xs">
        <span className="text-muted-foreground">{daysLeft} дн.</span>
        <span className={isWarning ? "text-red-600 font-semibold" : "text-muted-foreground"}>
          {Math.round(percentage)}%
        </span>
      </div>
      <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
        <div className={`h-full ${color} transition-all`} style={{ width: `${percentage}%` }}></div>
      </div>
    </div>
  );
}

function CompanyActions({ company }: { company: any }) {
  const [isLoading, setIsLoading] = React.useState(false);

  const handleToggleAccess = async (enable: boolean) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/companies/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          isAccessible: enable,
          reason: enable ? 'Enabled by admin' : 'Disabled by admin',
        }),
      });

      if (response.ok) {
        toast.success(enable ? 'Доступ включен' : 'Доступ отключен');
      } else {
        toast.error('Ошибка при изменении доступа');
      }
    } catch (error) {
      toast.error('Ошибка: ' + String(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpgradeToPro = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/companies/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          plan: 'PROFESSIONAL',
          reason: 'Upgraded from trial by admin',
        }),
      });

      if (response.ok) {
        toast.success('Компания перемещена на Pro');
      } else {
        toast.error('Ошибка при обновлении плана');
      }
    } catch (error) {
      toast.error('Ошибка: ' + String(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleExtendTrial = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/companies/trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          trialDaysCount: 7,
          action: 'extend',
        }),
      });

      if (response.ok) {
        toast.success('Триал расширен на 7 дней');
      } else {
        toast.error('Ошибка при расширении триала');
      }
    } catch (error) {
      toast.error('Ошибка: ' + String(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex gap-1">
      <Link href={`/companies/${company.id}`}>
        <Button variant="ghost" size="sm" disabled={isLoading} className="text-xs">
          Детали
        </Button>
      </Link>
      
      {company.status === 'TRIAL' && (
        <>
          <Button
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={handleExtendTrial}
            className="text-xs"
          >
            <Calendar className="w-3 h-3" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={handleUpgradeToPro}
            className="text-xs"
          >
            <Zap className="w-3 h-3" />
          </Button>
        </>
      )}
      
      <Button
        variant={company.isAccessible ? "outline" : "destructive"}
        size="sm"
        disabled={isLoading}
        onClick={() => handleToggleAccess(!company.isAccessible)}
        className="text-xs"
      >
        {company.isAccessible ? "Вкл" : "Выкл"}
      </Button>
    </div>
  );
}

export function CompaniesTable({ companies }: CompaniesTableProps) {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState<string | null>(null);
  const [filterIndustry, setFilterIndustry] = React.useState<string | null>(null);
  const [filterTrialStatus, setFilterTrialStatus] = React.useState<string | null>(null);

  const filteredCompanies = React.useMemo(() => {
    return companies.filter((company) => {
      const matchesSearch =
        company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        company.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
        company.adminEmail.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = !filterStatus || company.status === filterStatus;
      const matchesIndustry = !filterIndustry || company.industry === filterIndustry;
      
      let matchesTrial = true;
      if (filterTrialStatus === 'expiring') {
        const daysLeft = getDaysUntilTrialExpires(company.trialEndsAt);
        matchesTrial = company.status === 'TRIAL' && daysLeft !== null && daysLeft <= 3 && daysLeft > 0;
      } else if (filterTrialStatus === 'expired') {
        const daysLeft = getDaysUntilTrialExpires(company.trialEndsAt);
        matchesTrial = company.status === 'TRIAL' && daysLeft !== null && daysLeft <= 0;
      } else if (filterTrialStatus === 'active-trial') {
        matchesTrial = company.status === 'TRIAL';
      }

      return matchesSearch && matchesStatus && matchesIndustry && matchesTrial;
    });
  }, [companies, searchTerm, filterStatus, filterIndustry, filterTrialStatus]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex-1 min-w-64 relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Поиск по названию, slug или email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-muted/50 border-0 focus-visible:ring-1"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={filterStatus || ""}
            onChange={(e) => setFilterStatus(e.target.value || null)}
            className="px-3 py-2 rounded-lg border border-input bg-background text-sm transition-colors hover:bg-accent"
          >
            <option value="">Все статусы</option>
            <option value="ACTIVE">Активные</option>
            <option value="TRIAL">На триале</option>
            <option value="SUSPENDED">Приостановлены</option>
            <option value="EXPIRED">Истекшие</option>
          </select>
        </div>
        <select
          value={filterIndustry || ""}
          onChange={(e) => setFilterIndustry(e.target.value || null)}
          className="px-3 py-2 rounded-lg border border-input bg-background text-sm transition-colors hover:bg-accent"
        >
          <option value="">Все отрасли</option>
          <option value="BEAUTY">Бьюти</option>
          <option value="MEDICINE">Медицина</option>
          <option value="FITNESS">Фитнес</option>
          <option value="EDUCATION">Образование</option>
          <option value="SERVICES">Услуги</option>
          <option value="GENERAL">Общее</option>
        </select>
        <select
          value={filterTrialStatus || ""}
          onChange={(e) => setFilterTrialStatus(e.target.value || null)}
          className="px-3 py-2 rounded-lg border border-input bg-background text-sm transition-colors hover:bg-accent"
        >
          <option value="">Все триалы</option>
          <option value="active-trial">Активные триалы</option>
          <option value="expiring">Скоро истекают</option>
          <option value="expired">Истекшие</option>
        </select>
      </div>

      <div className="rounded-2xl border overflow-hidden animate-fade-in">
        {filteredCompanies.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-muted/20">
            <p className="mb-4">Компании не найдены</p>
            <p className="text-xs">Попробуйте изменить критерии поиска</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border/50 bg-muted/30 hover:bg-muted/30">
                <TableHead>Название</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Админ</TableHead>
                <TableHead>Отрасль</TableHead>
                <TableHead>План</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead>Триал</TableHead>
                <TableHead>Дата создания</TableHead>
                <TableHead className="text-right">Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCompanies.map((company: any) => (
                <TableRow
                  key={company.id}
                  className="hover:bg-muted/50 transition-colors"
                >
                  <TableCell className="font-medium">{company.name}</TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {company.slug}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div className="font-medium">{company.adminName}</div>
                      <div className="text-xs text-muted-foreground">
                        {company.adminEmail}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {company.industry === "BEAUTY" && "Бьюти"}
                      {company.industry === "MEDICINE" && "Медицина"}
                      {company.industry === "FITNESS" && "Фитнес"}
                      {company.industry === "EDUCATION" && "Образование"}
                      {company.industry === "SERVICES" && "Услуги"}
                      {company.industry === "GENERAL" && "Общее"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {company.companyType === "SOLO" && "Одна точка"}
                      {company.companyType === "MULTI_LOCATION" && "Несколько точек"}
                      {company.companyType === "NETWORK" && "Сеть"}
                      {company.companyType === "FRANCHISE" && "Франшиза"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <PlanBadge plan={company.plan} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={company.status} />
                  </TableCell>
                  <TableCell>
                    {company.status === 'TRIAL' && company.trialEndsAt ? (
                      <TrialProgressBar daysLeft={getDaysUntilTrialExpires(company.trialEndsAt)} />
                    ) : company.status === 'TRIAL' ? (
                      <Badge variant="outline" className="text-xs">Триал</Badge>
                    ) : company.status === 'ACTIVE' ? (
                      <Badge variant="default" className="text-xs">Pro</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">N/A</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(company.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <CompanyActions company={company} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
