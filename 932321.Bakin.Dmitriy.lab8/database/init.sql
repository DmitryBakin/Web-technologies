-- Лабораторная работа №8. Инициализация базы данных личных финансов.
-- Сумма всегда хранится положительным числом. Направление задаёт поле type.

CREATE TABLE IF NOT EXISTS transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    type        TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount      REAL NOT NULL CHECK (amount > 0),
    category    TEXT NOT NULL CHECK (length(trim(category)) BETWEEN 1 AND 40),
    date        TEXT NOT NULL CHECK (
                    length(date) = 10
                    AND date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
                    AND date(date) IS NOT NULL
                    AND date(date) = date
                ),
    description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 255)
);

CREATE INDEX IF NOT EXISTS idx_transactions_date
    ON transactions(date);

CREATE INDEX IF NOT EXISTS idx_transactions_type_date
    ON transactions(type, date);
