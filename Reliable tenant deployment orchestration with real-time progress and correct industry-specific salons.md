# Цель
Сделать оркестратор деплоя действительно надёжным и прозрачным:
* Реальный поэтапный прогресс \(без «всё разом в конце»\)\.
* Статус компании в админке синхронизирован с реальным статусом деплоя на Vercel \(READY / ошибка\)\.
* Авто‑аккаунты Supabase/Vercel работают без ручных костылей\.
* Витрина салона/клиники в `apps/salon` корректно подстраивается под выбранную индустрию \(MEDICINE, BEAUTY и т\.д\.\)\.
# Текущее состояние \(кратко\)
* `POST /api/deploy/orchestrate` — длинный синхронный эндпоинт, который выполняет **всю** оркестрацию за один HTTP‑запрос и только в конце возвращает JSON c `logs`\.
* Фронтенд \(`DeploymentPage`\) показывает модалку прогресса, но меняет шаги только после завершения запроса, на основе логов \(`inferStepIndexFromLogs`\)\. В реальном времени шаги не двигаются\.
* `deploymentStatus` компании переводится в `DEPLOYED` сразу после успешного вызова Vercel API, без ожидания статуса `READY` на стороне Vercel\.
* Для Supabase:
    * проект создаётся через Management API;
    * session pooler host сейчас строится как `aws-1-<region>.pooler.supabase.com` по `SUPABASE_REGION`;
    * есть ретрай логика для ошибки `Tenant or user not found`\.
* Для Vercel:
    * при auto‑аккаунтах появился выбор токена из `VercelAccount`, но прогресс по шагам и финальный статус не учитывают реальный статус билда \(Building/Ready/Error\)\.
* Индустрии:
    * компания хранит поле `industry` \(BEAUTY, MEDICINE, \.\.\.\);
    * при деплое в Vercel выставляется `COMPANY_INDUSTRY` в env;
    * salon‑приложение использует `/api/config/industry` и `getIndustryConfig`, но лендинг по умолчанию визуально заточен под beauty, и для MEDICINE не всегда видно, что это отдельный шаблон\.
# Основные проблемы
1. **Прогресс‑бар не отражает реальное состояние** — шаги меняются только по завершении оркестрации\.
2. **Статус компании «Развернуто» не гарантирует, что билд на Vercel действительно READY**\.
3. **Авто‑аккаунты Vercel и Supabase долгое время опирались на предположения \(паттерны хостов, выбор токенов\)**; надо довести до полностью надёжного поведения\.
4. **Индустрия MEDICINE может отображать beauty‑лендинг**, что ломает ожидания от шаблонов\.
# Предлагаемый подход \(высокоуровнево\)
1. Ввести сущность `DeploymentJob` и разнести "орchestration state" и "company state"\.
2. Сделать оркестратор записывающим прогресс в `DeploymentJob` шаг за шагом\.
3. Вернуть из `/api/deploy/orchestrate` лёгкий ответ с `deploymentId` и сразу открыть модалку прогресса\.
4. Реализовать endpoint `/api/deploy/status?deploymentId=...`, который читает `DeploymentJob` и отдаёт шаги, статус и логи\.
5. На фронте переписать `DeploymentPage`, чтобы она опрашивала статус по таймеру и обновляла шаги "в онлайне"\.
6. Добавить фоновый шаг/пуллинг статуса последнего деплоя на Vercel, чтобы выставлять `deploymentStatus=DEPLOYED` и зелёный статус только после `READY`\.
7. Перепроверить пайплайн environment‑переменных `COMPANY_INDUSTRY`, исправить кейсы, когда MEDICINE получает beauty‑витрину, и добавить авто‑тест/диагностику\.
# Детальный план
## 1\. Модель DeploymentJob в Prisma
1. Добавить в `apps/admin/prisma/schema.prisma` новую модель:
    * `DeploymentJob` с полями:
        * `id: String @id @default(cuid())`
        * `companyId: String` \+ связь `company` \(Company\)
        * `status: JobStatus` \(enum: PENDING, RUNNING, SUCCESS, FAILED\)
        * `currentStep: String` \(id шага: `accounts`, `supabase-create`, `supabase-wait`, `db-setup`, `vercel`, `email`\)
        * `steps: Json` \(массив структур вида `{ id, status, startedAt, finishedAt, error? }`\)
        * `logs: Json` \(список строк или структур логов\)
        * `createdAt`, `updatedAt`
    * enum `JobStatus`\.
