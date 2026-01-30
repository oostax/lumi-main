# 🗃️ Database Audit & Refactor Plan

**Date**: 2026-01-27  
**Project**: main_lumi salon app  
**Goal**: Универсальная, адаптивная к индустриям, производительная БД без перегруза

---

## 📊 Текущее состояние

**Всего**: 28 моделей, 569 строк schema.prisma  
**Индустрии**: BEAUTY, MEDICINE, FITNESS, GENERAL (enum отсутствует)  
**Timezone**: нет (критично!)  
**Мультисалонность**: частично (EmployeeSalon есть, но нет scheduleMode)

---

## 🔍 АУДИТ ПО МОДЕЛЯМ

### ✅ CORE (используются активно, нужны всегда)

#### 1. **User** 
```prisma
id, name, email, phone, password, telegramId, image
personalDiscount, role, notification_settings
createdAt, updatedAt
```

**Статус**: ✅ Хорошо  
**Использование**: auth, appointments, employees  
**Предложения**:
- ✅ Оставить как есть
- ⚠️ `personalDiscount` лучше вынести в `PersonalPromoCode` (чтобы не дублировать логику скидок)

---

#### 2. **Salon**
```prisma
id, name, address, description, image, phone, email
openingHours (Json?), features (String[])
createdAt, updatedAt
```

**Статус**: ⚠️ Требует доработки  
**Проблемы**:
- `openingHours` — **String в некоторых местах, Json в других** (несогласованность)
- **Нет timezone** (критично для мультирегиональности)
- **Нет industry** (как адаптировать UI/логику под beauty/medicine/fitness?)
- **Нет defaultBuffer** (буфер между услугами)

**Рефакторинг**:
```prisma
model Salon {
  ...
  openingHours   Json?     // структурированный формат (regularHours + exceptions)
  timezone       String    @default("Europe/Moscow")
  industry       Industry  @default(BEAUTY)
  defaultBuffer  Int       @default(0) // минуты между услугами
  settings       Json?     // гибкие настройки (capacity, step, и т.д.)
}

enum Industry {
  BEAUTY
  MEDICINE
  FITNESS
  GENERAL
}
```

---

#### 3. **Employee**
```prisma
id, userId?, name, position, bio, image, phone, email
commission, rating
createdAt, updatedAt
```

**Статус**: ✅ Хорошо  
**Использование**: appointments, schedule, reviews, services  
**Предложения**:
- ✅ Оставить как есть
- ⚠️ `position` сейчас String — для адаптивности можно сделать enum по индустриям (стилист/врач/тренер), но пока оставим гибкость

---

#### 4. **EmployeeSalon** (связка сотрудник ↔ салон)
```prisma
id, employeeId, salonId
isPrimary, workingHours (Json?)
createdAt, updatedAt
```

**Статус**: ⚠️ Требует доработки  
**Проблемы**:
- **Нет scheduleMode** (INHERIT vs CUSTOM)
- `workingHours` есть, но нет чёткой структуры для "диапазонов исключений"

**Рефакторинг**:
```prisma
model EmployeeSalon {
  ...
  scheduleMode  ScheduleMode @default(INHERIT) // INHERIT (от салона) | CUSTOM (свои часы)
  workingHours  Json?        // если CUSTOM, то полная структура; если INHERIT, то только exceptions/overrides
}

enum ScheduleMode {
  INHERIT  // Наследует от Salon.openingHours
  CUSTOM   // Полностью свои часы
}
```

---

#### 5. **Service**
```prisma
id, name, description, price, duration, categoryId
image, isActive
createdAt, updatedAt
```

**Статус**: ⚠️ Требует доработки  
**Проблемы**:
- **Нет bufferBefore/After** (подготовка/уборка)
- **Нет capacity** (групповые услуги для fitness/medicine)
- **Нет industry-специфичных полей** (например, для медицины — "требуется ли лицензия")

**Рефакторинг**:
```prisma
model Service {
  ...
  bufferBefore  Int  @default(0) // минуты до услуги (подготовка)
  bufferAfter   Int  @default(0) // минуты после (уборка/запись)
  capacity      Int  @default(1) // макс кол-во клиентов одновременно (для групповых)
  industries    Industry[] // для каких индустрий доступна (можно фильтровать в UI)
}
```

---

#### 6. **Appointment**
```prisma
id, date, userId, serviceId, salonId, employeeId
status, duration, price, finalPrice, discountAmount, promoCode
notes, createdAt, updatedAt
```

**Статус**: ✅ Хорошо  
**Использование**: вся логика бронирования  
**Предложения**:
- ✅ Оставить как есть
- 💡 Можно добавить `reminderSent: Boolean @default(false)` для логики напоминаний

---

### ⚠️ СРЕДНИЙ ПРИОРИТЕТ (используются, но можно оптимизировать)

#### 7. **ServiceCategory**
```prisma
id, name, description, createdAt, updatedAt
services -> Service[]
```

**Статус**: ✅ Хорошо  
**Предложения**: добавить `industry` фильтр, чтобы разные категории для beauty/medicine/fitness

---

#### 8. **Review / EmployeeReview**
```prisma
EmployeeReview: id, employeeId, userId, rating, comment, createdAt
```

**Статус**: ✅ Хорошо  
**Проблема**: есть две модели `Review` и `EmployeeReview` — дублирование?  
**Решение**: оставить `EmployeeReview` (более специфичная), удалить `Review` если не используется

---

