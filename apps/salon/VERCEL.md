# Деплой на Vercel

Этот документ содержит пошаговую инструкцию по развертыванию приложения на платформе [Vercel](https://vercel.com/).

## Подготовка к деплою

### 1. Настройка репозитория

Убедитесь, что ваш проект находится в Git репозитории (GitHub, GitLab или Bitbucket). Если вы еще не инициализировали Git, выполните следующие команды:

```bash
git init
git add .
git commit -m "Initial commit"
```

### 2. Создание учетной записи на Vercel

1. Перейдите на [Vercel](https://vercel.com/signup)
2. Выберите способ создания учетной записи:
   - Email
   - GitHub
   - GitLab
   - Bitbucket
3. Следуйте инструкциям для завершения регистрации

## Деплой проекта

### Метод 1: Через веб-интерфейс

1. Войдите в свою учетную запись Vercel
2. Нажмите кнопку "New Project"
3. Импортируйте свой репозиторий:
   - Для GitHub: предоставьте доступ и выберите репозиторий
   - Для GitLab: предоставьте доступ и выберите репозиторий
   - Для Bitbucket: предоставьте доступ и выберите репозиторий
4. Настройте проект:
   - Выберите фреймворк: Next.js
   - Настройте переменные окружения:
     - `DATABASE_URL` - URL вашей базы данных PostgreSQL
     - `NEXTAUTH_SECRET` - секретный ключ для NextAuth
     - `NEXTAUTH_URL` - URL вашего деплоя (Vercel автоматически заполнит это)
     - `TELEGRAM_BOT_TOKEN` - токен вашего Telegram бота
     - `NEXT_PUBLIC_TELEGRAM_BOT_NAME` - имя вашего Telegram бота
   - Настройте команду сборки (опционально): `npm run build`
5. Нажмите "Deploy"

### Метод 2: Через Vercel CLI

1. Установите Vercel CLI:

```bash
npm install -g vercel
```

2. Войдите в свою учетную запись Vercel:

```bash
vercel login
```

3. Разверните проект:

```bash
vercel
```

4. Следуйте инструкциям на экране:
   - Подтвердите каталог проекта
   - Подтвердите, что это Next.js проект
   - Выберите окружение (Development, Preview, Production)
   - Введите переменные окружения, когда будет предложено

### Метод 3: Интеграция с GitHub

1. В интерфейсе Vercel перейдите в раздел "Git Integrations"
2. Выберите GitHub и установите интеграцию
3. Выберите репозиторий, который вы хотите связать с Vercel
4. Настройте автоматический деплой при push в main/master ветку

## После деплоя

### 1. Настройка базы данных

1. Убедитесь, что ваш `DATABASE_URL` указывает на доступную базу данных
2. Выполните миграции (если необходимо):

```bash
# В локальном терминале
npx prisma migrate deploy
```

### 2. Интеграция с Telegram Mini App

1. В настройках своего бота через [@BotFather](https://t.me/botfather):
   - Введите команду `/newapp`
   - Выберите вашего бота
   - Укажите название и описание мини-приложения
   - Загрузите изображение для меню бота
   - Укажите URL вашего приложения на Vercel:
     - `https://your-app.vercel.app/tg`

### 3. Проверка деплоя

1. Перейдите по URL вашего деплоя
2. Убедитесь, что все функции работают корректно
3. Проверьте доступность приложения через Telegram

## Обновление приложения

### Автоматическое обновление

Если вы настроили интеграцию с GitHub, ваше приложение будет автоматически обновляться при каждом push в основную ветку.

### Ручное обновление

Для ручного обновления используйте Vercel CLI:

```bash
vercel --prod
```

## Отладка развернутого приложения

### Просмотр логов

1. В веб-интерфейсе Vercel:
   - Перейдите в ваш проект
   - Выберите вкладку "Deployments"
   - Выберите нужный деплой
   - Перейдите на вкладку "Logs"

2. Через Vercel CLI:

```bash
vercel logs
```

### Переменные окружения

Для обновления переменных окружения:

1. В веб-интерфейсе:
   - Перейдите в ваш проект
   - Выберите вкладку "Settings"
   - Выберите раздел "Environment Variables"

2. Через Vercel CLI:

```bash
vercel env add
```

## Важные рекомендации

1. **Всегда используйте SSL соединение для базы данных**
2. **Никогда не храните секретные ключи в репозитории**
3. **Периодически делайте резервное копирование базы данных**
4. **Настройте домен для вашего приложения через настройки Vercel**
5. **Используйте Vercel Analytics для мониторинга производительности**

## Полезные ссылки

- [Документация Vercel](https://vercel.com/docs)
- [Документация Next.js для Vercel](https://nextjs.org/docs/deployment)
- [Документация Telegram Mini Apps](https://core.telegram.org/bots/webapps)
- [Документация Prisma Deploy](https://www.prisma.io/docs/guides/deployment)

## Setting Up Vercel Blob Storage

For reliable image uploads and display across all devices, this application uses Vercel Blob Storage. Follow these steps to set it up:

1. Navigate to your project dashboard in Vercel
2. Go to the "Storage" tab
3. Click "Connect Database" 
4. Select "Blob" and click "Continue"
5. Create a new Blob store with the name "Salon Images"
6. Copy the generated `BLOB_READ_WRITE_TOKEN` value
7. Add this token to your environment variables:
   - In development: Add to your `.env` file
   - In production: Add via Vercel dashboard → Settings → Environment Variables

```
BLOB_READ_WRITE_TOKEN=your-token-here
```

After setting up Blob storage, all images uploaded through the admin interface will be stored in Vercel's CDN, ensuring consistent display across all devices. 