# 🚀 Demo Deployment Guide - Path-Based Multi-Tenant

## Обзор решения

**Один Vercel проект = Все демо компании**

### URL Format:
```
https://lumi-demo.vercel.app/lux-beauty-studio
https://lumi-demo.vercel.app/fitzone-gym
https://lumi-demo.vercel.app/healthplus-clinic
```

---

## 🏗️ Архитектура

```
┌─────────────────────────────────────────────────────────────┐
│   Vercel Project: "lumi-demo" (apps/salon)                  │
│   Один deployment для всех демо                             │
└─────────────────────────────────────────────────────────────┘
                            ↓
        Path-based routing: /[tenant]/
                            ↓
        ┌───────────────────┴───────────────────┐
        │                                       │
        ↓                                       ↓
   /lux-beauty-studio                      /fitzone-gym
        ↓                                       ↓
┌──────────────────────┐            ┌──────────────────────┐
│  PostgreSQL DB       │            │  PostgreSQL DB       │
│  tenant_lux-beauty   │            │  tenant_fitzone-gym  │
└──────────────────────┘            └──────────────────────┘
```

---

## ✅ Что реализовано

### 1. **Path-Based Routing**
- ✅ `apps/salon/src/app/[tenant]/page.tsx` - Catch-all route для тенантов
- ✅ `apps/salon/src/app/[tenant]/layout.tsx` - Устанавливает tenant cookie
- ✅ Middleware обновлен для извлечения tenant из path
- ✅ Приоритет: Query → Path → Cookie → Subdomain

### 2. **Admin Panel Simplification**
- ✅ `demo-provisioning.ts` упрощен - удалена логика Vercel API
- ✅ URL генерируется как: `https://lumi-demo.vercel.app/${slug}`
- ✅ Нет отдельных deployments для каждой компании
- ✅ Создание демо = только DB provisioning

### 3. **Middleware Enhancement**
- ✅ Распознает tenant из первого сегмента пути: `/tenant-slug/...`
- ✅ Игнорирует системные routes: `api`, `login`, `dashboard`, etc.
- ✅ Regex validation: `^[a-z][a-z0-9-]{2,62}$`
- ✅ Логирование в development режиме

---

## 📝 Как работает

### 1. **Пользователь переходит по ссылке:**
```
https://lumi-demo.vercel.app/lux-beauty-studio
```

### 2. **Next.js routing:**
- Попадает в `app/[tenant]/page.tsx`
- Валидируется slug через `isValidTenantSlug()`
- Устанавливается cookie через `layout.tsx`
- Редирект на `/?tenant=lux-beauty-studio`

### 3. **Middleware обработка:**
```typescript
// Извлекает tenant из пути
const pathMatch = path.match(/^\/([a-z][a-z0-9-]{2,62})(\/|$)/);
if (pathMatch && !systemRoutes.includes(pathMatch[1])) {
  tenantSlug = pathMatch[1];
  strategy = 'path';
}
```

### 4. **API запросы:**
```typescript
// Все API routes получают x-tenant-slug header
const tenantSlug = getTenantSlug();
const prisma = getPrismaForTenant(tenantSlug);
const data = await prisma.service.findMany(); // Из tenant_lux-beauty schema
```

### 5. **Frontend компоненты:**
```typescript
const { settings } = useSiteSettings(); // Автоматически использует tenant
// Данные загружаются из правильной tenant schema
```

---

## 🎯 Создание нового Demo

### **Через Admin API:**
```bash
POST /api/demo/create
{
  "name": "Lux Beauty Studio",
  "slug": "lux-beauty-studio",
  "industry": "BEAUTY",
  "ownerEmail": "owner@example.com"
}
```

### **Что происходит:**
1. ✅ Создается запись в `admin` DB (company table)
2. ✅ Создается schema `tenant_lux-beauty-studio` в PostgreSQL
3. ✅ Применяются миграции (75 SQL statements)
4. ✅ Seed данных (industry-specific: services, employees, salons)
5. ✅ Возвращается URL: `https://lumi-demo.vercel.app/lux-beauty-studio`
6. ✅ Email владельцу с ссылкой на демо

**Время создания:** ~30 секунд
**Стоимость:** $0 (бесплатный Vercel план)

---

## 🔄 Flow для пользователя

```
1. Получает email с ссылкой:
   https://lumi-demo.vercel.app/lux-beauty-studio

2. Открывает ссылку → видит полноценную панель:
   ✅ Свой брендинг (название компании)
   ✅ Услуги для своей индустрии
   ✅ Demo данные (сотрудники, записи)
   ✅ Все функции работают

3. Никаких индикаторов "demo" (если не добавим специально)
   Выглядит как production версия

4. Демо активно 7 дней, затем expires
```

---

