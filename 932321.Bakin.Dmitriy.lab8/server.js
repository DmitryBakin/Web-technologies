const path = require('node:path');
const express = require('express');
const transactionRoutes = require('./routes/transactions');

const app = express();
const PORT = Number(process.env.PORT) || 3002;

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', transactionRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Маршрут API не найден.' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса.' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
});

app.listen(PORT, () => {
  console.log(`Приложение запущено: http://localhost:${PORT}`);
});
