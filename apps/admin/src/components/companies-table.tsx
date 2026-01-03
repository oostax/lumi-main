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
import { Search, Filter } from "lucide-react";

interface CompaniesTableProps {
  companies: any[];
}

export function CompaniesTable({ companies }: CompaniesTableProps) {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState<string | null>(null);

  const filteredCompanies = React.useMemo(() => {
    return companies.filter((company) => {
      const matchesSearch =
        company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        company.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
        company.adminEmail.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesFilter = !filterStatus || company.status === filterStatus;

      return matchesSearch && matchesFilter;
    });
  }, [companies, searchTerm, filterStatus]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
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
          </select>
        </div>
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
                <TableHead>Тип</TableHead>
                <TableHead>План</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead>Развертывание</TableHead>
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
                      className="text-xs"
                    >
                      {company.deploymentStatus === "DEPLOYED" && "Развернуто"}
                      {company.deploymentStatus === "DEPLOYING" && "Развертывание"}
                      {company.deploymentStatus === "PENDING" && "Ожидает"}
                      {company.deploymentStatus === "FAILED" && "Ошибка"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(company.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/companies/${company.id}`}>
                      <Button variant="ghost" size="sm" className="text-xs">
                        Детали →
                      </Button>
                    </Link>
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
