"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, 
  Calendar, 
  Banknote, 
  Calculator, 
  CreditCard
} from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePickerWithRange } from "@/components/ui/date-range-picker";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// Add these types at the top of the file
interface Service {
  name: string;
  count: number;
  revenue: string;
  percentage: number;
}

interface EmployeeStats {
  revenue: string;
  appointments: number;
  commission: string;
  salary: string;
}

interface EmployeeFinance {
  id: string;
  name: string;
  position: string;
  image?: string;
  stats: EmployeeStats;
  serviceBreakdown: Service[];
}

export default function EmployeeFinancePage() {
  const params = useParams<{ employeeId: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [dateRange, setDateRange] = useState({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0),
  });
  
  const [employee, setEmployee] = useState<EmployeeFinance | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch employee data from the API
  const fetchEmployeeFinances = async (from?: Date, to?: Date) => {
    setLoading(true);
    try {
      // Format dates for the API
      const fromParam = from ? format(from, 'yyyy-MM-dd') : '';
      const toParam = to ? format(to, 'yyyy-MM-dd') : '';
      
      // Include date parameters in the API call
      const url = `/api/finances/employees/${params?.employeeId}${fromParam || toParam ? `?from=${fromParam}&to=${toParam}` : ''}`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error("Failed to fetch employee data");
      }
      
      const data = await response.json();
      setEmployee(data as EmployeeFinance);
    } catch (error) {
      console.error("Error fetching employee finances:", error);
    } finally {
      setLoading(false);
    }
  };
  
  // Call fetchEmployeeFinances on initial load
  useEffect(() => {
    if (params?.employeeId) {
      fetchEmployeeFinances(dateRange.from, dateRange.to);
    }
  }, [params?.employeeId]);

  // When the date range changes, reload the data
  const handleDateRangeChange = (newDateRange: { from: Date | undefined; to?: Date | undefined }) => {
    if (newDateRange.from && newDateRange.to) {
      setDateRange({
        from: newDateRange.from,
        to: newDateRange.to
      });
      setLoading(true); // Set loading to true when changing date range
      fetchEmployeeFinances(newDateRange.from, newDateRange.to);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="flex flex-col items-center justify-center h-40">
        <div className="text-xl font-semibold mb-2">Сотрудник не найден</div>
        <Button variant="outline" asChild>
          <Link href="/admin/finances">Вернуться к финансам</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center animate-fade-in">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" asChild className="transition-transform hover:scale-105">
            <Link href="/admin/finances">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
            Финансы сотрудника
          </h2>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6 animate-fade-in-up">
        <Card className="flex-1 transition-all duration-300 hover:shadow-md">
          <CardHeader className="pb-2 flex flex-row items-center gap-4">
            <Avatar className="h-16 w-16 transition-transform duration-500 hover:scale-110">
              <AvatarImage src={employee.image} alt={employee.name} />
              <AvatarFallback>{employee.name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div>
              <CardTitle>{employee.name}</CardTitle>
              <CardDescription>{employee.position}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-2">
              <div className="text-sm text-muted-foreground">Период</div>
              <DatePickerWithRange 
                date={{
                  from: dateRange.from,
                  to: dateRange.to
                }} 
                setDate={(range) => {
                  if (range?.from && range?.to) {
                    handleDateRangeChange(range);
                  }
                }} 
              />
              {loading && (
                <div className="mt-2 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-primary"></div>
                  <span className="ml-2 text-sm text-muted-foreground">Обновление данных...</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid grid-cols-1 w-full md:w-auto transition-all duration-300 hover:opacity-90">
          <TabsTrigger value="overview" className="transition-all duration-200 data-[state=active]:animate-pulse-once">Обзор</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 animate-fade-in">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="transition-all duration-300 hover:shadow-md transform hover:-translate-y-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  Выручка
                </CardTitle>
                <Banknote className="h-4 w-4 text-muted-foreground transition-transform hover:scale-125" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold animate-number-in">{employee.stats.revenue}</div>
                <p className="text-xs text-muted-foreground">
                  За выбранный период
                </p>
              </CardContent>
            </Card>
            <Card className="transition-all duration-300 hover:shadow-md transform hover:-translate-y-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  Количество записей
                </CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground transition-transform hover:scale-125" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold animate-number-in">{employee.stats.appointments}</div>
                <p className="text-xs text-muted-foreground">
                  Успешно завершенных
                </p>
              </CardContent>
            </Card>
            <Card className="transition-all duration-300 hover:shadow-md transform hover:-translate-y-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  Комиссия
                </CardTitle>
                <Calculator className="h-4 w-4 text-muted-foreground transition-transform hover:scale-125" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold animate-number-in">{employee.stats.commission}</div>
                <p className="text-xs text-muted-foreground">
                  От общей выручки
                </p>
              </CardContent>
            </Card>
            <Card className="transition-all duration-300 hover:shadow-md transform hover:-translate-y-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  К выплате
                </CardTitle>
                <CreditCard className="h-4 w-4 text-muted-foreground transition-transform hover:scale-125" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600 animate-number-in">{employee.stats.salary}</div>
                <p className="text-xs text-muted-foreground">
                  За вычетом комиссии салона
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="transition-all duration-300 hover:shadow-md">
              <CardHeader>
                <CardTitle>Месячная динамика</CardTitle>
                <CardDescription>Выручка за последний месяц по дням</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px] flex items-center justify-center border-2 border-dashed rounded-md animate-fade-in">
                  <p className="text-muted-foreground">График месячной динамики</p>
                </div>
              </CardContent>
            </Card>
            <Card className="transition-all duration-300 hover:shadow-md">
              <CardHeader>
                <CardTitle>Распределение по услугам</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {employee.serviceBreakdown.map((service: Service, index: number) => (
                  <div key={service.name} className="space-y-2 animate-slide-in" style={{ animationDelay: `${index * 0.1}s` }}>
                    <div className="flex justify-between text-sm">
                      <span>{service.name}</span>
                      <span className="font-medium">{service.revenue} ({service.count})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={service.percentage} className="h-2 animate-progress" style={{ animationDelay: `${index * 0.1 + 0.3}s` }} />
                      <span className="text-sm text-muted-foreground">{service.percentage}%</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
} 