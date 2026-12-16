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
| `HF_TOKEN`, `HF_MODEL` | опционально Hugging Face Inference Providers (токен с правом Make calls to Inference Providers; модель чата) | `HF_MODEL=openai/gpt-oss-120b` |
| `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_VERSION` | опционально Azure OpenAI / Azure AI Foundry Models (вариант 14) | `AZURE_OPENAI_API_VERSION=2024-10-21` |
| `GOOGLE_HEALTHCARE_PROJECT`, `GOOGLE_HEALTHCARE_LOCATION`, `GOOGLE_ACCESS_TOKEN` | опционально Google Cloud Healthcare NLP (сущности рецепта; только англ., API deprecated с 27.05.2026) | `LOCATION=us` |
| `POLLINATIONS_API_KEY` | опционально ключ Pollinations (обычно не нужен) | пусто |
| `AI_PROVIDER_ORDER` | порядок опроса AI-провайдеров через запятую; если указан — остальные не используются | `azure-openai,huggingface,kilo-gateway,ovhcloud,pollinations` |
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

## 5. AI API: бесплатные провайдеры и опциональные ключи

### 5.0 Как работает цепочка провайдеров

Все AI-запросы идут не из браузера напрямую, а на наш Express (`POST /api/ai/consult`, `/api/ai/prescription`, `/api/ai/interaction`).
Сервер собирает промпт (`server/services/prompts.js`) и вызывает `generateText()` (`server/services/aiService.js`), который
перебирает провайдеров **в таком порядке**:

1. **Azure OpenAI** — если заданы `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`;
2. **Hugging Face Inference Providers** — если задан `HF_TOKEN`;
3. **Kilo Gateway** — бесплатно без ключа, **по умолчанию первый** (стабильнее и быстрее; около 200 запросов/час анонимно);
4. **OVHcloud AI Endpoints** — бесплатно без ключа (перебор нескольких моделей, но у каждой свой маленький лимит на IP);
5. **Pollinations** — бесплатный legacy-резерв (может быть недоступен);
6. **local-fallback** — локальные правила (`server/services/fallbackAI.js`), если все внешние недоступны/лимиты исчерпаны;
   ответ помечается `degraded: true`.

Порядок можно переопределить переменной `AI_PROVIDER_ORDER` в `server/.env`, например оставить только Kilo:
```env
AI_PROVIDER_ORDER=kilo-gateway
```
или вернуть OVHcloud первым: `AI_PROVIDER_ORDER=ovhcloud,kilo-gateway,pollinations`.

После ошибки провайдер ставится на паузу (cooldown), чтобы следующие запросы не ждали его повторно:
Kilo — 90 с, OVHcloud и Pollinations — 2 мин, Hugging Face — 3 мин, Azure — 5 мин. После успешного ответа пауза снимается.
В логе `[ai] ovhcloud failed: ovhcloud:Qwen3.6-27B: HTTP 429 — API rate limit exceeded (пауза 120 с)` означает, что исчерпан
бесплатный лимит OVHcloud на модель/IP (это не поломка, лимит восстанавливается примерно через минуту); сервер сам переключится
на следующего провайдера, а к OVHcloud вернётся после паузы.

Поэтому **без ключей всё уже работает** после `npm run dev:memory`. Ключи нужны только если хотите, чтобы запросы шли через
конкретный платный/аккаунтный сервис (Azure, Hugging Face) или в дополнение к LLM вызывался Google Healthcare NLP.

Важные правила:
- Все ключи хранятся **только в `server/.env`** (файл в `.gitignore`). Не вставляйте их в `client/.env` с префиксом `VITE_*` —
  такие переменные попадают в браузер. Не отправляйте `.env` в git/чаты/скриншоты.
- После изменения `server/.env` **перезапустите сервер** (`Ctrl+C` → снова `npm run dev:memory` или `npm run dev`).
- Если включённый провайдер (например, Azure) ответил ошибкой (401/402/404/429/таймаут), сервер пишет в консоль
  `[ai] azure-openai failed: ...` и **пробует следующего** по цепочке. Поэтому в интерфейсе может оказаться `провайдер: kilo-gateway`
  — это значит, что ваш платный провайдер не сработал, смотрите лог сервера.
