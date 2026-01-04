import { CompanyIndustry } from '@prisma/client';
import { prisma } from './prisma';

export async function generateSlug(companyName: string): Promise<string> {
  const baseSlug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50);

  let slug = baseSlug;
  let counter = 1;
  let exists = await slugExists(slug);

  while (exists) {
    slug = `${baseSlug}-${counter}`;
    exists = await slugExists(slug);
    counter++;
  }

  return slug;
}

export async function slugExists(slug: string): Promise<boolean> {
  const company = await prisma.company.findUnique({
    where: { slug },
  });
  return !!company;
}

export function getIndustryDisplayName(industry: CompanyIndustry | string | null): string {
  const names: Record<string, string> = {
    BEAUTY: 'Салон красоты',
    MEDICINE: 'Медицина',
    FITNESS: 'Фитнес',
    EDUCATION: 'Образование',
    SERVICES: 'Услуги',
    GENERAL: 'Универсальный',
  };
  return names[String(industry)] || 'Неизвестно';
}
