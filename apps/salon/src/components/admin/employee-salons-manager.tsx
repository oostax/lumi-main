"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  IconTrash, 
  IconPlus, 
  IconChecks, 
  IconCheck, 
  IconSearch, 
  IconBuildingStore 
} from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface EmployeeSalon {
  id: string;
  employeeId: string;
  salonId: string;
  isPrimary: boolean;
  salon: {
    id: string;
    name: string;
    address: string;
  };
}

interface Salon {
  id: string;
  name: string;
  address: string;
}

interface EmployeeSalonsManagerProps {
  employeeId: string;
}

export default function EmployeeSalonsManager({ employeeId }: EmployeeSalonsManagerProps) {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [employeeSalons, setEmployeeSalons] = useState<EmployeeSalon[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSalonId, setSelectedSalonId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [availableSalons, setAvailableSalons] = useState<Salon[]>([]);

  useEffect(() => {
    fetchEmployeeSalons();
    fetchAllSalons();
  }, [employeeId]);

  const fetchEmployeeSalons = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/employee-salons?employeeId=${employeeId}`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить салоны сотрудника");
      }
      const data = await response.json();
      setEmployeeSalons(data);
    } catch (error) {
      console.error("Ошибка при загрузке салонов:", error);
      toast.error("Не удалось загрузить список салонов сотрудника");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllSalons = async () => {
    try {
      const response = await fetch(`/api/salons`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить салоны");
      }
      const data = await response.json();
      setSalons(data);
    } catch (error) {
      console.error("Ошибка при загрузке салонов:", error);
      toast.error("Не удалось загрузить список всех салонов");
    }
  };

  // Фильтруем доступные салоны (те, которые еще не добавлены)
  useEffect(() => {
    const assignedSalonIds = employeeSalons.map(es => es.salonId);
    const filtered = salons.filter(salon => !assignedSalonIds.includes(salon.id));
    setAvailableSalons(filtered);
  }, [salons, employeeSalons]);

  const addSalonToEmployee = async () => {
    if (!selectedSalonId) {
      toast.error("Выберите салон для добавления");
      return;
    }

    try {
      setActionLoading(true);
      const response = await fetch("/api/employee-salons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employeeId,
          salonId: selectedSalonId,
          isPrimary: employeeSalons.length === 0 // Если это первый салон, делаем его основным
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Не удалось добавить салон");
      }

      toast.success("Салон успешно добавлен");
      fetchEmployeeSalons();
      setDialogOpen(false);
    } catch (error) {
      console.error("Ошибка при добавлении салона:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось добавить салон");
    } finally {
      setActionLoading(false);
      setSelectedSalonId("");
    }
  };

  const makePrimarySalon = async (salonId: string) => {
    try {
      setActionLoading(true);
      const response = await fetch("/api/employee-salons", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employeeId,
          salonId,
          isPrimary: true
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Не удалось установить основной салон");
      }

      toast.success("Основной салон изменен");
      fetchEmployeeSalons();
    } catch (error) {
      console.error("Ошибка при установке основного салона:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось установить основной салон");
    } finally {
      setActionLoading(false);
    }
  };

  const removeSalon = async (salonId: string) => {
    try {
      setActionLoading(true);
      const response = await fetch(`/api/employee-salons?employeeId=${employeeId}&salonId=${salonId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Не удалось удалить связь с салоном");
      }

      toast.success("Сотрудник успешно отвязан от салона");
      fetchEmployeeSalons();
    } catch (error) {
      console.error("Ошибка при удалении связи с салоном:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось удалить связь с салоном");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IconBuildingStore size={20} />
            <span>Салоны</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)} disabled={availableSalons.length === 0}>
            <IconPlus size={16} className="mr-2" />
            Добавить
          </Button>
        </CardTitle>
        <CardDescription>
          Управление салонами, в которых работает сотрудник
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col space-y-2">
            <div className="h-8 bg-gray-200 animate-pulse rounded" />
            <div className="h-8 bg-gray-200 animate-pulse rounded" />
          </div>
        ) : employeeSalons.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">
            Этот сотрудник не привязан ни к одному салону
          </div>
        ) : (
          <div className="space-y-2">
            {employeeSalons.map((employeeSalon) => (
              <div 
                key={employeeSalon.id} 
                className="flex items-center justify-between p-3 rounded-md border bg-card"
              >
                <div>
                  <div className="font-medium">{employeeSalon.salon.name}</div>
                  <div className="text-xs text-muted-foreground">{employeeSalon.salon.address}</div>
                </div>
                <div className="flex items-center gap-2">
                  {employeeSalon.isPrimary ? (
                    <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-100">
                      <IconChecks size={14} className="mr-1" /> 
                      Основной
                    </Badge>
                  ) : (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => makePrimarySalon(employeeSalon.salonId)}
                            disabled={actionLoading}
                          >
                            <IconCheck size={18} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          Сделать основным
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  
                  {!employeeSalon.isPrimary && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => removeSalon(employeeSalon.salonId)}
                            disabled={actionLoading}
                          >
                            <IconTrash size={18} className="text-red-500" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          Удалить связь
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Диалог добавления салона */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить салон</DialogTitle>
            <DialogDescription>
              Выберите салон, к которому нужно привязать сотрудника.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select value={selectedSalonId} onValueChange={setSelectedSalonId}>
              <SelectTrigger>
                <SelectValue placeholder="Выберите салон" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Доступные салоны</SelectLabel>
                  {availableSalons.map(salon => (
                    <SelectItem key={salon.id} value={salon.id}>
                      {salon.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setDialogOpen(false)}
              disabled={actionLoading}
            >
              Отмена
            </Button>
            <Button 
              onClick={addSalonToEmployee} 
              disabled={!selectedSalonId || actionLoading}
              className="ml-2"
            >
              {actionLoading ? "Добавление..." : "Добавить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
} 