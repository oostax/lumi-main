# Lumi Admin - Панель Управления

Административная панель для управления компаниями-клиентами Lumi и автоматического развертывания отдельных инстансов salon_app.

## 🎯 Основные возможности

- **Управление компаниями**: Создание, просмотр, редактирование и удаление компаний
- **Автоматизация развертывания**: Автоматическое создание БД и деплой на Vercel
- **Управление подписками**: Отслеживание статусов (TRIAL, ACTIVE, SUSPENDED)
- **Статистика**: Общая статистика по всем компаниям
- **Аутентификация**: Защита всех роутов через NextAuth

## 🚀 Быстрый старт

### 1. Установка зависимостей

```bash
npm install --legacy-peer-deps
```

> **Примечание:** Используем `--legacy-peer-deps` для совместимости пакетов

### 2. Настройка переменных окружения

Скопируйте `.env.example` в `.env` и заполните:

```env
# Database для lumi-admin
DATABASE_URL="postgresql://user:password@localhost:5432/lumi_control"

# NextAuth
NEXTAUTH_SECRET="your-secret-here"
NEXTAUTH_URL="http://localhost:3001"

# Vercel API
VERCEL_TOKEN="your-vercel-token"
VERCEL_TEAM_ID="your-team-id"  # опционально, если используете Vercel Team

# Supabase (PostgreSQL for admin + tenants)
SUPABASE_URL="https://xxxxx.supabase.co"
SUPABASE_ANON_KEY="public-anon-key"
SUPABASE_SERVICE_KEY="service-role-key"
SUPABASE_REGION="eu-central-1"
```

### 3. Настройка базы данных

```bash
# Создать и применить миграции
npm run db:push

# Или использовать миграции
npm run db:migrate
```

### 4. Создание первого админ-пользователя

Создайте пользователя напрямую в базе данных:

```sql
INSERT INTO "User" (id, email, password, name, role)
VALUES (
  'cuid-here',
  'admin@lumi.ru',
  '$2a$10$hashed-password-here', -- bcrypt hash пароля
  'Admin',
  'ADMIN'
);
```

Или используйте скрипт (TODO: создать seed скрипт)

### 5. Запуск

```bash
npm run dev
```

Приложение будет доступно на `http://localhost:3001`

## 📁 Структура проекта

```
lumi-admin/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/  # NextAuth endpoints
│   │   │   ├── companies/           # CRUD API для компаний
│   │   │   └── deploy/              # API развертывания
│   │   ├── dashboard/               # Главная страница
│   │   ├── companies/               # Список и детали компаний
│   │   ├── onboarding/              # Форма добавления компании
│   │   └── login/                   # Страница входа
│   ├── components/
│   │   ├── ui/                      # Shadcn UI компоненты
│   │   ├── status-badge.tsx         # Бейджи статусов
│   │   └── plan-badge.tsx           # Бейджи планов
│   ├── lib/
│   │   ├── auth.ts                  # Конфигурация NextAuth
│   │   ├── prisma.ts                # Prisma клиент
│   │   ├── deployment.ts            # Логика развертывания
│   │   └── utils.ts                 # Утилиты
│   └── types/                       # TypeScript типы
├── prisma/
│   └── schema.prisma                # Схема БД
└── package.json
```

## 🔑 API Endpoints

### Компании

- `GET /api/companies` - Получить список компаний
- `POST /api/companies` - Создать компанию
- `GET /api/companies/[id]` - Получить детали
- `PATCH /api/companies/[id]` - Обновить компанию
- `DELETE /api/companies/[id]` - Удалить компанию
- `GET /api/companies/check-slug?slug=xxx` - Проверить slug
- `GET /api/companies/stats` - Статистика

### Развертывание

- `POST /api/deploy` - Запустить процесс развертывания

## 🗄️ База данных

### Модель Company

```prisma
model Company {
  id          String   @id @default(cuid())
  name        String
  slug        String   @unique
  
  instanceUrl String?
  databaseUrl String?
  deploymentStatus DeploymentStatus
  
  plan        Plan
  status      Status
  trialEndsAt DateTime?
  
  adminName   String
  adminEmail  String
  adminPhone  String
  
  salonsCount     Int
  employeesCount  Int
  clientsCount    Int
  
  tempAdminPassword String?
  
  createdAt   DateTime
  updatedAt   DateTime
}
```

## 🚀 Процесс развертывания

Когда создается новая компания, система автоматически:

1. **Создает отдельный Supabase-проект и schema_<>** через Supabase Management API
2. **Применяет Prisma schema** к tenant-БД (через `prisma db push` во время билда салонного приложения)
3. **Создает проект на Vercel** с нужными переменными окружения
4. **Деплоит salon_app** на домен вида {slug}.vercel.app
5. **Создает demo admin-доступы** для входа в салон
6. **Отправляет email** админу компании с доступами

## 📊 Статусы

### Plan (План подписки)
- `FREE` - Бесплатный
- `PROFESSIONAL` - Профессионал
- `BUSINESS` - Бизнес
- `ENTERPRISE` - Корпоративный

### Status (Статус подписки)
- `TRIAL` - Пробный период
- `ACTIVE` - Активная
- `PAST_DUE` - Просроченный платеж
- `SUSPENDED` - Приостановлено
- `CANCELED` - Отменено

### DeploymentStatus (Статус развертывания)
- `PENDING` - Ожидает
- `DEPLOYING` - В процессе
- `DEPLOYED` - Развернуто
- `FAILED` - Ошибка

## 🔐 Безопасность

- Все роуты защищены через NextAuth middleware
- Пароли хэшируются через bcrypt
- Database URLs хранятся в зашифрованном виде
- Временные пароли генерируются случайно

## 🛠️ Разработка

### Доступные команды

```bash
npm run dev           # Запуск в dev режиме (порт 3001)
npm run build         # Сборка для production
npm run start         # Запуск production версии
npm run lint          # Проверка кода
npm run db:generate   # Генерация Prisma клиента
npm run db:push       # Применение изменений схемы
npm run db:migrate    # Создание миграции
npm run db:studio     # Prisma Studio
```

## 📝 TODO

- [ ] Создать seed скрипт для первого админа
- [ ] Реализовать отправку email через nodemailer
- [ ] Добавить job queue для развертывания (Bull/BullMQ)
- [ ] Реализовать редактирование компании
- [ ] Добавить подтверждение при удалении
- [ ] Реализовать фильтрацию и поиск компаний
- [ ] Добавить пагинацию для больших списков
- [ ] Создать dashboard с графиками
- [ ] Добавить логи развертывания
- [ ] Реализовать webhook для обновлений от Vercel

## 📄 Лицензия

Proprietary - Только для внутреннего использования командой Lumi

