"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Calendar, 
  Users, 
  Banknote, 
  BarChart3, 
  CreditCard,
  Receipt,
  UserRound,
  TrendingUp
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { DatePickerWithRange } from "@/components/ui/date-range-picker";
import { format as dateFormat } from "date-fns";
import { toast } from "sonner";
import { DateRange } from "react-day-picker";

// Импортируем компоненты для аналитики
import SalonFinancesPanel from "./components/SalonFinancesPanel";
import EmployeeKPIPanel from "./components/EmployeeKPIPanel";

// Import additional libraries for file generation
import { 
  Bar, 
  BarChart, 
  CartesianGrid, 
  XAxis, 
  YAxis, 
  ResponsiveContainer,
  LabelList,
  Cell,
  PieChart,
  Pie,
  Legend,
  Tooltip
} from "recharts";

// Определяем цвета для графиков
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658'];

import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

// ⚡ ОПТИМИЗАЦИЯ: Динамические импорты тяжелых библиотек (загружаются только при использовании)
// jsPDF (~500KB), XLSX (~600KB), pdf-lib (~300KB) - total ~1.4MB saved from initial bundle!

interface FinanceData {
  revenueData: {
    total: number;
    appointments: number;
    averageCheck: number;
    growth: number;
  },
  employeeFinances: {
    id: string;
    name: string;
    appointments: number;
    revenue: number;
    commission: string;
    salary: number;
  }[],
  serviceFinances: {
    id: string;
    name: string;
    count: number;
    revenue: number;
    averagePrice: number;
  }[],
  fromDate: string;
  toDate: string;
}

interface FormFieldConfig {
  field: string;
  maxLength: number;
  type?: 'text' | 'number';
}

// Маппинг полей формы УСН
const formFieldsMapping: Record<string, FormFieldConfig> = {
  // Данные организации (страница 1)
  inn: { field: 'Text1', maxLength: 12 }, // ИНН
  kpp: { field: 'Text2', maxLength: 9 }, // КПП
  pageNumber: { field: 'Text3', maxLength: 3 }, // Номер страницы
  correctionNumber: { field: 'Text4', maxLength: 2 }, // Номер корректировки
  taxPeriodCode: { field: 'Text5.0', maxLength: 4 }, // Налоговый период (код)
  reportingYear: { field: 'Text6', maxLength: 4 }, // Отчетный год
  objectOfTaxation: { field: 'Text10.0', maxLength: 1 }, // Объект налогообложения (1 - доходы, 2 - доходы-расходы)
  locationCode: { field: 'Text8', maxLength: 40 }, // Код места нахождения
  oktmo: { field: 'Text17.0', maxLength: 11, type: 'number' }, // Код ОКТМО
  
  // Подписи и даты
  signerType: { field: 'Text16', maxLength: 3 }, // Тип подписанта (1-налогоплательщик, 2-представитель)
  signDate: { field: 'Text19', maxLength: 10 }, // Дата подписания
  
  // Финансовые показатели (раздел 1.1)
  totalIncome: { field: 'Text22.0', maxLength: 12, type: 'number' }, // Сумма дохода
  taxBase: { field: 'Text22.1', maxLength: 12, type: 'number' }, // Налоговая база
  calculatedTax: { field: 'Text22.2', maxLength: 12, type: 'number' } // Сумма налога
};

// Функция для форматирования числа с учетом максимальной длины
const formatNumberWithLength = (number: number, maxLength: number): string => {
  const numStr = Math.floor(number).toString();
  if (numStr.length > maxLength) {
    return numStr.slice(-maxLength); // Берем последние maxLength цифр
  }
  return numStr.padStart(maxLength, '0');
};

// Функция для разбивки числа по разрядам в отдельные поля
const splitNumberIntoFields = (baseFieldName: string, number: number, form: PDFForm, font: PDFFont) => {
  const numStr = Math.floor(number).toString().padStart(12, '0');
  
  try {
    const field = form.getTextField(baseFieldName);
    if (field) {
      field.setText(numStr);
      field.updateAppearances(font);
    }
  } catch (e) {
    // Field not found or error
  }
};

// Добавим функцию для перевода месяцев на русский язык
const getMonthInRussian = (monthStr: string): string => {
  const months: {[key: string]: string} = {
    'Jan': 'Янв',
    'Feb': 'Фев',
    'Mar': 'Мар',
    'Apr': 'Апр',
    'May': 'Май',
    'Jun': 'Июн',
    'Jul': 'Июл',
    'Aug': 'Авг',
    'Sep': 'Сен',
    'Oct': 'Окт',
    'Nov': 'Ноя',
    'Dec': 'Дек',
    // Добавляем поддержку для русских названий месяцев в родительном падеже
    'янв.': 'Янв',
    'февр.': 'Фев',
    'мар.': 'Мар',
    'апр.': 'Апр',
    'мая': 'Май',
    'июн.': 'Июн',
    'июл.': 'Июл',
    'авг.': 'Авг',
    'сент.': 'Сен',
    'окт.': 'Окт',
    'нояб.': 'Ноя',
    'дек.': 'Дек'
  };
  
  return months[monthStr] || monthStr;
};



