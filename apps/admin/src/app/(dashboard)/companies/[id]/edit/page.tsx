"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { IconArrowLeft, IconLoader } from "@tabler/icons-react";

export default function EditCompanyPage() {
  const params = useParams();
  const router = useRouter();
  const companyId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    adminName: "",
    adminEmail: "",
    adminPhone: "",
    status: "TRIAL",
  });

  useEffect(() => {
    const loadCompany = async () => {
      try {
        const response = await fetch(`/api/companies/${companyId}`);
        if (!response.ok) throw new Error("Failed to load");
        const data = await response.json();
        setFormData({
          name: data.name || "",
          slug: data.slug || "",
          adminName: data.adminName || "",
          adminEmail: data.adminEmail || "",
          adminPhone: data.adminPhone || "",
          status: data.status || "TRIAL",
        });
      } catch (error) {
        toast.error("Ошибка загрузки компании");
        router.push(`/companies/${companyId}`);
      } finally {
        setLoading(false);
      }
    };
    loadCompany();
  }, [companyId, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(`/api/companies/${companyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error("Ошибка обновления");
      toast.success("Компания обновлена");
      router.push(`/companies/${companyId}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ошибка");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <IconLoader className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href={`/companies/${companyId}`}>
        <Button variant="ghost" size="sm" className="gap-2">
          <IconArrowLeft className="w-4 h-4" />
          Назад
        </Button>
      </Link>

      <div>
        <h1 className="text-3xl font-bold">Редактирование компании</h1>
        <p className="text-sm text-muted-foreground mt-2">Измените основную информацию</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="p-6">
          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-sm font-medium">Название компании</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="mt-2"
                required
              />
            </div>

            <div>
              <Label htmlFor="slug" className="text-sm font-medium">Slug (для URL)</Label>
              <Input
                id="slug"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                className="mt-2"
                required
              />
            </div>

            <div>
              <Label htmlFor="adminName" className="text-sm font-medium">Имя администратора</Label>
              <Input
                id="adminName"
                value={formData.adminName}
                onChange={(e) => setFormData({ ...formData, adminName: e.target.value })}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="adminEmail" className="text-sm font-medium">Email администратора</Label>
              <Input
                id="adminEmail"
                type="email"
                value={formData.adminEmail}
                onChange={(e) => setFormData({ ...formData, adminEmail: e.target.value })}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="adminPhone" className="text-sm font-medium">Телефон</Label>
              <Input
                id="adminPhone"
                value={formData.adminPhone}
                onChange={(e) => setFormData({ ...formData, adminPhone: e.target.value })}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="status" className="text-sm font-medium">Статус</Label>
              <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TRIAL">Триал (14 дней)</SelectItem>
                  <SelectItem value="ACTIVE">Активна (Pro)</SelectItem>
                  <SelectItem value="SUSPENDED">Приостановлена</SelectItem>
                  <SelectItem value="EXPIRED">Истекла</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        <div className="flex gap-3">
          <Button type="submit" disabled={saving} className="flex-1">
            {saving ? "Сохранение..." : "Сохранить"}
          </Button>
          <Link href={`/companies/${companyId}`} className="flex-1">
            <Button variant="outline" type="button" className="w-full">
              Отмена
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
