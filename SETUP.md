# Setup Guide - GitHub, Vercel, Supabase

Полная пошаговая инструкция для развертывания Lumi SaaS.

## Архитектура

```
GitHub (oostax/lumi-main)
  ├─ apps/admin  (Vercel деплой, общая админка)
  └─ apps/salon  (Vercel деплой x N тенантов)

Databases (Supabase → PostgreSQL)
  ├─ lumi-admin project   (общая БД админки)
  └─ tenant-* projects    (отдельный Supabase-проект и schema_<> для каждой компании)
```

## Шаг 1: GitHub Setup (5 мин)

### 1.1 Создать репозиторий

```bash
# Перейти на https://github.com/new
# Параметры:
# - Owner: @oostax (организация)
# - Name: lumi-main
# - Private: YES
# - НЕ инициализировать с README, .gitignore, LICENSE
```

### 1.2 Добавить remote и первый коммит

```bash
cd /Users/sergey/Desktop/projects/main_lumi

# Добавить remote
git remote add origin https://github.com/oostax/lumi-main.git
git remote -v  # Проверить

# Первый коммит
git add .
git commit -m "Initial commit: Lumi monorepo

- Admin panel for managing companies
- Salon app multi-tenant application
- pnpm workspaces + Turbo

Co-Authored-By: Warp <agent@warp.dev>"

# Push на GitHub
git branch -M main
git push -u origin main
```

## Шаг 2: Supabase Database Setup (15 мин)

### 2.1 Создать admin database

```bash
# Перейти на https://supabase.com/dashboard
# Создать project "lumi-admin"
# Settings → Database → Connection string → URI
# Скопировать (выбрать "PostgreSQL" если спросит)
```

### 2.2 Добавить в .env

```bash
cd /Users/sergey/Desktop/projects/main_lumi/apps/admin

# Создать .env из примера
cp .env.example .env

# Добавить в .env:
DATABASE_URL="postgresql://..." # Скопировать из Supabase
SUPABASE_URL="https://xxxxx.supabase.co"  # Из https://supabase.com/dashboard
SUPABASE_ANON_KEY="eyJxxxxx"  # Из Project Settings → API
SUPABASE_SERVICE_KEY="eyJxxxxx"  # Secret key из Project Settings
```

### 2.3 Инициализировать schema

```bash
cd apps/admin
pnpm install  # Если еще не установлено
pnpm db:push   # Применить schema
pnpm db:seed   # Заполнить тестовыми данными
```

## Шаг 3: Vercel Setup (20 мин)

### 3.1 Создать первый проект (Admin)

```bash
# Перейти на https://vercel.com/dashboard
# Нажать "Add New" → "Project"
# Параметры:
# - Import: oostax/lumi-main
# - Framework: Next.js
# - Root Directory: apps/admin
# - Build Command: pnpm install --frozen-lockfile && pnpm build
```

### 3.2 Добавить Environment Variables

```
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=<generate: openssl rand -base64 32>
NEXTAUTH_URL=https://lumi-admin-*.vercel.app
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJxxxxx
SUPABASE_SERVICE_KEY=eyJxxxxx
VERCEL_TOKEN=vercel_xxxxx
VERCEL_TEAM_ID=team_xxxxx (опционально)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=app-password (из https://myaccount.google.com/apppasswords)
SMTP_FROM=noreply@lumi.local
SALON_APP_URL=https://salon-demo-*.vercel.app
```

### 3.3 Деплой

```bash
# Нажать "Deploy"
# Дождаться завершения (2-3 минуты)
# Заметить URL: lumi-admin-xxxxx.vercel.app
```

### 3.4 Создать второй проект (Salon Demo)

```bash
# Повторить шаги 3.1-3.3 но:
# - Root Directory: apps/salon
# - DATABASE_URL: postgresql://... (другая БД для тестирования)
# Результат: salon-demo-xxxxx.vercel.app
```

## Шаг 4: Локальное тестирование (10 мин)

### 4.1 Копировать .env.example для salon

