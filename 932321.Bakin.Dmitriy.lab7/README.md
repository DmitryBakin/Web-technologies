# Comments API

## Описание
Проект выполнен для лабораторной работы №7. Вариант 6 — комментарии к постам. Приложение позволяет добавлять, просматривать, фильтровать и удалять комментарии. Данные хранятся в SQLite.

## Технологии
- Node.js
- Express
- SQLite (пакет better-sqlite3)
- HTML, CSS, JavaScript

## Установка и запуск
1. Откройте папку проекта в терминале.
2. Выполните `npm install`.
3. Выполните `npm start`.
4. Откройте `http://localhost:3001`.

При первом запуске автоматически создаются файл `comments.db` и таблица `comments`.

## Структура
- `server.js` — Express-сервер и API-маршруты.
- `db.js` — подключение к SQLite и функции работы с записями.
- `comments.db` — база данных, создаётся автоматически.
- `public/` — HTML, CSS и JavaScript интерфейса.

## Таблица comments
| Поле | Тип | Назначение |
|---|---|---|
| id | INTEGER PRIMARY KEY | ID комментария |
| post_id | INTEGER | ID поста |
| author | TEXT | Автор |
| content | TEXT | Текст комментария |
| created_at | DATETIME | Дата создания |

## API
| Метод | Адрес | Назначение |
|---|---|---|
| GET | `/api/comments` | Получить все комментарии |
| GET | `/api/comments?post_id=5` | Комментарии поста №5 |
| POST | `/api/comments` | Создать комментарий |
| DELETE | `/api/comments/1` | Удалить комментарий с ID 1 |

### Пример POST
Отправить JSON на `POST /api/comments`:
```json
{
  "post_id": 5,
  "author": "Alex",
  "content": "Хороший пост!"
}
```

## CRUD-функции
Функции чтения, добавления и удаления находятся отдельно в `db.js`. В `server.js` они подключаются к соответствующим Express-маршрутам.
