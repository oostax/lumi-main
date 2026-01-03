"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface CompanyActionsProps {
  companyId: string;
}

export function CompanyActions({ companyId }: CompanyActionsProps) {
  const router = useRouter();

  const handleDelete = async () => {
    const confirmed = window.confirm(
      "Вы уверены, что хотите удалить компанию? Это действие необратимо."
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/companies/${companyId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || data.details || "Не удалось удалить компанию");
      }

      router.push("/companies");
      router.refresh();
    } catch (error) {
      alert(
        `Ошибка при удалении компании: ${
          error instanceof Error ? error.message : "Неизвестная ошибка"
        }`
      );
    }
  };

  return (
    <div className="flex gap-2">
      <Link href={`/companies/${companyId}/edit`}>
        <Button variant="outline">Редактировать</Button>
      </Link>
      <Button variant="destructive" onClick={handleDelete}>
        Удалить
      </Button>
    </div>
  );
}
