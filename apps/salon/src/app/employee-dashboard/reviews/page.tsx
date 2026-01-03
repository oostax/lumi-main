import Link from "next/link";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { 
  ArrowLeft, 
  Star,
  StarHalf,
  MessageSquare,
  ThumbsUp,
  Search,
  Calendar,
  Filter,
  BarChart,
  ChevronRight
} from "lucide-react";
import { ReviewStatus } from "@/generated/client";

type ReviewWithRelations = {
  id: string;
  authorName: string;
  authorEmail: string | null;
  content: string;
  rating: number;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
  employeeId: string;
};

import { viewport } from "../../viewport";

export { viewport };

export default async function EmployeeReviewsPage() {
  const session = await auth();
  
  if (!session?.user) {
    return null;
  }
  
  const employee = await prisma.employee.findFirst({
    where: {
      userId: session.user.id
    },
    include: {
      employeeSalons: {
        include: {
      salon: true
        }
      }
    }
  });
  
  if (!employee) {
    return (
      <div className="flex flex-col min-h-screen">
        <div className="flex-1 space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">Мои отзывы</h1>
          </div>
          <Card className="border-red-200">
            <CardHeader className="bg-red-50">
              <CardTitle className="text-red-600">Ошибка доступа</CardTitle>
              <CardDescription>
                Не удалось найти данные сотрудника. Пожалуйста, обратитесь к администратору.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    );
  }
  
  // Получаем отзывы сотрудника
  const reviews = await prisma.employeeReview.findMany({
    where: {
      employeeId: employee.id,
      status: "APPROVED" // Показываем только одобренные отзывы
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
  
  // Вычисляем статистику отзывов
  const totalReviews = reviews.length;
  const averageRating = totalReviews ? 
    reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews : 0;
  
  // Распределение оценок
  const ratingDistribution = {
    5: reviews.filter(r => r.rating === 5).length,
    4: reviews.filter(r => r.rating === 4).length,
    3: reviews.filter(r => r.rating === 3).length,
    2: reviews.filter(r => r.rating === 2).length,
    1: reviews.filter(r => r.rating === 1).length,
  };
  
  // Получаем последние 3 отзыва для блока "Новые отзывы"
  const latestReviews = reviews.slice(0, 3);
  
  // Группировка отзывов по месяцам для анализа
  const reviewsByMonth: { [key: string]: ReviewWithRelations[] } = {};
  
  reviews.forEach(review => {
    const monthKey = format(new Date(review.createdAt), 'yyyy-MM');
    if (!reviewsByMonth[monthKey]) {
      reviewsByMonth[monthKey] = [];
    }
    reviewsByMonth[monthKey].push(review as ReviewWithRelations);
  });
  
  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 space-y-6 p-2 pt-1 md:p-6 animate-in fade-in-5 duration-700">
        <div className="flex items-center justify-between mb-8 animate-in slide-in-from-top-10 duration-1000">
          <div className="flex items-center gap-4">
            <Link href="/employee-dashboard">
              <Button variant="outline" size="icon" className="rounded-full h-10 w-10 transition-all hover:scale-105 hover:bg-primary hover:text-white">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70">
              Мои отзывы
            </h1>
          </div>
        </div>
        
        {/* Сводка */}
        <div className="grid gap-4 md:grid-cols-3 animate-in fade-in-0 slide-in-from-bottom-4 duration-700">
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Star className="h-5 w-5 text-yellow-500" />
                Общий рейтинг
              </CardTitle>
              <CardDescription>
                На основе {totalReviews} отзывов
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center">
                <div className="text-3xl font-bold text-yellow-600">
                  {averageRating.toFixed(1)}
                </div>
                <div className="flex ml-3">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <div key={star} className="relative">
                      {star <= Math.floor(averageRating) ? (
                        <Star className="h-5 w-5 fill-yellow-500 text-yellow-500" />
                      ) : star === Math.ceil(averageRating) && star !== Math.floor(averageRating) ? (
                        <StarHalf className="h-5 w-5 fill-yellow-500 text-yellow-500" />
                      ) : (
                        <Star className="h-5 w-5 text-muted" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Последнее обновление: {totalReviews > 0 ? format(new Date(reviews[0].createdAt), 'dd.MM.yyyy') : 'Нет данных'}
              </div>
            </CardContent>
          </Card>
          
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-blue-500" />
                Количество отзывов
              </CardTitle>
              <CardDescription>
                Всего за все время
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {totalReviews}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="flex items-center">
                  <ThumbsUp className="h-4 w-4 text-green-500 mr-1" />
                  <span className="text-sm">
                    {reviews.filter(r => r.rating >= 4).length} положительных
                  </span>
                </div>
                <div className="flex items-center">
                  <ThumbsUp className="h-4 w-4 text-red-500 mr-1 rotate-180" />
                  <span className="text-sm">
                    {reviews.filter(r => r.rating <= 2).length} отрицательных
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart className="h-5 w-5 text-violet-500" />
                Распределение оценок
              </CardTitle>
              <CardDescription>
                Все оценки клиентов
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[5, 4, 3, 2, 1].map(rating => {
                  const count = ratingDistribution[rating as keyof typeof ratingDistribution];
                  const percentage = totalReviews ? Math.round((count / totalReviews) * 100) : 0;
                  
                  return (
                    <div key={rating} className="flex items-center">
                      <div className="flex items-center w-10">
                        <span className="text-sm mr-1">{rating}</span>
                        <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
                      </div>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            rating >= 4 ? 'bg-green-500' : 
                            rating === 3 ? 'bg-yellow-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-muted-foreground ml-2 w-8 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* Новые отзывы */}
        <Card className="animate-in fade-in-0 slide-in-from-bottom-8 duration-1000 delay-100">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              Новые отзывы
            </CardTitle>
            <CardDescription>
              Последние отзывы о вашей работе
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {latestReviews.length > 0 ? (
              <div className="divide-y">
                {latestReviews.map((review, index) => (
                  <div key={review.id} className="p-6 animate-in fade-in-0 slide-in-from-bottom-4 duration-700" style={{ animationDelay: `${index * 100}ms` }}>
                    <div className="flex items-start gap-4">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback>
                          {review.authorName.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{review.authorName}</p>
                            <div className="flex items-center mt-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star 
                                  key={star} 
                                  className={`h-4 w-4 ${star <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'text-muted'}`} 
                                />
                              ))}
                              <span className="text-xs text-muted-foreground ml-2">
                                {format(new Date(review.createdAt), 'dd MMMM yyyy', {locale: ru})}
                              </span>
                            </div>
                          </div>
                        </div>
                        {review.content && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            {review.content}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="bg-muted/30 p-3 rounded-full mb-3">
                  <Search className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground">У вас пока нет отзывов</p>
              </div>
            )}
          </CardContent>
          {totalReviews > 3 && (
            <CardFooter className="border-t py-4">
              <Button variant="outline" className="w-full">
                Показать все отзывы
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </CardFooter>
          )}
        </Card>
        
        {/* Все отзывы */}
        <Tabs defaultValue="all" className="animate-in fade-in-0 slide-in-from-bottom-12 duration-1000 delay-200">
          <div className="flex justify-between items-center mb-6">
            <TabsList className="w-full">
              <TabsTrigger value="all" className="flex-1">Все отзывы</TabsTrigger>
              <TabsTrigger value="positive" className="flex-1">Положительные</TabsTrigger>
              <TabsTrigger value="negative" className="flex-1">Отрицательные</TabsTrigger>
            </TabsList>
          </div>
          
          <TabsContent value="all">
            {reviews.length > 0 ? (
              <div className="grid gap-4">
                {reviews.map((review, index) => (
                  <Card key={review.id} className="animate-in fade-in-0 slide-in-from-bottom-4 duration-700" style={{ animationDelay: `${index * 50}ms` }}>
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>
                            {review.authorName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-start justify-between flex-col sm:flex-row">
                            <div>
                              <p className="font-medium">{review.authorName}</p>
                              <div className="flex items-center mt-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star 
                                    key={star} 
                                    className={`h-4 w-4 ${star <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'text-muted'}`} 
                                  />
                                ))}
                                <span className="text-xs text-muted-foreground ml-2">
                                  {format(new Date(review.createdAt), 'dd MMMM yyyy', {locale: ru})}
                                </span>
                              </div>
                            </div>
                            <div className="mt-2 sm:mt-0">
                              <p className="text-xs text-muted-foreground mt-1 text-right">
                                {format(new Date(review.createdAt), 'dd.MM.yyyy, HH:mm', {locale: ru})}
                              </p>
                            </div>
                          </div>
                          {review.content ? (
                            <p className="mt-3 text-muted-foreground">
                              {review.content}
                            </p>
                          ) : (
                            <p className="mt-3 text-xs text-muted-foreground italic">
                              Клиент не оставил комментарий
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="bg-muted/30 p-3 rounded-full mb-3">
                    <Search className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground">У вас пока нет отзывов</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
          
          <TabsContent value="positive">
            {reviews.filter(r => r.rating >= 4).length > 0 ? (
              <div className="grid gap-4">
                {reviews.filter(r => r.rating >= 4).map((review, index) => (
                  <Card key={review.id} className="animate-in fade-in-0 slide-in-from-bottom-4 duration-700" style={{ animationDelay: `${index * 50}ms` }}>
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>
                            {review.authorName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-start justify-between flex-col sm:flex-row">
                            <div>
                              <p className="font-medium">{review.authorName}</p>
                              <div className="flex items-center mt-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star 
                                    key={star} 
                                    className={`h-4 w-4 ${star <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'text-muted'}`} 
                                  />
                                ))}
                                <span className="text-xs text-muted-foreground ml-2">
                                  {format(new Date(review.createdAt), 'dd MMMM yyyy', {locale: ru})}
                                </span>
                              </div>
                            </div>
                            <div className="mt-2 sm:mt-0">
                              <p className="text-xs text-muted-foreground mt-1 text-right">
                                {format(new Date(review.createdAt), 'dd.MM.yyyy, HH:mm', {locale: ru})}
                              </p>
                            </div>
                          </div>
                          {review.content ? (
                            <p className="mt-3 text-muted-foreground">
                              {review.content}
                            </p>
                          ) : (
                            <p className="mt-3 text-xs text-muted-foreground italic">
                              Клиент не оставил комментарий
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="bg-muted/30 p-3 rounded-full mb-3">
                    <Search className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground">У вас пока нет положительных отзывов</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
          
          <TabsContent value="negative">
            {reviews.filter(r => r.rating <= 2).length > 0 ? (
              <div className="grid gap-4">
                {reviews.filter(r => r.rating <= 2).map((review, index) => (
                  <Card key={review.id} className="animate-in fade-in-0 slide-in-from-bottom-4 duration-700" style={{ animationDelay: `${index * 50}ms` }}>
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>
                            {review.authorName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-start justify-between flex-col sm:flex-row">
                            <div>
                              <p className="font-medium">{review.authorName}</p>
                              <div className="flex items-center mt-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star 
                                    key={star} 
                                    className={`h-4 w-4 ${star <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'text-muted'}`} 
                                  />
                                ))}
                                <span className="text-xs text-muted-foreground ml-2">
                                  {format(new Date(review.createdAt), 'dd MMMM yyyy', {locale: ru})}
                                </span>
                              </div>
                            </div>
                            <div className="mt-2 sm:mt-0">
                              <p className="text-xs text-muted-foreground mt-1 text-right">
                                {format(new Date(review.createdAt), 'dd.MM.yyyy, HH:mm', {locale: ru})}
                              </p>
                            </div>
                          </div>
                          {review.content ? (
                            <p className="mt-3 text-muted-foreground">
                              {review.content}
                            </p>
                          ) : (
                            <p className="mt-3 text-xs text-muted-foreground italic">
                              Клиент не оставил комментарий
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="bg-muted/30 p-3 rounded-full mb-3">
                    <Search className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground">У вас нет отрицательных отзывов</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-2">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-10 w-48" />
      </div>
      
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-[140px] rounded-xl" />
        <Skeleton className="h-[140px] rounded-xl" />
        <Skeleton className="h-[140px] rounded-xl" />
      </div>
      
      <Skeleton className="h-[300px] rounded-xl" />
      
      <div className="space-y-2">
        <Skeleton className="h-10 w-[400px]" />
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    </div>
  );
} 