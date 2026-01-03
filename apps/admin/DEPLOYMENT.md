# Документация по развертыванию и миграции

## Обзор

Система поддерживает два типа развертывания:
1. **Vercel** (тестовое окружение) - для тестирования и настройки
2. **VPS** (продакшн) - для финального развертывания на собственном сервере

Также поддерживается автоматическая миграция данных с Vercel на VPS.

## Настройка переменных окружения

### Для lumi-admin

```env
# Database
DATABASE_URL="postgresql://..."

# Vercel API
VERCEL_TOKEN="your-vercel-token"
VERCEL_TEAM_ID="your-team-id" # Опционально

# Encryption (для шифрования SSH ключей)
ENCRYPTION_KEY="your-32-byte-hex-key" # Сгенерируйте через: openssl rand -hex 32

# VPS Storage Path
VPS_STORAGE_PATH="/var/www/salon-app/public/uploads"

# Blob Storage (для миграции файлов)
BLOB_READ_WRITE_TOKEN="your-blob-token"

# Repository URL (для деплоя на VPS)
SALON_APP_REPO_URL="https://github.com/your-org/salon_app.git"
```

## Развертывание на Vercel

### Через UI

1. Перейдите на страницу компании
2. Нажмите "Управление развертыванием"
3. В разделе "Деплой на Vercel" нажмите "Деплой на Vercel"
4. Дождитесь завершения деплоя

### Через API

```bash
POST /api/deploy/vercel
{
  "companyId": "company-id"
}
```

### Что происходит при деплое:

1. Создается проект на Vercel
2. Настраиваются переменные окружения:
   - `DATABASE_URL`
   - `NEXTAUTH_SECRET`
   - `NEXTAUTH_URL`
   - `STORAGE_TYPE=vercel`
3. Проект подключается к Git репозиторию (если настроен)
4. Запускается автоматический деплой

## Развертывание на VPS

### Требования на VPS сервере:

- Node.js 18+
- PostgreSQL
- PM2 (`npm install -g pm2`)
- Git
- Nginx (опционально, для reverse proxy)

### Подготовка SSH доступа:

1. Сгенерируйте SSH ключ:
```bash
ssh-keygen -t rsa -b 4096 -C "deployment@lumi-admin"
```

2. Добавьте публичный ключ на VPS сервер:
```bash
ssh-copy-id -i ~/.ssh/id_rsa.pub user@your-vps-server.com
```

3. Убедитесь, что можете подключиться:
```bash
ssh user@your-vps-server.com
```

### Через UI

1. Перейдите на страницу компании
2. Нажмите "Управление развертыванием"
3. В разделе "Миграция на VPS" заполните:
   - SSH Host (IP или домен)
   - SSH User (обычно `root`)
   - SSH Private Key (приватный ключ в формате OpenSSH)
   - Base URL (https://your-domain.com)
   - Database URL (PostgreSQL connection string)
4. Нажмите "Деплой на VPS"

### Через API

```bash
POST /api/deploy/vps
{
  "companyId": "company-id",
  "vpsConfig": {
    "host": "your-vps-server.com",
    "user": "root",
    "sshKey": "-----BEGIN RSA PRIVATE KEY-----...",
    "baseUrl": "https://your-domain.com",
    "databaseUrl": "postgresql://user:password@host:5432/dbname"
  }
}
```

### Что происходит при деплое:

1. Подключение к VPS по SSH
2. Создание директорий
3. Клонирование репозитория
4. Установка зависимостей
5. Настройка переменных окружения
6. Генерация Prisma Client
7. Применение миграций БД
8. Сборка приложения
9. Настройка PM2
10. Запуск приложения

## Миграция с Vercel на VPS

### Автоматическая миграция

Миграция включает:
1. Экспорт данных из БД Vercel
2. Импорт данных в БД VPS
3. Валидация миграции
4. Миграция файлов с Vercel Blob Storage на VPS
5. Обновление URL в БД

### Через UI

1. Убедитесь, что компания развернута на Vercel
2. Перейдите на страницу "Управление развертыванием"
3. Заполните конфигурацию VPS (см. выше)
4. Нажмите "Запустить миграцию на VPS"
5. Следите за прогрессом миграции

### Через API

```bash
POST /api/migrate
{
  "companyId": "company-id",
  "vpsDatabaseUrl": "postgresql://user:password@host:5432/dbname",
  "vpsBaseUrl": "https://your-domain.com",
  "blobToken": "your-blob-token" # Опционально, если не задан в env
}
```

### Проверка статуса миграции

```bash
GET /api/migrate?companyId=company-id
```

## Безопасность

### Шифрование SSH ключей

SSH ключи автоматически шифруются перед сохранением в БД с помощью AES-256-GCM.

Для генерации ключа шифрования:
```bash
openssl rand -hex 32
```

Сохраните его в переменной окружения `ENCRYPTION_KEY`.

### Переменные окружения

Все чувствительные данные (пароли, ключи, токены) хранятся в зашифрованном виде в базе данных.

## Мониторинг деплоя

### Статус деплоя Vercel

```bash
GET /api/deploy/vercel?companyId=company-id
```

Возвращает:
- `deployed`: boolean
- `state`: статус деплоя (BUILDING, READY, ERROR, etc.)
- `url`: URL деплоя
- `deploymentId`: ID деплоя

### Статус деплоя VPS

```bash
GET /api/deploy/vps?companyId=company-id
```

Возвращает:
- `deployed`: boolean
- `url`: URL сервера
- `status`: HTTP статус

## Устранение неполадок

### Ошибка подключения к VPS

1. Проверьте доступность сервера:
```bash
ping your-vps-server.com
```

2. Проверьте SSH подключение:
```bash
ssh user@your-vps-server.com
```

3. Убедитесь, что SSH ключ правильный и добавлен на сервер

### Ошибка миграции БД

1. Проверьте доступность обеих БД
2. Убедитесь, что у пользователя БД есть права на создание таблиц
3. Проверьте логи миграции в UI

### Ошибка миграции файлов

1. Проверьте токен Vercel Blob Storage
2. Убедитесь, что на VPS достаточно места
3. Проверьте права доступа к директории хранения файлов

## Скрипты для VPS

В проекте `salon_app` есть готовые скрипты для миграции:

- `scripts/migrate-to-vps.sh` - деплой на VPS
- `scripts/migrate-files.sh` - миграция файлов

Использование:
```bash
./scripts/migrate-to-vps.sh company-slug database-url base-url
./scripts/migrate-files.sh blob-token vps-storage-path vps-base-url
```

## Поддержка хранилища файлов

Система поддерживает два типа хранилища:

1. **Vercel Blob Storage** (для Vercel деплоев)
2. **Локальное хранилище** (для VPS)

Тип хранилища определяется переменной окружения `STORAGE_TYPE`:
- `vercel` - использует Vercel Blob Storage
- `local` или `vps` - использует локальное файловое хранилище

При миграции файлы автоматически копируются с Vercel Blob на локальное хранилище VPS, и URL в БД обновляются.



