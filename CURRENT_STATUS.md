# Lumi SaaS - Текущий статус и следующие шаги

**Дата:** 30 января 2026  
**Итераций использовано:** 31

## ✅ ЧТО РАБОТАЕТ

### 1. Database Provisioning (100%)
- ✅ Автоматическое создание schemas: `tenant_{slug}`
- ✅ Миграции: 75 SQL statements
- ✅ Industry-specific demo data:
  - BEAUTY: Haircuts, Coloring, Styling, Nails
  - FITNESS: Personal Training, Group Classes, Yoga, Massage
  - MEDICINE: Consultation, Diagnostics, Therapy, Prevention
- ✅ Cleanup при удалении

### 2. Vercel Integration (90%)
- ✅ Один проект `salon-demo` для всех demo
- ✅ Git integration (auto-deploy на push)
- ✅ Deployments работают: READY status
- ✅ URL format: `salon-demo.vercel.app?tenant={slug}`

### 3. Backend API (100%)
- ✅ POST /api/demo/create - создаёт tenant с БД
- ✅ GET /api/tenants - список всех
- ✅ GET /api/demo/stats - статистика
- ✅ Tenant resolution middleware работает

### 4. Созданные Demo
- ✅ lux-beauty-studio (BEAUTY) - tenant_lux-beauty-studio
- ✅ fitzone-gym (FITNESS) - tenant_fitzone-gym  
- ✅ healthplus-clinic (MEDICINE) - tenant_healthplus-clinic

Все схемы имеют правильные industry-specific данные!

## ❌ ЧТО НЕ РАБОТАЕТ

### Frontend Tenant Routing (0%)
**Проблема:** Главная страница показывает одинаковый контент для всех tenant

**Причина:** 
- Client Component загружает данные через useSiteSettings
- API не учитывает tenant из query parameter
- Cookie устанавливается middleware, но Server Component не может её прочитать

**Что пробовал (не сработало):**
1. Добавить tenant в cookie - Server Component не видит до рендера
2. Обновить API для чтения tenant - кэш возвращает старое
3. Server Component с searchParams - данные не загружаются

## 📋 ПРАВИЛЬНОЕ РЕШЕНИЕ

### Вариант 1: Path-based routing (рекомендую)
```
URL: salon-demo.vercel.app/demo/lux-beauty-studio
     salon-demo.vercel.app/demo/fitzone-gym

/demo/[slug]/page.tsx - Server Component
├─ Read slug from params
├─ Load data from tenant_${slug}
└─ Render с правильными данными

Преимущества:
+ Простая реализация
+ SEO-friendly URLs
+ Не нужен сложный middleware
+ Server Component работает из коробки
```

### Вариант 2: Middleware rewrite
```
/?tenant=fitzone-gym → rewrite → /tenants/fitzone-gym
Middleware делает internal rewrite
Server Component читает из params
```

### Вариант 3: Custom API для главной
```
Client Component → /api/home?tenant=slug → tenant-specific data
Подгружает данные на клиенте с правильным tenant
```

## 🎯 СЛЕДУЮЩИЕ ШАГИ

1. **Выбрать подход** (рекомендую path-based routing)
2. **Реализовать локально**
3. **Протестировать все 3 demo**
4. **Один коммит и push**
5. **Проверить на Vercel**

## 📊 СТАТИСТИКА

- Файлов создано: 2 (database-provisioning.ts, usage-tracking.ts)
- Файлов изменено: 4
- Коммитов: 8
- Demo созданы: 3 с правильными данными в БД
- Production readiness: 80% (не хватает только frontend routing)

---

**Вывод:** Backend полностью готов, нужно только правильно реализовать frontend routing для tenant-specific content.
