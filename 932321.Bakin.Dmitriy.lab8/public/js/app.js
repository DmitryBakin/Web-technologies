const CATEGORIES = {
  income: ['Зарплата', 'Подработка', 'Подарки', 'Инвестиции', 'Другое'],
  expense: ['Продукты', 'Транспорт', 'Дом', 'Здоровье', 'Развлечения', 'Покупки', 'Образование', 'Другое']
};

const currencyFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const dateFormatter = new Intl.DateTimeFormat('ru-RU');

const elements = {
  balance: document.querySelector('#balance-value'),
  income: document.querySelector('#income-value'),
  expense: document.querySelector('#expense-value'),
  count: document.querySelector('#transaction-count'),
  transactionsBody: document.querySelector('#transactions-body'),
  chartTotal: document.querySelector('#chart-total'),
  categoryChart: document.querySelector('#category-chart'),
  globalMessage: document.querySelector('#global-message'),
  filtersForm: document.querySelector('#filters-form'),
  typeFilter: document.querySelector('#type-filter'),
  dateFrom: document.querySelector('#date-from'),
  dateTo: document.querySelector('#date-to'),
  dialog: document.querySelector('#transaction-dialog'),
  form: document.querySelector('#transaction-form'),
  dialogTitle: document.querySelector('#dialog-title'),
  transactionId: document.querySelector('#transaction-id'),
  amount: document.querySelector('#amount-input'),
  category: document.querySelector('#category-input'),
  date: document.querySelector('#date-input'),
  description: document.querySelector('#description-input'),
  formError: document.querySelector('#form-error'),
  saveButton: document.querySelector('#save-transaction'),
  deleteDialog: document.querySelector('#delete-dialog'),
  confirmDelete: document.querySelector('#confirm-delete')
};

let transactions = [];
let pendingDeleteId = null;

function formatCurrency(value) {
  return currencyFormatter.format(Number(value) || 0);
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return dateFormatter.format(new Date(year, month - 1, day));
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Не удалось выполнить запрос.');
    error.details = data.details || {};
    throw error;
  }
  return data;
}

function getPeriodParams() {
  const params = new URLSearchParams();
  if (elements.dateFrom.value) params.set('from', elements.dateFrom.value);
  if (elements.dateTo.value) params.set('to', elements.dateTo.value);
  return params;
}

function setGlobalMessage(message = '') {
  elements.globalMessage.textContent = message;
}

function updateSummary(summary) {
  elements.balance.textContent = formatCurrency(summary.balance);
  elements.income.textContent = formatCurrency(summary.income);
  elements.expense.textContent = formatCurrency(summary.expense);

  elements.balance.classList.toggle('balance-negative', summary.balance < 0);
  elements.chartTotal.textContent = formatCurrency(summary.expense);
  renderCategoryChart(summary.categories, summary.expense);
}

function renderCategoryChart(categories, totalExpense) {
  elements.categoryChart.replaceChildren();

  if (!categories.length || totalExpense <= 0) {
    const empty = document.createElement('p');
    empty.className = 'chart-empty';
    empty.textContent = 'За выбранный период расходов нет.';
    elements.categoryChart.append(empty);
    return;
  }

  categories.forEach((item) => {
    const percent = Math.min(100, Math.max(0, (Number(item.amount) / totalExpense) * 100));
    const row = document.createElement('div');
    row.className = 'category-row';

    const meta = document.createElement('div');
    meta.className = 'category-meta';
    const name = document.createElement('span');
    name.className = 'category-name';
    name.textContent = item.category;
    const amount = document.createElement('span');
    amount.className = 'category-amount';
    amount.textContent = formatCurrency(item.amount);
    meta.append(name, amount);

    const track = document.createElement('div');
    track.className = 'bar-track';
    track.setAttribute('role', 'img');
    track.setAttribute('aria-label', `${item.category}: ${percent.toFixed(1)}% расходов`);
    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.width = `${percent}%`;
    track.append(fill);

    row.append(meta, track);
    elements.categoryChart.append(row);
  });
}

function actionButton(action, id, label, icon, extraClass = '') {
  return `<button class="row-action ${extraClass}" type="button" data-action="${action}" data-id="${id}" aria-label="${label}">${icon}</button>`;
}

