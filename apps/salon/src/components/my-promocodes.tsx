import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Gift, 
  Loader2,
  Copy, 
  Check,
  X,
  AlertCircle,
  Info
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  assignedAt: string;
}

export function MyPromoCodes() {
  const [personalPromoCodes, setPersonalPromoCodes] = useState<PromoCode[]>([]);
  const [generalPromoCodes, setGeneralPromoCodes] = useState<PromoCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [recentlyUsedCodes, setRecentlyUsedCodes] = useState<string[]>([]); // Для отслеживания недавно использованных кодов

  // Загрузка персональных промокодов
  useEffect(() => {
    const fetchPersonalPromoCodes = async () => {
      try {
        // Получаем данные из localStorage о недавно использованных кодах
        const storedCodes = localStorage.getItem('recentlyUsedPromoCodes');
        if (storedCodes) {
          setRecentlyUsedCodes(JSON.parse(storedCodes));
        }
        
        setIsLoading(true);
        const response = await fetch('/api/user/personal-promo-codes');
        
        if (!response.ok) {
          throw new Error('Failed to fetch promo codes');
        }
        
        const data = await response.json();
        setPersonalPromoCodes(data);
        
        // Проверка, исчезли ли недавно использованные коды
        checkForUsedCodes(data);
      } catch (error) {
        console.error('Error fetching personal promo codes:', error);
        toast.error('Не удалось загрузить промокоды');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchPersonalPromoCodes();
  }, []);
  
  // Загрузка общих промокодов
  useEffect(() => {
    const fetchGeneralPromoCodes = async () => {
      try {
        const response = await fetch('/api/user/general-promo-codes');
        
        if (!response.ok) {
          throw new Error('Failed to fetch general promo codes');
        }
        
        const data = await response.json();
        setGeneralPromoCodes(data);
      } catch (error) {
        console.error('Error fetching general promo codes:', error);
      }
    };
    
    fetchGeneralPromoCodes();
  }, []);

  // Проверка, исчезли ли недавно использованные коды
  const checkForUsedCodes = (currentCodes: PromoCode[]) => {
    if (recentlyUsedCodes.length === 0) return;
    
    const currentCodeIds = new Set(currentCodes.map(code => code.id));
    const missingCodes = recentlyUsedCodes.filter(codeId => !currentCodeIds.has(codeId));
    
    if (missingCodes.length > 0) {
      toast.custom((id) => (
        <div className="bg-slate-800 text-white p-4 rounded-lg shadow-lg flex items-start">
          <Info className="h-5 w-5 mr-3 text-blue-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium mb-1">Промокод был использован</h3>
            <p className="text-sm text-slate-300">
              Некоторые промокоды больше не отображаются, так как вы их уже использовали.
              Каждый персональный промокод можно использовать только один раз.
            </p>
          </div>
          <button 
            className="ml-3 p-1 rounded-full hover:bg-slate-700 transition-colors"
            onClick={() => toast.dismiss(id)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ), { duration: 8000 });
      
      // Очищаем массив использованных кодов после показа уведомления
      setRecentlyUsedCodes([]);
      localStorage.removeItem('recentlyUsedPromoCodes');
    }
  };
  
  // Копирование промокода в буфер обмена
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
      .then(() => {
        setCopiedCode(code);
        toast.success("Промокод скопирован");
        
        // Через 2 секунды сбрасываем состояние
        setTimeout(() => {
          setCopiedCode(null);
        }, 2000);
      })
      .catch(() => {
        toast.error("Не удалось скопировать промокод");
      });
  };

  // Форматирование даты
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(date);
  };

  // Если нет промокодов и загрузка завершена
  if (!isLoading && personalPromoCodes.length === 0 && generalPromoCodes.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Мои промокоды</CardTitle>
          <CardDescription>
            Здесь будут отображаться доступные вам промокоды
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <Gift className="h-12 w-12 text-muted-foreground mb-3" />
            <h3 className="text-lg font-medium mb-1">У вас пока нет промокодов</h3>
            <p className="text-muted-foreground">
              Промокоды могут быть назначены администратором или в рамках акций салона
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Мои промокоды</CardTitle>
        <CardDescription>
          Используйте промокоды при создании записи для получения скидки
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="flex justify-center items-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <Alert variant="default" className="bg-amber-50 border-amber-200">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                <AlertDescription className="text-amber-700">
                  Каждый промокод можно использовать только один раз.
                </AlertDescription>
              </Alert>
            </div>
          
            {/* Персональные промокоды */}
            {personalPromoCodes.length > 0 && (
              <div>
                <h3 className="text-lg font-medium mb-3 flex items-center">
                  <Gift className="h-5 w-5 mr-2 text-primary" />
                  Персональные промокоды
                </h3>
                <div className="grid gap-3">
                  <AnimatePresence>
                    {personalPromoCodes.map((promoCode, index) => (
                      <motion.div
                        key={promoCode.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="border rounded-lg p-4 bg-white"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-lg">{promoCode.code}</span>
                              <Badge variant="outline" className="bg-primary/10">
                                {promoCode.discountType === "PERCENTAGE" 
                                  ? `${promoCode.discountValue}%` 
                                  : `${promoCode.discountValue} ₽`}
                              </Badge>
                            </div>
                            {promoCode.description && (
                              <p className="text-sm text-muted-foreground">{promoCode.description}</p>
                            )}
                            {promoCode.assignedAt && (
                              <p className="text-xs text-muted-foreground">
                                Выдан: {formatDate(promoCode.assignedAt)}
                              </p>
                            )}
                          </div>
                          
                          <Button
                            variant="outline"
                            size="sm"
                            className={cn(
                              "min-w-[120px]",
                              copiedCode === promoCode.code && "bg-green-50 border-green-200 text-green-600"
                            )}
                            onClick={() => handleCopyCode(promoCode.code)}
                          >
                            {copiedCode === promoCode.code ? (
                              <>
                                <Check className="h-4 w-4 mr-2" />
                                Скопировано
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4 mr-2" />
                                Копировать
                              </>
                            )}
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
            
            {/* Общие промокоды */}
            {generalPromoCodes.length > 0 && (
              <div>
                <h3 className="text-lg font-medium mb-3 flex items-center">
                  <Gift className="h-5 w-5 mr-2 text-primary" />
                  Общие промокоды
                </h3>
                <div className="grid gap-3">
                  <AnimatePresence>
                    {generalPromoCodes.map((promoCode, index) => (
                      <motion.div
                        key={promoCode.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="border rounded-lg p-4 bg-white"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-lg">{promoCode.code}</span>
                              <Badge variant="outline" className="bg-primary/10">
                                {promoCode.discountType === "PERCENTAGE" 
                                  ? `${promoCode.discountValue}%` 
                                  : `${promoCode.discountValue} ₽`}
                              </Badge>
                            </div>
                            {promoCode.description && (
                              <p className="text-sm text-muted-foreground">{promoCode.description}</p>
                            )}
                          </div>
                          
                          <Button
                            variant="outline"
                            size="sm"
                            className={cn(
                              "min-w-[120px]",
                              copiedCode === promoCode.code && "bg-green-50 border-green-200 text-green-600"
                            )}
                            onClick={() => handleCopyCode(promoCode.code)}
                          >
                            {copiedCode === promoCode.code ? (
                              <>
                                <Check className="h-4 w-4 mr-2" />
                                Скопировано
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4 mr-2" />
                                Копировать
                              </>
                            )}
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
} 