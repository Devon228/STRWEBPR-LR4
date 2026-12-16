/* Интеграционный тест API: запускайте при работающем сервере (npm run dev / dev:memory). */
const BASE = process.env.API_URL || 'http://localhost:5050';

class Session {
  constructor(base = BASE) {
    this.base = base;
    this.cookie = '';
  }

  async request(path, { method = 'GET', body, headers = {} } = {}) {
    const options = { method, headers: { ...headers }, redirect: 'manual' };
    if (this.cookie) options.headers.Cookie = this.cookie;
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await fetch(`${this.base}${path}`, options);
    const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const first = raw.split(';')[0];
      if (first.startsWith('pharmacy_token=')) {
        this.cookie = first.endsWith('=') ? '' : first;
      }
    }
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: response.status, data, headers: response.headers };
  }
}

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, details = '') {
  if (condition) {
    passed += 1;
    console.log(`  OK  ${name}${details ? ` — ${details}` : ''}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`FAIL  ${name}${details ? ` — ${details}` : ''}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  console.log(`API test against ${BASE}`);
  const guest = new Session();
  const userSession = new Session();
  const adminSession = new Session();
  const suffix = Date.now().toString(36).slice(-8);
  const testUsername = `test_${suffix}`;
  const testEmail = `test_${suffix}@example.com`;
  const testPassword = 'Testpass1';

  console.log('\n[1] Health и публичные данные');
  const health = await guest.request('/api/health');
  check('GET /api/health -> 200', health.status === 200 && health.data?.status === 'ok');
  const meds = await guest.request('/api/medications?limit=50&sort=name&order=asc');
  check('GET /api/medications: >= 10 препаратов', meds.status === 200 && meds.data.total >= 10, `total=${meds.data?.total}`);
  const firstId = meds.data.items[0]._id;
  const searchMeds = await guest.request(`/api/medications?search=${encodeURIComponent('парацетамол')}`);
  check(
    'GET /api/medications?search=парацетамол',
    searchMeds.status === 200 && searchMeds.data.items.some((item) => /Парацетамол/i.test(item.name)),
  );
  const sortedDesc = await guest.request('/api/medications?sort=price&order=desc&limit=50');
  const prices = sortedDesc.data.items.map((item) => item.price);
  check(
    'Сортировка по цене desc',
    sortedDesc.status === 200 && prices.every((price, index) => index === 0 || prices[index - 1] >= price),
  );
  const categoryFilter = await guest.request(`/api/medications?category=${encodeURIComponent('Витамины')}`);
  check(
    'Фильтр по категории «Витамины»',
    categoryFilter.status === 200 && categoryFilter.data.items.every((item) => item.category === 'Витамины'),
  );
  const detail = await guest.request(`/api/medications/${firstId}`);
  check('GET /api/medications/:id', detail.status === 200 && detail.data.item._id === firstId);
  check(
    'Метки времени createdAt/updatedAt присутствуют',
    Boolean(detail.data.item.createdAt && detail.data.item.updatedAt),
  );
  const news = await guest.request('/api/news');
  check('GET /api/news: >= 5 новостей', news.status === 200 && news.data.items.length >= 5);
  const meta = await guest.request('/api/meta/ai-providers');
  check('GET /api/meta/ai-providers', meta.status === 200 && Array.isArray(meta.data.providers));
  const company = await guest.request('/api/meta/company');
  check('GET /api/meta/company', company.status === 200 && company.data.company.name.includes('Здоровье'));

  console.log('\n[2] Ограничения для неавторизованного пользователя');
  const unauthCreate = await guest.request('/api/medications', {
    method: 'POST',
    body: {
      code: 'MED-999',
      name: 'Тест',
      description: 'Описание тестового препарата',
      instruction: 'Инструкция тестового препарата',
      category: 'Витамины',
      price: 1,
      stock: 1,
      expiryDate: new Date(Date.now() + 86400000).toISOString(),
    },
  });
  check('POST /api/medications без входа -> 401', unauthCreate.status === 401);
  const unauthDelete = await guest.request(`/api/medications/${firstId}`, { method: 'DELETE' });
  check('DELETE /api/medications/:id без входа -> 401', unauthDelete.status === 401);
  const unauthAi = await guest.request('/api/ai/consult', { method: 'POST', body: { question: 'тест' } });
  check('POST /api/ai/consult без входа -> 401', unauthAi.status === 401);
  const unauthOrders = await guest.request('/api/orders');
  check('GET /api/orders без входа -> 401', unauthOrders.status === 401);
  const unauthUsers = await guest.request('/api/auth/users');
  check('GET /api/auth/users без входа -> 401', unauthUsers.status === 401);
  const providers = await guest.request('/api/auth/providers');
  check('GET /api/auth/providers', providers.status === 200 && providers.data.local === true);

  console.log('\n[3] Регистрация, вход, JWT-cookie, выход');
  const weakRegister = await guest.request('/api/auth/register', {
    method: 'POST',
    body: { username: 'ab', email: 'bad-email', password: '123' },
  });
  check(
    'Регистрация с ошибками -> 422 и список ошибок',
    weakRegister.status === 422 && Array.isArray(weakRegister.data.errors) && weakRegister.data.errors.length >= 3,
  );
  const register = await userSession.request('/api/auth/register', {
    method: 'POST',
    body: { username: testUsername, email: testEmail, password: testPassword, fullName: 'Тестовый Пользователь' },
  });
  check(
    'POST /api/auth/register -> 201 + cookie',
    register.status === 201 && register.data.user.username === testUsername && Boolean(userSession.cookie),
  );
  const dupRegister = await guest.request('/api/auth/register', {
    method: 'POST',
    body: { username: testUsername, email: testEmail, password: testPassword },
  });
  check('Повторная регистрация -> 409', dupRegister.status === 409);
  const me = await userSession.request('/api/auth/me');
  check('GET /api/auth/me с cookie -> пользователь', me.status === 200 && me.data.user?.username === testUsername);
  const wrongLogin = await guest.request('/api/auth/login', {
    method: 'POST',
    body: { login: testEmail, password: 'Wrongpass1' },
  });
  check('Неверный пароль -> 401', wrongLogin.status === 401);
  const logout = await userSession.request('/api/auth/logout', { method: 'POST' });
  check('POST /api/auth/logout -> 200', logout.status === 200);
  const meAfterLogout = await userSession.request('/api/auth/me');
  check('После выхода /me -> user: null', meAfterLogout.status === 200 && meAfterLogout.data.user === null);
  const userLogin = await userSession.request('/api/auth/login', {
    method: 'POST',
    body: { login: 'user@pharmacy.by', password: 'user1234' },
  });
  check(
    'Вход demo-пользователя -> role user',
    userLogin.status === 200 && userLogin.data.user.role === 'user',
  );
  const forbiddenUsers = await userSession.request('/api/auth/users');
  check('GET /api/auth/users для роли user -> 403', forbiddenUsers.status === 403);
  const adminLogin = await adminSession.request('/api/auth/login', {
    method: 'POST',
    body: { login: 'admin@pharmacy.by', password: 'admin1234' },
  });
  check('Вход demo-администратора -> role admin', adminLogin.status === 200 && adminLogin.data.user.role === 'admin');
  const adminUsers = await adminSession.request('/api/auth/users');
  check('GET /api/auth/users для admin -> 200', adminUsers.status === 200 && adminUsers.data.users.length >= 4);

  console.log('\n[4] CRUD препарата (авторизованный пользователь) + валидация');
  const existingCodes = new Set(meds.data.items.map((item) => item.code));
  let testCode = null;
  for (let i = 0; i < 50; i += 1) {
    const candidate = `MED-${String(100 + Math.floor(Math.random() * 900))}`;
    if (!existingCodes.has(candidate)) {
      testCode = candidate;
      break;
    }
  }
  const futureIso = new Date(Date.now() + 60 * 86400000).toISOString();
  const invalidMed = await userSession.request('/api/medications', {
    method: 'POST',
    body: {
      code: 'BAD',
      name: 'X',
      description: 'short',
      instruction: 'short',
      category: 'Неизвестно',
      price: 0,
      stock: -1,
      expiryDate: '2000-01-01',
    },
  });
  check(
    'POST /api/medications с невалидными данными -> 422',
    invalidMed.status === 422 && invalidMed.data.errors.length >= 5,
  );
  const validPayload = {
    code: testCode,
    name: 'Тестовый препарат',
    description: 'Описание тестового препарата для интеграционного теста.',
    instruction: 'Принимать по инструкции врача, хранить в сухом месте.',
    category: 'Витамины',
    price: 12.34,
    stock: 5,
    expiryDate: futureIso,
    prescriptionRequired: false,
    isAvailable: true,
    manufacturer: 'ТестФарм',
  };
  const createMed = await userSession.request('/api/medications', { method: 'POST', body: validPayload });
  check(
    'POST /api/medications -> 201 (create)',
    createMed.status === 201 && createMed.data.item.code === testCode,
    `code=${testCode}`,
  );
  const createdId = createMed.data.item._id;
  const updateMed = await userSession.request(`/api/medications/${createdId}`, {
    method: 'PUT',
    body: { ...validPayload, name: 'Тестовый препарат (изменён)', price: 15.5 },
  });
  check(
    'PUT /api/medications/:id -> 200 (update)',
    updateMed.status === 200 && updateMed.data.item.name === 'Тестовый препарат (изменён)' && updateMed.data.item.price === 15.5,
  );
  const patchMed = await userSession.request(`/api/medications/${createdId}`, {
    method: 'PATCH',
    body: { stock: 7 },
  });
  check('PATCH /api/medications/:id -> 200 (stock)', patchMed.status === 200 && patchMed.data.item.stock === 7);
  const readSearch = await guest.request(`/api/medications?search=${encodeURIComponent(testCode)}`);
  check('Поиск созданного препарата (read)', readSearch.status === 200 && readSearch.data.total === 1);
  const deleteMed = await userSession.request(`/api/medications/${createdId}`, { method: 'DELETE' });
  check('DELETE /api/medications/:id -> 200 (delete)', deleteMed.status === 200);
  const afterDelete = await guest.request(`/api/medications/${createdId}`);
  check('GET удалённого препарата -> 404', afterDelete.status === 404);

  console.log('\n[5] AI API (consult, prescription, interaction)');
  const aiConsult = await userSession.request('/api/ai/consult', {
    method: 'POST',
    body: { question: 'Какие меры предосторожности при приёме ибупрофена? Ответь 1-2 предложениями.' },
  });
  check(
    'POST /api/ai/consult -> 200, ответ и провайдер',
    aiConsult.status === 200 && typeof aiConsult.data.answer === 'string' && aiConsult.data.answer.length > 10,
    `provider=${aiConsult.data.provider}, degraded=${aiConsult.data.degraded}`,
  );
  check('Промпт построен сервером и возвращён для показа', Boolean(aiConsult.data.prompt?.includes('ибупрофена')));
  const aiConsultValidation = await userSession.request('/api/ai/consult', { method: 'POST', body: { question: 'a' } });
  check('AI consult с коротким вопросом -> 422', aiConsultValidation.status === 422);

  const aiPrescription = await userSession.request('/api/ai/prescription', {
    method: 'POST',
    body: {
      prescriptionText:
        'Рецепт № 12345 от 16.12.2026. Врач: Иванова И.И. Пациент: Сидоренко П.А. Назначено: Амоксициллин 500 мг по 1 капсуле 3 раза в день 7 дней.',
    },
  });
  check(
    'POST /api/ai/prescription -> 200, JSON-анализ рецепта',
    aiPrescription.status === 200 && Boolean(aiPrescription.data.analysis?.summary) && Array.isArray(aiPrescription.data.analysis.medications),
    `provider=${aiPrescription.data.provider}, meds=${aiPrescription.data.analysis?.medications?.length}, degraded=${aiPrescription.data.degraded}`,
  );

  const aiInteraction = await userSession.request('/api/ai/interaction', {
    method: 'POST',
    body: { drugA: 'Ибупрофен 200 мг', drugB: 'Эналаприл 10 мг' },
  });
  check(
    'POST /api/ai/interaction -> 200, severity + рекомендация',
    aiInteraction.status === 200 &&
      ['low', 'medium', 'high'].includes(aiInteraction.data.interaction?.severity) &&
      Boolean(aiInteraction.data.interaction?.recommendation),
    `provider=${aiInteraction.data.provider}, severity=${aiInteraction.data.interaction?.severity}, degraded=${aiInteraction.data.degraded}`,
  );

  console.log('\n[6] Цепочка Promise: рецепт -> резервирование -> уведомление врача');
  const rxMed = meds.data.items.find((item) => /Амоксициллин/i.test(item.name));
  const otcMed = meds.data.items.find((item) => /Парацетамол/i.test(item.name));
  const rxStockBefore = rxMed.stock;
  const otcStockBefore = otcMed.stock;

  const badRx = await userSession.request('/api/orders/check-prescription', {
    method: 'POST',
    body: { prescriptionText: 'просто набор случайных букв' },
  });
  check('check-prescription с невалидным текстом -> 422', badRx.status === 422);

  const goodRx = await userSession.request('/api/orders/check-prescription', {
    method: 'POST',
    body: {
      prescriptionText: `Рецепт № 777. Врач: Петров П.П. Назначено: ${rxMed.name} 1 упаковка.`,
      patientName: 'Пётр Сидоренко',
    },
  });
  check('check-prescription -> 201 (шаг 1)', goodRx.status === 201 && goodRx.data.prescription.status === 'approved');
  const prescriptionId = goodRx.data.prescription.id;

  const reserveNoRx = await userSession.request('/api/orders/reserve', {
    method: 'POST',
    body: {
      items: [{ medication: rxMed._id, quantity: 1 }],
      customerName: 'Пётр Сидоренко',
      phone: '+375 (29) 123-45-67',
      deliveryAddress: 'г. Минск, пр-т Независимости, 10',
    },
  });
  check('reserve рецептурного препарата без рецепта -> 422', reserveNoRx.status === 422);

  const reserveBadQty = await userSession.request('/api/orders/reserve', {
    method: 'POST',
    body: {
      items: [{ medication: rxMed._id, quantity: 0 }],
      customerName: 'Пётр Сидоренко',
      phone: '+375 (29) 123-45-67',
      deliveryAddress: 'г. Минск, пр-т Независимости, 10',
    },
  });
  check('reserve с quantity=0 -> 422 (валидация)', reserveBadQty.status === 422);

  const reserveTooMany = await userSession.request('/api/orders/reserve', {
    method: 'POST',
    body: {
      items: [{ medication: rxMed._id, quantity: rxStockBefore + 99 }],
      customerName: 'Пётр Сидоренко',
      phone: '+375 (29) 123-45-67',
      deliveryAddress: 'г. Минск, пр-т Независимости, 10',
      prescriptionId,
    },
  });
  check('reserve больше остатка -> 409', reserveTooMany.status === 409);

  const reserve = await userSession.request('/api/orders/reserve', {
    method: 'POST',
    body: {
      items: [{ medication: rxMed._id, quantity: 2 }],
      customerName: 'Пётр Сидоренко',
      phone: '+375 (29) 123-45-67',
      deliveryAddress: 'г. Минск, пр-т Независимости, 10',
      prescriptionId,
    },
  });
  check(
    'reserve -> 201 (шаг 2), остаток уменьшен',
    reserve.status === 201 &&
      reserve.data.order.status === 'reserved' &&
      reserve.data.order.totalAmount === Math.round(rxMed.price * 2 * 100) / 100,
  );
  const rxAfterReserve = await guest.request(`/api/medications/${rxMed._id}`);
  check('Остаток рецептурного препарата уменьшился на 2', rxAfterReserve.data.item.stock === rxStockBefore - 2);
  const orderId = reserve.data.order._id;

  const notify = await userSession.request(`/api/orders/${orderId}/notify-doctor`, { method: 'POST', body: {} });
  check(
    'notify-doctor -> 200 (шаг 3)',
    notify.status === 200 && notify.data.order.status === 'doctor_notified' && Boolean(notify.data.order.doctorNotifiedAt),
  );

  const tracking = await userSession.request(`/api/orders/${orderId}/tracking`);
  check(
    'GET /api/orders/:id/tracking -> 200, progress',
    tracking.status === 200 && tracking.data.tracking.progress >= 50 && Array.isArray(tracking.data.tracking.stages),
    `stage=${tracking.data.tracking.stageLabel}, progress=${tracking.data.tracking.progress}`,
  );

  const myOrders = await userSession.request('/api/orders');
  check('GET /api/orders (user) содержит заказ', myOrders.status === 200 && myOrders.data.orders.some((order) => order._id === orderId));
  const adminOrders = await adminSession.request('/api/orders');
  check(
    'GET /api/orders (admin) видит заказы всех пользователей',
    adminOrders.status === 200 && adminOrders.data.orders.some((order) => order._id === orderId),
  );

  const cancelOrder = await userSession.request(`/api/orders/${orderId}`, { method: 'DELETE' });
  check('DELETE /api/orders/:id -> отмена заказа', cancelOrder.status === 200 && cancelOrder.data.order.status === 'cancelled');
  const rxAfterCancel = await guest.request(`/api/medications/${rxMed._id}`);
  check('Остаток восстановлен после отмены', rxAfterCancel.data.item.stock === rxStockBefore);

  const otcReserve = await userSession.request('/api/orders/reserve', {
    method: 'POST',
    body: {
      items: [{ medication: otcMed._id, quantity: 1 }],
      customerName: 'Пётр Сидоренко',
      phone: '+375 (29) 123-45-67',
      deliveryAddress: 'г. Минск, пр-т Независимости, 10',
    },
  });
  check('reserve безрецептурного препарата без рецепта -> 201', otcReserve.status === 201);
  if (otcReserve.status === 201) {
    await userSession.request(`/api/orders/${otcReserve.data.order._id}`, { method: 'DELETE' });
  }
  const otcAfter = await guest.request(`/api/medications/${otcMed._id}`);
  check('Остаток безрецептурного препарата восстановлен', otcAfter.data.item.stock === otcStockBefore);

  console.log('\n[7] Администрирование (роль admin)');
  const promote = await adminSession.request(`/api/auth/users/${register.data.user.id}/role`, {
    method: 'PATCH',
    body: { role: 'admin' },
  });
  check('PATCH /api/auth/users/:id/role -> 200', promote.status === 200 && promote.data.user.role === 'admin');
  const demote = await adminSession.request(`/api/auth/users/${register.data.user.id}/role`, {
    method: 'PATCH',
    body: { role: 'user' },
  });
  check('PATCH роли обратно -> user', demote.status === 200 && demote.data.user.role === 'user');
  const deleteUser = await adminSession.request(`/api/auth/users/${register.data.user.id}`, { method: 'DELETE' });
  check('DELETE /api/auth/users/:id -> 200', deleteUser.status === 200);

  console.log('\n[8] OAuth-маршруты (без ключей — корректный редирект)');
  const google = await guest.request('/api/auth/google');
  const github = await guest.request('/api/auth/github');
  check(
    'GET /api/auth/google без настройки -> редирект с пояснением',
    google.status === 302 && String(google.headers.get('location')).includes('oauth=not_configured&provider=google'),
  );
  check(
    'GET /api/auth/github без настройки -> редирект с пояснением',
    github.status === 302 && String(github.headers.get('location')).includes('oauth=not_configured&provider=github'),
  );

  console.log(`\nИтого: passed=${passed}, failed=${failed}`);
  if (failed > 0) {
    console.log('Провалившиеся проверки:', failures.join('; '));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Критическая ошибка теста:', error);
  process.exitCode = 1;
});
