# 🎨 Интеграция Drag & Drop Календаря

## ✅ Что уже сделано:

1. ✅ Создан компонент `DraggableCalendar.tsx` в `/src/components/calendar/`
2. ✅ Добавлены необходимые импорты в `appointments/page.tsx`
3. ✅ Библиотеки @dnd-kit уже установлены
4. ✅ Следует дизайн-системе панели (темные темы, цвета, анимации)

## 📝 Что нужно добавить:

### 1. Добавить состояние для сотрудников

После строки 123 в `appointments/page.tsx`:

```typescript
const [employees, setEmployees] = useState<Employee[]>([]);
```

### 2. Загрузить список сотрудников

В `useEffect` после загрузки appointments:

```typescript
// Загрузка сотрудников для календаря
const fetchEmployees = async () => {
  try {
    const response = await fetch('/api/employees');
    if (response.ok) {
      const data = await response.json();
      setEmployees(data);
    }
  } catch (error) {
    console.error('Ошибка загрузки сотрудников:', error);
  }
};

fetchEmployees();
```

### 3. Добавить функцию переноса записей

После функции `handleCancelAppointment` (строка ~335):

```typescript
const handleAppointmentMove = async (
  appointmentId: string, 
  newDate: string, 
  newEmployeeId: string
) => {
  try {
    const response = await fetch(`/api/appointments/${appointmentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: newDate,
        employeeId: newEmployeeId
      })
    });

    if (!response.ok) {
      throw new Error('Не удалось переместить запись');
    }

    // Обновляем локальное состояние
    setAppointments(appointments.map(apt => 
      apt.id === appointmentId 
        ? { 
            ...apt, 
            date: newDate,
            employee: employees.find(e => e.id === newEmployeeId) || apt.employee
          } 
        : apt
    ));

    toast.success('Запись успешно перемещена');
  } catch (error) {
    console.error('Ошибка при перемещении записи:', error);
    toast.error('Не удалось переместить запись');
  }
};
```

### 4. Добавить кнопки переключения видов

После строки 717 (после кнопки обновления):

```typescript
<div className="flex gap-2 ml-2">
  <Button
    variant={viewMode === "grid" ? "default" : "outline"}
    size="icon"
    onClick={() => setViewMode("grid")}
    title="Сетка"
  >
    <LayoutGridIcon className="h-4 w-4" />
  </Button>
  <Button
    variant={viewMode === "list" ? "default" : "outline"}
    size="icon"
    onClick={() => setViewMode("list")}
    title="Список"
  >
    <ListIcon className="h-4 w-4" />
  </Button>
  <Button
    variant={viewMode === "calendar" ? "default" : "outline"}
    size="icon"
    onClick={() => setViewMode("calendar")}
    title="Календарь"
  >
    <CalendarDaysIcon className="h-4 w-4" />
  </Button>
</div>
```

Не забудь добавить импорт `LayoutGridIcon`:
```typescript
import { ..., LayoutGridIcon } from "lucide-react";
```

### 5. Добавить условный рендеринг календаря

После строки 733 (после Alert о пустых результатах), перед `<motion.div className="grid...`:

```typescript
{viewMode === "calendar" ? (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3 }}
  >
    <DraggableCalendar
      appointments={filteredAppointments}
      employees={employees}
      onAppointmentMove={handleAppointmentMove}
      onAppointmentClick={(appointment) => {
        // Можно открыть модальное окно с деталями
        console.log('Clicked appointment:', appointment);
      }}
    />
  </motion.div>
) : (
  <motion.div 
    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
    variants={stagger}
    initial="hidden"
    animate="visible"
  >
    {/* Существующий код с карточками */}
    {filteredAppointments.map((appointment, index) => (
      // ... существующий код
    ))}
  </motion.div>
)}
```

### 6. API endpoint для обновления записи

Создать или обновить `/api/appointments/[id]/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    const body = await req.json();
    const { date, employeeId } = body;

    const appointment = await prisma.appointment.update({
      where: { id },
      data: {
        date: new Date(date),
        employeeId,
      },
      include: {
        user: true,
        service: true,
        employee: true,
        salon: true,
      }
    });

    return NextResponse.json(appointment);
  } catch (error) {
    console.error('Error updating appointment:', error);
    return NextResponse.json(
      { error: 'Failed to update appointment' }, 
      { status: 500 }
    );
  }
}
```

## 🎨 Особенности реализации:

### Дизайн следует панели:
- ✅ Использует цвета из дизайн-системы (gray, blue, emerald, etc.)
- ✅ Темная/светлая тема (dark:bg-*, dark:text-*)
- ✅ Скругленные углы (rounded-lg, rounded-2xl)
- ✅ Тени (shadow-lg, hover:shadow-xl)
- ✅ Анимации при наведении (hover:scale-[1.02])
- ✅ Плавные переходы (transition-all)

### Функциональность:
- ✅ Drag & Drop записей между временными слотами
- ✅ Drag & Drop между сотрудниками
- ✅ Визуальная обратная связь при перетаскивании
- ✅ Цветовое кодирование статусов
- ✅ Легенда статусов
- ✅ Навигация по неделям
- ✅ Выделение текущего дня
- ✅ Адаптивный дизайн

### Оптимизация:
- ✅ useMemo для группировки записей
- ✅ Минимальное расстояние для активации drag (8px)
- ✅ Overlay при перетаскивании
- ✅ Автоматический расчет высоты по длительности услуги

## 🚀 Запуск и тестирование:

```bash
cd ~/Desktop/projects/main_lumi/apps/salon
pnpm dev
```

Откройте http://localhost:3000/admin/appointments

1. Переключитесь на вид "Календарь"
2. Попробуйте перетащить запись на другое время
3. Попробуйте перетащить на другого сотрудника
4. Проверьте работу в темной теме

## 📝 Возможные улучшения (опционально):

1. **Resize записей** - изменение длительности перетаскиванием
2. **Undo/Redo** - отмена последних действий
3. **Конфликты времени** - визуальное предупреждение при пересечении
4. **Групповые операции** - выбор нескольких записей
5. **Копирование записей** - Ctrl+Drag для дублирования
6. **Фильтры в календаре** - показывать только определенные статусы
7. **День/Неделя/Месяц** - разные виды календаря
8. **Печать календаря** - экспорт в PDF

## ✅ Checklist завершения:

- [ ] Добавлено состояние employees
- [ ] Добавлена загрузка employees
- [ ] Добавлена функция handleAppointmentMove
- [ ] Добавлены кнопки переключения видов
- [ ] Добавлен условный рендеринг календаря
- [ ] Создан/обновлен API endpoint PATCH
- [ ] Протестирован drag & drop
- [ ] Проверена темная тема
- [ ] Проверена адаптивность

---

**Статус:** Готово к финальной интеграции  
**Время на завершение:** ~15-20 минут
