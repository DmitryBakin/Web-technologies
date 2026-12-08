const express = require('express');
const db = require('../database/db');

const router = express.Router();
const VALID_TYPES = new Set(['income', 'expense']);

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime())
    && parsed.toISOString().slice(0, 10) === value;
}

function validatePayload(body) {
  const errors = {};
  const type = typeof body.type === 'string' ? body.type : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const date = typeof body.date === 'string' ? body.date : '';
  const amount = typeof body.amount === 'number'
    ? body.amount
    : (typeof body.amount === 'string' && body.amount.trim() !== '' ? Number(body.amount) : NaN);

  if (!VALID_TYPES.has(type)) {
    errors.type = 'Выберите тип операции.';
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999.99) {
    errors.amount = 'Сумма должна быть больше нуля и не превышать 999 999 999,99.';
  } else if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7) {
    errors.amount = 'Укажите не более двух знаков после запятой.';
  }

  if (!category || category.length > 40) {
    errors.category = 'Категория обязательна (до 40 символов).';
  }

  if (!isValidDate(date)) {
    errors.date = 'Укажите корректную дату.';
  }

  if (description.length > 255) {
    errors.description = 'Описание должно быть не длиннее 255 символов.';
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    value: {
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      date,
      description
    }
  };
}

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getDateFilters(query) {
  const { from, to } = query;
  if (from && !isValidDate(from)) {
    return { error: 'Некорректная дата начала периода.' };
  }
  if (to && !isValidDate(to)) {
    return { error: 'Некорректная дата окончания периода.' };
  }
  if (from && to && from > to) {
    return { error: 'Дата начала не может быть позже даты окончания.' };
  }
  return { from: from || '', to: to || '' };
}

function buildDateWhere(filters) {
  const clauses = [];
  const params = [];
  if (filters.from) {
    clauses.push('date >= ?');
    params.push(filters.from);
  }
  if (filters.to) {
    clauses.push('date <= ?');
    params.push(filters.to);
  }
  return {
    sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params
  };
}

// GET /api/transactions — список с фильтрами по типу и периоду.
router.get('/transactions', (req, res) => {
  const dateFilters = getDateFilters(req.query);
  if (dateFilters.error) {
    return res.status(400).json({ error: dateFilters.error });
  }

  const type = req.query.type || '';
  if (type && type !== 'all' && !VALID_TYPES.has(type)) {
    return res.status(400).json({ error: 'Недопустимый тип операции.' });
  }

  const conditions = [];
  const params = [];
  if (dateFilters.from) {
    conditions.push('date >= ?');
    params.push(dateFilters.from);
  }
  if (dateFilters.to) {
    conditions.push('date <= ?');
    params.push(dateFilters.to);
  }
  if (type && type !== 'all') {
    conditions.push('type = ?');
    params.push(type);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const transactions = db.prepare(`
    SELECT id, type, amount, category, date, description
    FROM transactions
    ${where}
    ORDER BY date DESC, id DESC
  `).all(...params);

  return res.json({ transactions });
});

// GET /api/summary — суммы за выбранный период и расходы по категориям.
router.get('/summary', (req, res) => {
  const filters = getDateFilters(req.query);
  if (filters.error) {
    return res.status(400).json({ error: filters.error });
  }

  const where = buildDateWhere(filters);
  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
    FROM transactions
    ${where.sql}
  `).get(...where.params);

  const categories = db.prepare(`
    SELECT category, ROUND(SUM(amount), 2) AS amount
    FROM transactions
    ${where.sql ? `${where.sql} AND type = 'expense'` : "WHERE type = 'expense'"}
    GROUP BY category
    ORDER BY amount DESC, category ASC
  `).all(...where.params);

  const income = Number(totals.income.toFixed(2));
  const expense = Number(totals.expense.toFixed(2));
  return res.json({
    income,
    expense,
    balance: Number((income - expense).toFixed(2)),
    categories
  });
});

// POST /api/transactions — создание операции.
router.post('/transactions', (req, res) => {
  const validated = validatePayload(req.body || {});
  if (validated.errors) {
    return res.status(400).json({ error: 'Проверьте заполнение формы.', details: validated.errors });
  }

  const { type, amount, category, date, description } = validated.value;
  const result = db.prepare(`
    INSERT INTO transactions (type, amount, category, date, description)
    VALUES (?, ?, ?, ?, ?)
  `).run(type, amount, category, date, description);

  const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ transaction });
});

// PUT /api/transactions/:id — полное обновление операции.
router.put('/transactions/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Некорректный идентификатор операции.' });
  }

  const current = db.prepare('SELECT id FROM transactions WHERE id = ?').get(id);
  if (!current) {
    return res.status(404).json({ error: 'Операция не найдена.' });
  }

  const validated = validatePayload(req.body || {});
  if (validated.errors) {
    return res.status(400).json({ error: 'Проверьте заполнение формы.', details: validated.errors });
  }

  const { type, amount, category, date, description } = validated.value;
  db.prepare(`
    UPDATE transactions
    SET type = ?, amount = ?, category = ?, date = ?, description = ?
    WHERE id = ?
  `).run(type, amount, category, date, description, id);

  const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  return res.json({ transaction });
});

// DELETE /api/transactions/:id — удаление операции.
router.delete('/transactions/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Некорректный идентификатор операции.' });
  }

  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Операция не найдена.' });
  }

  return res.status(204).end();
});

module.exports = router;