function renderTransactions(items) {
  elements.transactionsBody.replaceChildren();
  elements.count.textContent = `${items.length} ${getOperationWord(items.length)}`;

  if (!items.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'empty-cell';
    cell.innerHTML = '<div class="empty-state"><strong>Операций пока нет</strong><span>Измените фильтры или добавьте новую запись.</span></div>';
    row.append(cell);
    elements.transactionsBody.append(row);
    return;
  }

  const editIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.3-.9L19 8.4a2.1 2.1 0 0 0-3-3L5.3 16.1 4 20Z"/></svg>';
  const deleteIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5"/></svg>';

  const rows = items.map((item) => {
    const isIncome = item.type === 'income';
    const operation = isIncome ? 'Доход' : 'Расход';
    const amountClass = isIncome ? 'amount-positive' : 'amount-negative';
    const sign = isIncome ? '+' : '−';
    const description = item.description
      ? `<span class="operation-description">${escapeHtml(item.description)}</span>`
      : '';

    return `<tr>
      <td class="operation-cell"><span class="operation-main">${operation}</span>${description}</td>
      <td><span class="category-tag">${escapeHtml(item.category)}</span></td>
      <td class="date-cell">${formatDate(item.date)}</td>
      <td class="amount-cell ${amountClass}">${sign}${formatCurrency(item.amount)}</td>
      <td><div class="row-actions">
        ${actionButton('edit', item.id, 'Редактировать операцию', editIcon)}
        ${actionButton('delete', item.id, 'Удалить операцию', deleteIcon, 'delete')}
      </div></td>
    </tr>`;
  }).join('');

  elements.transactionsBody.innerHTML = rows;
}

function getOperationWord(count) {
  const lastTwo = count % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return 'операций';
  switch (count % 10) {
    case 1: return 'операция';
    case 2:
    case 3:
    case 4: return 'операции';
    default: return 'операций';
  }
}

async function refreshDashboard() {
  setGlobalMessage('');
  const from = elements.dateFrom.value;
  const to = elements.dateTo.value;
  if (from && to && from > to) {
    setGlobalMessage('Дата начала периода не может быть позже даты окончания.');
    return;
  }

  const periodParams = getPeriodParams();
  const transactionParams = new URLSearchParams(periodParams);
  if (elements.typeFilter.value !== 'all') {
    transactionParams.set('type', elements.typeFilter.value);
  }

  try {
    const [transactionData, summary] = await Promise.all([
      apiRequest(`/api/transactions?${transactionParams.toString()}`),
      apiRequest(`/api/summary?${periodParams.toString()}`)
    ]);
    transactions = transactionData.transactions;
    renderTransactions(transactions);
    updateSummary(summary);
  } catch (error) {
    setGlobalMessage(error.message);
    elements.transactionsBody.innerHTML = '<tr><td class="loading-cell" colspan="5">Не удалось загрузить операции.</td></tr>';
    elements.categoryChart.innerHTML = '<p class="chart-empty">Не удалось загрузить диаграмму.</p>';
  }
}

function setCategoryOptions(type, selected = '') {
  const available = [...CATEGORIES[type]];
  if (selected && !available.includes(selected)) available.unshift(selected);
  elements.category.replaceChildren();

  available.forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    elements.category.append(option);
  });

  if (selected) elements.category.value = selected;
}

function getSelectedType() {
  return elements.form.querySelector('input[name="entry-type"]:checked').value;
}

function setSelectedType(type) {
  const radio = elements.form.querySelector(`input[name="entry-type"][value="${type}"]`);
  if (radio) radio.checked = true;
  setCategoryOptions(type);
}

function clearFormErrors() {
  elements.formError.textContent = '';
  document.querySelectorAll('.field-error').forEach((node) => { node.textContent = ''; });
  document.querySelectorAll('.form-field').forEach((node) => node.classList.remove('has-error'));
}

function showValidationErrors(errors) {
  Object.entries(errors).forEach(([field, message]) => {
    const errorNode = document.querySelector(`[data-error-for="${field}"]`);
    if (errorNode) {
      errorNode.textContent = message;
      errorNode.closest('.form-field')?.classList.add('has-error');
    }
  });
}

function openCreateDialog() {
  elements.form.reset();
  elements.transactionId.value = '';
  elements.dialogTitle.textContent = 'Новая операция';
  elements.saveButton.textContent = 'Сохранить';
  elements.date.value = getLocalDateString();
  elements.amount.value = '';
  elements.description.value = '';
  setSelectedType('income');
  clearFormErrors();
  elements.dialog.showModal();
  elements.amount.focus();
}

