import { Badge } from "@/components/ui/badge";
import { Status } from "@/generated/client";

interface StatusBadgeProps {
  status: Status;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const variants = {
    TRIAL: { variant: "info", label: "Триал" },
    ACTIVE: { variant: "success", label: "Активна" },
    PAST_DUE: { variant: "warning", label: "Просрочено" },
    SUSPENDED: { variant: "destructive", label: "Приостановлено" },
    CANCELED: { variant: "outline", label: "Отменено" },
  };

  const { variant, label } = variants[status];

  return <Badge variant={variant}>{label}</Badge>;
}



