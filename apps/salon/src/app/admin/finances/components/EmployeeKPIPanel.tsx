import React, { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  Cell,
} from 'recharts';
import { Loader2, PlusCircle, Pencil } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface EmployeeKPI {
  id: string;
  employeeId: string;
  employee?: {
    id: string;
    name: string;
    position: string;
    image?: string;
  };
  salonId?: string;
  kpiName: string;
  kpiDescription?: string;
  targetValue: number;
  actualValue: number;
  achievementRate: number;
  period: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface Employee {
  id: string;
  name: string;
  image?: string;
}

interface Salon {
  id: string;
  name: string;
}

interface EmployeeKPIPanelProps {
  employees: Employee[];
  salons: Salon[];
  selectedEmployeeId?: string;
  selectedSalonId?: string;
  selectedPeriod?: string;
  onEmployeeChange?: (employeeId: string) => void;
  onSalonChange?: (salonId: string) => void;
  onPeriodChange?: (period: string) => void;
}

// Предопределенные типовые KPI для сотрудников салонов
const predefinedKPIs = [
  { name: 'Количество записей', description: 'Количество обслуженных клиентов за период' },
  { name: 'Выручка', description: 'Общая сумма выручки за период от работы сотрудника' },
  { name: 'Средний чек', description: 'Средний чек от услуг сотрудника' },
  { name: 'Продажи косметики', description: 'Объем продаж косметической продукции' },
  { name: 'Постоянные клиенты', description: 'Количество повторных записей от клиентов' },
  { name: 'Отзывы клиентов', description: 'Положительные отзывы от клиентов' },
  { name: 'Профессиональное развитие', description: 'Участие в мастер-классах и тренингах' },
];

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658'];

const EmployeeKPIPanel: React.FC<EmployeeKPIPanelProps> = ({
  employees,
  salons,
  selectedEmployeeId = "all",
  selectedSalonId = "all",
  selectedPeriod,
  onEmployeeChange,
  onSalonChange,
  onPeriodChange
}) => {
  const [employeeKPIs, setEmployeeKPIs] = useState<EmployeeKPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingKPI, setEditingKPI] = useState<EmployeeKPI | null>(null);
  const [activeTab, setActiveTab] = useState<string>("table");
  
  // Локальное состояние для формы
  const [formState, setFormState] = useState({
    employeeId: "",
    salonId: "",
    kpiName: "",
    kpiDescription: "",
    targetValue: 0,
    actualValue: 0,
    period: format(new Date(), "yyyy-MM"),
    notes: ""
  });

  // Получаем все периоды для отображения в селекторе
  const periods = Array.from(
    new Set(employeeKPIs.map(kpi => kpi.period))
  ).sort().reverse();
  
  if (selectedPeriod && !periods.includes(selectedPeriod)) {
    periods.unshift(selectedPeriod);
  }
  
  // Текущий период для фильтрации (текущий месяц по умолчанию)
  const currentPeriod = selectedPeriod || format(new Date(), "yyyy-MM");
  
  // Загрузка данных о KPI сотрудников
  useEffect(() => {
    const fetchEmployeeKPIs = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedEmployeeId && selectedEmployeeId !== "all") {
          params.append("employeeId", selectedEmployeeId);
        }
        if (selectedSalonId && selectedSalonId !== "all") {
          params.append("salonId", selectedSalonId);
        }
        if (currentPeriod) {
          params.append("period", currentPeriod);
        }
        
        const response = await fetch(`/api/finances/employee-kpi?${params.toString()}`);
        
        if (response.ok) {
          const data = await response.json();
          setEmployeeKPIs(data);
        } else {
          console.error("Ошибка при загрузке данных о KPI сотрудников:", response.statusText);
          toast.error("Не удалось загрузить данные о KPI сотрудников");
          setEmployeeKPIs([]);
        }
      } catch (error) {
        console.error("Ошибка при загрузке данных о KPI сотрудников:", error);
        toast.error("Не удалось загрузить данные о KPI сотрудников");
        setEmployeeKPIs([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchEmployeeKPIs();
  }, [selectedEmployeeId, selectedSalonId, currentPeriod]);

  // Подготовка данных для графиков
  const prepareChartData = () => {
    if (!employeeKPIs.length) return [];
    
    // Группировка данных по сотрудникам
    const employeeGroups = employeeKPIs.reduce((acc, kpi) => {
      const employeeName = kpi.employee?.name || 'Неизвестный';
      if (!acc[employeeName]) {
        acc[employeeName] = [];
      }
      acc[employeeName].push(kpi);
      return acc;
    }, {} as Record<string, EmployeeKPI[]>);
    
    // Преобразование данных для графика
    return Object.entries(employeeGroups).map(([employeeName, kpis]) => {
      const employeeData: any = { name: employeeName };
      
      kpis.forEach(kpi => {
        employeeData[kpi.kpiName] = kpi.achievementRate;
        employeeData[`${kpi.kpiName}_actual`] = kpi.actualValue;
        employeeData[`${kpi.kpiName}_target`] = kpi.targetValue;
      });
      
      return employeeData;
    });
  };

  // Данные для круговой и радиальной диаграммы
  const getRadialChartData = () => {
    if (!employeeKPIs.length) return [];
    
    return employeeKPIs.map((kpi, index) => ({
      name: kpi.employee?.name || 'Неизвестный',
      kpi: kpi.kpiName,
      achievement: kpi.achievementRate,
      fill: COLORS[index % COLORS.length]
    }));
  };

  // Данные для сводной таблицы KPI по сотрудникам
  const getSummaryData = () => {
    if (!employeeKPIs.length) return [];
    
    interface EmployeeSummary {
      id: string;
      name: string;
      position: string;
      image?: string;
      kpiCount: number;
      averageAchievement: number;
      details: Array<{
        kpiName: string;
        targetValue: number;
        actualValue: number;
        achievementRate: number;
      }>;
    }
    
    const summaryByEmployee = employeeKPIs.reduce((acc, kpi) => {
      const employeeId = kpi.employeeId;
      if (!acc[employeeId]) {
        acc[employeeId] = {
          id: employeeId,
          name: kpi.employee?.name || 'Неизвестный',
          position: kpi.employee?.position || 'Сотрудник',
          image: kpi.employee?.image,
          kpiCount: 0,
          averageAchievement: 0,
          details: []
        };
      }
      
      acc[employeeId].kpiCount += 1;
      acc[employeeId].averageAchievement += kpi.achievementRate;
      acc[employeeId].details.push({
        kpiName: kpi.kpiName,
        targetValue: kpi.targetValue,
        actualValue: kpi.actualValue,
        achievementRate: kpi.achievementRate
      });
      
      return acc;
    }, {} as Record<string, EmployeeSummary>);
    
    // Рассчитываем средний процент выполнения KPI для каждого сотрудника
    return Object.values(summaryByEmployee).map(employee => ({
      ...employee,
      averageAchievement: employee.kpiCount > 0 
        ? Math.round(employee.averageAchievement / employee.kpiCount) 
        : 0
    }));
  };
  
  // Форматирование процента
  const formatPercent = (percent: number) => {
    return `${Math.round(percent)}%`;
  };
  
  // Обработчики для формы редактирования/создания
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    // Преобразование числовых полей
    if (['targetValue', 'actualValue'].includes(name)) {
      setFormState({
        ...formState,
        [name]: parseFloat(value) || 0
      });
    } else {
      setFormState({
        ...formState,
        [name]: value
      });
    }
  };
  
  const handleSelectChange = (name: string, value: string) => {
    setFormState({
      ...formState,
      [name]: value
    });
  };
  
  const handleKPINameChange = (value: string) => {
    // Если выбран предопределенный KPI, устанавливаем его описание
    const selectedKPI = predefinedKPIs.find(k => k.name === value);
    
    setFormState({
      ...formState,
      kpiName: value,
      kpiDescription: selectedKPI ? selectedKPI.description : formState.kpiDescription
    });
  };
  
  // Открытие диалога для редактирования
  const openEditDialog = (kpi: EmployeeKPI) => {
    setEditingKPI(kpi);
    setFormState({
      employeeId: kpi.employeeId,
      salonId: kpi.salonId || "none",
      kpiName: kpi.kpiName,
      kpiDescription: kpi.kpiDescription || "",
      targetValue: kpi.targetValue,
      actualValue: kpi.actualValue,
      period: kpi.period,
      notes: kpi.notes || ""
    });
    setDialogOpen(true);
  };
  
  // Открытие диалога для создания нового KPI
  const openCreateDialog = () => {
    setEditingKPI(null);
    setFormState({
      employeeId: selectedEmployeeId !== "all" ? selectedEmployeeId : (employees[0]?.id || ""),
      salonId: selectedSalonId !== "all" ? selectedSalonId : "none",
      kpiName: "",
      kpiDescription: "",
      targetValue: 0,
      actualValue: 0,
      period: currentPeriod,
      notes: ""
    });
    setDialogOpen(true);
  };
  
  // Сохранение данных
  const handleSave = async () => {
    try {
      // Преобразуем "none" в null для salonId
      const salonIdValue = formState.salonId === "none" ? null : formState.salonId || null;
      
      const response = await fetch('/api/finances/employee-kpi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId: formState.employeeId,
          salonId: salonIdValue,
          kpiName: formState.kpiName,
          kpiDescription: formState.kpiDescription || null,
          targetValue: formState.targetValue,
          actualValue: formState.actualValue,
          period: formState.period,
          notes: formState.notes || null
        }),
      });
      
      if (response.ok) {
        toast.success(editingKPI 
          ? "KPI сотрудника успешно обновлен" 
          : "KPI сотрудника успешно добавлен");
          
        // Закрыть диалог и обновить данные
        setDialogOpen(false);
        
        // Обновляем список KPI
        const updatedData = await response.json();
        
        if (editingKPI) {
          setEmployeeKPIs(employeeKPIs.map(k => 
            k.id === updatedData.id ? updatedData : k
          ));
        } else {
          setEmployeeKPIs([...employeeKPIs, updatedData]);
        }
      } else {
        const errorData = await response.json();
        toast.error(`Ошибка: ${errorData.error || 'Не удалось сохранить данные'}`);
      }
    } catch (error) {
      console.error("Ошибка при сохранении KPI сотрудника:", error);
      toast.error("Не удалось сохранить KPI сотрудника");
    }
  };

  return (
    <Card className="w-full shadow-md">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>KPI сотрудников</CardTitle>
            <CardDescription>
              Ключевые показатели эффективности работы сотрудников
            </CardDescription>
          </div>
          <Button variant="outline" onClick={openCreateDialog}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Добавить KPI
          </Button>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 mt-4">
          <div className="w-full sm:w-1/3">
            <Select 
              value={selectedEmployeeId}
              onValueChange={(value) => onEmployeeChange && onEmployeeChange(value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Выберите сотрудника" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все сотрудники</SelectItem>
                {employees.map((employee) => (
                  <SelectItem key={employee.id} value={employee.id}>
                    {employee.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="w-full sm:w-1/3">
            <Select 
              value={selectedSalonId}
              onValueChange={(value) => onSalonChange && onSalonChange(value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Выберите салон" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все салоны</SelectItem>
                {salons.map((salon) => (
                  <SelectItem key={salon.id} value={salon.id}>
                    {salon.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="w-full sm:w-1/3">
            <Select 
              value={currentPeriod}
              onValueChange={(value) => onPeriodChange && onPeriodChange(value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Выберите период" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={format(new Date(), "yyyy-MM")}>
                  Текущий месяц ({format(new Date(), "MMMM yyyy")})
                </SelectItem>
                {periods.map((period) => (
                  <SelectItem key={period} value={period}>
                    {period}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid grid-cols-3 md:grid-cols-4 w-full">
            <TabsTrigger value="table">Таблица</TabsTrigger>
            <TabsTrigger value="summary">Сводная</TabsTrigger>
            <TabsTrigger value="chart">График</TabsTrigger>
            <TabsTrigger value="radar" className="hidden md:block">Радар</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : employeeKPIs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>Для выбранных параметров KPI отсутствуют</p>
          </div>
        ) : (
          <>
            <TabsContent value="table" className="mt-0 border-0 p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Сотрудник</TableHead>
                    <TableHead>Показатель</TableHead>
                    <TableHead>Цель</TableHead>
                    <TableHead>Факт</TableHead>
                    <TableHead>% выполнения</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employeeKPIs.map((kpi) => (
                    <TableRow key={kpi.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={kpi.employee?.image} />
                            <AvatarFallback>{kpi.employee?.name?.charAt(0) || '?'}</AvatarFallback>
                          </Avatar>
                          <span>{kpi.employee?.name || 'Неизвестный'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div>{kpi.kpiName}</div>
                          {kpi.kpiDescription && (
                            <div className="text-xs text-muted-foreground">
                              {kpi.kpiDescription}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{kpi.targetValue}</TableCell>
                      <TableCell>{kpi.actualValue}</TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <span className={`mr-2 ${kpi.achievementRate >= 100 ? 'text-green-600' : kpi.achievementRate >= 80 ? 'text-amber-600' : 'text-red-600'}`}>
                            {Math.round(kpi.achievementRate)}%
                          </span>
                          <div className="w-full max-w-[100px] h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${kpi.achievementRate >= 100 ? 'bg-green-500' : kpi.achievementRate >= 80 ? 'bg-amber-500' : 'bg-red-500'}`}
                              style={{ width: `${Math.min(kpi.achievementRate, 100)}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => openEditDialog(kpi)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>
            
            <TabsContent value="summary" className="mt-0 border-0 p-0">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {getSummaryData().map((employeeSummary: {
                  id: string;
                  name: string;
                  position: string;
                  image?: string;
                  kpiCount: number;
                  averageAchievement: number;
                  details: Array<{
                    kpiName: string;
                    targetValue: number;
                    actualValue: number;
                    achievementRate: number;
                  }>;
                }) => (
                  <Card key={employeeSummary.id} className="overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={employeeSummary.image} />
                          <AvatarFallback>{employeeSummary.name?.charAt(0) || '?'}</AvatarFallback>
                        </Avatar>
                        <div>
                          <CardTitle className="text-base">{employeeSummary.name}</CardTitle>
                          <CardDescription>{employeeSummary.position}</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-2">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Общее выполнение KPI:</span>
                        <Badge className={
                          employeeSummary.averageAchievement >= 100 ? 'bg-green-500' : 
                          employeeSummary.averageAchievement >= 80 ? 'bg-amber-500' : 
                          'bg-red-500'
                        }>
                          {employeeSummary.averageAchievement}%
                        </Badge>
                      </div>
                      
                      <div className="space-y-2">
                        {employeeSummary.details.map((detail, index) => (
                          <div key={index} className="text-sm">
                            <div className="flex justify-between">
                              <span>{detail.kpiName}</span>
                              <span className={
                                detail.achievementRate >= 100 ? 'text-green-600' : 
                                detail.achievementRate >= 80 ? 'text-amber-600' : 
                                'text-red-600'
                              }>
                                {Math.round(detail.achievementRate)}%
                              </span>
                            </div>
                            <div className="w-full h-1 bg-gray-200 rounded-full overflow-hidden">
                              <div 
                                className={`h-full ${
                                  detail.achievementRate >= 100 ? 'bg-green-500' : 
                                  detail.achievementRate >= 80 ? 'bg-amber-500' : 
                                  'bg-red-500'
                                }`}
                                style={{ width: `${Math.min(detail.achievementRate, 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
            
            <TabsContent value="chart" className="mt-0 border-0 p-0">
              <div className="h-96 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={prepareChartData()}
                    margin={{ top: 20, right: 30, left: 20, bottom: 70 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={70} />
                    <YAxis tickFormatter={formatPercent} />
                    <Tooltip formatter={(value) => `${Math.round(value as number)}%`} />
                    <Legend />
                    {Array.from(new Set(employeeKPIs.map(kpi => kpi.kpiName))).map((kpiName, index) => (
                      <Bar 
                        key={kpiName} 
                        dataKey={kpiName} 
                        name={kpiName} 
                        fill={COLORS[index % COLORS.length]} 
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </TabsContent>
            
            <TabsContent value="radar" className="mt-0 border-0 p-0">
              <div className="h-96 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart 
                    cx="50%" 
                    cy="50%" 
                    innerRadius="10%" 
                    outerRadius="80%" 
                    barSize={10} 
                    data={getRadialChartData()}
                  >
                    <RadialBar
                      background
                      dataKey="achievement"
                      label={{ position: 'insideStart', fill: '#666', fontSize: 12 }}
                    >
                      {getRadialChartData().map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </RadialBar>
                    <Legend 
                      iconSize={10} 
                      layout="vertical" 
                      verticalAlign="middle" 
                      align="right"
                      wrapperStyle={{ paddingLeft: '10px' }}
                      formatter={(value, entry) => {
                        const { payload } = entry as { payload?: { name?: string; kpi?: string } };
                        return payload?.name && payload?.kpi ? `${payload.name} - ${payload.kpi}` : value;
                      }}
                    />
                    <Tooltip 
                      formatter={(value: number) => `${Math.round(value)}%`} 
                      labelFormatter={(index: number | string) => {
                        const idx = typeof index === 'string' ? parseInt(index, 10) : index;
                        const data = getRadialChartData()[idx];
                        return data ? `${data.name} - ${data.kpi}` : '';
                      }}
                    />
                  </RadialBarChart>
                </ResponsiveContainer>
              </div>
            </TabsContent>
          </>
        )}
        
        {/* Диалог для добавления/редактирования KPI */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingKPI ? "Редактирование KPI сотрудника" : "Добавление KPI сотрудника"}
              </DialogTitle>
              <DialogDescription>
                Настройте KPI для измерения эффективности работы сотрудника
              </DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="employee" className="text-right">
                  Сотрудник
                </Label>
                <Select
                  value={formState.employeeId}
                  onValueChange={(value) => handleSelectChange('employeeId', value)}
                  disabled={!!editingKPI}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Выберите сотрудника" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="salon" className="text-right">
                  Салон
                </Label>
                <Select
                  value={formState.salonId}
                  onValueChange={(value) => handleSelectChange('salonId', value)}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Выберите салон (опционально)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Не указан</SelectItem>
                    {salons.map((salon) => (
                      <SelectItem key={salon.id} value={salon.id}>
                        {salon.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="kpiName" className="text-right">
                  Название KPI
                </Label>
                <Select
                  value={formState.kpiName}
                  onValueChange={handleKPINameChange}
                  disabled={!!editingKPI}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Выберите или введите KPI" />
                  </SelectTrigger>
                  <SelectContent>
                    {predefinedKPIs.map((kpi, index) => (
                      <SelectItem key={index} value={kpi.name}>
                        {kpi.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">Свой вариант</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {formState.kpiName === 'custom' && (
                <div className="grid grid-cols-4 items-center gap-4">
                  <div className="text-right"></div>
                  <Input
                    id="customKpiName"
                    name="kpiName"
                    value={formState.kpiName === 'custom' ? '' : formState.kpiName}
                    onChange={handleInputChange}
                    className="col-span-3"
                    placeholder="Введите название KPI"
                    disabled={!!editingKPI}
                  />
                </div>
              )}
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="kpiDescription" className="text-right">
                  Описание
                </Label>
                <Textarea
                  id="kpiDescription"
                  name="kpiDescription"
                  value={formState.kpiDescription}
                  onChange={handleInputChange}
                  className="col-span-3"
                  placeholder="Детальное описание KPI"
                  rows={2}
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="period" className="text-right">
                  Период
                </Label>
                <Input
                  id="period"
                  name="period"
                  type="month"
                  value={formState.period}
                  onChange={handleInputChange}
                  className="col-span-3"
                  disabled={!!editingKPI}
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="targetValue" className="text-right">
                  Целевое значение
                </Label>
                <Input
                  id="targetValue"
                  name="targetValue"
                  type="number"
                  value={formState.targetValue}
                  onChange={handleInputChange}
                  className="col-span-3"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="actualValue" className="text-right">
                  Фактическое значение
                </Label>
                <Input
                  id="actualValue"
                  name="actualValue"
                  type="number"
                  value={formState.actualValue}
                  onChange={handleInputChange}
                  className="col-span-3"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="notes" className="text-right">
                  Примечания
                </Label>
                <Textarea
                  id="notes"
                  name="notes"
                  value={formState.notes}
                  onChange={handleInputChange}
                  className="col-span-3"
                  placeholder="Дополнительные заметки"
                  rows={2}
                />
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Отмена
              </Button>
              <Button onClick={handleSave}>
                Сохранить
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default EmployeeKPIPanel; 