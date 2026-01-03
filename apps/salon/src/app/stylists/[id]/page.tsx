"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useEffect, useState } from "react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarIcon, StarIcon, MapPinIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { IconDisplay } from "@/components/admin/icon-selector";
import { useParams } from "next/navigation";

interface Stylist {
  id: string;
  name: string;
  position: string;
  experience: number;
  rating: number | string;
  reviewCount: number;
  specializations: string[];
  image: string | null;
  available: boolean;
  bio?: string;
  salon?: {
    id: string;
    name: string;
    address: string;
  } | null;
  categoryIds?: string[];
  categoryIconNames?: string[];
}

export default function StylistPage() {
  const params = useParams();
  const [stylist, setStylist] = useState<Stylist | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStylist = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/employees/${params?.id}/public`);
        
        if (!response.ok) {
          throw new Error(`Ошибка загрузки: ${response.status}`);
        }
        
        const data = await response.json();
        setStylist(data);
      } catch (error) {
        console.error("Ошибка при загрузке данных о мастере:", error);
        setError("Не удалось загрузить данные о мастере");
      } finally {
        setLoading(false);
      }
    };

    if (params?.id) {
      fetchStylist();
    }
  }, [params?.id]);

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <main className="flex-1 container px-4 md:px-6 py-8">
          <div className="animate-pulse space-y-8 max-w-4xl mx-auto">
            <div className="h-8 w-2/3 bg-gray-200 dark:bg-gray-800 rounded"></div>
            <div className="aspect-[3/2] w-full bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
            <div className="space-y-4">
              <div className="h-4 w-full bg-gray-200 dark:bg-gray-800 rounded"></div>
              <div className="h-4 w-5/6 bg-gray-200 dark:bg-gray-800 rounded"></div>
              <div className="h-4 w-4/6 bg-gray-200 dark:bg-gray-800 rounded"></div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error || !stylist) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <main className="flex-1 container px-4 md:px-6 py-8">
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold mb-4">Ошибка</h2>
            <p className="text-lg text-gray-500 dark:text-gray-400 mb-8">
              {error || "Мастер не найден"}
            </p>
            <Button asChild>
              <Link href="/stylists">Вернуться к списку мастеров</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      
      <main className="flex-1">
        <div className="container px-4 md:px-6 py-8 md:py-12">
          <div className="max-w-4xl mx-auto">
            {/* Основная информация */}
            <div className="grid md:grid-cols-[2fr,3fr] gap-8 mb-12">
              <div className="relative aspect-[3/4] rounded-lg overflow-hidden max-w-md mx-auto md:mx-0 w-full lg:max-h-[500px]">
                <Image
                  src={stylist.image || "/bg/Background.gif"}
                  alt={stylist.name}
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              
              <div className="space-y-6">
                <div>
                  <h1 className="text-3xl font-bold mb-2">{stylist.name}</h1>
                  <p className="text-xl text-muted-foreground">{stylist.position}</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-primary/10 px-3 py-1 rounded-full">
                    <StarIcon className="h-5 w-5 text-secondary fill-secondary mr-1" />
                    <span className="font-medium">{stylist.rating}</span>
                    <span className="text-muted-foreground ml-1">({stylist.reviewCount} отзывов)</span>
                  </div>
                  {stylist.available && (
                    <Badge variant="secondary" className="bg-green-500/10 text-green-500 border-green-500/20">
                      Доступен для записи
                    </Badge>
                  )}
                </div>

                {stylist.bio && (
                  <p className="text-muted-foreground leading-relaxed">
                    {stylist.bio}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {stylist.specializations.map((spec) => (
                    <Badge key={spec} variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                      {spec}
                    </Badge>
                  ))}
                </div>

                {stylist.salon && (
                  <div className="flex items-center text-muted-foreground">
                    <MapPinIcon className="h-5 w-5 mr-2" />
                    <span>{stylist.salon.name} • {stylist.salon.address}</span>
                  </div>
                )}

                <Button size="lg" className="w-full sm:w-auto" asChild>
                  <Link href={`/booking?stylist=${stylist.id}`}>
                    <CalendarIcon className="mr-2 h-5 w-5" />
                    Записаться
                  </Link>
                </Button>
              </div>
            </div>

            {/* Категории услуг */}
            {stylist.categoryIconNames && stylist.categoryIconNames.length > 0 && (
              <Card className="mb-12">
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4">Категории услуг</h2>
                  <div className="flex flex-wrap gap-4">
                    {stylist.categoryIconNames.map((iconName, index) => (
                      <div key={index} className="flex items-center gap-2 bg-muted/50 rounded-full px-4 py-2">
                        <IconDisplay name={iconName} className="h-5 w-5 text-primary" />
                        <span className="text-sm font-medium">
                          {iconName.split("-").map(word => 
                            word.charAt(0).toUpperCase() + word.slice(1)
                          ).join(" ")}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
} 