"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import SalonForm from "../_components/salon-form";
import { motion } from "framer-motion";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";

export default function NewSalonPage() {
  const { settings } = useSiteSettings();
  const industry = process.env.NEXT_PUBLIC_COMPANY_INDUSTRY || settings.industry || 'BEAUTY';
  const industryConfig = getIndustryConfig(industry);
  const { terminology } = industryConfig;
  return (
    <motion.div
      className="container p-6 space-y-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/salons">
              <IconArrowLeft size={18} />
            </Link>
          </Button>
          <h1 className="text-2xl font-bold">Добавление нового {terminology.locationGenitive}</h1>
        </div>
      </div>
      
      <SalonForm />
    </motion.div>
  );
} 