import { Badge } from "@/components/ui/badge";
import { Plan } from "@/types";

interface PlanBadgeProps {
  plan: Plan;
}

export function PlanBadge({ plan }: PlanBadgeProps) {
  const variants: Record<Plan, { variant: any; label: string }> = {
    FREE: { variant: "outline", label: "Бесплатный" },
    PROFESSIONAL: { variant: "secondary", label: "Профессионал" },
    BUSINESS: { variant: "default", label: "Бизнес" },
    ENTERPRISE: { variant: "success", label: "Корпоративный" },
  };

  const { variant, label } = variants[plan];

  return <Badge variant={variant}>{label}</Badge>;
}



