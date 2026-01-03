import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AnimatedCard } from "@/components/animated-card";
import { CompaniesTable } from "@/components/companies-table";
import { prisma } from "@/lib/prisma";

async function getCompanies() {
  try {
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: "desc" },
    });
    return companies;
  } catch (error) {
    console.error("Error fetching companies:", error);
    return [];
  }
}

export default async function CompaniesPage() {
  const companies = await getCompanies();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Компании</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Управление компаниями-клиентами • Всего: {companies.length}
          </p>
        </div>
        <Link href="/onboarding">
          <Button size="lg" className="gap-2">
            <span className="text-lg">+</span>
            Добавить компанию
          </Button>
        </Link>
      </div>

      <AnimatedCard variant="default">
        {companies.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p className="mb-4 font-medium">Компании еще не добавлены</p>
            <Link href="/onboarding">
              <Button variant="default">Добавить первую компанию</Button>
            </Link>
          </div>
        ) : (
          <CompaniesTable companies={companies} />
        )}
      </AnimatedCard>
    </div>
  );
}

