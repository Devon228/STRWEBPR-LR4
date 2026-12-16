# ЛР4 — Аптека «Здоровье+» (вариант 14)

Веб-сайт аптеки на стеке **React (Vite) + Node.js (Express) + MongoDB (Mongoose)**.
Страницы и данные перенесены из Django-проекта ЛР3: главная, каталог, карточка препарата, новости и о компании,
плюс ИИ-помощник и страница запасов/заказов. Bootstrap не используется.

## Быстрый старт (без установки MongoDB)

```bash
npm run install:all
npm run dev:memory
```

Открыть http://localhost:5173. Подробная инструкция (включая запуск с локальной MongoDB/Atlas, OAuth и перезапуск после правок) —
в [docs/RUN_GUIDE.md](docs/RUN_GUIDE.md).

Демо-аккаунты (пароль из сида):

| Роль | Логин | Пароль |
| --- | --- | --- |
| Администратор | `admin@pharmacy.by` | `admin1234` |
| Пользователь | `user@pharmacy.by` | `user1234` |
| Покупатель из ЛР3 | `cust_sidorenko` | `demo1234` |

## Документация

- [docs/REPORT.md](docs/REPORT.md) — краткий отчёт по каждому требованию и результаты проверок.
- [docs/RUN_GUIDE.md](docs/RUN_GUIDE.md) — руководство по запуску с нуля и перезапуску после редактирования.
- [docs/EXPLANATION_QA.md](docs/EXPLANATION_QA.md) — глоссарий, объяснение компонентов/хуков и ответы на вопросы защиты.

## Структура

```
client/   React + Vite (страницы, компоненты, контексты, CSS)
server/   Express + Mongoose (модели, маршруты, auth/OAuth, AI, заказы, сид)
docs/     отчёт, руководство по запуску, объяснение и ответы
```

## Полезные команды (из корня)

```bash
npm run install:all   # установить зависимости server + client + root
npm run dev:memory    # MongoDB в памяти + Express + Vite (режим разработки)
npm run dev           # Express + Vite (нужна запущенная MongoDB по MONGODB_URI)
npm run seed          # пересоздать демо-данные в MongoDB по MONGODB_URI
npm run build         # собрать React в client/dist
npm run start         # запустить Express и раздавать client/dist
npm run test:api      # интеграционные тесты API (сервер должен быть запущен)
```