function openEditDialog(id) {
  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) return;

  elements.form.reset();
  elements.transactionId.value = String(transaction.id);
  elements.dialogTitle.textContent = 'Редактирование операции';
  elements.saveButton.textContent = 'Сохранить изменения';
  setSelectedType(transaction.type);
  elements.amount.value = transaction.amount;
  setCategoryOptions(transaction.type, transaction.category);
  elements.date.value = transaction.date;
  elements.description.value = transaction.description || '';
  clearFormErrors();
  elements.dialog.showModal();
  elements.amount.focus();
}

function validateForm(payload) {
  const errors = {};
  if (!Number.isFinite(payload.amount) || payload.amount <= 0 || payload.amount > 999999999.99) {
    errors.amount = 'Введите сумму больше нуля.';
  } else if (Math.abs(payload.amount * 100 - Math.round(payload.amount * 100)) > 1e-7) {
    errors.amount = 'Допускается не более двух знаков после запятой.';
  }
  if (!payload.category) errors.category = 'Выберите категорию.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) errors.date = 'Укажите дату.';
  if (payload.description.length > 255) errors.description = 'Не более 255 символов.';
  return errors;
}

async function saveTransaction(event) {
  event.preventDefault();
  clearFormErrors();

  const id = elements.transactionId.value;
  const payload = {
    type: getSelectedType(),
    amount: Number(elements.amount.value),
    category: elements.category.value,
    date: elements.date.value,
    description: elements.description.value.trim()
  };
  const validationErrors = validateForm(payload);
  if (Object.keys(validationErrors).length) {
    showValidationErrors(validationErrors);
    return;
  }

  elements.saveButton.disabled = true;
  elements.saveButton.textContent = 'Сохранение…';
  try {
    await apiRequest(id ? `/api/transactions/${id}` : '/api/transactions', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    elements.dialog.close();
    await refreshDashboard();
    setGlobalMessage(id ? 'Изменения сохранены.' : 'Операция добавлена.');
  } catch (error) {
    if (error.details && Object.keys(error.details).length) {
      showValidationErrors(error.details);
    } else {
      elements.formError.textContent = error.message;
    }
  } finally {
    elements.saveButton.disabled = false;
    elements.saveButton.textContent = id ? 'Сохранить изменения' : 'Сохранить';
  }
}

function openDeleteDialog(id) {
  pendingDeleteId = id;
  elements.deleteDialog.showModal();
}

async function deleteTransaction() {
  if (!pendingDeleteId) return;
  elements.confirmDelete.disabled = true;
  try {
    await apiRequest(`/api/transactions/${pendingDeleteId}`, { method: 'DELETE' });
    elements.deleteDialog.close();
    pendingDeleteId = null;
    await refreshDashboard();
    setGlobalMessage('Операция удалена.');
  } catch (error) {
    elements.deleteDialog.close();
    setGlobalMessage(error.message);
  } finally {
    elements.confirmDelete.disabled = false;
  }
}

document.querySelector('#add-transaction-button').addEventListener('click', openCreateDialog);
document.querySelector('#close-dialog').addEventListener('click', () => elements.dialog.close());
document.querySelector('#cancel-dialog').addEventListener('click', () => elements.dialog.close());
elements.form.addEventListener('submit', saveTransaction);
elements.form.querySelectorAll('input[name="entry-type"]').forEach((radio) => {
  radio.addEventListener('change', () => setCategoryOptions(getSelectedType()));
});
elements.transactionsBody.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.dataset.action === 'edit') openEditDialog(id);
  if (button.dataset.action === 'delete') openDeleteDialog(id);
});

elements.filtersForm.addEventListener('change', refreshDashboard);
document.querySelector('#reset-filters').addEventListener('click', () => {
  elements.filtersForm.reset();
  refreshDashboard();
});
document.querySelector('#cancel-delete').addEventListener('click', () => {
  pendingDeleteId = null;
  elements.deleteDialog.close();
});
elements.confirmDelete.addEventListener('click', deleteTransaction);

elements.dialog.addEventListener('click', (event) => {
  if (event.target === elements.dialog) elements.dialog.close();
});
elements.deleteDialog.addEventListener('click', (event) => {
  if (event.target === elements.deleteDialog) elements.deleteDialog.close();
});

document.addEventListener('DOMContentLoaded', refreshDashboard);
