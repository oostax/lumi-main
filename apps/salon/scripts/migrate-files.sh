#!/bin/bash

# Скрипт для миграции файлов с Vercel Blob Storage на VPS
# Использование: ./migrate-files.sh <blob-token> <vps-storage-path> <vps-base-url>

set -e

BLOB_TOKEN=$1
VPS_STORAGE_PATH=$2
VPS_BASE_URL=$3

if [ -z "$BLOB_TOKEN" ] || [ -z "$VPS_STORAGE_PATH" ] || [ -z "$VPS_BASE_URL" ]; then
    echo "Usage: $0 <blob-token> <vps-storage-path> <vps-base-url>"
    exit 1
fi

echo "📁 Starting file migration..."

# Создаем директорию для хранения файлов
mkdir -p $VPS_STORAGE_PATH

# Используем Node.js скрипт для миграции файлов
# Это более удобно чем чистый bash для работы с Vercel Blob API
node <<EOF
const https = require('https');
const fs = require('fs');
const path = require('path');

const BLOB_TOKEN = process.env.BLOB_TOKEN || '$BLOB_TOKEN';
const VPS_STORAGE_PATH = '$VPS_STORAGE_PATH';
const VPS_BASE_URL = '$VPS_BASE_URL';

async function migrateFiles() {
    try {
        // Получаем список всех файлов из Vercel Blob
        const listResponse = await fetch('https://blob.vercel-storage.com', {
            method: 'GET',
            headers: {
                'Authorization': \`Bearer \${BLOB_TOKEN}\`,
            },
        });

        if (!listResponse.ok) {
            throw new Error(\`Failed to list files: \${listResponse.statusText}\`);
        }

        const files = await listResponse.json();
        console.log(\`Found \${files.length} files to migrate\`);

        // Скачиваем и сохраняем каждый файл
        for (const file of files) {
            const filePath = path.join(VPS_STORAGE_PATH, file.pathname);
            const dir = path.dirname(filePath);
            
            // Создаем директорию если не существует
            fs.mkdirSync(dir, { recursive: true });

            // Скачиваем файл
            const fileResponse = await fetch(file.url);
            if (!fileResponse.ok) {
                console.error(\`Failed to download \${file.pathname}\`);
                continue;
            }

            const buffer = await fileResponse.arrayBuffer();
            fs.writeFileSync(filePath, Buffer.from(buffer));
            
            console.log(\`Migrated: \${file.pathname}\`);
        }

        console.log('✅ File migration completed!');
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrateFiles();
EOF

echo "✅ File migration script completed!"



