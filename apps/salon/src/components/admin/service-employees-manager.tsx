"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ChevronDown, UserPlus, X, User, Check, AlertCircle } from "lucide-react";
import { IconUserPlus, IconX, IconChevronDown, IconUserCheck, IconUsers } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

interface Employee {
  id: string;
  name: string;
  position: string;
  image?: string | null;
}

interface ServiceEmployeesManagerProps {
  serviceId: string;
  serviceName: string;
  selectedSalonId?: string;
  onEmployeesChange?: (employeeIds: string[]) => void;
}

export function ServiceEmployeesManager({
  serviceId,
  serviceName,
  selectedSalonId,
  onEmployeesChange,
}: ServiceEmployeesManagerProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [assigningEmployee, setAssigningEmployee] = useState(false);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [assignedEmployees, setAssignedEmployees] = useState<Employee[]>([]);
  const [unassignedEmployees, setUnassignedEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [removingEmployeeId, setRemovingEmployeeId] = useState<string | null>(null);
  const [initialLoaded, setInitialLoaded] = useState(false);

  // Получение инициалов из имени
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .filter(part => part.length > 0)
      .map(part => part[0].toUpperCase())
      .slice(0, 2)
      .join('');
  };

  // Загрузка сотрудников, назначенных на услугу
  const fetchAssignedEmployees = async () => {
    try {
      setLoading(true);
      
      // For new services, we don't have any assigned employees yet
      if (serviceId === "new") {
        console.log("New service, initializing with empty employees array");
        setAssignedEmployees([]);
        
        // Важно: уведомляем родительский компонент о пустом массиве сотрудников
        if (onEmployeesChange) {
          console.log("Calling onEmployeesChange with empty array for new service");
          onEmployeesChange([]);
        }
        
        setInitialLoaded(true);
        return;
      }
      
      const response = await fetch(`/api/services/${serviceId}/employees`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить данные о мастерах для услуги");
      }
      
      const data = await response.json();
      console.log("Loaded assigned employees:", data);
      setAssignedEmployees(data);
      
      // Уведомляем родительский компонент о загруженных сотрудниках
      if (onEmployeesChange) {
        const employeeIds = data.map((emp: Employee) => emp.id);
        console.log("Calling onEmployeesChange with loaded employees:", employeeIds);
        onEmployeesChange(employeeIds);
      }
      
      setInitialLoaded(true);
    } catch (error) {
      console.error("Ошибка при загрузке мастеров:", error);
      toast.error("Не удалось загрузить список мастеров для услуги");
      setInitialLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  // Загрузка всех сотрудников
  const fetchAllEmployees = async () => {
    try {
      // Модифицируем URL для получения только сотрудников выбранного салона
      let url = "/api/employees";
      
      // Если выбран салон, добавляем его в параметры запроса
      if (selectedSalonId) {
        url += `?salonId=${selectedSalonId}`;
      }
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Не удалось загрузить список мастеров");
      }
      
      const data = await response.json();
      setAllEmployees(data);
    } catch (error) {
      console.error("Ошибка при загрузке мастеров:", error);
      toast.error("Не удалось загрузить список мастеров");
    }
  };

  // Загрузка данных сразу при монтировании компонента
  useEffect(() => {
    if (!initialLoaded) {
      fetchAssignedEmployees();
      fetchAllEmployees();
      
      // Инициализируем с пустым массивом
      if (onEmployeesChange && serviceId === "new") {
        onEmployeesChange([]);
      }
    } else {
      fetchAllEmployees();
    }
  }, [serviceId, initialLoaded, selectedSalonId]);

  // Обновление списка неназначенных мастеров
  useEffect(() => {
    if (allEmployees.length > 0 && assignedEmployees.length >= 0) {
      const assignedIds = new Set(assignedEmployees.map(emp => emp.id));
      const unassigned = allEmployees.filter(emp => !assignedIds.has(emp.id));
      setUnassignedEmployees(unassigned);
    }
  }, [allEmployees, assignedEmployees]);

  // Назначение мастера на услугу
  const assignEmployee = async () => {
    if (!selectedEmployeeId) {
      toast.error("Выберите мастера");
      return;
    }

    try {
      setAssigningEmployee(true);
      
      // For new services, we just update the local state
      if (serviceId === "new") {
        // Find the selected employee
        const selectedEmployee = allEmployees.find(emp => emp.id === selectedEmployeeId);
        if (selectedEmployee) {
          const newAssignedEmployees = [...assignedEmployees, selectedEmployee];
          setAssignedEmployees(newAssignedEmployees);
          
          // Notify parent component with proper employee IDs array
          if (onEmployeesChange) {
            const employeeIds = newAssignedEmployees.map(emp => emp.id);
            console.log("Calling onEmployeesChange with:", employeeIds);
            onEmployeesChange(employeeIds);
          }
        }
        setSelectedEmployeeId("");
        return;
      }
      
      const response = await fetch(`/api/services/${serviceId}/employees`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ employeeIds: [selectedEmployeeId] }),
      });

      if (!response.ok) {
        throw new Error("Не удалось назначить мастера");
      }

      toast.success("Мастер успешно назначен на услугу");
      
      // Находим и добавляем выбранного сотрудника в список назначенных
      const selectedEmployee = allEmployees.find(emp => emp.id === selectedEmployeeId);
      if (selectedEmployee) {
        const newAssignedEmployees = [...assignedEmployees, selectedEmployee];
        setAssignedEmployees(newAssignedEmployees);
        
        // Notify parent component with proper employee IDs array
        if (onEmployeesChange) {
          const employeeIds = newAssignedEmployees.map(emp => emp.id);
          console.log("Calling onEmployeesChange with:", employeeIds);
          onEmployeesChange(employeeIds);
        }
      }
      
      setSelectedEmployeeId("");
    } catch (error) {
      console.error("Ошибка при назначении мастера:", error);
      toast.error("Не удалось назначить мастера на услугу");
    } finally {
      setAssigningEmployee(false);
    }
  };

  // Удаление мастера с услуги
  const removeEmployee = async (employeeId: string) => {
    try {
      setRemovingEmployeeId(employeeId);
      
      // For new services, we just update the local state
      if (serviceId === "new") {
        const newAssignedEmployees = assignedEmployees.filter(emp => emp.id !== employeeId);
        setAssignedEmployees(newAssignedEmployees);
        
        // Notify parent component with proper employee IDs array
        if (onEmployeesChange) {
          const employeeIds = newAssignedEmployees.map(emp => emp.id);
          console.log("Calling onEmployeesChange after remove with:", employeeIds);
          onEmployeesChange(employeeIds);
        }
        
        setRemovingEmployeeId(null);
        return;
      }
      
      const response = await fetch(`/api/services/${serviceId}/employees?employeeId=${employeeId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Не удалось удалить мастера с услуги");
      }

      toast.success("Мастер успешно удален с услуги");
      
      // Обновляем список назначенных мастеров
      const newAssignedEmployees = assignedEmployees.filter(emp => emp.id !== employeeId);
      setAssignedEmployees(newAssignedEmployees);
      
      // Notify parent component with proper employee IDs array
      if (onEmployeesChange) {
        const employeeIds = newAssignedEmployees.map(emp => emp.id);
        console.log("Calling onEmployeesChange after remove with:", employeeIds);
        onEmployeesChange(employeeIds);
      }
    } catch (error) {
      console.error("Ошибка при удалении мастера:", error);
      toast.error("Не удалось удалить мастера с услуги");
    } finally {
      setRemovingEmployeeId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Форма для добавления мастера */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-base font-medium">Назначить нового мастера</h3>
          {unassignedEmployees.length === 0 && allEmployees.length > 0 && (
            <Badge variant="outline" className="text-muted-foreground">
              Все назначены
            </Badge>
          )}
        </div>
        
        {unassignedEmployees.length === 0 && allEmployees.length === 0 && !loading ? (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Нет мастеров</AlertTitle>
            <AlertDescription>
              Нет доступных мастеров для назначения. Сначала добавьте мастеров в систему.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Select
                value={selectedEmployeeId}
                onValueChange={setSelectedEmployeeId}
                disabled={unassignedEmployees.length === 0 || assigningEmployee}
              >
                <SelectTrigger className="w-full">
                  <div className="flex items-center gap-2 truncate">
                    {selectedEmployeeId ? (
                      <>
                        <Avatar className="h-6 w-6">
                          {(() => {
                            const employee = unassignedEmployees.find(e => e.id === selectedEmployeeId);
                            return employee?.image ? (
                              <AvatarImage src={employee.image} alt={employee.name} />
                            ) : (
                              <AvatarFallback>{employee ? getInitials(employee.name) : '??'}</AvatarFallback>
                            );
                          })()}
                        </Avatar>
                        <span className="truncate">
                          {unassignedEmployees.find(e => e.id === selectedEmployeeId)?.name || "Выберите мастера"}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Выберите мастера</span>
                    )}
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {unassignedEmployees.map((employee) => (
                    <SelectItem 
                      key={employee.id} 
                      value={employee.id}
                      className="flex items-center gap-2 py-3"
                    >
                      <div className="flex items-center gap-2 w-full">
                        <Avatar className="h-8 w-8">
                          {employee.image ? (
                            <AvatarImage src={employee.image} alt={employee.name} />
                          ) : (
                            <AvatarFallback>{getInitials(employee.name)}</AvatarFallback>
                          )}
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="font-medium">{employee.name}</span>
                          <span className="text-xs text-muted-foreground">{employee.position}</span>
                        </div>
                      </div>
                    </SelectItem>
                  ))}
                  {unassignedEmployees.length === 0 && (
                    <div className="px-2 py-6 text-center">
                      <IconUserCheck className="h-12 w-12 mx-auto text-muted-foreground opacity-20 mb-2" />
                      <p className="text-sm text-muted-foreground mb-1">
                        Все мастера уже назначены
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Все доступные мастера уже могут выполнять эту услугу
                      </p>
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
            
            <Button 
              onClick={assignEmployee} 
              disabled={!selectedEmployeeId || assigningEmployee}
              className="shrink-0 gap-1"
            >
              {assigningEmployee ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  <span>Назначение...</span>
                </>
              ) : (
                <>
                  <IconUserPlus className="h-4 w-4" />
                  <span>Назначить</span>
                </>
              )}
            </Button>
          </div>
        )}
      </div>
      
      {/* Список назначенных мастеров */}
      <div className="space-y-4 pt-2">
        <div className="flex justify-between items-center">
          <h3 className="text-base font-medium">
            Назначенные мастера {assignedEmployees.length > 0 && `(${assignedEmployees.length})`}
          </h3>
        </div>
        
        {loading && !initialLoaded ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 p-4 border rounded-md">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="h-8 w-8 rounded-md" />
              </div>
            ))}
          </div>
        ) : assignedEmployees.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {assignedEmployees.map((employee) => (
              <div
                key={employee.id}
                className="flex items-center justify-between p-4 rounded-md border hover:bg-muted/50 transition-colors duration-200"
              >
                <div className="flex items-center gap-3">
                  <Avatar>
                    {employee.image ? (
                      <AvatarImage src={employee.image} alt={employee.name} />
                    ) : (
                      <AvatarFallback>{getInitials(employee.name)}</AvatarFallback>
                    )}
                  </Avatar>
                  <div>
                    <div className="font-medium">{employee.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {employee.position}
                    </div>
                  </div>
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeEmployee(employee.id)}
                  disabled={!!removingEmployeeId}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  {removingEmployeeId === employee.id ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <IconX className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center border rounded-md py-10 px-4">
            <IconUserPlus className="h-12 w-12 text-muted-foreground opacity-20 mb-3" />
            <p className="text-base font-medium mb-1 text-center">
              Нет назначенных мастеров
            </p>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              У этой услуги пока нет назначенных мастеров. Назначьте мастеров, чтобы они могли оказывать эту услугу клиентам.
            </p>
            {unassignedEmployees.length > 0 && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  // Автоматически выбираем первого свободного мастера
                  setSelectedEmployeeId(unassignedEmployees[0].id);
                }}
              >
                Выбрать мастера
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
} 