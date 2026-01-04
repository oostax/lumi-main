import { Badge } from "@/components/ui/badge";
import { Plan } from "@/types";

interface PlanBadgeProps {
  plan: Plan;
}

export function PlanBadge({ plan }: PlanBadgeProps) {
  const variants: Record<Plan, { variant: any; label: string }> = {
    FREE: { variant: "outline", label: "Trial/Free" },
    PROFESSIONAL: { variant: "default", label: "Professional" },
    BUSINESS: { variant: "default", label: "Professional" },
    ENTERPRISE: { variant: "default", label: "Professional" },
  };

  const { variant, label } = variants[plan];

  return <Badge variant={variant}>{label}</Badge>;
}



