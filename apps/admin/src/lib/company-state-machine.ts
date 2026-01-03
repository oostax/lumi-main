import { DeploymentStatus, DeploymentTarget } from "@/generated/client";

export type DeploymentState = DeploymentStatus;
export type DeploymentTargetType = DeploymentTarget;

interface CompanyLike {
  id: string;
  deploymentStatus: DeploymentStatus;
  deploymentTarget: DeploymentTarget | null;
}

export function canStartDeployment(company: CompanyLike): boolean {
  // Разрешаем запуск деплоя только если компания ещё не деплоится и не находится в миграции
  // и не помечена как уже успешно задеплоенная без явного запроса на миграцию
  switch (company.deploymentStatus) {
    case "PENDING":
    case "FAILED":
      return true;
    case "DEPLOYED":
    case "DEPLOYING":
    case "MIGRATING":
    default:
      return false;
  }
}

export function canStartMigration(company: CompanyLike): boolean {
  // Миграцию на VPS можно начинать только с успешно задеплоенной компании
  // и только если сейчас не идёт другой процесс
  switch (company.deploymentStatus) {
    case "DEPLOYED":
      return true;
    case "PENDING":
    case "DEPLOYING":
    case "FAILED":
    case "MIGRATING":
    default:
      return false;
  }
}

export function nextStatusForDeploymentSuccess(): DeploymentStatus {
  return "DEPLOYED";
}

export function nextStatusForDeploymentFailure(): DeploymentStatus {
  return "FAILED";
}

export function statusForDeploymentInProgress(): DeploymentStatus {
  return "DEPLOYING";
}

export function statusForMigrationInProgress(): DeploymentStatus {
  return "MIGRATING";
}

export function statusForMigrationFailure(): DeploymentStatus {
  return "FAILED";
}

export function statusForMigrationSuccess(): DeploymentStatus {
  return "DEPLOYED";
}
