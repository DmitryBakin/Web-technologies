-- Примеры запросов к базе данных budget.sqlite.
-- Запросы можно выполнять в SQLite-клиенте после запуска приложения.

-- 1. Просмотр всех транзакций (сначала новые).
SELECT id, type, amount, category, date, description
FROM transactions
ORDER BY date DESC, id DESC;

-- 2. Поиск операций за период.
SELECT *
FROM transactions
WHERE date BETWEEN '2026-01-01' AND '2026-01-31'
ORDER BY date DESC;

-- 3. Только расходы.
SELECT *
FROM transactions
WHERE type = 'expense'
ORDER BY date DESC;

-- 4. Общая сумма доходов и расходов и итоговый баланс.
SELECT
    ROUND(COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0), 2) AS income,
    ROUND(COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0), 2) AS expense,
    ROUND(
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0),
        2
    ) AS balance
FROM transactions;

-- 5. Суммы расходов по категориям.
SELECT category, ROUND(SUM(amount), 2) AS total
FROM transactions
WHERE type = 'expense'
GROUP BY category
ORDER BY total DESC;

-- 6. Добавление транзакции (сумма положительная, тип определяет направление).
INSERT INTO transactions (type, amount, category, date, description)
VALUES ('expense', 750.00, 'Продукты', '2026-01-15', 'Покупки в магазине');

-- 7. Изменение транзакции по идентификатору.
UPDATE transactions
SET amount = 800.00, description = 'Покупки в супермаркете'
WHERE id = 1;

-- 8. Удаление транзакции по идентификатору.
DELETE FROM transactions
WHERE id = 1;
