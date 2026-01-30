"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import Image from "next/image";
import { 
  IconArrowLeft, 
  IconEdit, 
  IconMail, 
  IconMapPin, 
  IconPhone, 
  IconUsers, 
  IconScissors,
  IconCalendarEvent
} from "@tabler/icons-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string | null;
  image: string | null;
  description: string | null;
  employeeCount?: number;
  serviceCount?: number;
  features?: string[];
}

export default function SalonDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSalon = async () => {
      try {
        setLoading(true);
        const salonId = params?.salonId as string;
        
        // Сначала пробуем получить данные из API админки
        let response = await fetch(`/api/salons/${salonId}`);
        
        // Если API админки недоступен, используем публичный API
        if (!response.ok) {
          console.log('Falling back to public API');
          response = await fetch(`/api/salons/public/${salonId}`);
          
          if (!response.ok) {
            throw new Error('Не удалось загрузить данные салона');
          }
        }
        
        const data = await response.json();
        console.log('Salon data:', data);
        setSalon(data);
      } catch (error) {
        console.error('Error fetching salon details:', error);
        toast.error('Не удалось загрузить данные салона');
      } finally {
        setLoading(false);
      }
    };

    if (params?.salonId) {
      fetchSalon();
    }
  }, [params?.salonId]);

  const handleBack = () => {
    router.push('/admin/salons');
  };

  const handleEdit = () => {
    router.push(`/admin/salons/${params?.salonId}/edit`);
  };

  const handleEmployees = () => {
    router.push(`/admin/salons/${params?.salonId}/employees`);
  };

  const handleServices = () => {
    router.push(`/admin/salons/${params?.salonId}/services`);
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4 md:p-6">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={handleBack} className="mr-2">
            <IconArrowLeft className="mr-2" size={18} />
            Назад
          </Button>
          <Skeleton className="h-8 w-40" />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <Card>
              <CardHeader className="p-6">
                <Skeleton className="h-8 w-full max-w-md mb-2" />
                <Skeleton className="h-4 w-full max-w-sm" />
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Skeleton className="h-40 w-full rounded-lg mb-4" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                  <div>
                    <Skeleton className="h-5 w-40 mb-3" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          
          <div>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Действия</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (!salon) {
    return (
      <div className="container mx-auto p-4 md:p-6">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={handleBack} className="mr-2">
            <IconArrowLeft className="mr-2" size={18} />
            Назад
          </Button>
          <h1 className="text-2xl font-bold">Салон не найден</h1>
        </div>
        
        <Card>
          <CardContent className="p-6">
            <p className="text-muted-foreground">
              Салон с указанным идентификатором не найден. Возможно, он был удален или у вас нет доступа к нему.
            </p>
            <Button onClick={handleBack} className="mt-4">
              Вернуться к списку салонов
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="flex items-center">
          <Button variant="ghost" onClick={handleBack} className="mr-2">
            <IconArrowLeft className="mr-2" size={18} />
            Назад
          </Button>
          <h1 className="text-2xl font-bold">{salon.name}</h1>
        </div>
        
        <Button onClick={handleEdit}>
          <IconEdit className="mr-2" size={18} />
          Редактировать
        </Button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Информация о салоне</CardTitle>
              <CardDescription>Основные данные и контактная информация</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-4">
                    <Image
                      src={salon.image || '/images/salon-placeholder.jpg'}
                      alt={salon.name}
                      fill
                      className="object-cover"
                      onError={(e) => {
                        e.currentTarget.src = '/images/salon-placeholder.jpg';
                      }}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center">
                      <IconMapPin size={18} className="text-muted-foreground mr-2" />
                      <span>{salon.address}</span>
                    </div>
                    
                    <div className="flex items-center">
                      <IconPhone size={18} className="text-muted-foreground mr-2" />
                      <span>{salon.phone}</span>
                    </div>
                    
                    {salon.email && (
                      <div className="flex items-center">
                        <IconMail size={18} className="text-muted-foreground mr-2" />
                        <span>{salon.email}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium mb-2">Описание</h3>
                  <p className="text-muted-foreground">
                    {salon.description || "Описание салона отсутствует"}
                  </p>
                  
                  {salon.features && salon.features.length > 0 && (
                    <div className="mt-4">
                      <h3 className="text-lg font-medium mb-2">Особенности</h3>
                      <div className="flex flex-wrap gap-2">
                        {salon.features.map((feature, index) => (
                          <Badge key={index} variant="secondary">
                            {feature}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <Separator className="my-6" />
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4 flex items-center">
                    <div className="bg-primary/10 p-2 rounded-full mr-4">
                      <IconUsers size={24} className="text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Сотрудники</p>
                      <p className="text-2xl font-bold">{salon.employeeCount || 0}</p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4 flex items-center">
                    <div className="bg-primary/10 p-2 rounded-full mr-4">
                      <IconScissors size={24} className="text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Услуги</p>
                      <p className="text-2xl font-bold">{salon.serviceCount || 0}</p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4 flex items-center">
                    <div className="bg-primary/10 p-2 rounded-full mr-4">
                      <IconCalendarEvent size={24} className="text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Записи</p>
                      <p className="text-2xl font-bold">-</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        </div>
        
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Действия</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button className="w-full" onClick={handleEdit}>
                <IconEdit className="mr-2" size={18} />
                Редактировать салон
              </Button>
              
              <Button className="w-full" variant="outline" onClick={handleEmployees}>
                <IconUsers className="mr-2" size={18} />
                Управление сотрудниками
              </Button>
              
              <Button className="w-full" variant="outline" onClick={handleServices}>
                <IconScissors className="mr-2" size={18} />
                Управление услугами
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
} 