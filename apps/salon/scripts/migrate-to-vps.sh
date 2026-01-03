#!/bin/bash

# Скрипт для развертывания salon_app на VPS
# Использование: ./migrate-to-vps.sh <company-slug> <database-url> <base-url>

set -e

COMPANY_SLUG=$1
DATABASE_URL=$2
BASE_URL=$3
STORAGE_TYPE=${4:-local}
STORAGE_PATH=${5:-/var/www/salon-app/public/uploads}

if [ -z "$COMPANY_SLUG" ] || [ -z "$DATABASE_URL" ] || [ -z "$BASE_URL" ]; then
    echo "Usage: $0 <company-slug> <database-url> <base-url> [storage-type] [storage-path]"
    exit 1
fi

echo "🚀 Starting deployment for company: $COMPANY_SLUG"

# 1. Создание директорий
echo "📁 Creating directories..."
mkdir -p /var/www/salon-app
mkdir -p $STORAGE_PATH
mkdir -p /var/log/salon-app

# 2. Клонирование репозитория (если еще не клонирован)
if [ ! -d "/var/www/salon-app/.git" ]; then
    echo "📦 Cloning repository..."
    cd /var/www/salon-app
    git clone <repository-url> .
else
    echo "🔄 Pulling latest changes..."
    cd /var/www/salon-app
    git pull
fi

# 3. Установка зависимостей
echo "📦 Installing dependencies..."
npm install --production

# 4. Настройка переменных окружения
echo "⚙️ Configuring environment..."
cat > .env <<EOF
DATABASE_URL="$DATABASE_URL"
NEXTAUTH_SECRET=$(openssl rand -base64 32)
NEXTAUTH_URL="$BASE_URL"
STORAGE_TYPE="$STORAGE_TYPE"
STORAGE_PATH="$STORAGE_PATH"
NEXT_PUBLIC_APP_URL="$BASE_URL"
NODE_ENV=production
EOF

# 5. Генерация Prisma Client
echo "🔧 Generating Prisma Client..."
npx prisma generate

# 6. Применение миграций
echo "🔄 Applying database migrations..."
npx prisma migrate deploy

# 7. Сборка приложения
echo "🏗️ Building application..."
npm run build

# 8. Настройка PM2
echo "🔧 Setting up PM2..."
cat > ecosystem.config.js <<EOF
module.exports = {
  apps: [{
    name: 'salon-app-$COMPANY_SLUG',
    script: 'node_modules/next/dist/bin/next',
    args: 'start -p 3000',
    cwd: '/var/www/salon-app',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: '/var/log/salon-app/error.log',
    out_file: '/var/log/salon-app/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
EOF

# 9. Запуск приложения через PM2
echo "▶️ Starting application..."
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# 10. Настройка Nginx (опционально)
if command -v nginx &> /dev/null; then
    echo "🌐 Configuring Nginx..."
    cat > /etc/nginx/sites-available/salon-app-$COMPANY_SLUG <<EOF
server {
    listen 80;
    server_name ${BASE_URL#https://};

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

    ln -sf /etc/nginx/sites-available/salon-app-$COMPANY_SLUG /etc/nginx/sites-enabled/
    nginx -t && systemctl reload nginx
fi

echo "✅ Deployment completed successfully!"
echo "📍 Application URL: $BASE_URL"
echo "📊 Check status: pm2 status"