```bash
cd apps/salon
cp .env.example .env

# Добавить в .env:
DATABASE_URL="postgresql://..."  # Тестовая БД
NEXTAUTH_SECRET="same-as-admin-or-different"
NEXTAUTH_URL="http://localhost:3000"
```

### 4.2 Запустить в dev режиме

```bash
cd /Users/sergey/Desktop/projects/main_lumi

# Установить зависимости (если еще не установлено)
pnpm install

# Запустить оба приложения
pnpm dev

# Проверить в браузере:
# - Admin: http://localhost:3001
# - Salon: http://localhost:3000
```

## Шаг 5: Verify Deployments (5 мин)

```bash
# Посетить приложения на Vercel:
# - Admin: https://lumi-admin-xxxxx.vercel.app
# - Salon: https://salon-demo-xxxxx.vercel.app

# Проверить что работают и логины функционируют
```

## Шаг 6: GitHub Branch Protection (5 мин)

```bash
# Перейти на https://github.com/oostax/lumi-main/settings/branches
# Add rule for main branch
# Включить:
# ✅ Require pull request reviews (1)
# ✅ Require status checks to pass
# ✅ Require branches to be up to date
# ✅ Dismiss stale reviews
```

## Environment Variables Reference

### Admin (.env)

```env
# DATABASE (Supabase project for admin panel)
DATABASE_URL=postgresql://username:password@host:5432/postgres

# AUTH
NEXTAUTH_SECRET=<generate-with-openssl>
NEXTAUTH_URL=http://localhost:3001

# SUPABASE (for creating tenant projects)
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJxxxxx
SUPABASE_SERVICE_KEY=eyJxxxxx
SUPABASE_REGION=eu-central-1

# VERCEL (for deploying salons)
VERCEL_TOKEN=vercel_xxxxx
VERCEL_TEAM_ID=team_xxxxx

# EMAIL
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=app-password
SMTP_FROM=noreply@lumi.local

# SALON
SALON_APP_URL=http://localhost:3000
```

### Salon (.env)

```env
# DATABASE (injected by admin during deployment)
DATABASE_URL=postgresql://username:password@host:5432/tenant_db

# AUTH
NEXTAUTH_SECRET=<same-or-different>
NEXTAUTH_URL=http://localhost:3000

# OPTIONAL
TELEGRAM_BOT_TOKEN=
TELEGRAM_ADMIN_CHAT_ID=
```

## Commands Reference

```bash
# Development
pnpm dev                    # Start both apps
pnpm dev --filter=admin     # Only admin
pnpm dev --filter=salon     # Only salon

# Build
pnpm build                  # Build both

# Linting
pnpm lint                   # Check all apps
pnpm format                 # Format code

# Database (from apps/admin)
pnpm db:push                # Apply schema
pnpm db:migrate             # Create migration
pnpm db:studio              # Open Prisma UI
pnpm db:seed                # Seed data
```

## Troubleshooting

### "DATABASE_URL not set"
```bash
# Убедиться что .env файл существует в apps/admin и apps/salon
# Убедиться что DATABASE_URL скопирована из Supabase (Connection string → URI)
```

### "Port 3000 already in use"
```bash
lsof -ti:3000 | xargs kill -9
lsof -ti:3001 | xargs kill -9
pnpm dev
```

### "Vercel build failed"
```bash
# Проверить Environment Variables в Vercel dashboard
# Убедиться что Root Directory правильно указана (apps/admin или apps/salon)
# Проверить локально: pnpm build
```

### "Prisma client generation failed"
```bash
cd apps/admin
pnpm db:generate
# или
rm -rf node_modules/.prisma
pnpm install
```

## Next Steps

1. ✅ GitHub репозиторий создан и запушен
2. ✅ Supabase проекты созданы (админка + первый tenant)
3. ✅ Vercel проекты созданы
4. ⏭ Создать первого заказчика через админку
5. ⏭ Развернуть его салон/клинику на отдельный Vercel проект
6. ⏭ Тестирование и обратная связь

## Support

- Проверить [ROADMAP.md](ROADMAP.md) для плана развития
- Проверить `apps/admin/README.md` для деталей админки
- Проверить `apps/salon/README.md` для деталей салона
