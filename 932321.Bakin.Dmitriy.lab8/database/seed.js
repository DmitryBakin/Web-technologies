const db = require('./db');

function localDateDaysAgo(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const samples = [
  ['income', 85000, 'Зарплата', 0, 'Заработная плата'],
  ['expense', 1250, 'Продукты', 0, 'Покупка продуктов'],
  ['expense', 2400, 'Транспорт', 1, 'Проезд и такси'],
  ['expense', 3900, 'Дом', 2, 'Покупки для дома'],
  ['income', 12000, 'Подработка', 3, 'Дополнительный доход'],
  ['expense', 1800, 'Развлечения', 4, 'Кино и кафе']
];

const count = db.prepare('SELECT COUNT(*) AS count FROM transactions').get().count;
if (count > 0) {
  console.log('Демо-данные не добавлены: таблица transactions уже содержит записи.');
} else {
  const insert = db.prepare(`
    INSERT INTO transactions (type, amount, category, date, description)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertSamples = db.transaction((rows) => {
    rows.forEach(([type, amount, category, daysAgo, description]) => {
      insert.run(type, amount, category, localDateDaysAgo(daysAgo), description);
    });
  });
  insertSamples(samples);
  console.log(`Добавлено демонстрационных операций: ${samples.length}.`);
}

db.close();
