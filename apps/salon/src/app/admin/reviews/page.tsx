"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import {
  CheckCircle2Icon,
  XCircleIcon,
  RefreshCwIcon,
  StarIcon,
  UserIcon,
  MessageSquareTextIcon,
  BadgeCheckIcon,
  XIcon,
  Clock8Icon,
} from "lucide-react";
import { useSession } from "next-auth/react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import { motion } from "framer-motion";

interface EmployeeSalon {
  id: string;
  name: string;
}

interface Employee {
  id: string;
  name: string;
  position: string;
  salon: EmployeeSalon | null;
}

interface Review {
  id: string;
  authorName: string;
  authorEmail: string | null;
  content: string;
  rating: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
  employee: Employee;
  previouslyApproved: boolean;
}

interface ReviewStats {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalCount: number;
}

interface ReviewsResponse {
  reviews: Review[];
  stats: ReviewStats;
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}



export default function AdminReviewsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<ReviewStats>({
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [activeStatus, setActiveStatus] = useState<string>("PENDING");
  const [page, setPage] = useState(1);
  const [sortOption, setSortOption] = useState("date-desc");
  const [hasMore, setHasMore] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  
  // Проверка доступа
  useEffect(() => {
    if (status === "authenticated") {
      if (session.user.role !== "ADMIN" && session.user.role !== "MANAGER") {
        toast({
          title: "Доступ запрещен",
          description: "У вас нет прав для доступа к этому разделу",
          variant: "destructive",
        });
        router.push("/admin");
      }
    } else if (status === "unauthenticated") {
      router.push("/auth/signin");
    }
  }, [session, status, router, toast]);

  // Check for URL parameters for approval/rejection
  useEffect(() => {
    if (!searchParams) return;
    
    const action = searchParams?.get('action');
    const reviewId = searchParams?.get('id');
    
    // If we have both action and id parameters
    if (action && reviewId) {
      if (action === 'approve') {
        handleStatusChange(reviewId, "APPROVED");
      } else if (action === 'reject') {
        handleStatusChange(reviewId, "REJECTED");
      }
      
      // Remove the parameters from URL after handling
      const params = new URLSearchParams(searchParams.toString());
      params.delete('action');
      params.delete('id');
      router.replace(`/admin/reviews?${params.toString()}`);
    }
  }, [searchParams]);

  // Загрузка отзывов
  const fetchReviews = async (status: string, page: number, sort: string) => {
    try {
      setLoading(true);
      
      const queryParams = new URLSearchParams({
        status: status,
        page: page.toString(),
        sort: sort,
      });
      
      const response = await fetch(`/api/admin/reviews?${queryParams}`);
      
      if (!response.ok) {
        throw new Error("Ошибка загрузки отзывов");
      }
      
      const data: ReviewsResponse = await response.json();
      
      setReviews(data.reviews);
      setStats(data.stats);
      setHasMore(data.pagination.hasMore);
      setTotalPages(data.pagination.totalPages);
      
    } catch (error) {
      console.error("Error fetching reviews:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить отзывы",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Обновляем отзывы при изменении фильтров
  useEffect(() => {
    if (status === "authenticated" && 
        (session.user.role === "ADMIN" || session.user.role === "MANAGER")) {
      fetchReviews(activeStatus, page, sortOption);
    }
  }, [activeStatus, page, sortOption, status, session]);

  // Форматирование даты
  const formatDate = (dateString: string) => {
    return format(new Date(dateString), "dd MMMM yyyy, HH:mm", { locale: ru });
  };

  // Отображение звездного рейтинга
  const renderStars = (rating: number) => {
    return Array(5)
      .fill(0)
      .map((_, index) => (
        <StarIcon
          key={index}
          className={`h-4 w-4 ${
            index < rating
              ? "text-yellow-500 fill-yellow-500"
              : "text-gray-300 dark:text-gray-600"
          }`}
        />
      ));
  };

  // Обработка смены статуса отзыва
  const handleStatusChange = async (reviewId: string, newStatus: "APPROVED" | "REJECTED") => {
    try {
      // Find the review in the current list to check if it was approved
      const reviewToUpdate = reviews.find(r => r.id === reviewId);
      const isDeleting = newStatus === "REJECTED" && reviewToUpdate?.status === "APPROVED";

      const response = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: reviewId,
          status: newStatus,
        }),
      });

      if (!response.ok) {
        throw new Error("Ошибка при обновлении статуса отзыва");
      }

      // Обновляем список отзывов
      fetchReviews(activeStatus, page, sortOption);
      
      // Показываем уведомление
      toast({
        title: newStatus === "APPROVED" ? "Отзыв одобрен" : (isDeleting ? "Отзыв удалён" : "Отзыв отклонен"),
        description: newStatus === "APPROVED" 
          ? "Отзыв будет показан на сайте" 
          : (isDeleting ? "Отзыв больше не будет отображаться на сайте" : "Отзыв не будет опубликован"),
      });
    } catch (error) {
      console.error("Error changing review status:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось изменить статус отзыва",
        variant: "destructive",
      });
    }
  };

  // Получение цвета статуса для бейджа
  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-500";
      case "APPROVED":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-500";
      case "REJECTED":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-500";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-500";
    }
  };

  // Получение иконки для статуса
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "PENDING":
        return <Clock8Icon className="h-4 w-4" />;
      case "APPROVED":
        return <BadgeCheckIcon className="h-4 w-4" />;
      case "REJECTED":
        return <XIcon className="h-4 w-4" />;
      default:
        return null;
    }
  };

  // Получение названия статуса
  const getStatusName = (status: string) => {
    switch (status) {
      case "PENDING":
        return "Ожидает модерации";
      case "APPROVED":
        return "Одобрен";
      case "REJECTED":
        return "Отклонен";
      default:
        return status;
    }
  };

  const getDeletedOrRejected = (status: string, previouslyApproved: boolean) => {
    if (status === "REJECTED") {
      return previouslyApproved ? "Удалён" : "Отклонен";
    }
    return getStatusName(status);
  };

  // Рендеринг состояния загрузки
  if (loading && page === 1) {
    return (
      <div className="container px-2 sm:px-4 py-4 sm:py-6">
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <h1 className="text-3xl sm:text-3xl font-bold">Управление отзывами</h1>
        </div>
        
        {/* Статистика */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4 mb-4 sm:mb-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2 p-2 sm:p-4">
                <Skeleton className="h-4 w-24 mb-1" />
                <Skeleton className="h-6 w-12" />
              </CardHeader>
            </Card>
          ))}
        </div>
        
        {/* Фильтры и сортировка */}
        <div className="flex flex-col gap-2 sm:gap-4 mb-4 sm:mb-6">
          {/* Заместитель фильтров */}
          <div className="w-full grid grid-cols-4 gap-2 bg-muted rounded-lg p-1">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 flex items-center justify-center rounded-md">
                <Skeleton className="h-4 w-16 sm:w-24" />
              </div>
            ))}
          </div>
          
          <div className="flex items-center gap-2 w-full">
            <div className="flex-1">
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
            
            <Skeleton className="h-10 w-10 rounded-md" />
          </div>
        </div>
        
        {/* Список отзывов */}
        <div className="space-y-3 sm:space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2 p-3 sm:p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <Skeleton className="h-5 w-32 mb-1" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-6 w-24" />
                </div>
              </CardHeader>
              <CardContent className="pb-2 px-3 sm:px-4">
                <Skeleton className="h-16 w-full mb-2" />
                <div className="flex">
                  {Array(5).fill(0).map((_, i) => (
                    <Skeleton key={i} className="h-4 w-4 mx-0.5" />
                  ))}
                </div>
              </CardContent>
              <CardFooter className="flex justify-between p-3 sm:p-4">
                <Skeleton className="h-4 w-40" />
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Анимация для элементов
  const fadeIn = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { duration: 0.4 }
    }
  };

  const fadeInUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  const stagger = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <div className="container px-2 sm:px-4 py-4 sm:py-6">
      <motion.div 
        className="flex items-center justify-between mb-4 sm:mb-6"
        initial="hidden"
        animate="visible"
        variants={fadeIn}
      >
        <h1 className="text-3xl sm:text-3xl font-bold">Управление отзывами</h1>
      </motion.div>
      
      {/* Статистика */}
      <motion.div 
        className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 mb-4 sm:mb-6"
        variants={stagger}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              activeStatus === "PENDING" ? "ring-2 ring-yellow-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              activeStatus === "PENDING" 
              ? "bg-yellow-500 text-black dark:bg-yellow-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => {
              setActiveStatus("PENDING");
              setPage(1);
            }}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-yellow-200 dark:bg-yellow-800 mb-3">
                  <Clock8Icon className="h-5 w-5 sm:h-6 sm:w-6 text-yellow-600 dark:text-yellow-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Ожидают модерации</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.pendingCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              activeStatus === "APPROVED" ? "ring-2 ring-green-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              activeStatus === "APPROVED" 
              ? "bg-green-500 text-black dark:bg-green-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => {
              setActiveStatus("APPROVED");
              setPage(1);
            }}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-green-200 dark:bg-green-800 mb-3">
                  <BadgeCheckIcon className="h-5 w-5 sm:h-6 sm:w-6 text-green-600 dark:text-green-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Опубликованы</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.approvedCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              activeStatus === "REJECTED" ? "ring-2 ring-red-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              activeStatus === "REJECTED" 
              ? "bg-red-500 text-black dark:bg-red-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => {
              setActiveStatus("REJECTED");
              setPage(1);
            }}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-red-200 dark:bg-red-800 mb-3">
                  <XIcon className="h-5 w-5 sm:h-6 sm:w-6 text-red-600 dark:text-red-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Отклонены или удалены</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.rejectedCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              activeStatus === "ALL" ? "ring-2 ring-blue-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              activeStatus === "ALL" 
              ? "bg-blue-500 text-black dark:bg-blue-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => {
              setActiveStatus("ALL");
              setPage(1);
            }}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-blue-200 dark:bg-blue-800 mb-3">
                  <MessageSquareTextIcon className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Всего отзывов</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.totalCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
      </motion.div>
      
      {/* Фильтры и сортировка */}
      <motion.div 
        className="flex flex-col gap-2 sm:gap-4 mb-4 sm:mb-6"
        variants={fadeInUp}
        initial="hidden"
        animate="visible"
      >
        <div className="flex items-center gap-2 w-full">
          <div className="flex-1">
            <Select
              value={sortOption} 
              onValueChange={(value) => {
                setSortOption(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full text-xs sm:text-sm">
                <SelectValue placeholder="Сортировка" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">Сначала новые</SelectItem>
                <SelectItem value="date-asc">Сначала старые</SelectItem>
                <SelectItem value="rating-desc">По рейтингу (выс.)</SelectItem>
                <SelectItem value="rating-asc">По рейтингу (низ.)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Button 
            variant="outline" 
            size="icon" 
            onClick={() => fetchReviews(activeStatus, page, sortOption)}
            title="Обновить"
            className="hover:rotate-180 transition-transform duration-500"
          >
            <RefreshCwIcon className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>
      
      {/* Отсутствие отзывов */}
      {reviews.length === 0 && !loading && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
        >
          <Alert className="mb-4 sm:mb-6">
            <AlertTitle>Отзывы не найдены</AlertTitle>
            <AlertDescription>
              По выбранным параметрам фильтрации не найдено ни одного отзыва.
            </AlertDescription>
          </Alert>
        </motion.div>
      )}
      
      {/* Список отзывов */}
      <motion.div 
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
        variants={stagger}
        initial="hidden"
        animate="visible"
      >
        {reviews.map((review, index) => (
          <motion.div 
            key={review.id}
            variants={fadeInUp}
            custom={index}
            transition={{ delay: index * 0.05 }}
          >
            <Card
              className="bg-card dark:bg-[#121212] text-foreground dark:text-white rounded-2xl border-0 shadow-md overflow-hidden h-full"
            >
              <div className="p-5 space-y-3">
                {/* Header with user info and status */}
                <div className="flex flex-col space-y-1">
                  <div className="flex items-center">
                    <UserIcon className="h-4 w-4 mr-2 text-primary dark:text-primary" />
                    <span className="font-medium">{review.authorName}</span>
                      {review.authorEmail && (
                      <span className="text-xs text-primary dark:text-primary ml-2">
                          ({review.authorEmail})
                        </span>
                      )}
                  </div>
                  <div className="text-xs text-foreground dark:text-white">
                      {formatDate(review.createdAt)}
                  </div>
                  
                  {/* Status Badge */}
                  <div className="mt-2">
                    {review.status === "APPROVED" && (
                      <div className="flex items-center gap-1 bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200 rounded-md py-1 px-2 text-xs w-fit">
                        <BadgeCheckIcon className="h-4 w-4" />
                        <span>Одобрен</span>
                      </div>
                    )}
                    {review.status === "PENDING" && (
                      <div className="flex items-center gap-1 bg-yellow-100 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200 rounded-md py-1 px-2 text-xs w-fit">
                        <Clock8Icon className="h-4 w-4" />
                        <span>Ожидает модерации</span>
                      </div>
                    )}
                    {review.status === "REJECTED" && (
                      <div className="flex items-center gap-1 bg-red-100 dark:bg-red-800 text-red-800 dark:text-red-200 rounded-md py-1 px-2 text-xs w-fit">
                        <XIcon className="h-4 w-4" />
                        <span>{getDeletedOrRejected(review.status, review.previouslyApproved)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Review content */}
                <p className="text-base leading-relaxed">{review.content}</p>
                
                {/* Star rating */}
                <div className="flex items-center">
                  <div className="flex mr-2">
                    {Array(5).fill(0).map((_, i) => (
                      <StarIcon
                        key={i}
                        className={`h-4 w-4 ${
                          i < review.rating
                            ? "text-yellow-500 fill-yellow-500"
                            : "text-gray-400 dark:text-gray-500"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-foreground dark:text-white">{review.rating}/5</span>
                </div>
                
                {/* Employee and salon info */}
                <div className="text-xs text-foreground dark:text-white flex flex-col">
                  <div>
                    Мастер: <Link href={`/admin/employees/${review.employee.id}`} className="text-primary dark:text-primary hover:underline">{review.employee.name}</Link>
                    {review.employee.position && (<span className="ml-1">({review.employee.position})</span>)}
                  </div>
                  {review.employee.salon && (
                    <div>
                      Салон: <Link href={`/admin/salons/${review.employee.salon.id}`} className="text-primary dark:text-primary hover:underline">{review.employee.salon.name}</Link>
                    </div>
                  )}
                </div>
                
                {/* Footer with ID and buttons */}
                <div className="pt-2 flex flex-col space-y-2">
                  <div className="flex space-x-2">
                  {review.status !== "REJECTED" && (
                    <Button 
                      size="sm" 
                      variant="destructive" 
                        className="rounded-full bg-red-600 hover:bg-red-700 text-xs flex items-center gap-1 px-3 py-1 h-8"
                      onClick={() => handleStatusChange(review.id, "REJECTED")}
                    >
                        <XCircleIcon className="h-4 w-4" />
                      <span>{review.status === "APPROVED" ? "Удалить" : "Отклонить"}</span>
                    </Button>
                  )}
                    
                    {review.status !== "APPROVED" && (
                      <Button 
                        size="sm"
                        className="rounded-full bg-green-600 hover:bg-green-700 text-xs flex items-center gap-1 px-3 py-1 h-8"
                        onClick={() => handleStatusChange(review.id, "APPROVED")}
                      >
                        <CheckCircle2Icon className="h-4 w-4" />
                        <span>Одобрить</span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </motion.div>
      
      {/* Пагинация */}
      {totalPages > 1 && (
        <motion.div 
          className="flex justify-between items-center mt-4 sm:mt-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
        >
          <Button 
            variant="outline" 
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
            size="sm"
            className="text-xs hover:translate-x-[-5px] transition-transform"
          >
            Назад
          </Button>
          
          <div className="text-xs sm:text-sm text-muted-foreground">
            {page} из {totalPages}
          </div>
          
          <Button 
            variant="outline" 
            onClick={() => setPage((p) => p + 1)}
            disabled={!hasMore || loading}
            size="sm"
            className="text-xs hover:translate-x-[5px] transition-transform"
          >
            Вперед
          </Button>
        </motion.div>
      )}
    </div>
  );
} 