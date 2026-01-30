"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import SalonForm from "../../_components/salon-form";
import { Button } from "@/components/ui/button";
import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3 }
  }
};

interface DayHours {
  isOpen: boolean;
  opening: string;
  closing: string;
}

interface WorkingHours {
  [key: string]: DayHours;
}

export default function EditSalonPage() {
  const params = useParams();
  const router = useRouter();
  const salonId = params?.salonId as string;
  
  const [salon, setSalon] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [workingHours, setWorkingHours] = useState<WorkingHours>({
    monday: { isOpen: true, opening: "09:00", closing: "18:00" },
    tuesday: { isOpen: true, opening: "09:00", closing: "18:00" },
    wednesday: { isOpen: true, opening: "09:00", closing: "18:00" },
    thursday: { isOpen: true, opening: "09:00", closing: "18:00" },
    friday: { isOpen: true, opening: "09:00", closing: "18:00" },
    saturday: { isOpen: true, opening: "10:00", closing: "16:00" },
    sunday: { isOpen: false, opening: "10:00", closing: "16:00" }
  });
  
  useEffect(() => {
    const fetchSalon = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`/api/salons/${salonId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить данные салона');
        }
        
        const data = await response.json();
        setSalon(data);
        
        // Initialize working hours from salon data if available
        if (data.openingHours) {
          setWorkingHours(data.openingHours);
        }
      } catch (error) {
        console.error('Ошибка при загрузке данных салона:', error);
        toast.error('Не удалось загрузить данные салона');
      } finally {
        setIsLoading(false);
      }
    };

    if (salonId) {
      fetchSalon();
    }
  }, [salonId]);

  if (isLoading) {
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
        <Link href="/admin/salons">
          <button className="justify-center whitespace-nowrap text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 h-8 rounded-md px-3 has-[>svg]:px-2.5 flex items-center gap-1">
            <IconArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Назад</span>
          </button>
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Редактирование салона</h2>
          <p className="text-muted-foreground">
            Редактирование данных салона: <span className="font-medium">{String(salon.name)}</span>
          </p>
        </div>
      </div>

      <div className="p-4">
        <SalonForm initialData={salon} />
      </div>
    </div>
  );
}

interface WorkingHoursEditorProps {
  salonId: string;
  workingHours: WorkingHours;
  setWorkingHours: React.Dispatch<React.SetStateAction<WorkingHours>>;
}

function WorkingHoursEditor({ salonId, workingHours, setWorkingHours }: WorkingHoursEditorProps) {
  const dayNames: Record<string, string> = {
    monday: "Понедельник",
    tuesday: "Вторник",
    wednesday: "Среда",
    thursday: "Четверг",
    friday: "Пятница",
    saturday: "Суббота",
    sunday: "Воскресенье"
  };

  const [saving, setSaving] = useState(false);

  const handleStatusChange = (day: string, isOpen: boolean) => {
    setWorkingHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        isOpen
      }
    }));
  };

  const handleTimeChange = (day: string, field: 'opening' | 'closing', value: string) => {
    setWorkingHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value
      }
    }));
  };

  const applyToAllWeekdays = (opening: string, closing: string) => {
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const updatedHours = { ...workingHours };
    
    weekdays.forEach(day => {
      updatedHours[day] = {
        isOpen: true,
        opening,
        closing
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const applyToAllDays = (opening: string, closing: string) => {
    const allDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    allDays.forEach(day => {
      updatedHours[day] = {
        isOpen: true,
        opening,
        closing
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const applyToWeekends = (opening: string, closing: string) => {
    const weekend = ['saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    weekend.forEach(day => {
      updatedHours[day] = {
        isOpen: true,
        opening,
        closing
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const setAllClosed = () => {
    const allDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    allDays.forEach(day => {
      updatedHours[day] = {
        ...updatedHours[day],
        isOpen: false
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const saveWorkingHours = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/salons/${salonId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          openingHours: workingHours
        }),
      });

      if (!response.ok) {
        throw new Error('Ошибка при сохранении часов работы');
      }

      toast.success('Часы работы успешно обновлены');
    } catch (error) {
      console.error("Error saving working hours:", error);
      toast.error("Не удалось сохранить часы работы");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <Card>
        <CardHeader>
          <CardTitle>Часы работы салона</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <motion.div 
            variants={itemVariants}
            className="bg-muted/40 p-4 rounded-lg mb-6"
          >
            <h3 className="text-lg font-medium mb-3">Быстрые настройки</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => applyToAllWeekdays("09:00", "18:00")}
                className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                <div className="text-sm font-medium">Стандартное расписание</div>
                <div className="text-xs text-muted-foreground mt-1">Пн-Пт: 9:00 - 18:00</div>
              </motion.button>
              
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => applyToAllDays("09:00", "21:00")}
                className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                <div className="text-sm font-medium">Расширенный график</div>
                <div className="text-xs text-muted-foreground mt-1">Все дни: 9:00 - 21:00</div>
              </motion.button>
              
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={setAllClosed}
                className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                <div className="text-sm font-medium">Все закрыто</div>
                <div className="text-xs text-muted-foreground mt-1">Установить все дни как закрытые</div>
              </motion.button>
            </div>
          </motion.div>

          <div className="bg-card rounded-lg overflow-hidden border">
            <div className="bg-muted py-3 px-4 border-b">
              <div className="hidden sm:grid grid-cols-12 font-medium text-sm text-muted-foreground">
                <div className="col-span-3">День</div>
                <div className="col-span-9">Часы работы</div>
              </div>
              <div className="sm:hidden text-center font-medium text-sm text-muted-foreground">
                График работы
              </div>
            </div>
            
            <div className="divide-y">
              {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                <motion.div 
                  key={day} 
                  variants={itemVariants} 
                  className="grid grid-cols-12 gap-2 items-center py-4 px-4 hover:bg-muted/30 transition-colors"
                >
                  <div className="col-span-12 sm:col-span-3 mb-2 sm:mb-0">
                    <p className="font-medium">{dayNames[day]}</p>
                  </div>
                  <div className="col-span-12 sm:col-span-9 flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full">
                    <div className="flex items-center w-full sm:w-auto">
                      <button
                        onClick={() => handleStatusChange(day, true)}
                        className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-l-md border border-r-0 text-sm ${workingHours[day].isOpen ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-accent hover:text-accent-foreground'}`}
                      >
                        Открыто
                      </button>
                      <button
                        onClick={() => handleStatusChange(day, false)}
                        className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-r-md border text-sm ${!workingHours[day].isOpen ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-accent hover:text-accent-foreground'}`}
                      >
                        Закрыто
                      </button>
                    </div>
                    
                    {workingHours[day].isOpen && (
                      <div className="flex items-center gap-2 w-full">
                        <div className="relative flex-1 min-w-0">
                          <input
                            type="time"
                            value={workingHours[day].opening}
                            onChange={(e) => handleTimeChange(day, 'opening', e.target.value)}
                            className="w-full h-9 px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                          />
                        </div>
                        <span className="px-1 text-muted-foreground">—</span>
                        <div className="relative flex-1 min-w-0">
                          <input
                            type="time"
                            value={workingHours[day].closing}
                            onChange={(e) => handleTimeChange(day, 'closing', e.target.value)}
                            className="w-full h-9 px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={saveWorkingHours}
              disabled={saving}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors bg-primary text-primary-foreground shadow hover:bg-primary/90 h-10 px-4 py-2 disabled:opacity-50 disabled:pointer-events-none"
            >
              {saving ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Сохранение...
                </>
              ) : (
                'Сохранить часы работы'
              )}
            </motion.button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
} 