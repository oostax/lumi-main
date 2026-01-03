"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plan, Status, BillingPeriod } from "@/generated/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Company {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  status: Status;
  trialEndsAt: Date | null;
  billingPeriod: BillingPeriod | null;
  subscriptionStartDate: Date | null;
  subscriptionEndDate: Date | null;
  subscriptionPrice: number | null;
  subscriptionDiscount: number | null;
  subscriptionDiscountType: "PERCENTAGE" | "FIXED" | null;
  subscriptionCurrency: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
}

export default function EditCompanyPage() {
  const params = useParams();
  const router = useRouter();
  const companyId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [company, setCompany] = useState<Company | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    plan: "FREE" as Plan,
    status: "TRIAL" as Status,
    billingPeriod: "MONTHLY" as BillingPeriod,
    subscriptionStartDate: "",
    subscriptionEndDate: "",
    trialEndsAt: "",
    subscriptionPrice: "",
    subscriptionDiscount: "",
    subscriptionDiscountType: "PERCENTAGE" as "PERCENTAGE" | "FIXED" | null,
    subscriptionCurrency: "RUB",
    adminName: "",
    adminEmail: "",
    adminPhone: "",
  });

  const loadCompany = useCallback(async () => {
    try {
      const response = await fetch(`/api/companies/${companyId}`);
      if (!response.ok) {
        throw new Error("Failed to load company");
      }
      const data = await response.json();
      setCompany(data);

      // Заполняем форму данными компании
      setFormData({
        name: data.name || "",
        slug: data.slug || "",
        plan: data.plan || "FREE",
        status: data.status || "TRIAL",
        billingPeriod: (data.billingPeriod || "MONTHLY") as BillingPeriod,
        subscriptionStartDate: data.subscriptionStartDate
          ? new Date(data.subscriptionStartDate).toISOString().split("T")[0]
          : "",
        subscriptionEndDate: data.subscriptionEndDate
          ? new Date(data.subscriptionEndDate).toISOString().split("T")[0]
          : "",
        trialEndsAt: data.trialEndsAt
          ? new Date(data.trialEndsAt).toISOString().split("T")[0]
          : "",
        subscriptionPrice: data.subscriptionPrice
          ? String(typeof data.subscriptionPrice === 'number' ? data.subscriptionPrice : data.subscriptionPrice.toNumber())
          : "",
        subscriptionDiscount: data.subscriptionDiscount
          ? String(typeof data.subscriptionDiscount === 'number' ? data.subscriptionDiscount : data.subscriptionDiscount.toNumber())
          : "",
        subscriptionDiscountType: data.subscriptionDiscountType || "PERCENTAGE",
        subscriptionCurrency: data.subscriptionCurrency || "RUB",
        adminName: data.adminName || "",
        adminEmail: data.adminEmail || "",
        adminPhone: data.adminPhone || "",
      });
    } catch (error) {
      console.error("Error loading company:", error);
      toast.error("Ошибка загрузки компании");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    void loadCompany();
  }, [loadCompany]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(`/api/companies/${companyId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name,
          slug: formData.slug,
          plan: formData.plan,
          status: formData.status,
          billingPeriod: formData.billingPeriod,
          subscriptionStartDate: formData.subscriptionStartDate
            ? new Date(formData.subscriptionStartDate).toISOString()
            : null,
          subscriptionEndDate: formData.subscriptionEndDate
            ? new Date(formData.subscriptionEndDate).toISOString()
            : null,
          trialEndsAt: formData.trialEndsAt
            ? new Date(formData.trialEndsAt).toISOString()
            : null,
          subscriptionPrice: formData.subscriptionPrice
            ? parseFloat(formData.subscriptionPrice)
            : null,
          subscriptionDiscount: formData.subscriptionDiscount
            ? parseFloat(formData.subscriptionDiscount)
            : null,
          subscriptionDiscountType: formData.subscriptionDiscountType,
          subscriptionCurrency: formData.subscriptionCurrency,
          adminName: formData.adminName,
          adminEmail: formData.adminEmail,
          adminPhone: formData.adminPhone,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update company");
      }

      toast.success("Компания успешно обновлена");
      router.push(`/companies/${companyId}`);
      router.refresh();
    } catch (error) {
      console.error("Error updating company:", error);
      toast.error(
        error instanceof Error ? error.message : "Ошибка обновления компании"
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/companies/${companyId}`}>
          <Button variant="ghost" size="sm" className="mb-4">
            ← Назад к компании
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Редактировать компанию
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Изменение информации о компании
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Основная информация</CardTitle>
            <CardDescription>
              Основные данные о компании
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="space-y-2">
              <Label htmlFor="name">Название компании</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input
                id="slug"
                value={formData.slug}
                onChange={(e) =>
                  setFormData({ ...formData, slug: e.target.value })
                }
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plan">План</Label>
                <Select
                  value={formData.plan}
                  onValueChange={(value) =>
                    setFormData({ ...formData, plan: value as Plan })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FREE">Бесплатный</SelectItem>
                    <SelectItem value="PROFESSIONAL">Профессиональный</SelectItem>
                    <SelectItem value="BUSINESS">Бизнес</SelectItem>
                    <SelectItem value="ENTERPRISE">Корпоративный</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Статус</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) =>
                    setFormData({ ...formData, status: value as Status })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TRIAL">Триал</SelectItem>
                    <SelectItem value="ACTIVE">Активна</SelectItem>
                    <SelectItem value="PAST_DUE">Просрочена</SelectItem>
                    <SelectItem value="SUSPENDED">Приостановлена</SelectItem>
                    <SelectItem value="CANCELED">Отменена</SelectItem>
                    <SelectItem value="EXPIRED">Истекла</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Подписка</CardTitle>
            <CardDescription>
              Настройки подписки компании
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="space-y-2">
              <Label htmlFor="billingPeriod">Период оплаты</Label>
              <Select
                value={formData.billingPeriod || "MONTHLY"}
                onValueChange={(value) =>
                  setFormData({
                    ...formData,
                    billingPeriod: value as BillingPeriod,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите период" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Ежемесячно</SelectItem>
                  <SelectItem value="YEARLY">Ежегодно</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="subscriptionStartDate">Дата начала подписки</Label>
                <Input
                  id="subscriptionStartDate"
                  type="date"
                  value={formData.subscriptionStartDate}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      subscriptionStartDate: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subscriptionEndDate">Дата окончания подписки</Label>
                <Input
                  id="subscriptionEndDate"
                  type="date"
                  value={formData.subscriptionEndDate}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      subscriptionEndDate: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="trialEndsAt">Триал до</Label>
              <Input
                id="trialEndsAt"
                type="date"
                value={formData.trialEndsAt}
                onChange={(e) =>
                  setFormData({ ...formData, trialEndsAt: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="subscriptionPrice">Цена подписки</Label>
                <Input
                  id="subscriptionPrice"
                  type="number"
                  step="0.01"
                  value={formData.subscriptionPrice}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      subscriptionPrice: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subscriptionDiscount">Скидка</Label>
                <Input
                  id="subscriptionDiscount"
                  type="number"
                  step="0.01"
                  value={formData.subscriptionDiscount}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      subscriptionDiscount: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subscriptionDiscountType">Тип скидки</Label>
                <Select
                  value={formData.subscriptionDiscountType || "PERCENTAGE"}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      subscriptionDiscountType: value as "PERCENTAGE" | "FIXED",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENTAGE">Процент</SelectItem>
                    <SelectItem value="FIXED">Фиксированная</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subscriptionCurrency">Валюта</Label>
              <Input
                id="subscriptionCurrency"
                value={formData.subscriptionCurrency}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    subscriptionCurrency: e.target.value,
                  })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Контактная информация</CardTitle>
            <CardDescription>
              Контакты администратора компании
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="space-y-2">
              <Label htmlFor="adminName">Имя администратора</Label>
              <Input
                id="adminName"
                value={formData.adminName}
                onChange={(e) =>
                  setFormData({ ...formData, adminName: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminEmail">Email</Label>
              <Input
                id="adminEmail"
                type="email"
                value={formData.adminEmail}
                onChange={(e) =>
                  setFormData({ ...formData, adminEmail: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminPhone">Телефон</Label>
              <Input
                id="adminPhone"
                type="tel"
                value={formData.adminPhone}
                onChange={(e) =>
                  setFormData({ ...formData, adminPhone: e.target.value })
                }
                required
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Link href={`/companies/${companyId}`}>
            <Button type="button" variant="outline">
              Отмена
            </Button>
          </Link>
          <Button type="submit" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Сохранение...
              </>
            ) : (
              "Сохранить изменения"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