export default function FinancesPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0),
  });
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [salonFilter, setSalonFilter] = useState("all");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [financeData, setFinanceData] = useState<FinanceData | null>(null);
  const [employees, setEmployees] = useState<{ id: string, name: string }[]>([]);
  const [services, setServices] = useState<{ id: string, name: string }[]>([]);
  const [salons, setSalons] = useState<{ id: string, name: string }[]>([]);
  const [monthlyRevenueData, setMonthlyRevenueData] = useState<Array<{month: string; revenue: number}>>([]);
  const [isMobile, setIsMobile] = useState(false);
  const [activeAnalyticsTab, setActiveAnalyticsTab] = useState<string>("overview");
  const [selectedSalonId, setSelectedSalonId] = useState<string>("all");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");
  const [selectedPeriod, setSelectedPeriod] = useState<string>(dateFormat(new Date(), "yyyy-MM"));

  // Определение ширины экрана для адаптивных элементов
  useEffect(() => {
    const checkIfMobile = () => {
      setIsMobile(window.innerWidth < 640);
    };
    
    // Первичная проверка
    checkIfMobile();
    
    // Обработчик изменения размера окна
    window.addEventListener('resize', checkIfMobile);
    
    // Очистка при размонтировании
    return () => window.removeEventListener('resize', checkIfMobile);
  }, []);

  // Форматирование числовых значений
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
  };

  // Обработчик для изменения диапазона дат
  const handleDateRangeChange = (range: DateRange | undefined) => {
    if (range) {
      setDateRange(range);
    }
  };

  // Загрузка финансовых данных
  const fetchFinanceData = async () => {
    setLoading(true);
    
    try {
      const from = dateRange.from ? dateFormat(dateRange.from, 'yyyy-MM-dd') : '';
      const to = dateRange.to ? dateFormat(dateRange.to, 'yyyy-MM-dd') : '';
      
      const url = `/api/finances?from=${from}&to=${to}&employeeId=${employeeFilter}&serviceId=${serviceFilter}&salonId=${salonFilter}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error('Ошибка при загрузке финансовых данных');
      }
      
      const data = await response.json();
      setFinanceData(data);
      
      // Загружаем реальные данные о месячных доходах
      try {
        const monthlyRevenueResponse = await fetch(`/api/finances/monthly-revenue?from=${from}&to=${to}&salonId=${salonFilter}`);
        
        if (monthlyRevenueResponse.ok) {
          const monthlyData = await monthlyRevenueResponse.json();
          console.log("Received monthly revenue data:", monthlyData);
          
          // Проверка, что получены реальные данные
          if (monthlyData && Array.isArray(monthlyData) && monthlyData.length > 0) {
            setMonthlyRevenueData(monthlyData);
            console.log("Successfully set real monthly revenue data, length:", monthlyData.length);
          } else {
            console.warn("Empty or invalid monthly revenue data received, falling back to generated data");
            generateFallbackMonthlyData(data.revenueData.total);
          }
        } else {
          // Если API вернул ошибку, генерируем временные данные
          console.warn("API returned error status:", monthlyRevenueResponse.status);
          generateFallbackMonthlyData(data.revenueData.total);
        }
      } catch (monthlyError) {
        console.error("Error fetching monthly revenue data:", monthlyError);
        // Если произошла ошибка при запросе, генерируем временные данные
        generateFallbackMonthlyData(data.revenueData.total);
      }
      
      setLoading(false);
    } catch (error) {
      console.error("Error fetching finance data:", error);
      toast.error('Не удалось загрузить финансовые данные');
      setLoading(false);
    }
  };

  // Функция для генерации временных данных о месячных доходах
  const generateFallbackMonthlyData = (totalRevenue: number) => {
    const currentDate = new Date();
    const monthlyData = [];
    
    for (let i = 5; i >= 0; i--) {
      const month = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      // Используем индекс месяца для получения названия в именительном падеже
      const monthIndex = month.getMonth();
      const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
      const monthName = monthNames[monthIndex];
      
      // Генерируем примерные данные на основе общей выручки
      const revenueValue = totalRevenue * (0.5 + Math.random() * 0.5) / 6;
      
      monthlyData.push({
        month: monthName,
        revenue: Math.round(revenueValue)
      });
    }
    
    setMonthlyRevenueData(monthlyData);
  };

  // Загрузка списков сотрудников и услуг для фильтрации
  const fetchFiltersData = async () => {
    try {
      // Загрузка списка сотрудников
      const employeesRes = await fetch(`/api/employees`);
      if (employeesRes.ok) {
        const employeesData = await employeesRes.json();
        const employeesList = Array.isArray(employeesData) ? employeesData : 
          (employeesData.data && Array.isArray(employeesData.data) ? employeesData.data : []);
        
        setEmployees(employeesList.map((emp: unknown) => {
          const employee = emp as { id: string; name?: string };
          return { 
            id: employee.id, 
            name: employee.name || `Сотрудник ${employee.id}`
          };
        }));
      }
      
      // Загрузка списка услуг
      const servicesRes = await fetch(`/api/services`);
      if (servicesRes.ok) {
        const servicesData = await servicesRes.json();
        console.log("Полученные данные услуг:", servicesData);
        
        const servicesList = Array.isArray(servicesData) ? servicesData : 
          (servicesData.data && Array.isArray(servicesData.data) ? servicesData.data : []);
        
        setServices(servicesList.map((svc: unknown) => {
          const service = svc as { id: string; name: string };
          return { 
            id: service.id, 
            name: service.name 
          };
        }));
      }
      
      // Загрузка списка салонов
      const salonsRes = await fetch(`/api/salons`);
      if (salonsRes.ok) {
        const salonsData = await salonsRes.json();
        const salonsList = Array.isArray(salonsData) ? salonsData : 
          (salonsData.data && Array.isArray(salonsData.data) ? salonsData.data : []);
        
        setSalons(salonsList.map((salon: unknown) => {
          const salonData = salon as { id: string; name: string };
          return { 
            id: salonData.id, 
            name: salonData.name 
          };
        }));
      }
    } catch (error) {
      console.error("Ошибка при загрузке данных для фильтров:", error);
      toast.error("Не удалось загрузить данные для фильтров");
    }
  };

  // Загрузка данных при монтировании компонента
  useEffect(() => {
    fetchFiltersData();
    fetchFinanceData();
  }, []);

  // Обработчик применения фильтров
  const handleApplyFilters = () => {
    fetchFinanceData();
  };

  const handleDownloadReport = async (reportType: string) => {
    if (!financeData) {
      toast.error("Нет данных для выгрузки");
      return;
    }

    const dateRangeString = dateRange.from && dateRange.to 
      ? `${dateFormat(dateRange.from, 'dd.MM.yyyy')}-${dateFormat(dateRange.to!, 'dd.MM.yyyy')}`
      : dateFormat(new Date(), 'dd.MM.yyyy');
      
    // Названия отчетов на русском
    const reportTitles = {
      'income': 'Отчет_по_доходам',
      'employees': 'Отчет_по_сотрудникам',
      'tax': 'Налоговый_отчет'
    };
    
    const fileName = `${reportTitles[reportType as keyof typeof reportTitles]}_${dateRangeString}`;

    try {
      // Для налогового отчета используем PDF
      if (reportType === 'tax') {
        // ⚡ Динамический импорт pdf-lib (только когда нужен)
        const { PDFDocument, StandardFonts } = await import('pdf-lib');
        const fontkit = (await import('@pdf-lib/fontkit')).default;
        const { saveAs } = await import('file-saver');

        // Загружаем данные организации из financial-settings
        const orgResponse = await fetch('/api/financial-settings');
        if (!orgResponse.ok) {
          throw new Error('Не удалось загрузить данные организации');
        }
        const orgData = await orgResponse.json();

        // Загружаем шаблон УСН
        const templateResponse = await fetch('/pdf/Шаблон декларации по УСН.pdf');
        if (!templateResponse.ok) {
          throw new Error('Не удалось загрузить шаблон УСН');
        }
        const templateArrayBuffer = await templateResponse.arrayBuffer();
        
        // Создаем PDF документ из шаблона
        const pdfDoc = await PDFDocument.load(templateArrayBuffer);

        // Регистрируем fontkit
        pdfDoc.registerFontkit(fontkit);

        // Выводим список всех полей формы
        const form = pdfDoc.getForm();
        const fields = form.getFields();

        // Загружаем шрифт для кириллицы
        const fontUrl = '/fonts/times.ttf';
        const fontResponse = await fetch(fontUrl);
        if (!fontResponse.ok) {
          // Если не удалось загрузить шрифт, используем стандартный
          console.warn('Не удалось загрузить шрифт, используем стандартный');
          const { StandardFonts: Fonts } = await import('pdf-lib');
          const standardFont = await pdfDoc.embedFont(Fonts.TimesRoman);
          const form = pdfDoc.getForm();
          
          // Устанавливаем стандартный шрифт для всех текстовых полей
          const { PDFTextField } = await import('pdf-lib');
          const fields = form.getFields();
          fields.forEach(field => {
            if (field instanceof PDFTextField) {
              field.updateAppearances(standardFont);
            }
          });

          // Заполняем только цифровые и латинские символы
          for (const [key, config] of Object.entries(formFieldsMapping)) {
            try {
              const field = form.getTextField(config.field);
              if (field) {
                let value = '';
                switch (key) {
                  case 'totalIncome': {
                    splitNumberIntoFields('Text22.0', financeData.revenueData.total, form, standardFont);
                    break;
                  }
                  case 'taxBase': {
                    splitNumberIntoFields('Text22.1', financeData.revenueData.total, form, standardFont);
                    break;
                  }
                  case 'calculatedTax': {
                    splitNumberIntoFields('Text22.2', financeData.revenueData.total * 0.06, form, standardFont);
                    break;
                  }
                  case 'objectOfTaxation': {
                    value = orgData.taxSystemType === 'usn_income_expenses' ? '2' : '1'; // 1-доходы, 2-доходы-расходы
                    break;
                  }
                  case 'date':
                    value = new Date().getFullYear().toString().slice(-2);
                    break;
                  default:
                    // Пропускаем поля с кириллицей
                    continue;
                }
                
                if (value) {
                  field.setText(value);
                  field.updateAppearances(standardFont);
                }
              }
            } catch (e) {
              // Field not found or error
            }
          }
        } else {
          const fontBytes = await fontResponse.arrayBuffer();
          const customFont = await pdfDoc.embedFont(fontBytes);
          const form = pdfDoc.getForm();

          // Устанавливаем шрифт для всех текстовых полей
          const { PDFTextField } = await import('pdf-lib');
          const fields = form.getFields();
          fields.forEach(field => {
            if (field instanceof PDFTextField) {
              field.updateAppearances(customFont);
            }
          });

          // Заполняем все поля с кастомным шрифтом
          for (const [key, config] of Object.entries(formFieldsMapping)) {
            try {
              const field = form.getTextField(config.field);
              if (field) {
                let value = '';
                switch (key) {
                  // Идентификаторы организации
                  case 'inn':
                    value = (orgData.inn || '').slice(0, config.maxLength);
                    break;
                  case 'kpp':
                    value = (orgData.kpp || '').slice(0, config.maxLength);
                    break;
                  case 'pageNumber':
                    value = '001';
                    break;
                  case 'correctionNumber':
                    value = '0';
                    break;
                  case 'oktmo':
                    value = '45348000'; // Пример кода ОКТМО
                    break;
                  case 'taxPeriodCode':
                    value = '34'; // Код для годового отчета
                    break;
                  case 'reportingYear':
                    value = new Date().getFullYear().toString();
                    break;
                  case 'objectOfTaxation':
                    // Set object of taxation based on tax system type
                    value = orgData.taxSystemType === 'usn_income_expenses' ? '2' : '1'; // 1-доходы, 2-доходы-расходы
                    break;
                  case 'locationCode':
                    value = orgData.locationCode || '1';
                    break;
                  case 'signerType':
                    value = '1'; // 1 - налогоплательщик
                    break;
                  case 'signDate':
                    value = dateFormat(new Date(), 'dd.MM.yyyy');
                    break;
                  case 'totalIncome':
                    // Сумма дохода
                    splitNumberIntoFields('Text22.0', financeData.revenueData.total, form, customFont);
                    break;
                  case 'taxBase':
                    // Налоговая база
                    splitNumberIntoFields('Text22.1', financeData.revenueData.total, form, customFont);
                    break;
                  case 'calculatedTax':
                    // Сумма налога
                    splitNumberIntoFields('Text22.2', Math.floor(financeData.revenueData.total * 0.06), form, customFont);
                    break;
                  default:
                    // Для остальных полей пытаемся получить значение из orgData
                    if (orgData[key]) {
                      value = orgData[key].toString().slice(0, config.maxLength);
                    }
                }
                
                if (value) {
                  field.setText(value);
                  field.updateAppearances(customFont);
                }
              }
            } catch (e) {
              // Field not found or error
            }
          }
        }

        // Сохраняем заполненный PDF
        const pdfBytes = await pdfDoc.save();
        
        // Создаем blob и скачиваем файл
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        saveAs(blob, `${fileName}.pdf`);
        
        toast.success(`Налоговый отчет успешно скачан в формате PDF`);
      } else {
        // ⚡ Динамический импорт file-saver (только когда нужен)
        const { saveAs } = await import('file-saver');
        
        // Для отчетов по доходам и сотрудникам используем Excel
        const apiEndpoint = `/api/reports/excel/${reportType}?from=${dateFormat(dateRange.from!, 'yyyy-MM-dd')}&to=${dateFormat(dateRange.to!, 'yyyy-MM-dd')}&salonId=${salonFilter}`;
        
        const response = await fetch(apiEndpoint);
        if (!response.ok) {
          throw new Error(`Ошибка при создании отчета: ${response.status}`);
        }
        const blob = await response.blob();
        saveAs(blob, `${fileName}.xlsx`);
        toast.success(`Отчет в формате Excel успешно скачан`);
      }
    } catch (error) {
      console.error('Ошибка при создании отчета:', error);
      toast.error('Не удалось создать отчет');
    }
  };

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  const tableRowVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: (i: number) => ({ 
      opacity: 1, 
      x: 0,
      transition: { 
        delay: i * 0.05,
        duration: 0.3
      }
    })
  };

  const cardHoverVariants = {
    hover: { 
      y: -5,
      boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
      transition: { duration: 0.3 }
    }
  };

  // Filtered employees based on search query
  const filteredEmployees = financeData?.employeeFinances.filter(employee => 
    employee.name.toLowerCase().includes(employeeSearch.toLowerCase())
  ) || [];

  // Конфигурация для графика месячных доходов
  const monthlyRevenueChartConfig = {
    revenue: {
      label: "Доход",
      color: "#3b82f6", // Bright blue color
    },
  } satisfies ChartConfig;

  // Обработчики для аналитических компонентов
  const handleSalonChange = (salonId: string) => {
    setSelectedSalonId(salonId);
  };

  const handleEmployeeChange = (employeeId: string) => {
    setSelectedEmployeeId(employeeId);
  };

  const handlePeriodChange = (period: string) => {
    setSelectedPeriod(period);
  };

  if (loading) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center justify-center h-40"
      >
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
      >
        <div>
          <h2 className="text-3xl md:text-3xl font-bold tracking-tight">Финансовая отчетность</h2>
          <p className="text-muted-foreground">
            Управление финансами, отчеты и аналитика
          </p>
        </div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="flex flex-col sm:flex-row gap-4 items-end"
      >
        <div className="w-full sm:w-auto">
          <DatePickerWithRange date={dateRange} setDate={handleDateRangeChange} />
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full">
          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
            <Select value={salonFilter} onValueChange={setSalonFilter}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Салон" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все салоны</SelectItem>
                {salons.map((salon) => (
                  <SelectItem key={`salon-select-${salon.id}`} value={salon.id}>
                    {salon.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={serviceFilter} onValueChange={setServiceFilter}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Услуга" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все услуги</SelectItem>
                {services.map((service) => (
                  <SelectItem key={`service-select-${service.id}`} value={service.id}>
                    {service.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <Button className="w-full sm:w-auto" onClick={handleApplyFilters}>Применить</Button>
          </motion.div>
        </div>
      </motion.div>

      {financeData && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <div className="border rounded-lg overflow-hidden">
              <TabsList className="flex w-full bg-muted">
                <TabsTrigger 
                  value="overview" 
                  className="flex-1 px-2 sm:px-3 py-2 text-xs sm:text-sm"
                >
                  Обзор
                </TabsTrigger>
                <TabsTrigger 
                  value="employees" 
                  className="flex-1 px-2 sm:px-3 py-2 text-xs sm:text-sm"
                >
                  Сотрудники
                </TabsTrigger>
                <TabsTrigger 
                  value="services" 
                  className="flex-1 px-2 sm:px-3 py-2 text-xs sm:text-sm"
                >
                  Услуги
                </TabsTrigger>
                <TabsTrigger 
                  value="payments" 
                  className="flex-1 px-2 sm:px-3 py-2 text-xs sm:text-sm"
                >
                  Платежи
                </TabsTrigger>
                <TabsTrigger 
                  value="analytics" 
                  className="flex-1 px-2 sm:px-3 py-2 text-xs sm:text-sm"
                >
                  Аналитика
                </TabsTrigger>
                <TabsTrigger 
                  value="reports" 
                  className="flex-1 px-2 sm:px-3 py-2 text-xs sm:text-sm"
                >
                  Отчеты
                </TabsTrigger>
          </TabsList>
            </div>

            <AnimatePresence>
              <TabsContent key="overview" value="overview" className="space-y-4">
                <motion.div 
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                  className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
                >
                  <motion.div variants={itemVariants} whileHover={cardHoverVariants.hover}>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base font-medium">
                    Общая выручка
                  </CardTitle>
                        <motion.div 
                          whileHover={{ scale: 1.2, rotate: 10 }} 
                          animate={{ 
                            y: [0, -3, 0],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 2 }
                          }}
                        >
                  <Banknote className="h-4 w-4 text-muted-foreground" />
                        </motion.div>
                </CardHeader>
                <CardContent>
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.2, duration: 0.3 }}
                          className="text-3xl font-bold"
                        >
                          {formatCurrency(financeData.revenueData.total)}
                        </motion.div>
                  <p className="text-xs text-muted-foreground">
                    {dateRange.from && dateRange.to ? 
                      `${dateRange.from.toLocaleDateString()} - ${dateRange.to.toLocaleDateString()}` : 
                      "За выбранный период"}
                  </p>
                </CardContent>
              </Card>
                  </motion.div>
                  
                  <motion.div variants={itemVariants} whileHover={cardHoverVariants.hover}>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base font-medium">
                    Количество записей
                  </CardTitle>
                        <motion.div 
                          whileHover={{ scale: 1.2, rotate: -10 }}
                          animate={{ 
                            rotate: [0, 5, 0, -5, 0],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 3 }
                          }}
                        >
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                        </motion.div>
                </CardHeader>
                <CardContent>
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.3, duration: 0.3 }}
                          className="text-3xl font-bold"
                        >
                          {financeData.revenueData.appointments}
                        </motion.div>
                  <p className="text-xs text-muted-foreground">
                    Успешно завершенных
                  </p>
                </CardContent>
              </Card>
                  </motion.div>
                  
                  <motion.div variants={itemVariants} whileHover={cardHoverVariants.hover}>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base font-medium">
                    Средний чек
                  </CardTitle>
                        <motion.div 
                          whileHover={{ scale: 1.2, rotate: 10 }}
                          animate={{ 
                            scale: [1, 1.1, 1],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 2.5 }
                          }}
                        >
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                        </motion.div>
                </CardHeader>
                <CardContent>
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.4, duration: 0.3 }}
                          className="text-3xl font-bold"
                        >
                          {formatCurrency(financeData.revenueData.averageCheck)}
                        </motion.div>
                  <p className="text-xs text-muted-foreground">
                    На одну запись
                  </p>
                </CardContent>
              </Card>
                  </motion.div>
                  
                  <motion.div variants={itemVariants} whileHover={cardHoverVariants.hover}>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base font-medium">
                    Рост выручки
                  </CardTitle>
                        <motion.div 
                          whileHover={{ scale: 1.2, rotate: 10 }} 
                          animate={{ 
                            y: [0, -5, 0],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 1.5 }
                          }}
                        >
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                        </motion.div>
                </CardHeader>
                <CardContent>
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.5, duration: 0.3 }}
                          className={`text-3xl font-bold ${financeData.revenueData.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}
                        >
                    {formatPercent(financeData.revenueData.growth)}
                        </motion.div>
                  <p className="text-xs text-muted-foreground">
                    По сравнению с прошлым периодом
                  </p>
                </CardContent>
              </Card>
                  </motion.div>
                </motion.div>

                <motion.div 
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                  className="grid grid-cols-1 gap-4 lg:grid-cols-7"
                >
                  <motion.div variants={itemVariants} className="lg:col-span-7">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-xl">Доходы по месяцам</CardTitle>
                        <CardDescription className="flex items-center text-base">
                          Динамика доходов за последние 6 месяцев
                          <motion.div 
                            className="ml-2"
                            animate={{ 
                              rotate: [0, 0, 10, -10, 0],
                              transition: { repeat: Infinity, repeatType: "reverse", duration: 4, ease: "easeInOut" }
                            }}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chart-column text-muted-foreground" aria-hidden="true">
                              <path d="M3 3v16a2 2 0 0 0 2 2h16"></path>
                              <path d="M18 17V9"></path>
                              <path d="M13 17V5"></path>
                              <path d="M8 17v-3"></path>
                            </svg>
                          </motion.div>
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {monthlyRevenueData.length > 0 ? (
                          <ChartContainer config={monthlyRevenueChartConfig} className="h-[300px] max-w-full overflow-hidden">
                            <ResponsiveContainer width="99%" height="100%" minWidth={280}>
                              <BarChart
                                data={monthlyRevenueData}
                                margin={{
                                  top: 20,
                                  right: isMobile ? 35 : 25,
                                  left: isMobile ? 5 : 10,
                                  bottom: 20,
                                }}
                                style={{ 
                                  maxWidth: '100%', 
                                  overflow: 'hidden' 
                                }}
                              >
                                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                                <XAxis 
                                  dataKey="month" 
                                  tickLine={false} 
                                  axisLine={false}
                                  tickMargin={10}
                                  height={30}
                                  tick={{fontSize: isMobile ? 10 : 12}}
                                  interval={0}
                                />
                                <YAxis 
                                  tickFormatter={(value) => {
                                    // Для значений меньше 1000 показываем без суффикса
                                    if (value < 1000) {
                                      return value.toString();
                                    }
                                    // Для больших значений используем суффикс k
                                    return `${(value / 1000).toFixed(1)}k`;
                                  }}
                                  tickLine={false}
                                  axisLine={false}
                                  tickMargin={isMobile ? 3 : 10}
                                  width={isMobile ? 20 : 30}
                                  tick={{fontSize: isMobile ? 9 : 12}}
                                />
                                <ChartTooltip
                                  cursor={false}
                                  content={<ChartTooltipContent />}
                                />
                                <Bar 
                                  dataKey="revenue" 
                                  fill="#3b82f6" // Bright blue color
                                  radius={[4, 4, 0, 0]}
                                  barSize={isMobile ? 15 : 30}
                                >
                                  <LabelList 
                                    dataKey="revenue" 
                                    position="top" 
                                    offset={isMobile ? 5 : 10}
                                    formatter={(value: number) => formatCurrency(value).replace('₽', '').trim()}
                                    className="fill-muted-foreground text-xs"
                                    style={{fontSize: isMobile ? 9 : 12}}
                                  />
                                  {monthlyRevenueData.map((entry, index) => (
                                    <Cell 
                                      key={`cell-${index}`}
                                      fill="url(#colorGradient)"
                                      cursor="pointer"
                                    />
                                  ))}
                                </Bar>
                                <defs>
                                  <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={1} />
                                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.8} />
                                  </linearGradient>
                                </defs>
                              </BarChart>
                            </ResponsiveContainer>
                          </ChartContainer>
                        ) : (
                          <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2, duration: 0.5 }}
                            className="h-[300px] flex items-center justify-center border-2 border-dashed rounded-md"
                          >
                            <p className="text-muted-foreground">График доходов по месяцам</p>
                          </motion.div>
                        )}
                      </CardContent>
                      <CardFooter className="flex-col items-start gap-2 text-sm">
                        <div className="flex gap-2 font-medium leading-none">
                          {financeData?.revenueData?.growth >= 0 ? 
                            <>Рост на {Math.abs(financeData?.revenueData?.growth).toFixed(1)}% в текущем периоде <TrendingUp className="h-4 w-4 text-green-500" /></> : 
                            <>Снижение на {Math.abs(financeData?.revenueData?.growth).toFixed(1)}% в текущем периоде <TrendingUp className="h-4 w-4 rotate-180 text-red-500" /></>
                          }
                        </div>
                        <div className="leading-none text-muted-foreground">
                          Показана динамика выручки за последние полгода
                        </div>
                      </CardFooter>
                    </Card>
                  </motion.div>
                </motion.div>
          </TabsContent>

              <TabsContent key="employees" value="employees" className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Выручка на сотрудника</CardTitle>
                <CardDescription className="flex items-center text-base">
                  Доходы, комиссии и выплаты сотрудникам за выбранный период
                  <motion.div 
                    className="ml-2"
                    animate={{ 
                      y: [0, -2, 0],
                      transition: { repeat: Infinity, repeatType: "reverse", duration: 1.5 }
                    }}
                  >
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </motion.div>
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Поле поиска сотрудников */}
                <div className="mb-4">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
                        <circle cx="11" cy="11" r="8"></circle>
                        <path d="m21 21-4.3-4.3"></path>
                      </svg>
                    </div>
                    <input
                      type="search"
                      placeholder="Поиск сотрудников..."
                      value={employeeSearch}
                      onChange={(e) => setEmployeeSearch(e.target.value)}
                      className="w-full rounded-md border border-input px-10 h-9 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                    {employeeSearch && (
                      <button 
                        className="absolute inset-y-0 right-3 flex items-center" 
                        onClick={() => setEmployeeSearch("")}
                        aria-label="Очистить поиск"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground hover:text-foreground">
                          <path d="M18 6 6 18"></path>
                          <path d="m6 6 12 12"></path>
                        </svg>
                      </button>
                    )}
                  </div>
                </div>

                {/* Мобильная версия - отображение как карточки */}
                <div className="block md:hidden space-y-4">
                  {filteredEmployees.length > 0 ? (
                    filteredEmployees.map((employee, index) => (
                      <motion.div
                        key={`employee-card-${employee.id}`}
                        custom={index}
                        variants={tableRowVariants}
                        initial="hidden"
                        animate="visible"
                        className="rounded-lg border border-border/60 bg-gradient-to-r from-card to-card/95 p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/20"
                        whileHover={{ scale: 1.01, y: -2 }}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                              <UserRound className="h-5 w-5" />
                            </div>
                            <div className="font-medium text-lg">{employee.name}</div>
                          </div>
                          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                            <Button 
                              variant="outline"
                              size="sm"
                              className="font-medium border-primary/30 hover:bg-primary/5 hover:text-primary"
                              onClick={() => router.push(`/admin/finances/employees/${employee.id}`)}
                            >
                              Подробнее
                            </Button>
                          </motion.div>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                          <div className="flex flex-col gap-0.5 rounded-md border border-border/60 bg-muted/30 p-2">
                            <div className="text-xs text-muted-foreground">Записей</div>
                            <div className="font-semibold text-base">{employee.appointments}</div>
                          </div>
                          <div className="flex flex-col gap-0.5 rounded-md border border-border/60 bg-muted/30 p-2">
                            <div className="text-xs text-muted-foreground">Выручка</div>
                            <div className="font-semibold text-base">{formatCurrency(employee.revenue)}</div>
                          </div>
                          <div className="flex flex-col gap-0.5 rounded-md border border-border/60 bg-muted/30 p-2">
                            <div className="text-xs text-muted-foreground">Комиссия</div>
                            <div className="font-semibold text-base">{employee.commission}</div>
                          </div>
                          <div className="flex flex-col gap-0.5 rounded-md border border-border/60 p-2">
                            <div className="text-xs text-muted-foreground">К выплате</div>
                            <div className="font-semibold text-base text-green-600 dark:text-green-500">{formatCurrency(employee.salary)}</div>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      Сотрудники не найдены
                    </div>
                  )}
                </div>
                
                {/* Десктопная версия - таблица */}
                <div className="hidden md:block relative w-full overflow-auto rounded-lg border">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="bg-muted/60">
                      <tr className="border-b transition-colors">
                        <th className="h-11 px-6 text-left align-middle font-medium text-muted-foreground">Сотрудник</th>
                        <th className="h-11 px-4 text-center align-middle font-medium text-muted-foreground">Записей</th>
                        <th className="h-11 px-4 text-right align-middle font-medium text-muted-foreground">Выручка</th>
                        <th className="h-11 px-4 text-center align-middle font-medium text-muted-foreground">Комиссия</th>
                        <th className="h-11 px-4 text-right align-middle font-medium text-muted-foreground">К выплате</th>
                        <th className="h-11 px-4 text-center align-middle font-medium text-muted-foreground"></th>
                      </tr>
                    </thead>
                    <tbody className="[&_tr:last-child]:border-0 divide-y divide-border/60">
                      {filteredEmployees.length > 0 ? (
                        filteredEmployees.map((employee, index) => (
                          <motion.tr 
                            key={`employee-row-${employee.id}`}
                            custom={index}
                            variants={tableRowVariants}
                            initial="hidden"
                            animate="visible"
                            className="transition-colors hover:bg-muted/30 hover:shadow-sm"
                            whileHover={{ backgroundColor: "rgba(0,0,0,0.02)" }}
                          >
                            <td className="p-4 pl-6 align-middle">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                                  <UserRound className="h-4 w-4" />
                                </div>
                                <span className="font-medium">{employee.name}</span>
                              </div>
                            </td>
                            <td className="p-4 align-middle text-center">{employee.appointments}</td>
                            <td className="p-4 align-middle text-right font-medium">{formatCurrency(employee.revenue)}</td>
                            <td className="p-4 align-middle text-center">
                              <span className="inline-flex items-center justify-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                                {employee.commission}
                              </span>
                            </td>
                            <td className="p-4 align-middle text-right font-semibold text-green-600 dark:text-green-500">{formatCurrency(employee.salary)}</td>
                            <td className="p-4 align-middle text-center">
                              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                <Button 
                                  variant="outline"
                                  size="sm"
                                  className="font-medium border-primary/30 hover:bg-primary/5 hover:text-primary"
                                  onClick={() => router.push(`/admin/finances/employees/${employee.id}`)}
                                >
                                  Подробнее
                                </Button>
                              </motion.div>
                            </td>
                          </motion.tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="text-center py-8 text-muted-foreground">
                            Сотрудники не найдены
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
                </motion.div>
          </TabsContent>

              <TabsContent key="services" value="services" className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Доходы по услугам</CardTitle>
                <CardDescription className="flex items-center text-base">
                  Распределение доходов по видам услуг за выбранный период
                  <motion.div 
                    className="ml-2"
                    animate={{ 
                      rotate: [0, 360],
                      transition: { repeat: Infinity, duration: 8, ease: "linear" }
                    }}
                  >
                    <Receipt className="h-4 w-4 text-muted-foreground" />
                  </motion.div>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="[&_tr]:border-b">
                      <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Услуга</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Кол-во</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Выручка</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Средняя цена</th>
                      </tr>
                    </thead>
                    <tbody className="[&_tr:last-child]:border-0">
                            {financeData.serviceFinances.map((service, index) => (
                              <motion.tr 
                                key={`service-row-${service.id}`}
                                custom={index}
                                variants={tableRowVariants}
                                initial="hidden"
                                animate="visible"
                          className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                                whileHover={{ backgroundColor: "rgba(0,0,0,0.05)" }}
                        >
                          <td className="p-4 align-middle">{service.name}</td>
                          <td className="p-4 align-middle">{service.count}</td>
                          <td className="p-4 align-middle">{formatCurrency(service.revenue)}</td>
                          <td className="p-4 align-middle">{formatCurrency(service.averagePrice)}</td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
                </motion.div>
          </TabsContent>

              <TabsContent key="payments" value="payments" className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">История платежей</CardTitle>
                <CardDescription className="flex items-center text-base">
                  Все платежные транзакции за выбранный период
                  <motion.div 
                    className="ml-2"
                    animate={{ 
                      scale: [1, 1.2, 1],
                      transition: { repeat: Infinity, repeatType: "reverse", duration: 2 }
                    }}
                  >
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                  </motion.div>
                </CardDescription>
              </CardHeader>
              <CardContent>
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2, duration: 0.5 }}
                        className="h-[300px] flex items-center justify-center border-2 border-dashed rounded-md"
                      >
                  <p className="text-muted-foreground">Таблица истории платежей</p>
                      </motion.div>
              </CardContent>
            </Card>
                </motion.div>
          </TabsContent>

              <TabsContent key="analytics" value="analytics" className="space-y-4">
                <Tabs value={activeAnalyticsTab} onValueChange={setActiveAnalyticsTab} className="w-full">
                  <TabsList className="w-full">
                    <TabsTrigger value="overview" className="flex-1">Обзор</TabsTrigger>
                    <TabsTrigger value="salons" className="flex-1">Салоны</TabsTrigger>
                    <TabsTrigger value="employee-kpi" className="flex-1">KPI сотрудников</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="overview" className="mt-4">
                    <Card>
                      <CardHeader>
                        <CardTitle>Общая аналитика</CardTitle>
                        <CardDescription>
                          Сводная информация по финансовым показателям
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-base">Выручка по месяцам</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart
                                    data={monthlyRevenueData}
                                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                                  >
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="month" />
                                    <YAxis />
                                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                                    <Legend />
                                    <Bar dataKey="revenue" name="Выручка" fill="#8884d8" />
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            </CardContent>
                          </Card>
                          
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-base">Распределение выручки</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                  <PieChart>
                                                                          <Pie
                                       data={financeData?.employeeFinances || []}
                                       dataKey="revenue"
                                       nameKey="name"
                                       cx="50%"
                                       cy="50%"
                                       outerRadius={80}
                                       fill="#8884d8"
                                       label={({ name, percent }: { name: string; percent: number }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                     >
                                       {(financeData?.employeeFinances || []).map((entry, index) => (
                                         <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                       ))}
                                     </Pie>
                                     <Tooltip formatter={(value: number) => formatCurrency(value)} />
                                     <Legend />
                                  </PieChart>
                                </ResponsiveContainer>
                              </div>
                            </CardContent>
                          </Card>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                  
                  <TabsContent value="salons" className="mt-4">
                    <SalonFinancesPanel 
                      salons={salons} 
                      selectedSalonId={selectedSalonId}
                      selectedPeriod={selectedPeriod}
                      onSalonChange={handleSalonChange}
                      onPeriodChange={handlePeriodChange}
                    />
                  </TabsContent>
                  
                  <TabsContent value="employee-kpi" className="mt-4">
                    <EmployeeKPIPanel 
                      employees={employees}
                      salons={salons}
                      selectedEmployeeId={selectedEmployeeId}
                      selectedSalonId={selectedSalonId}
                      selectedPeriod={selectedPeriod}
                      onEmployeeChange={handleEmployeeChange}
                      onSalonChange={handleSalonChange}
                      onPeriodChange={handlePeriodChange}
                    />
                  </TabsContent>
                </Tabs>
              </TabsContent>

              <TabsContent key="reports" value="reports" className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Финансовые отчеты</CardTitle>
                <CardDescription className="flex items-center text-base">
                  Создание и экспорт финансовых отчетов в соответствии с ГОСТ
                  <motion.div 
                    className="ml-2"
                    animate={{ 
                      x: [0, 3, 0, -3, 0],
                      transition: { repeat: Infinity, repeatType: "reverse", duration: 2.5 }
                    }}
                  >
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </motion.div>
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div data-slot="card" className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm cursor-pointer hover:bg-accent transition-colors" onClick={() => {
                    const reportType = 'income';
                    handleDownloadReport(reportType);
                  }}>
                    <div data-slot="card-header" className="@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6">
                      <div data-slot="card-title" className="font-semibold text-xl flex items-center gap-2">
                        <motion.div
                          animate={{ 
                            y: [0, -2, 0],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 1.5 }
                          }}
                        >
                          <Banknote className="h-5 w-5 text-blue-500" />
                        </motion.div>
                        Отчет по доходам (Excel)
                      </div>
                    </div>
                    <div data-slot="card-content" className="px-6">
                      <p className="text-base text-muted-foreground">Подробный отчет о доходах за выбранный период в формате Excel.</p>
                    </div>
                  </div>

                  <div data-slot="card" className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm cursor-pointer hover:bg-accent transition-colors" onClick={() => {
                    const reportType = 'employees';
                    handleDownloadReport(reportType);
                  }}>
                    <div data-slot="card-header" className="@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6">
                      <div data-slot="card-title" className="font-semibold text-xl flex items-center gap-2">
                        <motion.div
                          animate={{ 
                            rotate: [0, 10, 0, -10, 0],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 3 }
                          }}
                        >
                          <Users className="h-5 w-5 text-green-500" />
                        </motion.div>
                        Отчет по сотрудникам (Excel)
                      </div>
                    </div>
                    <div data-slot="card-content" className="px-6">
                      <p className="text-base text-muted-foreground">Финансовые показатели каждого сотрудника в формате Excel.</p>
                    </div>
                  </div>

                  <div data-slot="card" className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm cursor-pointer hover:bg-accent transition-colors md:col-span-2" onClick={() => {
                    const reportType = 'tax';
                    handleDownloadReport(reportType);
                  }}>
                    <div data-slot="card-header" className="@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6">
                      <div data-slot="card-title" className="font-semibold text-xl flex items-center gap-2">
                        <motion.div
                          animate={{ 
                            scale: [1, 1.2, 1],
                            transition: { repeat: Infinity, repeatType: "reverse", duration: 2 }
                          }}
                        >
                          <Receipt className="h-5 w-5 text-purple-500" />
                        </motion.div>
                        Налоговый отчет (PDF)
                      </div>
                    </div>
                    <div data-slot="card-content" className="px-6">
                      <p className="text-base text-muted-foreground">Отчет с налоговыми показателями и расчетами для подачи в ФНС. Включает расчет УСН 6% и налогооблагаемую базу.</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
                </motion.div>
          </TabsContent>
            </AnimatePresence>
        </Tabs>
        </motion.div>
      )}
    </div>
  );
} 