- Ответы кэшируются в памяти на 10 минут по тексту промпта. Чтобы сразу проверить нового провайдера после настройки,
  перезапустите сервер или задайте другой вопрос/текст.
- Отключить опциональный провайдер = очистить его переменные в `server/.env` и перезапустить сервер.

Быстрая проверка, какие провайдеры видит сервер:

```powershell
curl.exe -s http://localhost:5050/api/meta/ai-providers
```

Пример ответа, когда подключены все опции:
```json
{
  "providers": ["azure-openai", "huggingface", "ovhcloud", "kilo-gateway", "pollinations"],
  "fallback": "local-fallback",
  "googleHealthcare": true
}
```

В интерфейсе на странице **«ИИ-помощник»** после входа:
- бейджи в строке «Провайдеры» показывают доступные интеграции и `google-healthcare`;
- в каждом ответе написан `провайдер: <имя>` (`azure-openai`, `huggingface`, `ovhcloud`, `kilo-gateway`, `local-fallback`)
  и `Модель: <идентификатор>` — конкретная модель, обработавшая запрос (например `Mistral-Small-3.2-24B-Instruct-2506`,
  `nvidia/nemotron-3-ultra-550b-a55b:free`, имя deployment Azure, `HF_MODEL` или «локальные правила»);
- в `<details>` «Промпт, отправленный в AI» виден текст запроса.

Пример поля в JSON-ответе: `{"answer":"...","provider":"ovhcloud","model":"gemma-4-26b-a4b","cached":false,...}`.

Ключи для всех сервисов ниже необязательны и требуют своих аккаунтов/оплаты (у каждого сервиса свои бесплатные лимиты/кредиты).

### 5.1 Hugging Face Inference Providers (`HF_TOKEN`, `HF_MODEL`)

Как это работает в коде: `callHuggingFace()` отправляет `POST https://router.huggingface.co/v1/chat/completions`
с заголовком `Authorization: Bearer <HF_TOKEN>`, `model` из `HF_MODEL`, сообщениями `system` + `user`.
`response_format` не передаётся (не все модели HF его поддерживают); для рецепта/взаимодействий модель просят вернуть JSON,
а сервер извлекает JSON из ответа (в т.ч. из ```json ... ```).

