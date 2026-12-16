# Руководство по запуску проекта

## 1. Что понадобится

- **Node.js 20+** (проверено на Node 26) и npm — https://nodejs.org
- **MongoDB** — один из вариантов:
  1. **Без установки MongoDB:** `npm run dev:memory` — скрипт `server/scripts/devMemory.js` поднимает настоящую MongoDB в памяти через `mongodb-memory-server` (при первом запуске скачивает бинарник MongoDB ~600 МБ, нужен интернет). Данные живут до остановки процесса.
  2. **Локальная MongoDB Community Server** (https://www.mongodb.com/try/download/community) — стандартный URI `mongodb://127.0.0.1:27017/pharmacy_lr4`.
  3. **MongoDB Atlas** (облако, бесплатный кластер) — вставьте строку `mongodb+srv://...` в `MONGODB_URI`.

## 2. Запуск с нуля

```bash
# 1) перейти в папку проекта
cd STRWEBPR-LR4

# 2) установить зависимости (root + server + client)
npm run install:all

# 3) создать файл окружения (необязательно: без него работают значения по умолчанию)
#    Windows PowerShell:
Copy-Item server\.env.example server\.env
#    Linux/macOS:
#    cp server/.env.example server/.env
```

При необходимости отредактируйте `server/.env` (см. раздел 3).

### Вариант А — без установки MongoDB (самый быстрый)

```bash
npm run dev:memory
```

Что произойдёт:
- запустится MongoDB в памяти (случайный порт) и автоматически наполнится демо-данными (`AUTO_SEED=true`);
- Express API начнёт работать на **http://localhost:5050**;
- Vite поднимет React на **http://localhost:5173** (проксирует `/api` на 5050).

Откройте **http://localhost:5173**.

### Вариант Б — с локальной MongoDB или Atlas

1. Запустите MongoDB (Windows: служба «MongoDB Server»; macOS/Linux: `brew services start mongodb-community` / `sudo systemctl start mongod`).
2. В `server/.env` проверьте `MONGODB_URI` (для Atlas вставьте свою строку).
3. Запуск:

```bash
# при необходимости один раз наполнить/пересоздать демо-данные
npm run seed

# запустить сервер + клиент одновременно
npm run dev
```

Откройте **http://localhost:5173**. Если БД пустая, сервер сам выполнит сид (`AUTO_SEED=true`).

### Демо-аккаунты (создаются сидом)

| Роль | Логин | Пароль |
|---|---|---|
| Администратор | `admin@pharmacy.by` | `admin1234` |
| Пользователь | `user@pharmacy.by` | `user1234` |
| Покупатель из ЛР3 | `cust_sidorenko` | `demo1234` |
| Покупатель из ЛР3 | `cust_kozlov` | `demo1234` |

Также можно зарегистрировать нового пользователя на `/register` (роль `user`).

## 3. Основные переменные `server/.env`

| Переменная | Назначение | По умолчанию |
|---|---|---|
| `PORT` | порт Express API | `5050` |
| `CLIENT_URL` | адрес React-клиента (куда редиректит OAuth) | `http://localhost:5173` |
| `SERVER_URL` | публичный адрес API | `http://localhost:5050` |
| `MONGODB_URI` | строка подключения MongoDB | `mongodb://127.0.0.1:27017/pharmacy_lr4` |
| `JWT_SECRET` | секрет подписи JWT (смените для продакшена) | dev-значение |
| `JWT_EXPIRES_IN` | срок действия токена | `7d` |
| `AUTO_SEED` | автонаполнение пустой БД | `true` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth Google | пусто |
| `GOOGLE_CALLBACK_URL` | redirect URI Google | `http://localhost:5050/api/auth/google/callback` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth GitHub | пусто |
| `GITHUB_CALLBACK_URL` | redirect URI GitHub | `http://localhost:5050/api/auth/github/callback` |
| `HF_TOKEN`, `HF_MODEL` | опционально Hugging Face Inference API | пусто |
| `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_VERSION` | опционально Azure OpenAI / Cognitive Services (вариант 14) | пусто |
| `GOOGLE_HEALTHCARE_PROJECT`, `GOOGLE_HEALTHCARE_LOCATION`, `GOOGLE_ACCESS_TOKEN` | опционально Google Cloud Healthcare API (анализ сущностей рецепта) | пусто |
| `RATE_PUBLIC_MAX` | лимит запросов гостя за окно (на IP) | `150` |
| `RATE_AUTH_MAX` | лимит запросов авторизованного пользователя | `500` |
| `RATE_LOGIN_MAX` | попыток входа/регистрации за 15 мин | `15` |
| `RATE_AI_MAX` | AI-запросов за 10 мин | `30` |
| `RATE_WRITE_MAX` | изменяющих запросов за 15 мин | `60` |
| `RATE_WINDOW_MINUTES` | окно для основных лимитов | `15` |

Клиентские переменные (необязательно) — в `client/.env`:
- `VITE_API_PROXY` — адрес API для прокси Vite (по умолчанию `http://localhost:5050`);
- `VITE_API_BASE` — прямой адрес API, если фронт и бэк на разных доменах.

## 4. Настройка OAuth (Google и GitHub)

### Google
1. https://console.cloud.google.com/apis/credentials → **Create Credentials → OAuth client ID → Web application**.
2. **Authorized JavaScript origins:** `http://localhost:5173` (и `http://localhost:5050`, если используете production-сборку).
3. **Authorized redirect URIs:** `http://localhost:5050/api/auth/google/callback`.
4. В `server/.env`:
   ```env
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_CALLBACK_URL=http://localhost:5050/api/auth/google/callback
   ```
5. Перезапустите сервер. На странице `/login` бейдж «Google» станет зелёным («настроен»).

### GitHub
1. https://github.com/settings/developers → **OAuth Apps → New OAuth App**.
2. **Homepage URL:** `http://localhost:5173`.
3. **Authorization callback URL:** `http://localhost:5050/api/auth/github/callback`.
4. В `server/.env`:
   ```env
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   GITHUB_CALLBACK_URL=http://localhost:5050/api/auth/github/callback
   ```
5. Перезапустите сервер.

Без ключей кнопки OAuth не ломают приложение: сервер возвращает на `/login?oauth=not_configured&provider=...` с подсказкой. Проверить статус можно также через `GET /api/auth/providers`.

## 5. AI API

Из коробки работает цепочка бесплатных провайдеров без ключей:
1. **OVHcloud AI Endpoints** (перебор нескольких бесплатных моделей);
2. **Kilo Gateway** (бесплатные модели);
3. **Pollinations** (legacy, если доступен);
4. **local-fallback** — локальные правила, если все внешние недоступны/лимиты исчерпаны (ответ помечается `degraded: true`).

Опционально можно добавить ключи в `server/.env`:
- Hugging Face: `HF_TOKEN` (и при желании `HF_MODEL`);
- Azure OpenAI / Cognitive Services: `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`;
- Google Cloud Healthcare API: `GOOGLE_HEALTHCARE_PROJECT`, `GOOGLE_HEALTHCARE_LOCATION`, `GOOGLE_ACCESS_TOKEN` (OAuth access token с доступом к Healthcare API).

Проверка AI: войдите в аккаунт → страница **«ИИ-помощник»** → «Сканировать рецепт», «Проверить взаимодействие», задать вопрос в чате. В ответе виден провайдер, а в блоке «Промпт, отправленный в AI» — текст промпта.

## 6. Перезапуск после редактирования

### Режим разработки (`npm run dev` или `npm run dev:memory`)
- **Файлы React (`client/src/**`)** — Vite обновляет страницу мгновенно (HMR), перезапуск не нужен.
- **CSS (`client/src/styles/main.css`)** — применяется мгновенно.
- **Файлы сервера (`server/**/*.js`)** — Express запущен с `node --watch server.js` и перезапускается автоматически.
- **Изменения в `server/.env`** — авто-перезапуск не срабатывает: остановите процесс (`Ctrl+C`) и снова выполните `npm run dev:memory` или `npm run dev`.
- **После изменения `package.json` / установки пакетов** — `npm run install:all`, затем перезапуск.
- **После изменения структуры/сида данных** — `npm run seed` (пересоздаёт коллекции и демо-данные). В `dev:memory` данные и так пересоздаются при каждом старте.
- Если процесс завис/порт занят: `Ctrl+C`, при необходимости завершите `node`/`mongod` в диспетчере задач и запустите снова.

### Production-сборка
```bash
npm run build     # собирает client/dist
npm run start     # Express раздаёт client/dist и API на одном порту 5050
```
Откройте http://localhost:5050. Для production-режима с OAuth:
```env
NODE_ENV=production
CLIENT_URL=http://localhost:5050
SERVER_URL=http://localhost:5050
GOOGLE_CALLBACK_URL=http://localhost:5050/api/auth/google/callback
GITHUB_CALLBACK_URL=http://localhost:5050/api/auth/github/callback
```
После правок клиента пересоберите (`npm run build`) и перезапустите `npm run start`.

## 7. Проверка API

При запущенном сервере (по умолчанию `http://localhost:5050`):

```bash
npm run test:api
# или другой адрес: API_URL=http://localhost:5050 npm run test:api
```

Скрипт проверяет здоровье, публичные данные, ограничения гостя, регистрацию/вход/выход, роли, CRUD+валидацию, AI-эндпоинты, цепочку заказа и отмену, OAuth-редирект без ключей.

Демонстрация лимита 429: временно поставьте в `server/.env` `RATE_PUBLIC_MAX=5`, перезапустите сервер и откройте каталог/обновите страницу несколько раз — после 5 гостевых API-запросов придёт HTTP 429. Не забудьте вернуть `150`.

## 8. Частые проблемы

| Проблема | Решение |
|---|---|
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB не запущена. Запустите службу MongoDB или используйте `npm run dev:memory` / Atlas |
| Порт 5050 занят | Смените `PORT` в `server/.env` и `VITE_API_PROXY` в `client/.env` на свободный порт (и перезапустите оба) |
| В PowerShell ошибка выполнения `npm.ps1` | Используйте `npm.cmd run dev:memory` или смените политику: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Google: `redirect_uri_mismatch` | Redirect URI в консоли Google должен символ в символ совпадать с `GOOGLE_CALLBACK_URL` |
| AI вернул `local-fallback` | Бесплатные внешние лимиты/сеть. Повторите позже, добавьте `HF_TOKEN`/Azure-ключ или проверьте интернет; кэш повторных запросов — 10 минут |
| 429 при демонстрации | Подождите окно лимита, перезапустите сервер (in-memory счётчики сбросятся) или увеличьте `RATE_PUBLIC_MAX` |
| `dev:memory`: долгий первый запуск | Скачивается бинарник MongoDB 7 (~600 МБ) в кэш `mongodb-memory-server`; нужен интернет только в первый раз |
