"use client";

import useSWR from "swr";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";

async function fetcher(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load company");
  return res.json();
}

export function Credentials({ companyId }: { companyId: string }) {
  const { data } = useSWR(`/api/companies/${companyId}`, fetcher, {
    refreshInterval: 0,
    revalidateOnFocus: false,
  });

  const creds = useMemo(() => {
    if (!data) return null;
    return {
      email: data.adminEmail as string,
      password: data.tempAdminPassword as string | undefined,
    };
  }, [data]);

  if (!creds?.password) return null;

  const copy = (text: string) => navigator.clipboard.writeText(text).catch(() => {});

  return (
    <div className="p-3 rounded border bg-background">
      <p className="text-sm font-medium mb-2">Доступы для демо</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Email:</span>
          <span>{creds.email}</span>
          <Button variant="ghost" size="icon" onClick={() => copy(creds.email)}>
            <Copy className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Пароль:</span>
          <span className="font-mono">{creds.password}</span>
          <Button variant="ghost" size="icon" onClick={() => copy(creds.password!)}>
            <Copy className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