Пошагово:
1. Зарегистрируйтесь на https://huggingface.co.
2. Откройте **Settings → Access Tokens → New token** (или сразу https://huggingface.co/settings/tokens/new).
   - Type: **Fine-grained**;
   - обязательно включите разрешение **Make calls to Inference Providers** (в ссылке выше оно уже выбрано параметром);
   - создайте токен и скопируйте `hf_...` (показывается один раз).
3. Выберите модель для чата (chat/instruct). Удобно смотреть
   https://huggingface.co/models?inference_provider=all&other=conversational или Playground https://huggingface.co/playground.
   - В проекте по умолчанию `HF_MODEL=openai/gpt-oss-120b` — можно оставить или заменить;
   - для некоторых моделей (например, Llama) нужно открыть страницу модели и принять лицензию (gated model), иначе будет ошибка доступа;
   - можно указать политику выбора провайдера суффиксом: `openai/gpt-oss-120b:fastest` или `:cheapest` (по документации HF).
4. В `server/.env`:
   ```env
   HF_TOKEN=hf_ваш_токен
   HF_MODEL=openai/gpt-oss-120b
   ```
5. Перезапустите сервер. В `GET /api/meta/ai-providers` появится `huggingface`, а в ответах AI — `провайдер: huggingface`.
6. Если в логе `[ai] huggingface failed: ...`:
   - `401` — токен неверный/просрочен или у токена нет права «Make calls to Inference Providers»;
   - `404`/`400 model ... not supported` — модель не обслуживается Inference Providers или не поддерживает chat completions: смените `HF_MODEL`;
   - `402`/`429` — закончились бесплатные кредиты/лимит: пополните кредиты/оформите Pro на HF или уберите `HF_TOKEN`,
     чтобы работали бесплатные OVHcloud/Kilo.
   - Если модель вернула не JSON, сервер использует локальный резерв для рецепта/взаимодействий — выбирайте instruct-модель,
     которая следует инструкциям.

### 5.2 Azure OpenAI / Azure AI Foundry Models (`AZURE_OPENAI_*`)

В коде это `callAzure()`: запрос идёт на
`POST {AZURE_OPENAI_ENDPOINT}/openai/deployments/{AZURE_OPENAI_DEPLOYMENT}/chat/completions?api-version={AZURE_OPENAI_API_VERSION}`
с заголовком `api-key: <AZURE_OPENAI_KEY>`, сообщениями system+user и `response_format: json_object` для рецепта/взаимодействий.
Это именно **Azure OpenAI (chat completions)**, входящий в Azure AI Foundry / Cognitive Services; Vision/Language-сервисы Azure
в проекте не вызываются.

Пошагово:
1. Нужна подписка Azure (можно начать с бесплатного trial/кредитов). В портале Azure создайте ресурс **Azure OpenAI**
   (через Azure AI Foundry / «Azure OpenAI» → Create; выберите доступный регион). Тариф платный — оплата по токенам.
2. В ресурсе откройте **Keys and Endpoint**:
   - скопируйте **KEY1** → `AZURE_OPENAI_KEY`;
   - скопируйте **Endpoint** вида `https://<имя-ресурса>.openai.azure.com/` → `AZURE_OPENAI_ENDPOINT`
     (только базовый адрес, **без** `/openai/deployments/...`; код сам допишет путь).
3. В Azure AI Foundry (или Azure OpenAI Studio) откройте **Deployments → Deploy model**:
   - выберите чат-модель, например `gpt-4o-mini` / `gpt-4.1-mini` или другую доступную в вашем регионе;
   - задайте **Deployment name**, например `pharmacy-chat`, — это имя (а не обязательно имя модели) идёт в `AZURE_OPENAI_DEPLOYMENT`;
   - лучше брать обычную (не reasoning) chat-модель: код передаёт `max_tokens`, `temperature`, `response_format`;
     некоторые reasoning-модели эти параметры не принимают.
4. В `server/.env`:
   ```env
   AZURE_OPENAI_ENDPOINT=https://my-pharmacy.openai.azure.com
   AZURE_OPENAI_KEY=ваш_ключ_KEY1
   AZURE_OPENAI_DEPLOYMENT=pharmacy-chat
   AZURE_OPENAI_API_VERSION=2024-10-21
   ```
   `AZURE_OPENAI_API_VERSION` по умолчанию `2024-10-21`. Если Azure отвечает, что версия API не поддерживается/устарела,
   поставьте актуальную версию из документации Azure OpenAI для вашей модели (или значение из примера в портале).
5. Перезапустите сервер. Проверка: `GET /api/meta/ai-providers` содержит `azure-openai`; в UI ответ `провайдер: azure-openai`.
6. Типичные ошибки в логе `[ai] azure-openai failed: ...`:
   - `401`/`403` — неверный ключ или ключ от другого ресурса;
   - `404` — неверный endpoint, имя deployment или api-version (проверьте, что endpoint без `/openai/...`, deployment совпадает с порталом);
   - `400` про `response_format`/`temperature`/`max_tokens` — модель не поддерживает параметры: выберите другую модель/deployment;
   - `429` — исчерпана квота токенов (TPM) или лимит: увеличьте квоту в Azure или уберите ключи, чтобы работал бесплатный резерв.
   После любой ошибки сервер автоматически пробует OVHcloud/Kilo — приложение продолжает работать.

### 5.3 Google Cloud Healthcare API (`GOOGLE_HEALTHCARE_*`, `GOOGLE_ACCESS_TOKEN`)

Как это работает в коде: только в `POST /api/ai/prescription` (кнопка «Сканировать рецепт») сервер **дополнительно** вызывает
`googleHealthcareAnalyze()` (`server/services/aiService.js`): метод Healthcare Natural Language API
`projects.locations.services.nlp:analyzeEntities` с телом `{ "documentContent": "<текст>" }`.
Результат (`entityMentions[].text.content`) возвращается в поле `healthcareEntities` и показывается строкой
«Google Healthcare API сущности: ...». Основной анализ рецепта всё равно делает выбранная LLM (Azure/HF/бесплатные);
Google-сущности к нему добавляются. `GET /api/meta/ai-providers` в этом случае возвращает `"googleHealthcare": true`.

Пошагово (через Google Cloud CLI `gcloud`):
1. Создайте проект в Google Cloud (нужен биллинг-аккаунт) и установите Google Cloud CLI:
   https://cloud.google.com/sdk/docs/install (Windows-инсталлятор).
2. Авторизуйтесь и выберите проект (в PowerShell/CMD):
   ```powershell
   gcloud auth login
   gcloud config set project ВАШ_PROJECT_ID
   ```
3. Включите Cloud Healthcare API (именно он содержит NLP-метод):
   ```powershell
   gcloud services enable healthcare.googleapis.com
   ```
   (или в консоли: APIs & Services → Library → Cloud Healthcare API → Enable).
4. Выдайте права. Методу нужен permission `healthcare.nlpservice.analyzeEntities`; он входит в роль
   **Healthcare NLP Service Viewer** `roles/healthcare.nlpServiceViewer`:
   ```powershell
   gcloud projects add-iam-policy-binding ВАШ_PROJECT_ID --member="user:ваш@email" --role="roles/healthcare.nlpServiceViewer"
   ```
   (для сервисного аккаунта: создайте его в IAM & Admin → Service Accounts, скачайте JSON-ключ, выполните
   `gcloud auth activate-service-account --key-file=key.json` и выдайте ту же роль через `--member="serviceAccount:..."`).
5. Получите access token и вставьте в `server/.env`:
   ```powershell
   gcloud auth print-access-token
   ```
   ```env
   GOOGLE_HEALTHCARE_PROJECT=ваш-project-id
   GOOGLE_HEALTHCARE_LOCATION=us
   GOOGLE_ACCESS_TOKEN=ya29.ваш_токен
   ```
   Токен живёт около часа. Когда истечёт, снова выполните `gcloud auth print-access-token`, обновите
   `GOOGLE_ACCESS_TOKEN`, перезапустите сервер. Автообновления токена в проекте нет (для лабораторной достаточно вручную;
   для продакшена нужен сервисный аккаунт/refresh-логика).
6. Перезапустите сервер, зайдите в «ИИ-помощник» → «Сканировать рецепт». Проверка:
   - `GET /api/meta/ai-providers` → `"googleHealthcare": true`;
   - в JSON ответа `/api/ai/prescription` есть `healthcareEntities` (массив) или `healthcareError` (текст ошибки);
   - в UI при наличии сущностей появится строка «Google Healthcare API сущности: ...»;
   - ошибки также пишутся в консоль сервера `[google healthcare] ...`.
7. Можно проверить API отдельно (PowerShell, подставьте токен и project id):
   ```powershell
   $token = "ya29.ваш_токен"
   $uri = "https://healthcare.googleapis.com/v1/projects/ВАШ_PROJECT_ID/locations/us/services/nlp:analyzeEntities"
   $headers = @{ Authorization = "Bearer $token"; "X-Goog-User-Project" = "ВАШ_PROJECT_ID" }
   $body = @{ documentContent = "Insulin regimen 5 units IV" } | ConvertTo-Json
   Invoke-RestMethod -Method Post -Uri $uri -Headers $headers -ContentType "application/json" -Body $body
   ```
   В ответе должны быть `entityMentions` с медицинскими сущностями.

Важные ограничения Google-интеграции (проверьте перед демонстрацией):
- **Только английский текст.** Healthcare Natural Language API по документации извлекает сущности только из английского текста;
  поэтому для демонстрации введите в поле рецепта английский текст, например:
  `Prescription: Amoxicillin 500 mg three times daily for 7 days.` Русский рецепт LLM разберёт, но Google-сущности могут не появиться.
- **Deprecation.** Google объявил, что Healthcare Natural Language API (`nlp:analyzeEntities`) устарел и отключается
  **27 мая 2026**. В декабре 2026 метод у новых проектов может уже не работать (404/403). Наш адаптер перехватывает ошибку:
  анализ рецепта всё равно выполнится через LLM, а в ответе будет `healthcareError`. Для живого показа в 2026 используйте
  Azure/Hugging Face/бесплатные провайдеры, а Google-адаптер оставляйте как реализацию требования варианта 14.
- `GOOGLE_HEALTHCARE_LOCATION`: по умолчанию `us`; если ваш проект/сервис требует другой регион — укажите его.
- FHIR-хранилище создавать не нужно: `analyzeEntities` работает как отдельный NLP-сервис.

### 5.4 Pollinations (`POLLINATIONS_API_KEY`, необязательно)

Pollinations Classic часто работает без ключа и используется последним резервом. Если у вас есть ключ Pollinations,
можно указать `POLLINATIONS_API_KEY=...` — код добавит его к запросу. Обычно ключ не нужен: при недоступности Pollinations
сработает `local-fallback`.

### 5.5 Итоговая таблица проверки

| Провайдер | Что задать в `server/.env` | Что увидеть в UI/API |
|---|---|---|
| Бесплатные (по умолчанию) | ничего | `provider: ovhcloud...` / `kilo-gateway...`, при лимитах — `local-fallback` |
| Hugging Face | `HF_TOKEN`, при желании `HF_MODEL` | бейдж/ответ `провайдер: huggingface` |
| Azure OpenAI | `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_VERSION` | `провайдер: azure-openai` |
| Google Healthcare NLP | `GOOGLE_HEALTHCARE_PROJECT`, `GOOGLE_HEALTHCARE_LOCATION`, `GOOGLE_ACCESS_TOKEN` | `googleHealthcare: true`, строка «Google Healthcare API сущности» |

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
| В логе `ovhcloud ... HTTP 429 — API rate limit exceeded` | Это лимит бесплатного анонимного тарифа OVHcloud на модель/IP (не поломка). По умолчанию сначала используется Kilo, а после ошибки OVHcloud ставится на паузу 2 мин. Чтобы оставить только Kilo: `AI_PROVIDER_ORDER=kilo-gateway` |
| AI вернул `local-fallback` | Бесплатные внешние лимиты/сеть или все провайдеры временно на паузе после ошибок. Повторите позже, добавьте `HF_TOKEN`/Azure-ключ или проверьте интернет; кэш повторных запросов — 10 минут |
| Hugging Face: `401`/`402`/`404 model` | Проверьте fine-grained токен с правом «Make calls to Inference Providers», выберите chat-модель из Inference Providers (и примите лицензию gated-модели), проверьте остаток кредитов HF |
| Azure: `404` / `400` | Endpoint только `https://<resource>.openai.azure.com` (без пути), `AZURE_OPENAI_DEPLOYMENT` = имя deployment из портала, актуальный `AZURE_OPENAI_API_VERSION`; для `response_format`/`temperature`/`max_tokens` нужна обычная chat-модель |
| Google Healthcare: `403`/`404` или нет сущностей | Нужны роль `roles/healthcare.nlpServiceViewer`, включённый `healthcare.googleapis.com`, свежий `GOOGLE_ACCESS_TOKEN`; API понимает только английский текст и объявлен deprecated с 27.05.2026 — ошибка не мешает LLM-анализу |
| 429 при демонстрации | Подождите окно лимита, перезапустите сервер (in-memory счётчики сбросятся) или увеличьте `RATE_PUBLIC_MAX` |
| `dev:memory`: долгий первый запуск | Скачивается бинарник MongoDB 7 (~600 МБ) в кэш `mongodb-memory-server`; нужен интернет только в первый раз |
