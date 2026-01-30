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
} from 'recharts';
import { Loader2, PlusCircle, Pencil } from "lucide-react";

interface SalonFinance {
  id: string;
  salonId: string;
  salon?: {
    id: string;
    name: string;
    address: string;
  };
  revenue: number;
  expenses: number;
  profit: number;
  target: number;
  period: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Salon {
  id: string;
  name: string;
}

interface SalonFinancesPanelProps {
  salons: Salon[];
  selectedSalonId?: string;
  selectedPeriod?: string;
  onSalonChange?: (salonId: string) => void;
  onPeriodChange?: (period: string) => void;
}

const SalonFinancesPanel: React.FC<SalonFinancesPanelProps> = ({
  salons,
  selectedSalonId = "all",
  selectedPeriod,
  onSalonChange,
  onPeriodChange
}) => {
  const [finances, setFinances] = useState<SalonFinance[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFinance, setEditingFinance] = useState<SalonFinance | null>(null);
  
  // Локальное состояние для формы
  const [formState, setFormState] = useState({
    salonId: "",
    period: format(new Date(), "yyyy-MM"),
    revenue: 0,
    expenses: 0,
    target: 0,
    notes: ""
  });

  // Получаем все периоды для отображения в селекторе
  const periods = Array.from(
    new Set(finances.map(finance => finance.period))
  ).sort().reverse();
  
  if (selectedPeriod && !periods.includes(selectedPeriod)) {
    periods.unshift(selectedPeriod);
  }
  
  // Текущий период для фильтрации (текущий месяц по умолчанию)
  const currentPeriod = selectedPeriod || format(new Date(), "yyyy-MM");
  
  // Загрузка финансовых данных салонов
  useEffect(() => {
    const fetchSalonFinances = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedSalonId && selectedSalonId !== "all") {
          params.append("salonId", selectedSalonId);
        }
        if (currentPeriod) {
          params.append("period", currentPeriod);
        }
        
        const response = await fetch(`/api/finances/salon-kpi?${params.toString()}`);
        
        if (response.ok) {
          const data = await response.json();
          setFinances(data);
        } else {
          console.error("Ошибка при загрузке финансовых данных салонов:", response.statusText);
          toast.error("Не удалось загрузить данные о финансах салонов");
          setFinances([]);
        }
      } catch (error) {
        console.error("Ошибка при загрузке финансовых данных салонов:", error);
        toast.error("Не удалось загрузить данные о финансах салонов");
        setFinances([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchSalonFinances();
  }, [selectedSalonId, currentPeriod]);

  // Подготовка данных для графика
  const chartData = finances.map(finance => {
    // Рассчитываем процент выполнения плана
    const targetAchievementPercent = finance.target > 0 
      ? Math.round((finance.revenue / finance.target) * 100) 
      : 0;
    
    // Прибыльность (отношение прибыли к выручке)
    const profitability = finance.revenue > 0 
      ? Math.round((finance.profit / finance.revenue) * 100) 
      : 0;
      
    return {
      name: finance.salon?.name || 'Неизвестный салон',
      revenue: finance.revenue,
      expenses: finance.expenses,
      profit: finance.profit,
      target: finance.target,
      targetAchievement: targetAchievementPercent,
      profitability
    };
  });

  // Форматирование валюты
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0
    }).format(amount);
  };
  
  // Обработчики для формы редактирования/создания
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    // Преобразование числовых полей
    if (['revenue', 'expenses', 'target'].includes(name)) {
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
  
  const handleSalonChange = (value: string) => {
    setFormState({
      ...formState,
      salonId: value
    });
  };
  
  const handlePeriodChange = (value: string) => {
    setFormState({
      ...formState,
      period: value
    });
  };
  
  // Открытие диалога для редактирования
  const openEditDialog = (finance: SalonFinance) => {
    setEditingFinance(finance);
    setFormState({
      salonId: finance.salonId,
      period: finance.period,
      revenue: finance.revenue,
      expenses: finance.expenses,
      target: finance.target,
      notes: finance.notes || ""
    });
    setDialogOpen(true);
  };
  
  // Открытие диалога для создания новой записи
  const openCreateDialog = () => {
    setEditingFinance(null);
    setFormState({
      salonId: selectedSalonId !== "all" ? selectedSalonId : (salons[0]?.id || ""),
      period: currentPeriod,
      revenue: 0,
      expenses: 0,
      target: 0,
      notes: ""
    });
    setDialogOpen(true);
  };
  
  // Сохранение данных
  const handleSave = async () => {
    try {
      const response = await fetch('/api/finances/salon-kpi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          salonId: formState.salonId,
          period: formState.period,
          revenue: formState.revenue,
          expenses: formState.expenses,
          target: formState.target,
          notes: formState.notes || null
        }),
      });
      
      if (response.ok) {
        toast.success(editingFinance 
          ? "Финансовые данные салона успешно обновлены" 
          : "Финансовые данные салона успешно добавлены");
          
        // Закрыть диалог и обновить данные
        setDialogOpen(false);
        
        // Обновляем список финансов
        const updatedData = await response.json();
        setFinances(finances.map(f => 
          f.id === updatedData.id ? updatedData : f
        ));
      } else {
        const errorData = await response.json();
        toast.error(`Ошибка: ${errorData.error || 'Не удалось сохранить данные'}`);
      }
    } catch (error) {
      console.error("Ошибка при сохранении финансовых данных:", error);
      toast.error("Не удалось сохранить финансовые данные");
    }
  };

  return (
    <Card className="w-full shadow-md">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Финансовые показатели салонов</CardTitle>
            <CardDescription>
              Анализ выручки, расходов и прибыли в разрезе салонов
            </CardDescription>
          </div>
          <Button variant="outline" onClick={openCreateDialog}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Добавить данные
          </Button>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 mt-4">
          <div className="w-full sm:w-1/2">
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
          
          <div className="w-full sm:w-1/2">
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
      </CardHeader>
      
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : finances.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>Для выбранного периода финансовые данные отсутствуют</p>
          </div>
        ) : (
          <>
            {/* График с показателями */}
            <div className="h-80 mb-8">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis yAxisId="left" orientation="left" stroke="#8884d8" />
                  <YAxis yAxisId="right" orientation="right" stroke="#82ca9d" />
                  <Tooltip formatter={(value: unknown) => {
                    // Проверяем и преобразуем unknown в number
                    return typeof value === 'number' 
                      ? formatCurrency(value) 
                      : value as string;
                  }} />
                  <Legend />
                  <Bar yAxisId="left" dataKey="revenue" name="Выручка" fill="#8884d8" />
                  <Bar yAxisId="left" dataKey="expenses" name="Расходы" fill="#82ca9d" />
                  <Bar yAxisId="left" dataKey="profit" name="Прибыль" fill="#ffc658" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            
            {/* Таблица с детальными данными */}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Салон</TableHead>
                  <TableHead>Выручка</TableHead>
                  <TableHead>Расходы</TableHead>
                  <TableHead>Прибыль</TableHead>
                  <TableHead>План</TableHead>
                  <TableHead>% выполнения</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {finances.map((finance) => {
                  // Рассчитываем процент выполнения плана
                  const targetAchievement = finance.target > 0 
                    ? Math.round((finance.revenue / finance.target) * 100) 
                    : 0;
                  
                  return (
                    <TableRow key={finance.id}>
                      <TableCell className="font-medium">
                        {finance.salon?.name || 'Неизвестный салон'}
                      </TableCell>
                      <TableCell>{formatCurrency(finance.revenue)}</TableCell>
                      <TableCell>{formatCurrency(finance.expenses)}</TableCell>
                      <TableCell>{formatCurrency(finance.profit)}</TableCell>
                      <TableCell>{formatCurrency(finance.target)}</TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <span className={`mr-2 ${targetAchievement >= 100 ? 'text-green-600' : targetAchievement >= 80 ? 'text-amber-600' : 'text-red-600'}`}>
                            {targetAchievement}%
                          </span>
                          <div className="w-full max-w-[100px] h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${targetAchievement >= 100 ? 'bg-green-500' : targetAchievement >= 80 ? 'bg-amber-500' : 'bg-red-500'}`}
                              style={{ width: `${Math.min(targetAchievement, 100)}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => openEditDialog(finance)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </>
        )}
        
        {/* Диалог для добавления/редактирования данных */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingFinance ? "Редактирование финансовых данных" : "Добавление финансовых данных"}
              </DialogTitle>
              <DialogDescription>
                Заполните данные о финансовых показателях салона
              </DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="salon" className="text-right">
                  Салон
                </Label>
                <Select
                  value={formState.salonId}
                  onValueChange={handleSalonChange}
                  disabled={!!editingFinance}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Выберите салон" />
                  </SelectTrigger>
                  <SelectContent>
                    {salons.map((salon) => (
                      <SelectItem key={salon.id} value={salon.id}>
                        {salon.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                  disabled={!!editingFinance}
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="revenue" className="text-right">
                  Выручка
                </Label>
                <Input
                  id="revenue"
                  name="revenue"
                  type="number"
                  value={formState.revenue}
                  onChange={handleInputChange}
                  className="col-span-3"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="expenses" className="text-right">
                  Расходы
                </Label>
                <Input
                  id="expenses"
                  name="expenses"
                  type="number"
                  value={formState.expenses}
                  onChange={handleInputChange}
                  className="col-span-3"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="target" className="text-right">
                  Целевой показатель
                </Label>
                <Input
                  id="target"
                  name="target"
                  type="number"
                  value={formState.target}
                  onChange={handleInputChange}
                  className="col-span-3"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="notes" className="text-right">
                  Примечания
                </Label>
                <Input
                  id="notes"
                  name="notes"
                  value={formState.notes}
                  onChange={handleInputChange}
                  className="col-span-3"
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

export default SalonFinancesPanel; 