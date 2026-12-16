# Объяснение работы и ответы на вопросы (ЛР4, вариант 14 «Аптека»)

Этот файл — шпаргалка для защиты: сверху глоссарий простыми словами, затем разбор 6 обязательных тем React,
ограничений API для гостя, путей «кнопка → запрос», и готовые ответы на все вопросы из `texts/q1.txt.txt`
и `texts/text_and_q2.txt`. Пути к файлам указаны относительно корня проекта.

---

## Быстрая навигация по коду: кто кого вызывает

### Б.1. Карта проекта в 10 строках

| Где | За что отвечает |
|---|---|
| `client/src/main.jsx` | Точка входа React: оборачивает `App` в `BrowserRouter`, `ThemeProvider`, `ToastProvider`, `AuthProvider` |
| `client/src/App.jsx` | Маршруты React Router: URL → страница (`/login`, `/catalog`, `/ai` и т.д.) |
| `client/src/pages/` | Страницы: `LoginPage`, `RegisterPage`, `CatalogPage`, `MedicationDetailPage`, `AiPage`, `InventoryPage`, `HomePage`, `NewsPage` |
| `client/src/components/` | Переиспользуемые компоненты: `Layout` (шапка/сайдбар), `MedicationCard`, `MedicationForm`, `PrescriptionReader`, `InteractionChecker`, `DrugInventory`, `OrderForm`, `AiConsultant` и др. |
| `client/src/context/` | Глобальное состояние через `useContext`: `AuthContext` (кто вошёл), `ThemeContext` (тема), `ToastContext` (уведомления) |
| `client/src/api/pharmacyApi.js` | Все запросы к API по группам: `authApi`, `medicationsApi`, `newsApi`, `metaApi`, `aiApi`, `ordersApi` |
| `client/src/api/client.js` | Одна функция `api(path, options)` — делает `fetch('/api' + path, { credentials:'include' })`, парсит JSON, кидает `ApiError` |
| `server/server.js` | Запуск Express: `cookieParser`, `express.json`, `optionalAuth`, лимиты, подключение роутеров `/api/auth`, `/api/medications`, `/api/ai`, `/api/orders`, …, `errorHandler` |
| `server/routes/` | Маршруты (URL → обработчик): `auth.js`, `medications.js`, `ai.js`, `orders.js`, `news.js`, `meta.js` |
| `server/middleware/`, `server/models/`, `server/services/` | Middleware (`auth.js`, `rateLimiters.js`, `errorHandler.js`), схемы Mongoose (`User`, `Medication`, …), бизнес-логика (`aiService.js`, `prompts.js`, `orderChain` на клиенте, `trackingService.js`) |

### Б.2. Как пройти любую цепочку за 5 шагов

1. **Найди текст/кнопку на экране.** `Ctrl+Shift+F` в VS Code → ищи текст кнопки или заголовок в `client/src` → откроется
   `pages/...jsx` или `components/...jsx`.
2. **Найди обработчик.** В JSX смотри `onClick={...}`, `onSubmit={...}`, `onChange={...}` — имя функции (`handleSubmit`,
   `handleAddClick`, `onOrderPlace`). Обработчик обычно в этом же файле.
3. **Найди вызов API.** Внутри обработчика ищи `...Api.имяМетода(...)` (`authApi.login`, `medicationsApi.create`, `aiApi.consult`).
   Открой `client/src/api/pharmacyApi.js`: там написано, какой путь и метод уходят. Внутри все вызывают `api()` из
   `client/src/api/client.js`, а `api()` делает `fetch('/api' + путь)`. В dev-режиме Vite (`client/vite.config.js`)
   проксирует `/api` на `http://localhost:5050`.
4. **Найди роут на сервере.** `server/server.js` подключает `app.use('/api/auth', authRoutes)`, `/api/medications`, `/api/ai` и т.д.
   Открой `server/routes/<группа>.js` и найди `router.post('/login', ...)` / `router.get('/google', ...)`, совпадающий с путём.
   Внутри роута идут: middleware (лимит, `requireAuth`, валидаторы `body(...)`, `handleValidation`) → работа с телом запроса
   `req.body` → модель (`User.findOne`, `Medication.create`) или сервис (`generateText`, `buildPrompt`) → `res.json(...)`.
5. **Вернись на клиент.** После `await`/`.then` полученный JSON попадает в `setState` / `dispatch` / `setUser` — React
   перерисовывает JSX. Если сервер вернул ошибку, `api()` бросает `ApiError`, а компонент показывает `error.message`.

Схема любого запроса:

```
Кнопка → обработчик (onClick/onSubmit) → AuthContext/сервис → pharmacyApi.js → client.js api() → fetch('/api/...')
   ↑                                                                                              │
 state/JSX ← setState/dispatch/setUser ← JSON-ответ ← res.json(...) ← обработчик роута ← router  │
                                                                        ├─ модель (MongoDB)      │
                                                                        └─ сервис (AI/заказ)     │
                                                                        ▲                        │
 server.js: cookieParser → express.json → optionalAuth → лимиты → нужный router ◄───────────────┘
```

Полезно помнить: у нас **нет отдельной папки controllers** — логика обработчиков лежит прямо в `server/routes/*.js`,
модели — в `server/models/`, вынесенные вычисления — в `server/services/`. Поиск по имени функции в VS Code сразу показывает все места,
где она вызывается (ПКМ → Find All References / `Ctrl+Shift+F`).

### Б.3. Обычная авторизация (логин/пароль) — цепочка функций

| Шаг | Файл и функция | Что делает |
|---|---|---|
| 1 | `client/src/pages/LoginPage.jsx` → `handleSubmit` (строка 55) | `preventDefault`, клиентская проверка полей, затем вызывает `login(loginValue, password)` из `useAuth()` |
| 2 | `client/src/context/AuthContext.jsx` → `login` (строка 36) | Вызывает `authApi.login(loginValue, password)`, затем `setUser(data.user)` |
| 3 | `client/src/api/pharmacyApi.js` → `authApi.login` (строка 16) | `api('/auth/login', { method:'POST', body:{ login, password } })` |
| 4 | `client/src/api/client.js` → `api()` | `fetch('/api/auth/login', { method:'POST', credentials:'include', ... })`; в dev проксируется через `vite.config.js` |
| 5 | `server/server.js` | `cookieParser()` → `express.json()` → `optionalAuth` → лимиты → `app.use('/api/auth', authRoutes)` |
| 6 | `server/routes/auth.js` → `router.post('/login', ...)` (строка 84) | `authLimiter`, `body('login')`/`body('password')`, `handleValidation`; ищет пользователя `User.findOne(...).select('+passwordHash')` (92); проверяет пароль `bcrypt.compare(password, user.passwordHash)` (99) |
| 7 | `server/routes/auth.js` → `authResponse` (строка 42) + `server/middleware/auth.js` | `signToken(user)` (`jwt.sign({ id, role }, JWT_SECRET)`) → `setAuthCookie(res, token)` (httpOnly cookie `pharmacy_token`) → возвращает `{ user: user.toPublicJSON(), token }` |
| 8 | `client/src/context/AuthContext.jsx` + `LoginPage.jsx` | `setUser(data.user)`, `showToast(...)`, `navigate('/')`; `Layout` берёт `user` из `useAuth()` и показывает логин/роль/кнопку «Выйти» |
| 9 | `server/middleware/auth.js` → `optionalAuth` (35), `requireAuth` (48), `requireRole` (57) | При следующих запросах браузер сам шлёт cookie → `optionalAuth` делает `jwt.verify` и `User.findById` → `req.user`; `requireAuth` даёт 401 без пользователя, `requireRole('admin')` — 403 без роли |

**Регистрация:** `RegisterPage.jsx` `handleSubmit` (58) → `AuthContext.register` (42) → `authApi.register` (`pharmacyApi.js:15`) →
`POST /api/auth/register` (`routes/auth.js:47`): проверка дубликата `User.findOne` (61), `bcrypt.hash(password, 10)` (71),
`User.create({ username, email, fullName, passwordHash, role:'user', provider:'local' })` (72) → тот же `authResponse` → cookie → `setUser`.

**Выход:** `Layout` `handleLogout` → `AuthContext.logout` (48) → `authApi.logout` (`pharmacyApi.js:18`) → `POST /api/auth/logout`
(`routes/auth.js:109`) → `clearAuthCookie(res)` → `setUser(null)`.

**Обновление страницы (F5):** `AuthProvider` (`AuthContext.jsx:32`) при старте вызывает `refresh()` (18) →
`Promise.all([ authApi.me(), authApi.providers() ])` → `GET /api/auth/me` (`routes/auth.js:105`) возвращает `{ user }` из `req.user`
или `null`. Поэтому вход не теряется: он хранится в JWT-cookie, а не в JS-переменной.

**Модель:** `server/models/User.js` — `username`, `email`, `fullName`, `passwordHash` (`select:false`, в JSON не попадает),
`role: enum ['user','admin']`, `provider: ['local','google','github']`, `googleId`, `githubId`, `avatarUrl`, `timestamps`.
Метод `toPublicJSON()` отдаёт безопасные поля клиенту.

**Что открыть на защите (обычный вход):** `LoginPage.jsx` → `AuthContext.jsx` → `pharmacyApi.js` (`authApi`) → `client.js` (`api`) →
`server/routes/auth.js` (`POST /login`) → `server/middleware/auth.js` (`signToken`, `setAuthCookie`, `optionalAuth`, `requireAuth`).

### Б.4. Авторизация через Google — отдельная ветка

Главное отличие: **обычный вход — это `fetch` с JSON из формы**, а **Google — это редиректы браузера** (страница целиком уходит
на Google и возвращается на callback). Пароль наш сервер не видит.