2. Прогнать миграцию для admin‑приложения\.
3. Добавить удобные хелперы в `apps/admin/src/lib`:
    * `createDeploymentJob(companyId)`
    * `updateDeploymentJob(jobId, patch)`
    * `appendDeploymentLog(jobId, message)`
    * утилита для обновления конкретного шага \(`setStepStatus(jobId, stepId, status, error?)`\)\.
## 2\. Рефакторинг оркестратора `/api/deploy/orchestrate`
1. В начале `POST`:
    * создать `DeploymentJob` c `status=RUNNING`, `currentStep='accounts'`;
    * сохранить `deploymentJobId` в локальной переменной\.
2. Перед каждым логическим этапом:
    * обновлять `currentStep` и статус соответствующего шага:
        * `accounts`
        * `supabase-create`
        * `supabase-wait`
        * `db-setup`
        * `vercel`
        * `email`\.
    * писать ключевые сообщения в `job.logs` \(параллельно со старым `logs` массивом — для обратной совместимости\)\.
3. Обработка ошибок:
    * при любом `throw` внутри основного `try`:
        * пометить `DeploymentJob.status = FAILED`;
        * записать ошибку в последний шаг \(и лог\);
        * **не** удалять job — он нужен для диагностики\.
4. Финал:
    * после успешного запуска Vercel‑деплоя и отправки письма пометить:
        * `DeploymentJob.status = SUCCESS`;
        * шаг `email` как завершённый\.
    * `deploymentStatus` компании **пока оставить `DEPLOYING`**, а не `DEPLOYED` \(переведём в отдельном процессе после READY на Vercel\)\.
5. Ответ `/api/deploy/orchestrate`:
    * больше не возвращать огромный `logs` в теле ответа; достаточно:
        * `success: true | false`
        * `deploymentId: deploymentJobId`
        * `companyId`
    * фронт будет читать детальные логи через новый endpoint статуса\.
## 3\. Endpoint статуса деплоя `/api/deploy/status`
1. Реализовать в admin Next API route:
    * `GET /api/deploy/status?deploymentId=...`\.
2. Возвращать JSON вида:
```json
{
  "success": true,
  "job": {
    "id": "...",
    "status": "RUNNING",
    "currentStep": "vercel",
    "steps": [
      { "id": "accounts", "status": "done" },
      { "id": "supabase-create", "status": "done" },
      { "id": "supabase-wait", "status": "done" },
      { "id": "db-setup", "status": "done" },
      { "id": "vercel", "status": "running" },
      { "id": "email", "status": "pending" }
    ],
    "logs": ["[timestamp] ...", ...]
  }
}
```
3. Заодно предусмотреть фильтр по `companyId`, чтобы страница компании могла быстро находить последний job\.
## 4\. Фронтенд: реальный прогресс на `DeploymentPage`
1. Обновить `handleDeploy` в `DeploymentPage`:
    * вместо ожидания полного ответа и логов:
        * сделать `POST /api/deploy/orchestrate`;
        * прочитать из ответа `deploymentId`;
        * сохранить `deploymentId` в `useState`\.
2. Как только `deploymentId` есть:
    * запустить `setInterval` \(например, каждые 3–5 секунд\) с запросом `GET /api/deploy/status?deploymentId=...`;
    * по результату:
        * обновлять `progressStepIndex` по `job.currentStep`;
        * обновлять статусы шагов \(зелёный/оранжевый/серый\) по `job.steps`;
        * обновлять `progressLogs` из `job.logs`\.
3. Остановка polling:
    * если `job.status === 'SUCCESS' || job.status === 'FAILED'` — остановить таймер;
    * показать финальный статус и оставить логи\.
4. При открытии страницы "Развертывание" у уже деплоенной компании:
    * опционально находить последний `DeploymentJob` по `companyId` и позволять открыть диалог с историей/логами\.
## 5\. Синхронизация статуса компании с Vercel READY
1. Добавить helper в `vercel-api.ts`:
    * `getLatestDeployment(projectId: string)` — уже есть через `getDeployments`;
    * `waitForDeploymentReady(projectId, timeoutMs, pollIntervalMs)` — будет опрашивать Vercel API на предмет `state === 'READY'` / `state === 'ERROR'`\.
2. В `DeploymentJob` в шаге `vercel` предусмотреть подстатус:
    * `triggered` — запрос на деплой отправлен;
    * `building` — в процессе \(опционально\);
    * `ready` / `error`\.
