"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IconArrowLeft, IconPlus, IconUser, IconCheck, IconX } from "@tabler/icons-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";

interface Salon {
  id: string;
  name: string;
  address: string;
}

interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  bio: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

interface EmployeeSalon {
  employeeId: string;
  salonId: string;
  isPrimary: boolean;
  employee: Employee;
}

const SalonEmployeesPage = () => {
  const params = useParams();
  const router = useRouter();
  const salonId = params?.salonId as string;

  const [salon, setSalon] = useState<Salon | null>(null);
  const [salonEmployees, setSalonEmployees] = useState<Employee[]>([]);
  const [availableEmployees, setAvailableEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSalonLoading, setIsSalonLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("current");

  useEffect(() => {
    const fetchSalon = async () => {
      try {
        setIsSalonLoading(true);
        const response = await fetch(`/api/salons/${salonId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить данные салона');
        }
        
        const data = await response.json();
        setSalon(data);
      } catch (error) {
        console.error('Ошибка при загрузке данных салона:', error);
        toast.error('Не удалось загрузить данные салона');
      } finally {
        setIsSalonLoading(false);
      }
    };

    const fetchSalonEmployees = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`/api/employee-salons?salonId=${salonId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить сотрудников салона');
        }
        
        const data = await response.json();
        setSalonEmployees(data.map((item: unknown) => {
          return (item as EmployeeSalon).employee;
        }));
      } catch (error) {
        console.error('Ошибка при загрузке сотрудников салона:', error);
        toast.error('Не удалось загрузить сотрудников салона');
      } finally {
        setIsLoading(false);
      }
    };

    const fetchAvailableEmployees = async () => {
      try {
        const response = await fetch(`/api/employees?includeAllSalons=true`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить доступных сотрудников');
        }
        
        const data = await response.json();
        
        // Фильтруем сотрудников, которые еще не работают в этом салоне
        const employeesNotInSalon = data.filter((employee: Employee) => {
          return !salonEmployees.some(salonEmployee => salonEmployee.id === employee.id);
        });
        
        setAvailableEmployees(employeesNotInSalon);
      } catch (error) {
        console.error('Ошибка при загрузке доступных сотрудников:', error);
        toast.error('Не удалось загрузить доступных сотрудников');
      }
    };

    if (salonId) {
      fetchSalon();
      fetchSalonEmployees().then(() => fetchAvailableEmployees());
    }
  }, [salonId]);

  const addEmployeeToSalon = async (employeeId: string) => {
    try {
      const response = await fetch('/api/employee-salons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId,
          salonId,
          isPrimary: false
        }),
      });

      if (!response.ok) {
        throw new Error('Не удалось добавить сотрудника в салон');
      }

      // Обновляем списки сотрудников
      const employeeToMove = availableEmployees.find(employee => employee.id === employeeId);
      if (employeeToMove) {
        setSalonEmployees(prev => [...prev, employeeToMove]);
        setAvailableEmployees(prev => prev.filter(employee => employee.id !== employeeId));
      }

      toast.success('Сотрудник успешно добавлен в салон');
    } catch (error) {
      console.error('Ошибка при добавлении сотрудника в салон:', error);
      toast.error('Не удалось добавить сотрудника в салон');
    }
  };

  const removeEmployeeFromSalon = async (employeeId: string) => {
    try {
      const response = await fetch(`/api/employee-salons?employeeId=${employeeId}&salonId=${salonId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Не удалось удалить сотрудника из салона');
      }

      // Обновляем списки сотрудников
      const employeeToMove = salonEmployees.find(employee => employee.id === employeeId);
      if (employeeToMove) {
        setAvailableEmployees(prev => [...prev, employeeToMove]);
        setSalonEmployees(prev => prev.filter(employee => employee.id !== employeeId));
      }

      toast.success('Сотрудник успешно удален из салона');
    } catch (error) {
      console.error('Ошибка при удалении сотрудника из салона:', error);
      toast.error('Не удалось удалить сотрудника из салона');
    }
  };

  // Фильтрация сотрудников по поисковому запросу
  const filteredSalonEmployees = salonEmployees.filter(employee => 
    employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.position.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredAvailableEmployees = availableEmployees.filter(employee => 
    employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.position.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isSalonLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-primary border-t-primary border-r-transparent border-b-transparent border-l-transparent"></div>
      </div>
    );
  }

  if (!salon) {
    return (
      <div className="space-y-4 max-w-4xl mx-auto">
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Салон не найден</h2>
        <p className="text-muted-foreground">
          Салон с указанным ID не найден или произошла ошибка при загрузке данных.
        </p>
        <Button onClick={() => router.push('/admin/salons')} className="flex items-center gap-2">
          <IconArrowLeft className="h-4 w-4" />
          <span>Вернуться к списку салонов</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/admin/salons/${salonId}/edit`}>
          <Button variant="outline" size="sm" className="flex items-center gap-1">
            <IconArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Назад</span>
          </Button>
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Сотрудники салона</h2>
          <p className="text-muted-foreground">
            Управление сотрудниками салона: <span className="font-medium">{salon.name}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="w-full md:w-auto">
          <Input
            placeholder="Поиск сотрудников..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
          />
        </div>
        <Link href="/admin/employees/new">
          <Button className="flex items-center gap-2">
            <IconPlus className="h-4 w-4" />
            <span>Добавить нового сотрудника</span>
          </Button>
        </Link>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full"
      >
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="current">Работают в салоне</TabsTrigger>
          <TabsTrigger value="available">Доступные сотрудники</TabsTrigger>
        </TabsList>
        
        <TabsContent value="current" className="mt-4">
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary border-t-primary border-r-transparent border-b-transparent border-l-transparent"></div>
            </div>
          ) : filteredSalonEmployees.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSalonEmployees.map((employee) => (
                <Card key={employee.id} className="overflow-hidden">
                  <CardHeader className="p-4 pb-2">
                    <CardTitle className="flex justify-between items-center">
                      <span className="truncate">{employee.name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeEmployeeFromSalon(employee.id)}
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <IconX className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="text-sm text-muted-foreground mb-3">{employee.position}</p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/admin/employees/${employee.id}/edit`)}
                        className="flex items-center gap-1 text-xs"
                      >
                        <IconUser className="h-3 w-3" />
                        Профиль
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/admin/salons/${salonId}/employees/${employee.id}/schedule`)}
                        className="flex items-center gap-1 text-xs"
                      >
                        График работы
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border rounded-md bg-muted/20">
              <IconUser className="h-12 w-12 mx-auto text-muted-foreground opacity-20" />
              <h3 className="mt-4 text-lg font-medium">Нет сотрудников</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                В этом салоне пока нет сотрудников. Добавьте сотрудников из списка доступных.
              </p>
            </div>
          )}
        </TabsContent>
        
        <TabsContent value="available" className="mt-4">
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary border-t-primary border-r-transparent border-b-transparent border-l-transparent"></div>
            </div>
          ) : filteredAvailableEmployees.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAvailableEmployees.map((employee) => (
                <Card key={employee.id} className="overflow-hidden">
                  <CardHeader className="p-4 pb-2">
                    <CardTitle className="flex justify-between items-center">
                      <span className="truncate">{employee.name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => addEmployeeToSalon(employee.id)}
                        className="h-8 w-8 p-0 text-primary hover:text-primary hover:bg-primary/10"
                      >
                        <IconCheck className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="text-sm text-muted-foreground mb-3">{employee.position}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/admin/employees/${employee.id}/edit`)}
                      className="flex items-center gap-1 text-xs"
                    >
                      <IconUser className="h-3 w-3" />
                      Профиль
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border rounded-md bg-muted/20">
              <IconUser className="h-12 w-12 mx-auto text-muted-foreground opacity-20" />
              <h3 className="mt-4 text-lg font-medium">Нет доступных сотрудников</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Все сотрудники уже добавлены в этот салон или в системе нет сотрудников.
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SalonEmployeesPage; 