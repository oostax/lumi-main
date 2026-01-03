import { Company, Plan, Status, DeploymentStatus, DeploymentTarget, CompanyIndustry, CompanyType } from "@/generated/client";

export type { Company };
export { Plan, Status, DeploymentStatus, DeploymentTarget, CompanyIndustry, CompanyType };

export interface CompanyWithStats extends Company {
  // Дополнительные поля для расширения
}

export interface CompanyModulesConfig {
  onlineBooking?: boolean;
  inventory?: boolean;
  loyalty?: boolean;
  payroll?: boolean;
  networkAnalytics?: boolean;
}

export interface CreateCompanyInput {
  name: string;
  slug: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  plan?: Plan;
  industry?: CompanyIndustry;
  companyType?: CompanyType;
  enabledModules?: CompanyModulesConfig;
}

export interface UpdateCompanyInput {
  name?: string;
  adminName?: string;
  adminEmail?: string;
  adminPhone?: string;
  plan?: Plan;
  status?: Status;
  salonsCount?: number;
  employeesCount?: number;
  clientsCount?: number;
  industry?: CompanyIndustry;
  companyType?: CompanyType;
  enabledModules?: CompanyModulesConfig | null;
}

export interface DeploymentResult {
  success: boolean;
  companyId: string;
  instanceUrl?: string;
  databaseUrl?: string;
  tempPassword?: string;
  error?: string;
}

export interface CompanyStats {
  totalCompanies: number;
  activeCompanies: number;
  trialCompanies: number;
  suspendedCompanies: number;
  totalRevenue: number;
}