## 🚢 Deployment на Vercel

### **Один раз настраиваем:**

1. **Создать Vercel проект** `lumi-demo`:
```bash
cd apps/salon
vercel --prod
# Выбрать имя: lumi-demo
```

2. **Настроить Environment Variables:**
```
DATABASE_URL=postgresql://...  # Shared DB для всех тенантов
NEXTAUTH_SECRET=...
NEXTAUTH_URL=https://lumi-demo.vercel.app
```

3. **Git integration:**
```bash
git remote add vercel https://github.com/oostax/lumi-main.git
# Auto-deploy on push to main
```

### **При создании нового демо:**
- ❌ НЕ нужен новый Vercel проект
- ❌ НЕ нужен новый deployment
- ❌ НЕ нужен Vercel API вызов
- ✅ Просто создается новая DB schema
- ✅ URL сразу работает: `/new-company-slug`

---

## 📊 Преимущества решения

### ✅ Масштабируемость
- **1 Vercel проект** = неограниченное количество демо
- Новое демо создается за 30 секунд (только DB)
- Не нужно ждать Vercel deployment

### ✅ Экономия
- **Бесплатный Vercel план** (до 100GB bandwidth/месяц)
- Нет необходимости в Pro плане ($20/мес)
- Один codebase = одно обновление для всех

### ✅ Простота
- Нет сложной логики с Vercel API
- Нет управления множеством проектов
- Легко отлаживать (всё в одном месте)

### ✅ Безопасность
- Полная изоляция данных через DB schemas
- Middleware проверяет tenant на каждом запросе
- Cookie защищает от случайного доступа к чужим данным

---

## 🔧 Настройка локально

### 1. **Создать тестовую tenant schema:**
```sql
-- В PostgreSQL
CREATE SCHEMA tenant_test_salon;
SET search_path TO tenant_test_salon;
-- Применить миграции из apps/salon/prisma/migrations
```

### 2. **Запустить dev сервер:**
```bash
cd apps/salon
npm run dev
```

### 3. **Открыть в браузере:**
```
http://localhost:3000/test-salon
# Должен редиректнуть на /?tenant=test-salon
# Загрузятся данные из tenant_test_salon schema
```

### 4. **Проверить middleware logs:**
```
[Tenant] Resolved from path: test-salon
[DB] Setting search_path to: tenant_test_salon
```

---

## 🐛 Troubleshooting

### **Проблема: 404 на `/tenant-slug`**
**Решение:** Убедитесь что `apps/salon/src/app/[tenant]/page.tsx` существует

### **Проблема: Данные не загружаются**
**Решение:** 
1. Проверьте что schema `tenant_slug` существует в DB
2. Проверьте что миграции применены
3. Проверьте middleware logs

### **Проблема: Tenant не распознается**
**Решение:**
1. Проверьте regex validation: slug должен начинаться с буквы
2. Slug не должен совпадать с системными routes
3. Проверьте cookie `x-tenant-slug` в DevTools

### **Проблема: Build fails**
**Решение:**
```bash
cd apps/salon
npx prisma generate
npx next build
# Пропустите prisma migrate deploy для локального билда
```

---

## 📱 Mobile/Responsive

Path-based routing отлично работает на мобильных:
```
https://lumi-demo.vercel.app/company-slug
# Одинаково хорошо на Desktop, Tablet, Mobile
```

---

## 🔐 Security Considerations

### ✅ Что защищено:
- Tenant isolation через DB schemas
- Middleware validation на каждом request
- Cookie HttpOnly для защиты от XSS
- Rate limiting (можно добавить)

### ⚠️ Рекомендации:
- Добавить rate limiting на создание демо
- Мониторинг подозрительной активности
- Regular cleanup expired demos
- Backup tenant schemas before deletion

---

## 📈 Мониторинг

### **Метрики для отслеживания:**
- Количество активных демо
- Expired demos (автоматически через cron)
- Conversion rate (demo → production)
- DB size по tenant schemas
- API errors по tenant

### **Логирование:**
```typescript
console.log(`[Demo] Created: ${slug}`);
console.log(`[Tenant] Resolved from path: ${slug}`);
console.log(`[DB] Setting search_path to: tenant_${slug}`);
```

---

## 🎉 Summary

**Было:**
- 1 компания = 1 Vercel проект ❌
- Максимум 3 компании ❌
- Сложная интеграция с Vercel API ❌
- Subdomain URL (требует Pro) ❌

**Стало:**
- 1 Vercel проект = ∞ компаний ✅
- Path-based URL (бесплатно) ✅
- Простое создание (30 сек) ✅
- Полная изоляция данных ✅

---

**Ready to deploy!** 🚀

Следующий шаг: Push на Vercel и протестировать создание demo через Admin API.