#### 9. **PromoCode / PersonalPromoCode / UsedPromoCode**
```prisma
PromoCode: code, discountType, discountValue, validFrom, validUntil, maxUses, usageCount
PersonalPromoCode: userId, code, ...
UsedPromoCode: userId, code, usedAt
```

**Статус**: ✅ Хорошо (логика промокодов)  
**Предложения**: ✅ оставить как есть

---

#### 10. **Inventory / InventoryItem / InventoryTransaction**
```prisma
InventoryItem: name, quantity, unit, minQuantity, salonId
InventoryTransaction: itemId, type, quantity, notes
```

**Статус**: ⚠️ Нужен для beauty/медицины, не нужен для fitness  
**Предложения**: добавить `applicableIndustries: Industry[]` чтобы скрывать в UI для ненужных индустрий

---

#### 11. **SalonFinances / EmployeeKPI**
```prisma
SalonFinances: salonId, revenue, expenses, profit, period
EmployeeKPI: employeeId, kpiName, targetValue, actualValue, period
```

**Статус**: ✅ Хорошо (аналитика)  
**Предложения**: ✅ оставить

---

### 🔴 НИЗКИЙ ПРИОРИТЕТ / ВОЗМОЖНО ИЗБЫТОЧНОЕ

#### 12. **Account / Session** (NextAuth)
**Статус**: ✅ Системные, не трогать

---

#### 13. **PasswordResetToken**
**Статус**: ✅ Системный, не трогать

---

#### 14. **EmployeeNotificationSettings**
```prisma
id, employeeId, emailNotifications, smsNotifications, pushNotifications
```

**Статус**: ⚠️ Можно объединить с `User.notification_settings: Json`  
**Предложение**: если не используется отдельно — удалить, хранить в User

---

#### 15. **SalonService / EmployeeService** (связки many-to-many)
```prisma
SalonService: salonId, serviceId
EmployeeService: employeeId, serviceId
```

**Статус**: ✅ Нужны для "какие услуги доступны в каком салоне/у какого сотрудника"  
**Предложения**: ✅ оставить

---

## 🎯 ИТОГОВЫЙ ПЛАН РЕФАКТОРИНГА

### Шаг 1: Добавить критичные поля (миграция без breaking changes)

```prisma
// Salon
model Salon {
  ...
  timezone       String    @default("Europe/Moscow")
  industry       Industry  @default(BEAUTY)
  defaultBuffer  Int       @default(0)
  openingHours   Json?     // изменить тип с String на Json (если где-то String)
}

// EmployeeSalon
model EmployeeSalon {
  ...
  scheduleMode  ScheduleMode @default(INHERIT)
}

// Service
model Service {
  ...
  bufferBefore  Int  @default(0)
  bufferAfter   Int  @default(0)
  capacity      Int  @default(1)
}

// Enums
enum Industry {
  BEAUTY
  MEDICINE
  FITNESS
  GENERAL
}

enum ScheduleMode {
  INHERIT
  CUSTOM
}
```

### Шаг 2: Удалить/объединить избыточное (опционально, если не используется)

- ❓ **Review** (если дублирует EmployeeReview)
- ❓ **EmployeeNotificationSettings** (если можно хранить в User.notification_settings)

### Шаг 3: Расширить структуру `workingHours` и `openingHours`

Единый формат Json для Salon.openingHours и EmployeeSalon.workingHours:

```typescript
{
  regularHours: {
    monday: { enabled: true, start: "09:00", end: "18:00", breaks: [{start, end}] },
    ...
  },
  exceptions: [
    { type: "date", date: "2026-02-05", enabled: false, reason: "Выходной" },
    { type: "range", startDate: "2026-02-10", endDate: "2026-02-20", enabled: false, reason: "Отпуск" },
    { type: "date", date: "2026-03-08", enabled: true, start: "10:00", end: "15:00", reason: "Праздничные часы" }
  ]
}
```

---

## 📱 АДАПТИВНОСТЬ ПОД ИНДУСТРИИ

### Beauty Salon
- **Inventory**: ✅ показывать (расходники, косметика)
- **Capacity**: обычно 1 (индивидуальные услуги)
- **Buffers**: короткие (5–10 мин)
- **UI**: акцент на фото, портфолио мастеров

### Medicine Clinic
- **Inventory**: ✅ показывать (медикаменты, расходники)
- **Capacity**: иногда >1 (групповые процедуры типа физиотерапия)
- **Buffers**: средние (10–15 мин)
- **Required fields**: лицензия врача, специализация
- **UI**: акцент на квалификацию, сертификаты

### Fitness Center
- **Inventory**: ❌ скрыть (не нужны расходники)
- **Capacity**: часто >1 (групповые тренировки)
- **Buffers**: почти нет (тренировки идут строго по времени)
- **UI**: акцент на расписание групповых занятий, вместимость зала

---

## 🎨 UI/UX ПРИНЦИПЫ (из landing page)

Применяем к странице редактирования сотрудника:

1. **Glassmorphism cards** для каждой секции (расписание, салоны, исключения)
2. **Motion animations** для переходов между wizard-шагами
3. **Gradient backgrounds** с animated blobs
4. **Adaptive layout**: mobile-first, карточки вместо таблиц на <768px
5. **Premium feel**: shadow-2xl, rounded-3xl, hover states, smooth transitions

---

Начинаю внедрение?

**Следующие шаги:**
1) Миграция Prisma (добавляю timezone, industry, scheduleMode, buffers)
2) Обновление API endpoints под новую модель
3) Рефакторинг UI страницы employees/[id]/edit с wizard + glassmorphism стилем
4) Lint/typecheck после каждого шага

Продолжить с миграции Prisma?