3. Реализация ожидания READY:
   Вариант A \(проще, синхронный, но дольше держит запрос\):
* внутри `orchestrate` после запуска деплоя вызвать `waitForDeploymentReady` с мягким таймаутом \(например, 5–7 минут\);
* обновлять `DeploymentJob` по мере polling;
* по READY → ставить компании `deploymentStatus='DEPLOYED'` и `instanceUrl`;
* по ERROR/timeout → `deploymentStatus='FAILED'`, шаг `vercel` с ошибкой\.
   Вариант B \(более здоровый, асинхронный\):
* `orchestrate` только триггерит деплой и создаёт `DeploymentJob` со ссылкой на `vercelDeploymentId`;
* отдельный endpoint/cron `api/deploy/poll-vercel` периодически проходит по активным job’ам и обновляет их статус по Vercel API, параллельно обновляя `Company.deploymentStatus`\.
4. Для начала можно реализовать Вариант A, но так, чтобы переход к B был несложным \(вынести polling в отдельную функцию, которую потом можно будет вызывать из cron\)\.
5. Обновить страницу компании и `DeploymentPage`:
    * `DEPLOYING` — пока Vercel не READY;
    * `DEPLOYED` — только после READY;
    * текст статуса в UI поправить, чтобы он честно отражал состояние\.
## 6\. Индустрия: чтобы MEDICINE не выглядел как салон красоты
1. Проверка пайплайна переменных окружения:
    * в `orchestrate` убедиться, что в envVars для Vercel есть:
        * `COMPANY_INDUSTRY: company.industry || 'GENERAL'`\.
    * при переразвертывании \(redeploy\) те же envVars должны перезаписываться — сейчас они перезаписываются через цикл удаления\+добавления\.
2. Проверить в salon‑приложении:
    * `/api/config/industry` берёт `process.env.COMPANY_INDUSTRY` и отдаёт конфиг MEDICINE, если переменная MEDICINE;
    * главная страница \(`apps/salon/src/app/page.tsx`\) в `GenericLanding` правильно обрабатывает `industry` из `tenantConfig`/env:
        * для `MEDICINE` должен отрисовываться `MedicineLanding`, а не дефолтный beauty‑лендинг\.
3. Связка `COMPANY_INDUSTRY` → `industry` в salon:
    * `tenant-config` или другой конфиг, который прокидывает это значение в компоненты \(нужно проверить, как именно оно попадает в `GenericLanding` и `useSiteSettings`\)\.
4. Добавить диагностический endpoint/страницу в salon \(для дебага\):
    * `/api/debug/industry` или страница "System info", которая показывает:
        * `process.env.COMPANY_INDUSTRY`;
        * результат `getIndustryConfig`;
        * какие цвета/терминологию реально видит приложение\.
5. Авто‑тест / smoke‑проверка:
    * написать простой интеграционный тест или скрипт, который поднимает salon с `COMPANY_INDUSTRY=MEDICINE` и проверяет, что `/api/config/industry` возвращает `id: 'MEDICINE'` и, например, `terminology.client = 'пациент'`\.
6. После подтверждения пайплайна — скорректировать контент лендинга для MEDICINE, чтобы он был визуально отличим \(заголовок, подзаголовок, цвета\), и убедиться, что конкретная компания, у которой выбрана индустрия MEDICINE, после переразвертывания показывает именно медицинский лендинг\.
## 7\. Уборка и защита от регрессий
1. Удалить/минимизировать старую логику, которая полагалась только на массив `logs` для прогресса, но оставить логи ради дебага\.
2. Ввести понятные типы для шагов деплоя \(enum/union\), чтобы не было рассинхрона между фронтом и бекендом\.
3. Добавить несколько unit‑тестов/интеграционных тестов в admin:
    * маппинг шагов в `DeploymentJob`;
    * корректное обновление `deploymentStatus` по READY/ERROR из Vercel\.
4. Документировать в `IMPLEMENTATION_SUMMARY.md` или отдельном README коротко:
    * что такое `DeploymentJob`;
    * какие есть шаги;
    * как дебажить проблемы с Supabase/Vercel/индустриями\.
# Приоритеты реализации
1. Ввести `DeploymentJob` \+ запись реального прогресса\.
2. Endpoint `/api/deploy/status` и переделанный фронтенд прогресса\.
3. Ожидание READY от Vercel и честный статус компании\.
4. Дебаг и фиксация пайплайна индустрий \(MEDICINE vs BEAUTY\) \+ диагностический endpoint\.
5. Тесты и документация\.
