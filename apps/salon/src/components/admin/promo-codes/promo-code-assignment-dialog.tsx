import { useState, useEffect } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Loader2, Search, UserPlus, X } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';

interface User {
  id: string;
  name: string;
  email: string;
  image?: string;
  assignedAt?: string;
}

interface PromoCodeAssignmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  promoCodeId: string;
  promoCode: string;
}

export function PromoCodeAssignmentDialog({
  isOpen,
  onClose,
  promoCodeId,
  promoCode
}: PromoCodeAssignmentDialogProps) {
  const [assignedUsers, setAssignedUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoadingAssignedUsers, setIsLoadingAssignedUsers] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  
  // Загружаем список назначенных пользователей
  const fetchAssignedUsers = async () => {
    try {
      setIsLoadingAssignedUsers(true);
      const response = await fetch(`/api/promo-codes/${promoCodeId}/assigned-users`);
      const data = await response.json();
      if (response.ok) {
        setAssignedUsers(data);
      } else {
        toast.error(`Ошибка: ${data.error}`);
      }
    } catch (error) {
      toast.error('Не удалось загрузить данные о назначенных пользователях');
    } finally {
      setIsLoadingAssignedUsers(false);
    }
  };

  // Поиск пользователей
  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    
    try {
      setIsLoadingUsers(true);
      const response = await fetch(`/api/users?q=${encodeURIComponent(query)}&limit=10`);
      const data = await response.json();
      if (response.ok) {
        // Фильтруем пользователей, которым уже назначен промокод
        const assignedUserIds = new Set(assignedUsers.map(user => user.id));
        setSearchResults(data.filter((user: User) => !assignedUserIds.has(user.id)));
      } else {
        toast.error(`Ошибка: ${data.error}`);
      }
    } catch (error) {
      toast.error('Не удалось выполнить поиск пользователей');
    } finally {
      setIsLoadingUsers(false);
    }
  };

  // Назначаем промокод выбранным пользователям
  const assignPromoCode = async () => {
    if (selectedUserIds.length === 0) return;
    
    setIsAssigning(true);
    
    try {
      const promises = selectedUserIds.map(userId => 
        fetch('/api/promo-codes/assign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ promoCodeId, userId })
        })
      );
      
      await Promise.all(promises);
      
      toast.success('Промокод успешно назначен пользователям');
      setSelectedUserIds([]);
      setSearchQuery('');
      setSearchResults([]);
      
      // Обновляем список назначенных пользователей
      fetchAssignedUsers();
    } catch (error) {
      toast.error('Не удалось назначить промокод');
    } finally {
      setIsAssigning(false);
    }
  };

  // Отменяем назначение промокода пользователю
  const unassignPromoCode = async (userId: string) => {
    try {
      const response = await fetch(`/api/promo-codes/assign?promoCodeId=${promoCodeId}&userId=${userId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        toast.success('Назначение отменено');
        // Обновляем список назначенных пользователей
        setAssignedUsers(prev => prev.filter(user => user.id !== userId));
      } else {
        const data = await response.json();
        toast.error(`Ошибка: ${data.error}`);
      }
    } catch (error) {
      toast.error('Не удалось отменить назначение промокода');
    }
  };

  // Обработка выбора пользователей
  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds(prev => 
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  // Загружаем пользователей при открытии диалога
  useEffect(() => {
    if (isOpen && promoCodeId) {
      fetchAssignedUsers();
    }
  }, [isOpen, promoCodeId]);
  
  // Обрабатываем изменение поискового запроса
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery) {
        searchUsers(searchQuery);
      }
    }, 300);
    
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Управление промокодом <span className="text-primary">{promoCode}</span></DialogTitle>
          <DialogDescription>
            Назначьте промокод конкретным пользователям
          </DialogDescription>
        </DialogHeader>
        
        {/* Форма поиска пользователей */}
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Поиск пользователей"
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button 
              onClick={assignPromoCode}
              disabled={selectedUserIds.length === 0 || isAssigning}
            >
              {isAssigning && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Назначить
            </Button>
          </div>
          
          {/* Результаты поиска */}
          {searchResults.length > 0 && (
            <div className="border rounded-md">
              <ScrollArea className="h-[150px] p-2">
                <ul className="space-y-2">
                  {searchResults.map(user => (
                    <li key={user.id} className="flex items-center space-x-2 p-2 hover:bg-muted/50 rounded">
                      <Checkbox 
                        id={`user-${user.id}`}
                        checked={selectedUserIds.includes(user.id)}
                        onCheckedChange={() => toggleUserSelection(user.id)}
                      />
                      <label 
                        htmlFor={`user-${user.id}`} 
                        className="flex-1 cursor-pointer text-sm flex flex-col"
                      >
                        <span className="font-medium">{user.name || 'Без имени'}</span>
                        <span className="text-muted-foreground text-xs">{user.email}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </div>
          )}
          
          {isLoadingUsers && (
            <div className="flex justify-center p-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          
          {/* Список пользователей с доступом к промокоду */}
          <div className="mt-6">
            <h3 className="text-sm font-medium mb-2">Пользователи</h3>
            
            {isLoadingAssignedUsers ? (
              <div className="flex justify-center p-4">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : assignedUsers.length > 0 ? (
              <ul className="space-y-2 mt-2">
                {assignedUsers.map(user => (
                  <li 
                    key={user.id}
                    className="flex justify-between items-center p-2 border rounded-md"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">{user.name || 'Без имени'}</span>
                      <span className="text-xs text-muted-foreground">{user.email}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-destructive hover:text-destructive"
                      onClick={() => unassignPromoCode(user.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-center p-4 text-muted-foreground text-sm border rounded-md">
                <UserPlus className="h-5 w-5 mx-auto mb-1 opacity-50" />
                <p>Промокод еще не назначен никому</p>
              </div>
            )}
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Закрыть
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
} 