| Шаг | Файл и функция | Что происходит |
|---|---|---|
| 1 | `client/src/pages/LoginPage.jsx` (133) и `RegisterPage.jsx` (178) | Кнопки — это обычные ссылки `<a href="/api/auth/google">Войти через Google</a>` (не `fetch`). Браузер переходит по адресу |
| 2 | `server/routes/auth.js` → `router.get('/google', ...)` (191) | Если `GOOGLE_CLIENT_ID`/`SECRET` пустые → редирект на `CLIENT_URL/login?oauth=not_configured&provider=google`. Иначе создаётся `state` (`crypto.randomBytes`), кладётся в httpOnly cookie `oauth_state`, и браузер редиректится на `https://accounts.google.com/o/oauth2/v2/auth` с параметрами `client_id`, `redirect_uri=GOOGLE_CALLBACK_URL`, `response_type=code`, `scope=openid email profile`, `state` |
| 3 | Google | Пользователь выбирает аккаунт и подтверждает вход → Google редиректит браузер на `GET /api/auth/google/callback?code=...&state=...` |
| 4 | `server/routes/auth.js` → `router.get('/google/callback', ...)` (208) | Проверяет `state === cookie oauth_state` (иначе ошибка `state_mismatch`), меняет `code` на `access_token`: `POST https://oauth2.googleapis.com/token`, затем получает профиль: `GET https://www.googleapis.com/oauth2/v3/userinfo` (`sub`, `email`, `name`, `picture`) |
| 5 | `server/routes/auth.js` → `findOrCreateOAuthUser` (156) | Ищет пользователя по `googleId` или `email`; если нет — создаёт `User.create({ provider:'google', googleId, username, email, fullName, avatarUrl, role:'user' })` (без `passwordHash`). Если такой email уже есть — привязывает `googleId` |
| 6 | `server/routes/auth.js` (242) + `middleware/auth.js` | `signToken(user)` → `setAuthCookie(res, token)` → редирект на `${CLIENT_URL}/?oauth=success&provider=google` |
| 7 | `client/src/context/AuthContext.jsx` + `client/src/pages/HomePage.jsx` | Страница загружается заново: `AuthProvider` уже вызывает `refresh()` → `GET /api/auth/me` (cookie приложена) → `setUser(user)`. `HomePage` (`useEffect`, строка 22) видит `?oauth=success`, показывает toast «Вход через Google выполнен» и очищает URL через `navigate('/', { replace:true })` |
| 8 | `client/src/pages/LoginPage.jsx` (`oauthNotice`, строка 28) + `routes/auth.js` `/providers` (114) | Если ключей нет: сервер вернул `/login?oauth=not_configured&provider=google` → страница показывает «не настроен». Если Google вернул ошибку: `/login?oauth=error&provider=google&reason=...` → сообщение об ошибке. `GET /api/auth/providers` возвращает `{ google:Boolean(clientId&&clientSecret), github:... }` для бейджей «настроен/не настроен» |

**Настройка Google (коротко):** в Google Cloud Console → Credentials → OAuth client ID (Web application):
JavaScript origins `http://localhost:5173`, Redirect URI `http://localhost:5050/api/auth/google/callback`.
В `server/.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` → перезапустить сервер → открыть `/login`
(бейдж Google зелёный) → нажать «Войти через Google». Redirect URI должен совпадать символ в символ.

**GitHub** устроен так же: `GET /api/auth/github` (`routes/auth.js:248`) → GitHub → `GET /api/auth/github/callback` (263):
обмен `code` на токен (`github.com/login/oauth/access_token`), профиль (`api.github.com/user`, при необходимости `/user/emails`),
`findOrCreateOAuthUser` с `provider:'github'`/`githubId`, тот же `signToken` + `setAuthCookie` + редирект.

**Куда ведут обе ветки:** и локальный вход, и Google/GitHub в итоге вызывают **`signToken` + `setAuthCookie`** и ставят
одинаковую JWT-cookie `pharmacy_token`. Дальше весь остальной код (CRUD, AI, заказы, роли, `requireAuth`, `requireRole`)
не различает способ входа — он просто смотрит `req.user`, которого заполняет `optionalAuth`.

**Что открыть на защите (Google):** `LoginPage.jsx` (`<a href="/api/auth/google">`) → `routes/auth.js` (`GET /google`,
`GET /google/callback`, `findOrCreateOAuthUser`) → `middleware/auth.js` (`signToken`, `setAuthCookie`) →
`HomePage.jsx` (`?oauth=success`) и `AuthContext.jsx` (`refresh` → `/api/auth/me`).

---

## 0. Глоссарий

