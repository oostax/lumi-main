"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, CreditCard } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type Employee = {
  id: string;
  name: string;
  imageUrl?: string | null;
};

type EmployeeService = {
  employee: Employee;
};

type Service = {
  id: string;
  name: string;
  description?: string | null;
  duration: number;
  price: number;
  image?: string | null;
  category?: string | null;
  employeeServices?: EmployeeService[];
};

interface ServiceCardProps {
  service: Service;
}

export function ServiceCard({ service }: ServiceCardProps) {
  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle>{service.name}</CardTitle>
        {service.category && (
          <CardDescription>Категория: {service.category}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex-grow">
        {service.description && <p className="text-sm mb-4">{service.description}</p>}
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>{service.duration} мин.</span>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>Время услуги</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  <span>{service.price} руб.</span>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>Цена услуги</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardContent>
      <CardFooter>
        <Button asChild className="w-full">
          <Link href={`/booking?serviceId=${service.id}`}>
            Записаться
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
} 