| Термин | Простое объяснение |
|---|---|
| **Фронтенд** | Часть сайта в браузере: то, что видит и нажимает пользователь. У нас — React в папке `client/`. |
| **Бэкенд** | Серверная часть: обрабатывает запросы, проверяет права, работает с БД. У нас — Express в `server/`. |
| **API** | Набор адресов (endpoint'ов) сервера, куда фронтенд отправляет запросы. Например `GET /api/medications`. |
| **REST / HTTP-методы** | Правила работы API: `GET` — получить, `POST` — создать, `PUT` — заменить целиком, `PATCH` — изменить часть, `DELETE` — удалить. |
| **JSON** | Текстовый формат обмена данными: `{"name": "Парацетамол", "price": 12.5}`. |
| **React** | Библиотека, которой описывают интерфейс как набор компонентов, а React сам обновляет DOM при изменении данных. |
| **Компонент** | Функция или класс, который возвращает кусок интерфейса (JSX). Пример: `MedicationCard`. |
| **JSX** | Похожая на HTML разметка внутри JavaScript: `<h1>{title}</h1>`. |
| **Props** | Входные параметры компонента (как аргументы функции). Только для чтения. Могут иметь значения по умолчанию. |
| **State (состояние)** | Внутренние данные компонента, которые меняются со временем (текст в поле, список, загрузка). Изменение state перерисовывает компонент. |
| **Хук** | Функция React, которая даёт функциональному компоненту «возможности»: состояние (`useState`), побочные эффекты (`useEffect`), контекст (`useContext`) и т.д. В классовом компоненте хуки не работают. |
| **Жизненный цикл** | Этапы жизни компонента: монтирование, обновление, размонтирование. В классах — методы `componentDidMount`, `componentDidUpdate`, `componentWillUnmount`. |
| **Декларативный / императивный** | Декларативный — «опиши, что должно быть на экране» (React сам меняет DOM). Императивный — «сделай шаг 1, шаг 2 с DOM вручную». |
| **Обработчик события** | Функция, которая вызывается при действии пользователя: `onClick`, `onChange`, `onSubmit` и др. |
| **Controlled input** | Поле ввода, значение которого хранится в state (`value={x}` + `onChange`). |
| **MongoDB** | Документная база данных: хранит JSON-подобные документы в коллекциях (аналог таблиц). |
| **Mongoose** | Библиотека для работы с MongoDB из Node.js: описывает схему (модель), проверяет типы и валидирует данные. |
| **Модель / схема** | Описание структуры документа и правил валидации. Например `server/models/Medication.js`. |
| **Валидация** | Проверка данных на корректность. Клиентская — до отправки (подсказки в форме), серверная — обязательная, на Express/Mongoose (её нельзя обойти через DevTools). |
| **Express** | Минималистичный веб-фреймворк для Node.js: маршруты (`router.get/post`), middleware (проверка авторизации, лимиты, валидация). |
| **Маршрут (route)** | Правило «метод + адрес → функция-обработчик». Например `POST /api/medications` в `server/routes/medications.js`. |
| **Middleware** | Функция между запросом и ответом: проверяет токен, лимит запросов, валидирует тело, логирует. |
| **JWT** | Токен-«паспорт» пользователя, подписанный сервером. Мы кладём его в httpOnly cookie, чтобы JS не мог его украсть. |
| **Cookie / httpOnly** | Небольшие данные, которые браузер автоматически отправляет на сервер. `httpOnly` = недоступна из JS. |
| **bcrypt** | Алгоритм хеширования паролей: в БД хранится не пароль, а необратимый хеш. |
| **OAuth 2.0** | Вход через чужой аккаунт (Google/GitHub) без передачи пароля нашему сайту: редирект → согласие → код → обмен на токен → профиль. |
| **CORS** | Правила браузера, можно ли фронту с одного адреса обращаться к API на другом. У нас в dev — прокси Vite, в production — один origin. |
| **Rate limit** | Ограничение числа запросов за время (например, 150 запросов гостя за 15 минут). При превышении — HTTP 429. |
| **Статусы HTTP** | `200 OK`, `201 Created`, `400` плохой запрос, `401` не авторизован, `403` нет прав, `404` не найдено, `409` конфликт (например, дубликат/нет остатка), `422` ошибка валидации, `429` слишком много запросов. |
| **CRUD** | Create (создать), Read (прочитать), Update (изменить), Delete (удалить). |
| **AI API** | Внешний сервис, который принимает текст (промпт) и возвращает ответ модели. Ключи/адреса провайдеров хранятся на сервере. |
| **Промпт** | Текст запроса к AI: системная инструкция (кто ты и в каком формате отвечать) + пользовательский текст (вопрос/рецепт). |
| **Провайдер AI / fallback** | Конкретный AI-сервис. Fallback — резервный вариант, если основной недоступен. |
| **Promise** | Объект, который представляет результат асинхронной операции в будущем: `.then(...)` — что сделать после успеха, `.catch(...)` — при ошибке. |
| **async / await** | Более читаемая запись работы с Promise: `await` ждёт результат, не блокируя браузер/сервер. |
| **XMLHttpRequest (XHR)** | «Старый» способ отправки запросов из браузера; умеет сообщать прогресс (`onprogress`) и используется по заданию для отслеживания доставки. |
| **setTimeout** | Запустить функцию один раз через задержку. У нас — напоминание о рецепте, автоскрытие уведомлений, дебаунс поиска, polling. |
| **Debounce** | Задержка перед реакцией на ввод: поиск отправляется через 350 мс после последнего нажатия клавиши (`useDebounce`). |
| **UTC / таймзона** | UTC — единое мировое время (в нём удобно хранить даты в БД). Таймзона пользователя — его локальное время (например `Europe/Minsk`, GMT+3), определяется браузером через `Intl`. |
| **Vite** | Сборщик и dev-сервер React: быстрый запуск, горячая перезагрузка (HMR), сборка в `client/dist`. |
| **Seed** | Скрипт наполнения БД демо-данными (`server/seed.js`). |
| **`.env`** | Файл с настройками/секретами (не коммитится в git). Пример — `server/.env.example`. |

---

## 1. Шесть обязательных тем React (лаконично)

### 1.1 Функциональный компонент с декларативной функцией

Это обычная функция с ключевым словом `function`, которая возвращает JSX и описывает, **что** показать.
Пример из варианта 14 — `PrescriptionReader` (`client/src/components/PrescriptionReader.jsx:12`):

```jsx
export function PrescriptionReader() {
  const [prescriptionText, setPrescriptionText] = useState(SAMPLE_PRESCRIPTION);
  const [result, setResult] = useState(null);
  // ...
  return (
    <form onSubmit={onPrescriptionScan}>
      <textarea value={prescriptionText} onChange={handleTextChange} />
      <button type="submit">Сканировать рецепт</button>
      {result && <div className="ai-result">...</div>}
    </form>
  );
}
```

**Как отвечать:** «Декларативный функциональный компонент — это функция, которая по state и props возвращает JSX.
React сам решает, как обновить DOM. Пример — `PrescriptionReader`: он хранит текст рецепта в `useState`
и при отправке формы вызывает AI API, а результат просто описывает в разметке».

Другие примеры: `MedicationForm`, `AiConsultant`, `OrderForm`, страницы `CatalogPage`, `HomePage` и т.д.

### 1.2 Функциональный компонент со стрелочной функцией

Тот же функциональный компонент, но объявлен через `const Name = (...) => ...`. Часто используется для
презентационных (отображение по props) компонентов. Пример варианта 14 — `InteractionChecker`
(`client/src/components/InteractionChecker.jsx:12`):

```jsx
export const InteractionChecker = ({ medications = [] }) => {
  const [drugA, setDrugA] = useState('');
  // ...
  return <form onSubmit={onInteractionCheck}>...</form>;
};
```

**Как отвечать:** «Стрелочный компонент — это функциональный компонент, записанный через `const` и `=>`.
Разницы в возможностях с `function` нет, различается только синтаксис. У нас так сделаны `InteractionChecker`,
`MedicationCard`, `Badge`, `DualDate`, `TimezonePanel`, `OrderTrackingPanel`».

Значение по умолчанию: `medications = []` — если prop не передали, будет пустой массив (аналогично `color = 'blue'` в `Badge`).

### 1.3 Классовый компонент

Компонент-класс наследуется от `React.Component`, хранит состояние в `this.state`, меняет через `this.setState`,
использует методы жизненного цикла. Пример варианта 14 — `DrugInventory` (`client/src/components/DrugInventory.jsx:15`):

```jsx
class DrugInventory extends React.Component {
  constructor(props) {
    super(props);
    this.state = { items: [], loading: true, search: '', editingStock: {}, alertMessage: '' };
  }
  componentDidMount() { this.loadMedications(); } // загрузка после первого рендера
  componentDidUpdate(prevProps) { if (prevProps.refreshKey !== this.props.refreshKey) this.loadMedications(); }
  componentWillUnmount() { if (this.alertTimer) clearTimeout(this.alertTimer); } // очистка таймера

  onDrugSearch = (event) => this.setState({ search: event.target.value });

  async handleSaveStock(item) {
    const data = await medicationsApi.patch(item._id, { stock: ... });
    this.setState((prev) => ({ items: prev.items.map(...), savingId: null }));
  }

  render() {
    return <table>...</table>;
  }
}
```

**Как отвечать:** «Классовый компонент — это класс, унаследованный от `React.Component`, с методом `render()`.
Состояние хранится в `this.state` и обновляется через `this.setState`. Жизненный цикл — методы
`componentDidMount` (загрузка данных), `componentDidUpdate` (реакция на изменение props), `componentWillUnmount`
(очистка таймера). Хуки внутри классов использовать нельзя. У нас так реализован `DrugInventory` из варианта 14».

### 1.4 Обработчики событий разных типов (минимум 7)

В проекте используется **9 типов событий**:

| Событие | Где пример | Что делает |
|---|---|---|
| `onClick` | `MedicationCard.jsx:84-91`, `CatalogPage.jsx:263`, `DrugInventory.jsx:301` | клик по кнопке/чипу/карточке; часто с параметром: `onClick={() => onDelete?.(medication)}` |
| `onChange` | `MedicationForm.jsx:194`, `CatalogPage.jsx:199`, `PrescriptionReader.jsx:71`, `DrugInventory.jsx:287` | ввод текста/выбор значения; обновляет state |
| `onSubmit` | `MedicationForm.jsx:185`, `OrderForm.jsx:148`, `PrescriptionReader.jsx:64`, `AiConsultant.jsx:145` | отправка формы (часто `event.preventDefault()`) |
| `onBlur` | `MedicationForm.jsx:195`, `RegisterPage.jsx:109` | уход фокуса с поля → валидация поля |
| `onFocus` | `CatalogPage.jsx:201` | фокус на поиске → подсветка поля |
| `onKeyDown` | `CatalogPage.jsx:200`, `AiConsultant.jsx:153` | клавиши: `Esc` очищает поиск, `Ctrl+Enter` отправляет вопрос |
| `onReset` | `MedicationForm.jsx:185`, `CatalogPage.jsx:191` | сброс формы к начальным значениям |
| `onMouseEnter` | `MedicationCard.jsx:32` | наведение мыши → подсветка карточки |
| `onMouseLeave` | `MedicationCard.jsx:33` | уход мыши → снять подсветку |

С передачей параметров:
- функциональный компонент: `onClick={() => handleCategoryClick(item)}` (`CatalogPage.jsx:263`);
- классовый компонент: `onChange={(event) => this.handleStockInput(item._id, event.target.value)}` (`DrugInventory.jsx:287`), `onSubmit={(event) => this.handleStockFormSubmit(event, item)}` (`DrugInventory.jsx:280`).

**Как отвечать:** «Обработчик события — функция, которая вызывается React при действии пользователя.
У нас 9 типов: onClick, onChange, onSubmit, onBlur, onFocus, onKeyDown, onReset, onMouseEnter, onMouseLeave.
Они есть и в функциональных, и в классовом компонентах, в том числе с передачей параметров через стрелочную обёртку».

### 1.5 State через `useState` / `setState`

`useState` в функциональном компоненте возвращает пару `[значение, функция-изменятель]`:

```jsx
const [question, setQuestion] = useState('');          // AiConsultant.jsx
const [prescriptionText, setPrescriptionText] = useState(SAMPLE_PRESCRIPTION); // PrescriptionReader.jsx
// изменение:
setQuestion(event.target.value);
```

`setState` в классе (`DrugInventory.jsx`):

```jsx
this.setState({ search: event.target.value });
this.setState((prev) => ({ lowStockOnly: !prev.lowStockOnly })); // безопасно, если новое зависит от старого
```

**Как отвечать:** «`useState` даёт функциональному компоненту локальное состояние. Он возвращает текущее значение
и функцию изменения; когда мы вызываем функцию, React перерисовывает компонент. В классах аналог — `this.state`
и `this.setState`. Поля форм у нас контролируемые: `value` из state + `onChange` в state».

### 1.6 Хуки (`useEffect`, `useContext`, `useReducer` и др.)

| Хук | Где используется | Зачем |
|---|---|---|
| `useState` | везде: формы, AI-компоненты, страницы | локальное состояние |
| `useEffect` | `AuthContext.jsx:32` (загрузка `/me`), `CatalogPage` (загрузка каталога), `OrderTrackingPanel` (XHR + cleanup), `TimezonePanel` (часы), `OrderForm` (`setTimeout`-напоминание) | побочные эффекты: запросы, таймеры, подписки; возврат функции очищает ресурсы |
| `useContext` | `AuthContext.jsx:72`, `ThemeContext.jsx:36`, `ToastContext.jsx:63` | доступ к общим данным без передачи props через каждый уровень (без prop drilling) |
| `useReducer` | `ToastContext.jsx:17` (список уведомлений), `AiConsultant.jsx:34` (сообщения чата) | сложное состояние по действиям (`dispatch({type:'ANSWER', ...})`), как mini-Redux |
| `useMemo` | `AuthContext.jsx:53`, `CatalogPage.jsx` (число активных фильтров), `ThemeContext.jsx:31` | не пересчитывать значение без необходимости |
| `useCallback` | `AuthContext.jsx:18-50`, `CatalogPage.jsx:40` (`fetchMedications`), `OrdersPanel.jsx:33`, `MedicationDetailPage.jsx:50` | мемоизация функций, чтобы `useEffect` не перезапускался и дочерние компоненты не перерисовывались лишний раз |
| `useRef` | `AiConsultant.jsx` (ссылка на конец чата, счётчик id), `OrderTrackingPanel.jsx:9` (ссылка на XHR) | хранить значение между рендерами без перерисовки или ссылаться на DOM |
| `useDebounce` (свой) | `client/src/hooks/useDebounce.js` | задержка поиска 350 мс через `setTimeout` |

**Как отвечать:** «Использовал `useState`, `useEffect` (загрузка данных, таймеры, XHR с очисткой),
`useContext` (авторизация, тема, уведомления), `useReducer` (чат и toast), `useMemo`/`useCallback` для оптимизации,
`useRef` для ссылок. В классовом компоненте хуков нет — там `this.setState` и методы жизненного цикла».

---

## 2. Как ограничиваются права и количество запросов к API для неавторизованного пользователя

### 2.1 Права (что можно, что нельзя)

| Что делает гость | Маршруты | Результат |
|---|---|---|
| Смотрит, ищет, сортирует каталог | `GET /api/medications`, `GET /api/medications/:id` | 200 OK |
| Смотрит новости, категории, поставщиков, компанию, список AI-провайдеров | `GET /api/news`, `GET /api/meta/*` | 200 OK |
| Пытается войти/зарегистрироваться | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/google|github` | работает, но с отдельным лимитом попыток |
| Пытается создать/изменить/удалить препарат | `POST/PUT/PATCH/DELETE /api/medications` | **401** «Требуется авторизация» |
| Пытается вызвать AI | `POST /api/ai/*` | **401** |
| Пытается смотреть/оформить заказ | `/api/orders/*` | **401** |
| Пытается открыть админ-маршруты | `/api/auth/users*` | **401** (гость) / **403** (роль `user`) |

Где в коде:
- `server/middleware/auth.js`: `optionalAuth` (по JWT-cookie/bearer находит пользователя, если он есть),
  `requireAuth` (401, если нет), `requireRole('admin')` (403, если роль не подходит);
- `server/routes/medications.js`: `GET` — публичные, `POST/PUT/PATCH/DELETE` — с `requireAuth, writeLimiter`;
- `server/routes/ai.js:27`: `router.use(requireAuth, aiLimiter)`;
- `server/routes/orders.js:15`: `router.use(requireAuth)`;
- `server/routes/auth.js:316-349`: управление пользователями только `requireAuth, requireRole('admin')`.
- В интерфейсе: `CatalogPage` для гостя скрывает кнопки CRUD, `PrescriptionReader/InteractionChecker/AiConsultant`
  блокируют кнопки, `InventoryPage` не показывает заказы и админ-панель.

### 2.2 Количество запросов (rate limit)

Файл `server/middleware/rateLimiters.js` (подключение — `server/server.js:66`, до маршрутов):

| Лимитер | Кого ограничивает | Лимит по умолчанию | Ключ |
|---|---|---|---|
| `unauthLimiter` | неавторизованных на публичных маршрутах (кроме `/api/health` и `/api/auth/*`) | **150 запросов / 15 мин** (`RATE_PUBLIC_MAX`) | `anon:<IP>` |
| `authUserLimiter` | авторизованных | 500 / 15 мин | `user:<id>` |
| `authLimiter` | вход и регистрацию (защита от перебора) | 15 / 15 мин (`RATE_LOGIN_MAX`) | `auth:<IP>` |
| `aiLimiter` | AI-запросы | 30 / 10 мин (`RATE_AI_MAX`) | `ai:<id>` |
| `writeLimiter` | `POST/PUT/PATCH/DELETE` | 60 / 15 мин (`RATE_WRITE_MAX`) | `write:<id>` |

При превышении сервер отвечает **HTTP 429** с JSON:
`{"message":"Слишком много запросов (лимит для неавторизованных). Повторите попытку позже."}` и заголовками `RateLimit-*`.

Почему `unauthLimiter` пропускает `/api/auth/*`: чтобы гость после исчерпания лимита всё же мог войти
(вход защищён своим `authLimiter`), а после входа его лимит становится лимитом пользователя, а не IP.
Проверено отдельным запуском с `RATE_PUBLIC_MAX=5`: запросы 1–5 → 200, 6–7 → 429, вход после этого работает,
авторизованный получает 200, 4-я попытка входа → 429.

**Как отвечать:** «Права ограничены middleware: `requireAuth` возвращает 401, `requireRole` — 403; публично
доступны только GET-маршруты каталога, новостей и мета-данных. Количество ограничено `express-rate-limit`:
гость — 150 запросов за 15 минут по IP, авторизованный — 500 по id; отдельно ограничены попытки входа (15),
AI-запросы (30 за 10 минут) и изменяющие запросы (60). При превышении — 429. Проверял с пониженным лимитом 5».

---

## 3. Карта путей: от кнопки до API / БД / AI

### 3.1 Кнопка «Войти» (логин/пароль)
`LoginPage.jsx` → `handleSubmit` (строка ~55) → `useAuth().login` (`AuthContext.jsx:36`) →
`authApi.login` (`client/src/api/pharmacyApi.js`) → `api('/auth/login', {method:'POST', body})`
(`client/src/api/client.js`: `fetch('/api/auth/login', {credentials:'include'})`) → Vite-прокси `/api` → 5050 →
`server/server.js` (`cookieParser`, `optionalAuth`, лимиты) → `server/routes/auth.js:84` (`handleValidation` → поиск
пользователя `.select('+passwordHash')` → `bcrypt.compare` → `signToken` → `setAuthCookie`) → ответ `{user, token}` →
`AuthContext` делает `setUser(user)` → `navigate('/')`. Демо-кнопка `fillDemo` просто подставляет логин/пароль в state.

### 3.1.1 Кнопка «Войти через Google» (OAuth) — отдельная ветка

Это **не форма и не `fetch`**, а обычная ссылка и редиректы браузера: пароль наш сервер не видит.

1. **Кнопка:** `client/src/pages/LoginPage.jsx` (и `RegisterPage.jsx`) — `<a href="/api/auth/google">Войти через Google</a>`.
   Браузер целиком переходит по адресу `/api/auth/google` (Vite-прокси `/api` → `http://localhost:5050/api/auth/google`).
2. **Старт OAuth:** `server/routes/auth.js` → `GET /google` (строка 191). Если `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` пустые —
   редирект на `http://localhost:5173/login?oauth=not_configured&provider=google` (страница покажет «Вход через Google не настроен»).
   Если ключи есть — создаётся `state` (`crypto.randomBytes`), кладётся в httpOnly-cookie `oauth_state` (`setStateCookie`),
   и браузер редиректится на `https://accounts.google.com/o/oauth2/v2/auth` с `client_id`, `redirect_uri=GOOGLE_CALLBACK_URL`,
   `response_type=code`, `scope=openid email profile`, `state`.
3. **Согласие Google:** пользователь выбирает аккаунт и разрешает вход → Google редиректит браузер на
   `GET /api/auth/google/callback?code=...&state=...`.
4. **Callback:** `server/routes/auth.js` → `GET /google/callback` (строка 208):
   - проверяет `state === oauth_state` (иначе редирект `/login?oauth=error&provider=google&reason=state_mismatch`);
   - `POST https://oauth2.googleapis.com/token` — меняет `code` на `access_token`;
   - `GET https://www.googleapis.com/oauth2/v3/userinfo` — получает профиль `{ sub, email, name, picture }`;
   - `findOrCreateOAuthUser(...)` (строка 156): ищет `User` по `googleId` или `email`; если нет —
     `User.create({ provider:'google', googleId, username, email, fullName, avatarUrl, role:'user' })` без пароля;
     если email уже есть — привязывает `googleId`;
   - `signToken(user)` + `setAuthCookie(res, token)` — **та же JWT-cookie `pharmacy_token`, что и при обычном входе**;
   - редирект на `${CLIENT_URL}/?oauth=success&provider=google`.
5. **Клиент после редиректа:** страница загружается заново → `AuthProvider` (`AuthContext.jsx`) в `useEffect` вызывает
   `refresh()` → `GET /api/auth/me` (cookie уже отправлена) → `setUser(user)` → в шапке/сайдбаре появляется пользователь
   (`Вход: google`). `HomePage.jsx` видит `?oauth=success`, показывает toast «Вход через Google выполнен» и очищает URL
   (`navigate('/', { replace:true })`).
6. **Ошибки/статус:** `LoginPage` (`oauthNotice`) читает `?oauth=not_configured` и `?oauth=error&reason=...`;
   `GET /api/auth/providers` возвращает `{ google: Boolean(clientId && clientSecret) }` для бейджа «настроен/не настроен».

**Чем отличается от 3.1:** в обычном входе форма сама делает `fetch POST /api/auth/login`, а пароль проверяется через
`bcrypt.compare`; в Google браузер уходит на `accounts.google.com`, личность подтверждает Google, а сервер получает
`code` → `access_token` → профиль. **Что общее:** обе ветки в итоге вызывают `signToken` + `setAuthCookie` и ставят одну
и ту же cookie, поэтому `optionalAuth`/`requireAuth`/`requireRole` и весь остальной код (CRUD, AI, заказы) не различают способ
входа — просто смотрят `req.user`. GitHub устроен так же: `GET /api/auth/github` (строка 248) → `GET /api/auth/github/callback` (263).

### 3.2 Кнопка «Сканировать рецепт» (AI + промпт)
`PrescriptionReader.jsx` textarea `value={prescriptionText} onChange={handleTextChange}` →
кнопка `type="submit"` → форма `onSubmit={onPrescriptionScan}` (строка 25/64) → проверка длины и авторизации →
`aiApi.prescription(text)` → `POST /api/ai/prescription` → `server/routes/ai.js` (`requireAuth`, `aiLimiter`,
`express-validator`) → `buildPrescriptionPrompt(text)` (`server/services/prompts.js:36`) → `generateText({json:true})`
(`server/services/aiService.js:227`) → перебор провайдеров (Azure/HF если есть ключи → Kilo Gateway → OVHcloud →
Pollinations) → `parseJsonFromAi` → `normalizePrescription` → ответ `{analysis, provider, model, prompt, ...}` →
`setResult(data)` → отрисовка `.ai-result` и `<details>` с промптом. Если все провайдеры упали —
`fallbackPrescription` (`fallbackAI.js:24`) с `provider: 'local-fallback'`, `degraded: true`.

### 3.3 Кнопка «Проверить взаимодействие»
`InteractionChecker.jsx` два `<select>` (`onChange` → `setDrugA/setDrugB`) → `onSubmit={onInteractionCheck}` (строка 33/78)
→ `aiApi.interaction(drugA, drugB)` → `POST /api/ai/interaction` → `server/routes/ai.js:168` →
`buildInteractionPrompt` (`prompts.js:52`) → `generateText({json:true})` → JSON `{severity, summary, mechanism,
recommendation}` → отображение с цветным бейджем; fallback — `fallbackInteraction` (`fallbackAI.js:92`).

### 3.4 Кнопка «Отправить» в чате (send) — какой компонент
Компонент **`AiConsultant`** (`client/src/components/AiConsultant.jsx`) — функциональный декларативный компонент
с `useReducer`. В нём:
- `const [question, setQuestion] = useState('')` — текст вопроса;
- `handleQuestionChange` (`onChange` на `textarea[name=question]`, строка 152) — изменение вопроса;
- `handleKeyDown` (`onKeyDown`, строка 153) — `Ctrl+Enter` вызывает отправку;
- `<form className="ai-form chat-form" onSubmit={onCustomerConsult}>` (строка 145);
- кнопка `<button type="submit">Отправить</button>` — обычная отправка формы, поэтому срабатывает `onSubmit`.

Дальше: `onCustomerConsult` (`строка 56`) → `dispatch({type:'SUBMIT'})` → `aiApi.consult(question)` →
`POST /api/ai/consult` → `server/routes/ai.js:75` → `buildConsultPrompt` (`prompts.js:23`) → `generateText` →
ответ `{answer, provider, prompt}` → `dispatch({type:'ANSWER'})` → `chatReducer` добавляет сообщение → рендер чата.
Ошибка → `dispatch({type:'ERROR'})`.

### 3.5 Кнопка «Оформить заказ» и отслеживание доставки
`MedicationDetailPage` рендерит `OrderForm` (`client/src/components/OrderForm.jsx`).
Поля: количество, имя, телефон, адрес, при необходимости текст рецепта. Кнопка `type="submit"` →
`<form onSubmit={onOrderPlace}>` (строка 85/148) → клиентская `validate()` → `setSteps([])` →
`placeOrderChain(...)` (`client/src/services/orderChain.js`):
1. если препарат рецептурный: `ordersApi.checkPrescription` → `POST /api/orders/check-prescription`
   (`server/routes/orders.js:30`) → создаётся `Prescription` (статус `approved`);
2. `ordersApi.reserve` → `POST /api/orders/reserve` (`orders.js:75`) → проверка остатка, `findOneAndUpdate`
   с `$inc: {stock: -qty}`, создание `Order` (статус `reserved`), `totalAmount` считается на сервере;
3. если рецептурный: `ordersApi.notifyDoctor(order._id)` → `POST /api/orders/:id/notify-doctor` (`orders.js:176`) →
   статус `doctor_notified`, `doctorNotifiedAt`;
4. `setCreatedOrder(order)` → рендерится `OrderTrackingPanel` (`client/src/components/OrderTrackingPanel.jsx`),
   который через **XMLHttpRequest** опрашивает `GET /api/orders/:id/tracking` (`orders.js:223`),
   `computeTracking` (`server/services/trackingService.js:9`) считает этап/прогресс по времени;
   `xhr.onprogress/onload`, `setTimeout(poll, 2000)` обновляют прогресс-бар; при `delivered`/`cancelled` опрос останавливается.
Отмена: `OrdersPanel.jsx` → `ordersApi.cancel` → `DELETE /api/orders/:id` (`orders.js:243`) → возврат остатков на склад,
статус `cancelled`.

### 3.6 CRUD препарата из каталога
- Кнопка «+ Добавить препарат» (`CatalogPage.jsx:174`) → `handleAddClick` → открывает `Modal` с `MedicationForm`.
- Кнопка «Добавить препарат»/«Сохранить изменения» (`MedicationForm.jsx:185`) → `onSubmit={handleSubmit}` →
  клиентская `validateMedicationForm` (`MedicationForm.jsx:27`) → формирование `payload` →
  `onSubmit(payload)` = `handleSaveMedication` в `CatalogPage` → `medicationsApi.create/update` →
  `api('/medications', {method:'POST'})` или `api('/medications/:id', {method:'PUT'})` → `server/routes/medications.js:152,171`
  → `requireAuth`, `writeLimiter`, `...medicationValidators`, `handleValidation` → `Medication.create` /
  `findByIdAndUpdate(..., {runValidators:true})` → MongoDB → ответ 201/200 → `fetchMedications()` перезагружает список.
- Кнопка «Удалить» на карточке (`MedicationCard.jsx:91`) → `onDelete(medication)` → `handleDeleteMedication`
  (`CatalogPage.jsx`) → `window.confirm` → `medicationsApi.remove(id)` → `DELETE /api/medications/:id`
  (`medications.js:213`) → удаление → toast → обновление списка.
- Кнопка «Подробнее» → `React Router` переход `/catalog/:id` → `MedicationDetailPage` → `GET /api/medications/:id` (`medications.js:140`).

### 3.7 Обновление остатка в `DrugInventory` (класс)
Поле `<input type="number" value={...} onChange={(e) => this.handleStockInput(item._id, e.target.value)}>` →
кнопка «Сохранить» `type="submit"` → `<form onSubmit={(e) => this.handleStockFormSubmit(e, item)}>` →
`handleSaveStock(item)` (`DrugInventory.jsx:96`) → проверка числа и авторизации → `medicationsApi.patch(item._id, {stock})` →
`PATCH /api/medications/:id` (`medications.js:192`, валидатор `stock` целое ≥ 0) → `this.setState` обновляет строку →
`onInventoryAlert(...)` показывает уведомление с автоскрытием через `setTimeout`.

### 3.8 Админ-панель (роль admin)
`InventoryPage` показывает `AdminUsersPanel`, если `isAdmin`. Загрузка: `authApi.users()` →
`GET /api/auth/users` (`server/routes/auth.js:316` — `requireAuth, requireRole('admin')`) → таблица.
Смена роли: `<select onChange={(e) => handleRoleChange(item, e.target.value)}>` → `PATCH /api/auth/users/:id/role`
(`auth.js:326`) → `User.findByIdAndUpdate` → обновление state. Удаление: `DELETE /api/auth/users/:id` (`auth.js:346`).
Обычный пользователь получает 403 (проверено API-тестом).

---

## 4. Ответы на вопросы из `q1.txt.txt` и `text_and_q2.txt`

### 4.1 Вопросы из `q1.txt.txt`

**1) «Сначала смотрит, что доступно для неавторизованного, страницы с основными моделями».**
Гость может открыть «Главную», «Каталог», карточку препарата, «ИИ-помощник», «Запасы и заказы» (только просмотр),
«Новости», «Войти/Регистрация». Через API доступны только GET каталога, новостей и мета-данных; поиск и сортировка
работают (`GET /api/medications?search=&sort=&order=&category=&page=&limit=`). CRUD, AI, заказы и админка закрыты
(401/403). В интерфейсе гостю показываются предупреждения и заблокированные кнопки.

**2) «Попросит залогиниться через Google/альтернативу».**
На `/login` есть форма логин/пароль и кнопки Google/GitHub (`<a href="/api/auth/google">`, `/api/auth/github`).
Локальный вход: `POST /api/auth/login` → bcrypt → JWT в httpOnly cookie. OAuth: `GET /api/auth/google` создаёт
`state` в cookie и редиректит на Google; callback проверяет `state`, меняет `code` на access token, получает профиль,
находит/создаёт пользователя (`findOrCreateOAuthUser`), выдаёт JWT-cookie и редиректит на `/`. Аналогично GitHub.
Ключи задаются в `server/.env` (`GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`). Без ключей кнопка возвращает
на `/login?oauth=not_configured` с подсказкой. Демо-аккаунты: `admin@pharmacy.by / admin1234`, `user@pharmacy.by / user1234`.

**3) «Показать CRUD одной из моделей: создать, поменять название, снести».**
Модель `Medication` (`server/models/Medication.js`). В каталоге под админом/пользователем:
«+ Добавить препарат» → заполнить форму (`MedicationForm`) → `POST /api/medications` (201);
«Редактировать» → изменить название → `PUT /api/medications/:id` (200);
«Удалить» → подтвердить → `DELETE /api/medications/:id` (200). Поиск/сортировка — `GET /api/medications`.
Валидация: клиент (`validateMedicationForm`) + сервер (`express-validator` + Mongoose). Всё проверено API- и UI-тестами.

**4) «Какие прикрутил AI API и как процесс запроса через JS происходит (событие → текст → query → fetch)».**
Работают без ключей: **OVHcloud AI Endpoints** и **Kilo Gateway** (несколько бесплатных моделей, перебор в
`aiService.js`), дополнительно Pollinations. Опционально по ключам: Hugging Face, Azure OpenAI/Cognitive Services
и Google Cloud Healthcare API (`googleHealthcareAnalyze` — сущности рецепта). Процесс в JS: пользователь вводит текст
в `textarea` (state через `onChange`), нажимает кнопку → `onSubmit` (например `onPrescriptionScan` / `onCustomerConsult` /
`onInteractionCheck`) → проверка длины/авторизации → `aiApi.*` → `fetch('/api/ai/...', {method:'POST', body: JSON.stringify(...)})`
→ Express формирует промпт (`prompts.js`) и сам обращается к AI-провайдеру (ключи не светятся в браузере) → JSON-ответ
→ `setResult` / `dispatch` → отрисовка. Промпт возвращается в ответе и показывается в `<details>`.

**5) «Таймзона, как в прошлый раз».**
В сайдбаре на каждой странице `TimezonePanel` (`client/src/components/TimezonePanel.jsx`): показывает `Europe/Minsk`
(или TZ браузера), локальные дату/время (обновляются `setInterval` в `useEffect`) и UTC. `DualDate`
(`client/src/components/DualDate.jsx`) выводит любую дату (создания/изменения/публикации) в TZ пользователя и UTC.
`formatDateTime` использует `Intl.DateTimeFormat` с `timeZone` (`client/src/utils/date.js`).

**6) «Функциональные и легаси классовые компоненты».**
Функциональные: `PrescriptionReader`, `MedicationForm`, `AiConsultant`, `OrderForm`, все страницы и др.
Стрелочные функциональные: `InteractionChecker`, `MedicationCard`, `Badge`, `DualDate`, `TimezonePanel`, `OrderTrackingPanel`.
Классовый: `DrugInventory` (жизненный цикл, `this.setState`).

**7) «Какие хуки использовал; в классах их нет».**
`useState`, `useEffect`, `useContext`, `useReducer`, `useMemo`, `useCallback`, `useRef`, свой `useDebounce`.
В классовых компонентах хуки недоступны — используются `this.state`, `this.setState` и методы жизненного цикла.

**8) «Асинхронность и промисы».**
Почти все запросы к API асинхронные (`fetch`, `async/await`), плюс `Promise.all` (параллельная загрузка),
цепочка `.then` в заказе, `XMLHttpRequest` в трекинге, `setTimeout`/`setInterval` для задержек и таймеров.
Промис нужен, чтобы не блокировать интерфейс и дождаться результата длительной операции (запрос к серверу/AI,
цепочка зависимых шагов), обработать ошибку через `.catch`/`try/catch`.

**9) «Где CSS — в основном коде или вынесен?»**
Вынесен в отдельный файл `client/src/styles/main.css` (подключён в `main.jsx`). В JSX только `className`.
Там CSS-переменные для светлой/тёмной темы, Grid/Flexbox, анимации, `:hover/:focus/:active`, медиазапросы.
Bootstrap не используется.

**10) «MongoDB: внутренние валидаторы, регулярки».**
В схемах Mongoose: `required`, `unique`, `trim`, `lowercase`, `enum`, `minlength/maxlength`, `min/max`, `match`
с регулярками (код `MED-001`: `/^MED-\d{3}$/`, email, телефон), кастомные `validate` (целый `stock`, корректная дата,
непустой массив `items`), внешние ключи через `ref` (`supplier`, `user`, `medication`). Плюс серверная проверка
`express-validator` до записи в БД (например `isISO8601`, `isFloat`, `isIn`). При нарушении — 422/409 JSON с полями.

### 4.2 Вопросы из `text_and_q2.txt` (и «вопросики ЛР4»)

**1) «5 AI API можно, подготовить запущенное сразу».**  
Проект запускается одной командой `npm run dev:memory`, AI работает сразу без ключей (OVHcloud + Kilo Gateway,
резерв Pollinations и локальный fallback). Плюс по желанию подключаются Hugging Face, Azure, Google Healthcare.
Страница «ИИ-помощник» — три рабочих блока. Проверено живыми запросами (`provider=kilo-gateway`, `ovhcloud`).

**2) «Показать реализацию, как промпт создаётся».**  
`server/services/prompts.js`:
- `buildConsultPrompt(question)` (строка 23): системная строка `PHARMACIST_SYSTEM_PROMPT` + `userPrompt` с вопросом;
- `buildPrescriptionPrompt(prescriptionText)` (строка 36): `PRESCRIPTION_SYSTEM_PROMPT` (требует строгий JSON-схему) +
  текст рецепта в кавычках;
- `buildInteractionPrompt(drugA, drugB)` (строка 52): системная строка + названия двух препаратов.
Возвращается `{system, userPrompt, prompt}`; в `generateText` уходит `system` и `userPrompt` (провайдеры OpenAI-совместимые),
а `prompt` возвращается клиенту для показа в `<details>`.

**3) «Где подключаю textarea, где изменение вопроса».**  
- Рецепт: `client/src/components/PrescriptionReader.jsx` — `<textarea name="prescriptionText" value={prescriptionText}
  onChange={handleTextChange} />` (строка 71), изменение — `handleTextChange` (строка 20) → `setPrescriptionText(event.target.value)`.
- Вопрос в чат: `client/src/components/AiConsultant.jsx` — `<textarea name="question" value={question}
  onChange={handleQuestionChange} onKeyDown={handleKeyDown} />` (строки 152-153); изменение — `handleQuestionChange`
  (строка 45) → `setQuestion(event.target.value)`; отправка — форма `onSubmit={onCustomerConsult}`.
- Текст рецепта в заказе: `OrderForm.jsx` — `value={prescriptionText} onChange={(e) => setPrescriptionText(e.target.value)}`.

**4) «Что такое useState».**  
Хук, который добавляет функциональному компоненту состояние. `const [value, setValue] = useState(initial)` возвращает
текущее значение и функцию изменения. Вызов `setValue(newValue)` планирует перерисовку компонента с новым значением.
Пример: `const [question, setQuestion] = useState('')` в `AiConsultant`.

**5) «Есть ли Google-авторизация, как реализуем».**  
Да. `server/routes/auth.js:191` (`GET /api/auth/google`) → редирект на `accounts.google.com/o/oauth2/v2/auth` с
`client_id`, `redirect_uri`, `scope=openid email profile`, `state` (случайная строка в httpOnly cookie `oauth_state`).
Callback `auth.js:208`: проверка `state`, `POST https://oauth2.googleapis.com/token` (обмен `code` на `access_token`),
`GET https://www.googleapis.com/oauth2/v3/userinfo` (профиль `sub/email/name/picture`), `findOrCreateOAuthUser`
(ищет по `googleId` или email, создаёт пользователя `provider:'google'`), выпуск JWT-cookie, редирект на клиент.
GitHub аналогично (`auth.js:248,263`). Ключи — в `server/.env`, redirect URI — в Google/GitHub консоли
(см. `docs/RUN_GUIDE.md`). Без ключей — понятное сообщение «не настроен».

**6) «Для чего Promise — длинные задачи, отправка запросов».**  
Promise представляет результат операции, которая завершится позже (сетевой запрос, чтение файла, цепочка шагов).
Он позволяет не блокировать интерфейс, подписаться на успех (`.then`/`await`) и ошибку (`.catch`/`try/catch`),
выстраивать зависимости: следующий запрос использует результат предыдущего. У нас `placeOrderChain`:
проверка рецепта → (использует `prescriptionId`) резервирование → (использует `order._id`) уведомление врача.
`Promise.all` параллельно грузит каталог и новости/провайдеров. `async/await` — синтаксический сахар над Promise.

**7) «Демонстрация добавления нового элемента по CRUD + CRUD в коде».**  
Войти (например `admin@pharmacy.by / admin1234`) → «Каталог» → «+ Добавить препарат» → заполнить поля
(код `MED-013`, название, категория, цена, остаток, срок годности, описание, инструкция) → «Добавить препарат».
Код: форма `MedicationForm.jsx`, страница `CatalogPage.jsx`, запросы `client/src/api/pharmacyApi.js`
(`medicationsApi.create/update/remove`), сервер `server/routes/medications.js` (POST 152, PUT 171, PATCH 192, DELETE 213),
модель `server/models/Medication.js`. Валидация на клиенте и сервере; при ошибке — сообщения под полями.
Изменить — кнопка «Редактировать» (`PUT`), удалить — «Удалить» (`DELETE`). Всё это есть и в API-тесте.

**8) «Какой React-компонент используется, когда отправляем кнопку (send)».**  
Чат отправляется в компоненте **`AiConsultant`** (`client/src/components/AiConsultant.jsx`): `textarea` с
`value={question}` и `onChange={handleQuestionChange}`, форма `<form onSubmit={onCustomerConsult}>`, кнопка
`<button type="submit">Отправить</button>`. При нажатии браузер вызывает `submit` формы → `onCustomerConsult`.
Похожие формы: `PrescriptionReader` (кнопка «Сканировать рецепт» → `onPrescriptionScan`),
`InteractionChecker` («Проверить взаимодействие» → `onInteractionCheck`), `OrderForm` («Оформить заказ» → `onOrderPlace`).

**9) «Как реализуем POST-метод на сервере».**  
В Express: `express.json()` парсит JSON-тело (`server/server.js`). Далее маршрут, например
`router.post('/', requireAuth, writeLimiter, ...medicationValidators(false), handleValidation, asyncHandler(async (req, res) => {...}))`
(`server/routes/medications.js:152`). Внутри: проверка прав middleware, валидация `express-validator`, проверка
существования поставщика, `await Medication.create({...req.body, createdBy: req.user._id})` (валидаторы Mongoose),
`res.status(201).json({item, message})`. Ошибки ловит `asyncHandler` → `errorHandler` (422/409/400). Аналогично
`POST /api/auth/login`, `POST /api/ai/*`, `POST /api/orders/*`. Аналог POST для обновления — `PUT/PATCH`, удаления — `DELETE`.

**10) «События нажатия on mouse click».**  
Это `onClick` в React. Примеры: `<button onClick={handleAddClick}>` (`CatalogPage.jsx:174`),
`onClick={() => handleCategoryClick(item)}` (`CatalogPage.jsx:263`) — с параметром,
`onClick={() => onDelete?.(medication)}` (`MedicationCard.jsx:91`), в классе `onClick={() => this.handleStockReset(item)}`
(`DrugInventory.jsx:301`). React передаёт synthetic event; если кнопка внутри формы и не должна её отправлять,
указываем `type="button"`. Для подтверждения удаления используется `window.confirm` внутри обработчика.

**11) «3 варианта компонента».**  
1) Декларативная функция — `PrescriptionReader` (`function PrescriptionReader() {}`);
2) стрелочная функция — `InteractionChecker` (`const InteractionChecker = ({medications = []}) => ...`);
3) класс — `DrugInventory` (`class DrugInventory extends React.Component`).
Все три есть в варианте 14; плюс презентационные `MedicationCard`, `Badge`, `DualDate` и др.

**12) «Асинхронность».**  
- `XMLHttpRequest` (`OrderTrackingPanel.jsx`): `xhr.open('GET', '/api/orders/:id/tracking')`, `onprogress`, `onload`,
  `setTimeout` каждые 2 с, прогресс-бар, остановка при `delivered/cancelled`;
- `setTimeout`: напоминание о рецепте в `OrderForm` (через 1.5 с, скрытие через 9 с), автоскрытие toast
  (`ToastContext`), дебаунс поиска (`useDebounce`), поллинг трекинга;
- `Promise`: `placeOrderChain` (проверка рецепта → резервирование → уведомление врача), `Promise.all` на сервере/клиенте,
  `fetch`/`async/await` во всех API-запросах.

**13) «CRUD — модель, компонент React, роут, реализация запроса POST/PUT/DELETE».**  
Пример на модели `Medication`:
- **Модель:** `server/models/Medication.js` (Mongoose-схема + валидаторы).
- **React-компонент:** форма `client/src/components/MedicationForm.jsx` (создание/редактирование), список/кнопки —
  `CatalogPage.jsx`, карточка — `MedicationCard.jsx`, детальная — `MedicationDetailPage.jsx`.
- **Фронтенд-запросы:** `client/src/api/pharmacyApi.js` → `medicationsApi.create/update/patch/remove` → `fetch`.
- **Роуты сервера:** `server/routes/medications.js`:
  `POST /api/medications` (152, создать), `PUT /api/medications/:id` (171, заменить), `PATCH /api/medications/:id` (192,
  частично обновить, например остаток), `DELETE /api/medications/:id` (213), `GET` (96 список, 140 по id).
- **Валидация:** `validateMedicationForm` на клиенте, `medicationValidators` + Mongoose на сервере.
- **Права:** чтение публичное, изменения — `requireAuth` + `writeLimiter`.

**14) «Подготовить 7 событий».**  
Именованные обработчики варианта 14:
1. `onPrescriptionScan` — отправка формы рецепта (`PrescriptionReader.jsx`);
2. `onDrugSearch` — ввод в поиск запасов (`DrugInventory.jsx:57`);
3. `onInteractionCheck` — проверка взаимодействия (`InteractionChecker.jsx:33`);
4. `onInventoryAlert` — показ уведомления о низком остатке/ошибке (`DrugInventory.jsx:61`);
5. `onExpiryTrack` — переключение фильтра «срок истекает» (`DrugInventory.jsx:70`);
6. `onOrderPlace` — оформление заказа (`OrderForm.jsx:85`);
7. `onCustomerConsult` — отправка вопроса ИИ-консультанту (`AiConsultant.jsx:56`).
Плюс типы событий: `onClick`, `onChange`, `onSubmit`, `onBlur`, `onFocus`, `onKeyDown`, `onReset`, `onMouseEnter`, `onMouseLeave`.

**15) «Где вызываю промпт».**  
Промпт собирается и вызывается на сервере: `server/routes/ai.js` вызывает `buildConsultPrompt` (строка 84),
`buildPrescriptionPrompt` (117), `buildInteractionPrompt` (175) из `server/services/prompts.js`, затем
`generateText` (`server/services/aiService.js:227`), который отправляет `system`+`userPrompt` в выбранный AI API.
Фронтенд лишь отправляет текст на `/api/ai/*` (`aiApi` в `pharmacyApi.js`) и показывает результат и текст промпта.

**16) «Отличие ролей user и admin».**  
Обе роли — авторизованные пользователи: могут CRUD каталога, оформлять/отменять свои заказы, пользоваться AI,
менять остатки. Отличия `admin`:
- доступ к `GET /api/auth/users`, `PATCH /api/auth/users/:id/role`, `DELETE /api/auth/users/:id` (`requireRole('admin')`,
  обычному `user` — 403);
- в `GET /api/orders` видит заказы всех пользователей (`req.user.role === 'admin' ? {} : { user: req.user._id }`);
- в интерфейсе видит панель «Администрирование пользователей» (`AdminUsersPanel`).
Роль хранится в БД (`User.role`, enum `user|admin`) и в JWT payload; проверяется middleware `requireRole`. Сид-админ:
`admin@pharmacy.by / admin1234`, обычный: `user@pharmacy.by / user1234`.

**17) «Реализация компонент as class».**  
`client/src/components/DrugInventory.jsx` — `class DrugInventory extends React.Component`:
`constructor` с `this.state`, `componentDidMount` → `loadMedications()` (GET каталога), `componentDidUpdate`
(реакция на `refreshKey`), `componentWillUnmount` (очистка таймера уведомлений), стрелочные методы-обработчики
`onDrugSearch`, `onInventoryAlert`, `onExpiryTrack`, `handleSaveStock`, `render()` с таблицей, фильтрами,
формой остатка и `DualDate`. Обновление состояния — только `this.setState` (в т.ч. функциональная форма
`this.setState(prev => ...)`).

**18) «Отчёт, руководство, объяснение — в отдельной папке».**  
Папка `docs/`: `REPORT.md`, `RUN_GUIDE.md`, `EXPLANATION_QA.md`.

### 4.3 Как воспользоваться опциональными AI API (Hugging Face, Azure, Google Healthcare)

Все три интеграции уже написаны в `server/services/aiService.js`; включаются **только через `server/.env`** и перезапуск сервера.
Приложение работает и без них (OVHcloud + Kilo без ключей). Главное правило: ключи — только на сервере, в браузер они не попадают.

#### Общая схема: как сервер выбирает AI-провайдера

`generateText()` (`server/services/aiService.js:227`) строит список провайдеров в порядке приоритета:

1. `azure-openai` — если одновременно заданы `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`;
2. `huggingface` — если задан `HF_TOKEN`;
3. `kilo-gateway` — бесплатно, без ключей, **по умолчанию первый** (стабильнее/быстрее, ~200 запросов/час анонимно);
4. `ovhcloud` — бесплатно, без ключей (перебор моделей, у каждой свой лимит на IP);
5. `pollinations` — бесплатный legacy-резерв;
6. если все упали — маршрут `/api/ai/*` вызывает `fallbackAI.js` (`local-fallback`, `degraded: true`).

Порядок задаётся `AI_PROVIDER_ORDER` в `server/.env` (по умолчанию `azure-openai,huggingface,kilo-gateway,ovhcloud,pollinations`;
если указан свой список — остальные провайдеры не используются). После ошибки (401/402/429/таймаут) провайдер ставится на паузу:
Kilo — 90 с, OVHcloud/Pollinations — 2 мин, HF — 3 мин, Azure — 5 мин; после успеха пауза снимается. Поэтому запись в логе
`[ai] ovhcloud failed: ... HTTP 429 — API rate limit exceeded (пауза 120 с)` означает лишь исчерпание бесплатного лимита OVHcloud
на модель/IP: это не поломка, лимит восстанавливается примерно через минуту; следующие запросы быстро идут через Kilo.

Важно:
- Сначала пробуется первый доступный провайдер. Если он вернул ошибку (401, 402, 404, 429, таймаут), сервер пишет
  `[ai] <провайдер> failed: ...` в консоль и переходит к следующему. Поэтому в ответе может быть `провайдер: kilo-gateway`,
  даже если вы задали Azure: значит, Azure не сработал — смотрите лог сервера.
- `/api/meta/ai-providers` (`server/routes/meta.js:9`) показывает **наличие настроек**, а не гарантию работоспособности ключа.
  Реальный провайдер виден в поле `provider` ответа AI и бейджем в интерфейсе.
- Ответы кэшируются в памяти на 10 минут по тексту промпта. После правки `.env` перезапустите сервер; для проверки
  нового провайдера задайте новый вопрос/текст, иначе вернётся кэш.
- Чтобы отключить провайдер — очистите его переменные в `server/.env` (или закомментируйте `#`) и перезапустите сервер.

Быстрая проверка: `GET http://localhost:5050/api/meta/ai-providers` → `providers` (список активных) и `googleHealthcare: true/false`.

#### 1) Hugging Face Inference Providers (`HF_TOKEN`, `HF_MODEL`)

Где в коде: `callHuggingFace()` (`aiService.js:99`) → `POST https://router.huggingface.co/v1/chat/completions`
с заголовком `Authorization: Bearer <HF_TOKEN>`, телом `{ model: HF_MODEL, messages: [system, user], max_tokens, temperature }`.
`response_format` не отправляется (не все модели HF его поддерживают), JSON из ответа для рецепта/взаимодействий
извлекает `parseJsonFromAi()` — в том числе из блока ```json ... ```.

Как включить:
1. Создайте аккаунт на huggingface.co → **Settings → Access Tokens → New token**, тип **Fine-grained**, включите право
   **Make calls to Inference Providers** (или откройте готовую ссылку из документации HF).
2. Скопируйте токен `hf_...` в `server/.env`:
   ```env
   HF_TOKEN=hf_...
   HF_MODEL=openai/gpt-oss-120b
   ```
   `HF_MODEL` должен быть **chat/instruct**-моделью, обслуживаемой Inference Providers. По умолчанию в проекте
   `openai/gpt-oss-120b`; можно выбрать другую на https://huggingface.co/models?inference_provider=all&other=conversational
   или в Playground. Для gated-моделей (например, Llama) сначала примите лицензию на странице модели.
   Можно добавить суффикс политики HF: `:fastest` или `:cheapest`.
3. Перезапустите сервер. Проверка: `GET /api/meta/ai-providers` содержит `huggingface`; в ответе AI — `провайдер: huggingface`.
4. Нюансы:
   - бесплатные кредиты Inference Providers ограничены; при исчерпании придёт `402`/`429` → сервер сам перейдёт на OVHcloud/Kilo;
   - `401` — неверный/просроченный токен или нет права «Make calls to Inference Providers» (read-токена недостаточно);
   - `404`/ошибка модели — модель не обслуживается или не поддерживает chat completions: смените `HF_MODEL`;
   - если instruct-модель вернула не JSON, для рецепта/взаимодействий сработает локальный резерв (`degraded: true`) —
     выбирайте модель, которая следует инструкциям.

#### 2) Azure OpenAI / Azure AI Foundry Models (`AZURE_OPENAI_*`)

Где в коде: `callAzure()` (`aiService.js:80`) → `POST {AZURE_OPENAI_ENDPOINT}/openai/deployments/{AZURE_OPENAI_DEPLOYMENT}/chat/completions?api-version={AZURE_OPENAI_API_VERSION}`
с заголовком `api-key: <AZURE_OPENAI_KEY>`, `messages` system+user, `max_tokens: 1400`, `temperature: 0.2`,
а для рецепта/взаимодействий `response_format: {type:'json_object'}`. Это Azure OpenAI chat completions (Cognitive Services /
Azure AI Foundry), а не отдельные Vision/Language-сервисы Azure.

Как включить:
1. В подписке Azure создайте ресурс **Azure OpenAI** (через Azure AI Foundry / Azure OpenAI → Create). Услуга платная (по токенам),
   у новых аккаунтов бывают стартовые кредиты.
2. В ресурсе **Keys and Endpoint**: скопируйте Endpoint (`https://<имя>.openai.azure.com/`) в `AZURE_OPENAI_ENDPOINT`
   и KEY1 в `AZURE_OPENAI_KEY`. В endpoint указывайте **только базовый адрес**, без `/openai/deployments/...` — код дописывает путь сам.
3. В Azure AI Foundry / Azure OpenAI Studio → **Deployments → Deploy model**: разверните чат-модель (например, `gpt-4o-mini`/`gpt-4.1-mini`
   или доступную в регионе). Запомните **Deployment name** (например, `pharmacy-chat`) — оно идёт в `AZURE_OPENAI_DEPLOYMENT`.
   Лучше выбирать обычную чат-модель: код передаёт `max_tokens`, `temperature`, `response_format`; некоторые reasoning-модели их не принимают.
4. `server/.env`:
   ```env
   AZURE_OPENAI_ENDPOINT=https://my-pharmacy.openai.azure.com
   AZURE_OPENAI_KEY=...
   AZURE_OPENAI_DEPLOYMENT=pharmacy-chat
   AZURE_OPENAI_API_VERSION=2024-10-21
   ```
   Версия API по умолчанию — `2024-10-21`; если Azure пишет, что версия не поддерживается, поставьте актуальную из документации/портала.
5. Перезапустите сервер. Проверка: в `/api/meta/ai-providers` есть `azure-openai`; в ответе AI — `провайдер: azure-openai`.
6. Ошибки в логе `[ai] azure-openai failed: ...`: `401/403` — ключ; `404` — endpoint/deployment/api-version;
   `400` про `response_format`/`temperature`/`max_tokens` — неподходящая модель; `429` — квота токенов. После ошибки
   сервер автоматически уходит на OVHcloud/Kilo, приложение продолжает работать.

#### 3) Google Cloud Healthcare NLP (`GOOGLE_HEALTHCARE_*`, `GOOGLE_ACCESS_TOKEN`)

Где в коде: `googleHealthcareAnalyze()` (`aiService.js:263`) вызывается **только в маршруте `POST /api/ai/prescription`**
(`server/routes/ai.js`, кнопка «Сканировать рецепт»). Это дополнительный вызов поверх LLM: метод
`projects.locations.services.nlp:analyzeEntities` (Healthcare Natural Language API) с телом `{ "documentContent": "<текст>" }`,
заголовками `Authorization: Bearer <GOOGLE_ACCESS_TOKEN>` и `X-Goog-User-Project: <project>`.
Ответ `entityMentions[].text.content` возвращается в поле `healthcareEntities`; в интерфейсе выводится строка
«Google Healthcare API сущности: ...», а при ошибке — поле `healthcareError` и запись `[google healthcare] ...` в лог сервера.
Основной анализ рецепта при этом всё равно делает LLM (Azure/HF/OVHcloud/Kilo).

Как включить (подробные команды — в `RUN_GUIDE.md`, раздел 5.3):
1. Google Cloud проект с биллингом; установить `gcloud` CLI; `gcloud auth login`; `gcloud config set project PROJECT_ID`.
2. `gcloud services enable healthcare.googleapis.com`.
3. Выдать роль **Healthcare NLP Service Viewer** `roles/healthcare.nlpServiceViewer` (нужен permission
   `healthcare.nlpservice.analyzeEntities`) своему пользователю или сервисному аккаунту:
   ```powershell
   gcloud projects add-iam-policy-binding PROJECT_ID --member="user:you@example.com" --role="roles/healthcare.nlpServiceViewer"
   ```
4. Получить access token: `gcloud auth print-access-token` (живёт ~1 час; при истечении повторить и обновить `.env`).
5. `server/.env`:
   ```env
   GOOGLE_HEALTHCARE_PROJECT=your-project-id
   GOOGLE_HEALTHCARE_LOCATION=us
   GOOGLE_ACCESS_TOKEN=ya29....
   ```
6. Перезапустить сервер. Проверка: `GET /api/meta/ai-providers` → `"googleHealthcare": true`; в ответе
   `/api/ai/prescription` появится `healthcareEntities` (или `healthcareError`); в UI — строка с сущностями.

Что обязательно знать:
- **Только английский текст**: Healthcare Natural Language API извлекает сущности только из английского. Для демонстрации
  введите в «Сканировать рецепт» английский пример: `Prescription: Amoxicillin 500 mg three times daily for 7 days.`
  Русский рецепт LLM разберёт, но Google-сущности могут не появиться.
- **Deprecated**: Google объявил об отключении Healthcare Natural Language API **27 мая 2026**; в новых проектах в декабре 2026
  метод может вернуть 404/403. Адаптер перехватывает ошибку: LLM-анализ рецепта всё равно выполняется, в ответе будет `healthcareError`.
  Для живого показа используйте Azure/HF/бесплатные провайдеры; Google-адаптер оставлен как реализация требования варианта 14.
- FHIR-хранилище создавать не нужно: `analyzeEntities` — самостоятельный NLP-метод Cloud Healthcare API.
- Токен не обновляется автоматически; после истечения — новый `gcloud auth print-access-token` в `.env` и перезапуск.

#### Короткий ответ на вопрос «как этими API воспользоваться?»

«Ключи/токены добавляются только в `server/.env`, затем сервер перезапускается. Hugging Face: fine-grained токен с правом
Inference Providers + `HF_TOKEN` и `HF_MODEL`; запрос идёт на `router.huggingface.co/v1/chat/completions`.
Azure: ресурс Azure OpenAI, ключ, endpoint и имя deployment в `AZURE_OPENAI_*`; запрос идёт на
`/openai/deployments/<deployment>/chat/completions` с заголовком `api-key`. Google Healthcare: включить `healthcare.googleapis.com`,
выдать роль `roles/healthcare.nlpServiceViewer`, получить `gcloud auth print-access-token` и задать
`GOOGLE_HEALTHCARE_PROJECT/LOCATION` + `GOOGLE_ACCESS_TOKEN`; метод `analyzeEntities` вызовется дополнительно при анализе рецепта.
Проверяю через `/api/meta/ai-providers` и поле `provider` в ответе; если провайдер недоступен, в логе будет ошибка,
а сервер автоматически перейдёт к бесплатным OVHcloud/Kilo или локальному резерву».

#### Какая модель обработала запрос

Теперь в каждом ответе AI API есть два отдельных поля:
- `provider` — имя сервиса: `ovhcloud`, `kilo-gateway`, `azure-openai`, `huggingface`, `pollinations`, `local-fallback`;
- `model` — конкретная модель/деплоймент: у OVHcloud это, например, `Mistral-Small-3.2-24B-Instruct-2506` или `gemma-4-26b-a4b`;
  у Kilo — `nvidia/nemotron-3-ultra-550b-a55b:free` и т.п.; у Azure — имя deployment (`pharmacy-chat`); у Hugging Face — `HF_MODEL`;
  у Pollinations — `openai-fast`; у локального резерва — «локальные правила».

В интерфейсе под ответом чата и в результатах «Сканировать рецепт» / «Проверить взаимодействие» показывается
`Модель: ...` рядом с бейджем провайдера. В коде: `generateText()` возвращает `{ text, provider, model }`,
маршруты `server/routes/ai.js` кладут `ai.model` в JSON, а компоненты `AiConsultant`, `PrescriptionReader`,
`InteractionChecker` выводят его в `.ai-result__meta` / `.chat-message__meta`.

### 4.4 Почему OVHcloud (и Kilo), если в задании другие API

В варианте 14 в условии указаны Google Cloud Healthcare API и Microsoft Azure Cognitive Services (в общем списке —
ещё OpenAI и др.). Вопрос «почему апишка другая?» стоит закрыть так:

1. **Бесплатно и без ключей/аккаунтов.** Kilo Gateway даёт около 200 запросов/час анонимно и выбран провайдером по умолчанию;
   OVHcloud AI Endpoints — анонимный free-доступ (OpenAI-совместимый endpoint, ограничение порядка 2 запросов/мин на модель с IP —
   по документации провайдера) и используется вторым. Проект работает сразу после запуска, без карты, биллинга и регистрации —
   идеально для лабораторной и показа. В коде перебор нескольких бесплатных моделей OVHcloud дополнительно увеличивает доступный
   лимит, плюс есть кэш на 10 минут и пауза после ошибки, чтобы не ждать лимитированный провайдер каждый раз.
2. **Тот же функционал.** Нужны chat completions по промпту (system + user) и JSON-ответы — OVHcloud это умеет так же, как
   OpenAI/Azure. Доступны современные модели (GPT-OSS, Mistral Small, Qwen, Gemma, Nemotron/DeepSeek и др.) с нормальным
   русским языком, чего достаточно для консультанта, разбора рецепта и проверки взаимодействий. Специализированная
   медицинская NLP-модель не обязательна: роль «фармацевта» и формат JSON задаёт наш промпт.
3. **Меньше барьеров, чем у API из условия.** Azure OpenAI требует платную подписку Azure, создание ресурса, deployment и ключ;
   Google Cloud Healthcare — проект с биллингом, включение API, IAM-роли; плюс Healthcare Natural Language API понимает
   только английский и объявлен deprecated с 27.05.2026. OpenAI — платный ключ. Бесплатные API из `texts` в основном не про ИИ
   (погода, цитаты, книги) или тоже требуют ключей.
4. **При этом API из задания не выброшены.** Для них написаны адаптеры, включаемые ключами в `server/.env`
   (Azure OpenAI — `AZURE_OPENAI_*`, Google Healthcare NLP — `GOOGLE_HEALTHCARE_*`, плюс Hugging Face).
   Все провайдеры сидят за одной функцией `generateText()`, поэтому замена — это смена конфигурации, а не переписывание кода.
5. **Честные минусы бесплатных тарифов:** анонимные лимиты небольшие, доступ best-effort (могут быть 429/402/500),
   модели и условия могут меняться, данные могут логироваться провайдером. Поэтому для продакшена нужен свой ключ/платный тариф,
   а для лабораторной выбрана связка «бесплатный OVHcloud + резерв Kilo + локальный fallback» и опциональные платные адаптеры.

**Готовый ответ преподавателю:** «В задании требование — подключить AI API. Чтобы проект запускался сразу без ключей и оплаты,
я подключил современный бесплатный OpenAI-совместимый Kilo Gateway (по умолчанию, около 200 запросов/час) и OVHcloud AI Endpoints
как бесплатный резерв; у обоих тот же функционал: промпт, chat completions, JSON. После ошибки/лимита провайдер ставится на паузу,
а при необходимости порядок задаётся `AI_PROVIDER_ORDER`. Для API из варианта 14 (Azure, Google Healthcare) и Hugging Face
сделаны отдельные адаптеры, они включаются ключами в `server/.env`; код общий, провайдер меняется конфигурацией».

---

## 5. CRUD: модель ↔ React-компонент ↔ роут ↔ запрос

| Слой | Файл | Что делает |
|---|---|---|
| Модель MongoDB | `server/models/Medication.js` | поля, типы, валидаторы, `timestamps` (`createdAt/updatedAt`) |
| Серверные роуты | `server/routes/medications.js` | `GET` поиск/сортировка/фильтр/пагинация; `POST` create; `PUT` update; `PATCH` частичное; `DELETE` delete; права и лимиты |
| Серверная валидация | `medicationValidators` в `medications.js`, `handleValidation` | формат кода, длины, цена, целый остаток, дата не в прошлом, категория |
| Клиентские запросы | `client/src/api/pharmacyApi.js` (`medicationsApi`), `client/src/api/client.js` (`fetch`) | JSON, `credentials:'include'`, разбор ошибок `ApiError` |
| React-форма | `client/src/components/MedicationForm.jsx` | поля, state, клиентская валидация, submit → `onSubmit(payload)` |
| Страницы | `CatalogPage.jsx`, `MedicationDetailPage.jsx`, `MedicationCard.jsx` | список, модалка, кнопки «Добавить/Редактировать/Удалить/Подробнее» |
| Остатки | `DrugInventory.jsx` → `medicationsApi.patch` | `PATCH /api/medications/:id { stock }` |

**Как быстро понять, на что ссылается `onSubmit(payload)` в `MedicationForm`:**
`onSubmit` — это не встроенное событие, а **обычный prop-колбэк**, который передал родитель.
1. В `MedicationForm.jsx` в параметрах функции написано `MedicationForm({ initialMedication = null, suppliers = [], onSubmit, ... })` —
   значит, `onSubmit` пришёл сверху как prop; внутри `handleSubmit` форма вызывает `await onSubmit(payload)`.
2. Ищем в `client/src/pages` (Ctrl+Shift+F по `MedicationForm` или `onSubmit={`) места, где этот компонент используется:
   - `CatalogPage.jsx`: `<MedicationForm ... onSubmit={handleSaveMedication} ... />` → значит, `onSubmit(payload)` здесь = `handleSaveMedication(payload)`
     (создаёт/обновляет препарат через `medicationsApi.create/update`);
   - `MedicationDetailPage.jsx`: `<MedicationForm ... onSubmit={handleSave} ... />` → там это `handleSave(payload)`.
3. Не путать два `onSubmit`: `<form onSubmit={handleSubmit}>` внутри `MedicationForm` — это событие отправки HTML-формы,
   оно вызывает внутренний `handleSubmit`; а `onSubmit(payload)` внутри `handleSubmit` — это уже вызов переданного родителем колбэка.
   Тот же приём везде: `onEdit={handleEditMedication}` у `MedicationCard`, `onCancel={handleCloseModal}`, `onOrderCreated={refreshItem}` у `OrderForm`.

Дополнительно CRUD-подобные операции есть у заказов (`Order`): создание цепочкой POST-запросов, чтение `GET /api/orders`,
отмена `DELETE /api/orders/:id` с возвратом остатков; у рецептов — создание при проверке (`Prescription`).

### Валидация — где искать
- **Клиент:** `validateMedicationForm` (`MedicationForm.jsx:27`), `validate` в `OrderForm.jsx`, `validate` в
  `LoginPage.jsx`/`RegisterPage.jsx`, проверки длины в `PrescriptionReader.jsx`/`AiConsultant.jsx`/`InteractionChecker.jsx`.
  Ошибки показываются под полями (`.field-error`) или в `.form-alert--error`.
- **Сервер:** `body(...)` цепочки `express-validator` в `routes/auth.js`, `routes/medications.js`, `routes/ai.js`,
  `routes/orders.js` + `handleValidation` (`middleware/errorHandler.js:3`) → 422 и массив `{field, message}`.
  Плюс валидаторы Mongoose при `create`/`findByIdAndUpdate(..., {runValidators:true})` → `errorHandler` превращает
  `ValidationError` в 422, дубликат `11000` — в 409, неверный ObjectId — в 400.

---

## 6. Асинхронность варианта 14 (шпаргалка)

| Технология | Файл | Что демонстрирует |
|---|---|---|
| **XMLHttpRequest** | `client/src/components/OrderTrackingPanel.jsx` | `xhr.open('GET', '/api/orders/:id/tracking')`, `xhr.onprogress`, `xhr.onload`, `xhr.onerror`, `xhr.abort()` при размонтировании; прогресс-бар и этапы доставки |
| **setTimeout** | `client/src/components/OrderForm.jsx` (строки 43-54), `ToastContext.jsx`, `hooks/useDebounce.js`, `OrderTrackingPanel.jsx` | напоминание о необходимости рецепта через 1.5 с; автоскрытие уведомлений; задержка поиска; повторный опрос трекинга |
| **Promise / async-await** | `client/src/services/orderChain.js`, `api/client.js`, `server/services/aiService.js`, `server/routes/orders.js` | цепочка `.then`: `checkPrescription → reserve → notifyDoctor`; `Promise.all` для параллельных запросов; `async/await` и `try/catch` |
| **Серверный трекинг** | `server/services/trackingService.js` | этапы: зарезервирован → врач уведомлён → курьер в пути → доставлен; прогресс считается по времени |

---

## 7. Мини-сценарий показа преподавателю

1. Открыть `http://localhost:5173` гостем: показать сайдбар с TZ/датой/UTC, каталог (12 препаратов), поиск и сортировку,
   карточку препарата (даты в TZ и UTC), блокировку CRUD/AI/заказов.
2. `/login` → кнопка демо-админа → «Войти» (или Google/GitHub, если прописаны ключи).
3. `/catalog` → «+ Добавить препарат» → показать ошибку валидации кода, исправить, сохранить → «Редактировать» →
   «Удалить». Показать `MedicationForm`, `CatalogPage`, `routes/medications.js`.
4. `/ai` → «Сканировать рецепт» → ответ + `<details>` с промптом; «Проверить взаимодействие»; задать вопрос в чате
   (кнопка «Отправить» в `AiConsultant`) → показать провайдера (`kilo-gateway`/`ovhcloud`), `onChange` у textarea.
5. Найти «Амоксициллин 500 мг» → карточка → через 1.5 с появилось напоминание о рецепте (`setTimeout`) →
   «Оформить заказ» → шаги цепочки Promise → прогресс-бар XHR меняется до «Курьер в пути».
6. `/inventory` → класс `DrugInventory`: фильтр «Мало на складе», «Срок истекает», изменить остаток (PATCH),
   уведомление `onInventoryAlert`; список заказов, отмена; админ-панель (роль admin).
7. `/news` → новости и компания, даты в TZ/UTC; переключатель темы (CSS variables); выход.
8. Показать в VS Code: `server/models/*`, `server/routes/medications.js`, `server/services/prompts.js`,
   `server/services/aiService.js`, `server/middleware/rateLimiters.js`, `client/src/components/DrugInventory.jsx`,
   `PrescriptionReader.jsx`, `InteractionChecker.jsx`, `OrderTrackingPanel.jsx`, `orderChain.js`, `styles/main.css`.
