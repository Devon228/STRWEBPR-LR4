import path from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDb, disconnectDb } from './db.js';
import { config } from './config.js';
import User from './models/User.js';
import Supplier from './models/Supplier.js';
import Medication from './models/Medication.js';
import Prescription from './models/Prescription.js';
import Order from './models/Order.js';
import Article from './models/Article.js';

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

export async function seedDatabase({ reset = true } = {}) {
  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Supplier.deleteMany({}),
      Medication.deleteMany({}),
      Prescription.deleteMany({}),
      Order.deleteMany({}),
      Article.deleteMany({}),
    ]);
  }

  const [adminHash, userHash, customerHash] = await Promise.all([
    bcrypt.hash('admin1234', 10),
    bcrypt.hash('user1234', 10),
    bcrypt.hash('demo1234', 10),
  ]);

  await User.create([
    {
      username: 'admin',
      email: 'admin@pharmacy.by',
      fullName: 'Администратор аптеки',
      passwordHash: adminHash,
      role: 'admin',
      provider: 'local',
    },
    {
      username: 'user',
      email: 'user@pharmacy.by',
      fullName: 'Пётр Сидоренко',
      passwordHash: userHash,
      role: 'user',
      provider: 'local',
    },
    {
      username: 'cust_sidorenko',
      email: 'cust_sidorenko@mail.by',
      fullName: 'Пётр Сидоренко',
      passwordHash: customerHash,
      role: 'user',
      provider: 'local',
    },
    {
      username: 'cust_kozlov',
      email: 'cust_kozlov@mail.by',
      fullName: 'Ольга Козлова',
      passwordHash: customerHash,
      role: 'user',
      provider: 'local',
    },
  ]);

  const suppliers = await Supplier.create([
    {
      name: 'ФармСнаб BY',
      contactPerson: 'Алексей Кравцов',
      phone: '+375 (29) 111-11-11',
      email: 'alexey@pharmsnab.by',
      address: 'г. Минск, ул. Промышленная, 10',
    },
    {
      name: 'МедИмпорт',
      contactPerson: 'Елена Войтюк',
      phone: '+375 (29) 222-22-22',
      email: 'elena@medimport.by',
      address: 'г. Минск, ул. Сурганова, 14',
    },
    {
      name: 'БелФарм Опт',
      contactPerson: 'Игорь Левченко',
      phone: '+375 (29) 333-33-33',
      email: 'igor@belfarmopt.by',
      address: 'г. Минск, ул. Тимирязева, 65',
    },
    {
      name: 'ВиталЛогистик',
      contactPerson: 'Марина Савицкая',
      phone: '+375 (29) 444-44-44',
      email: 'marina@vitallogistic.by',
      address: 'г. Минск, ул. Маяковского, 176',
    },
  ]);

  const catalog = [
    {
      code: 'MED-001',
      name: 'Парацетамол 500 мг',
      category: 'Анальгетики',
      price: 12.5,
      stock: 42,
      expiryDays: 420,
      manufacturer: 'Фармстандарт',
      prescriptionRequired: false,
      supplier: 0,
      description: 'Жаропонижающее и обезболивающее средство для взрослых и детей старше 12 лет.',
      instruction: 'По 1 таблетке 3–4 раза в день после еды. Максимальная суточная доза — 3 г. Курс не более 3 дней без назначения врача.',
    },
    {
      code: 'MED-002',
      name: 'Ибупрофен 200 мг',
      category: 'Анальгетики',
      price: 14.9,
      stock: 25,
      expiryDays: 380,
      manufacturer: 'Озон',
      prescriptionRequired: false,
      supplier: 0,
      description: 'Нестероидное противовоспалительное средство для снятия боли, температуры и воспаления.',
      instruction: 'По 1 таблетке до 3 раз в день после еды. Не превышать суточную дозу 1200 мг. Принимать с осторожностью при заболеваниях почек и желудка.',
    },
    {
      code: 'MED-003',
      name: 'Амоксициллин 500 мг',
      category: 'Антибиотики',
      price: 18.7,
      stock: 12,
      expiryDays: 240,
      manufacturer: 'Борисовский ЗМП',
      prescriptionRequired: true,
      supplier: 1,
      description: 'Антибиотик пенициллинового ряда для лечения бактериальных инфекций дыхательных путей и ЛОР-органов.',
      instruction: 'Принимать по назначению врача. Обычно по 1 капсуле каждые 8 часов независимо от приёма пищи. Полный курс — не менее 5–7 дней.',
    },
    {
      code: 'MED-004',
      name: 'Азитромицин 250 мг',
      category: 'Антибиотики',
      price: 22.4,
      stock: 8,
      expiryDays: 45,
      manufacturer: 'KRKA',
      prescriptionRequired: true,
      supplier: 1,
      description: 'Антибиотик широкого спектра действия (макролид) для лечения инфекций дыхательных путей и кожи.',
      instruction: 'По 1 капсуле 1 раз в день за час до еды или через 2 часа после. Курс 3–5 дней по назначению врача.',
    },
    {
      code: 'MED-005',
      name: 'Компливит',
      category: 'Витамины',
      price: 9.8,
      stock: 60,
      expiryDays: 520,
      manufacturer: 'Фармстандарт',
      prescriptionRequired: false,
      supplier: 2,
      description: 'Витаминно-минеральный комплекс для профилактики дефицита витаминов и микроэлементов.',
      instruction: 'По 1 таблетке 1 раз в день во время еды в течение месяца. Перед длительным приёмом проконсультируйтесь с врачом.',
    },
    {
      code: 'MED-006',
      name: 'Витрум',
      category: 'Витамины',
      price: 24.6,
      stock: 18,
      expiryDays: 25,
      manufacturer: 'Unipharm',
      prescriptionRequired: false,
      supplier: 2,
      description: 'Сбалансированный комплекс витаминов и минералов для взрослых при повышенных нагрузках.',
      instruction: 'По 1 таблетке в день после еды. Не превышать рекомендованную дозу. Хранить в сухом защищённом от света месте.',
    },
    {
      code: 'MED-007',
      name: 'Эналаприл 10 мг',
      category: 'Сердечно-сосудистые',
      price: 11.3,
      stock: 14,
      expiryDays: 300,
      manufacturer: 'Белмедпрепараты',
      prescriptionRequired: true,
      supplier: 0,
      description: 'Ингибитор АПФ для снижения артериального давления при гипертонической болезни и сердечной недостаточности.',
      instruction: 'Принимать по назначению врача 1–2 раза в день. Контролировать артериальное давление и уровень калия в крови.',
    },
    {
      code: 'MED-008',
      name: 'Каптоприл 25 мг',
      category: 'Сердечно-сосудистые',
      price: 10.2,
      stock: 9,
      expiryDays: 280,
      manufacturer: 'Озон',
      prescriptionRequired: true,
      supplier: 0,
      description: 'Ингибитор АПФ короткого действия для лечения артериальной гипертензии.',
      instruction: 'По 1 таблетке 2–3 раза в день по назначению врача. Не сочетать с другими ингибиторами АПФ.',
    },
    {
      code: 'MED-009',
      name: 'Терафлю',
      category: 'Противопростудные',
      price: 16.5,
      stock: 7,
      expiryDays: 12,
      manufacturer: 'Haleon',
      prescriptionRequired: false,
      supplier: 1,
      description: 'Комбинированное средство при симптомах ОРВИ и гриппа: жар, озноб, головная боль, насморк.',
      instruction: 'Содержимое 1 пакетика растворить в стакане горячей воды, принимать до 3 раз в день. Содержит парацетамол — не сочетать с другими средствами от температуры.',
    },
    {
      code: 'MED-010',
      name: 'Ринза',
      category: 'Противопростудные',
      price: 13.4,
      stock: 30,
      expiryDays: 260,
      manufacturer: 'Renaissance',
      prescriptionRequired: false,
      supplier: 2,
      description: 'Комбинированный препарат для облегчения симптомов простуды и насморка.',
      instruction: 'По 1 капсуле 3–4 раза в день. Содержит парацетамол. Не принимать вместе с другими парацетамолсодержащими препаратами.',
    },
    {
      code: 'MED-011',
      name: 'Нурофен детский',
      category: 'Анальгетики',
      price: 17.9,
      stock: 20,
      expiryDays: 350,
      manufacturer: 'Reckitt',
      prescriptionRequired: false,
      supplier: 2,
      description: 'Детская суспензия ибупрофена для снижения температуры и облегчения боли у детей.',
      instruction: 'Дозировать по возрасту и весу ребёнка согласно инструкции. Принимать после еды, не превышать суточную дозу.',
    },
    {
      code: 'MED-012',
      name: 'Омега-3 1000 мг',
      category: 'Витамины',
      price: 28.0,
      stock: 35,
      expiryDays: 600,
      manufacturer: 'Vitaline',
      prescriptionRequired: false,
      supplier: 3,
      description: 'Биологически активная добавка с полиненасыщенными жирными кислотами для поддержки сердца и сосудов.',
      instruction: 'По 1–2 капсулы в день во время еды. Перед применением при беременности и приёме антикоагулянтов проконсультируйтесь с врачом.',
    },
  ];

  const medications = await Medication.create(
    catalog.map((item) => ({
      code: item.code,
      name: item.name,
      description: item.description,
      instruction: item.instruction,
      category: item.category,
      price: item.price,
      stock: item.stock,
      expiryDate: daysFromNow(item.expiryDays),
      prescriptionRequired: item.prescriptionRequired,
      manufacturer: item.manufacturer,
      supplier: suppliers[item.supplier]._id,
      isAvailable: true,
    })),
  );

  await Article.create([
    {
      title: 'Открытие нового филиала «Здоровье+» в Минске',
      summary: 'В Минске открылся новый филиал сети «Здоровье+» с зоной самовывоза и отдельным окном для рецептурных препаратов.',
      content:
        'В Минске торжественно открылся новый филиал сети «Здоровье+» в шаговой доступности от метро. В первый день посетителей ждут скидки на весь ассортимент, бесплатное измерение давления и консультации провизоров.\n\nВ новом зале оборудованы зона самовывоза онлайн-заказов и отдельное окно для рецептурных препаратов, что сокращает время обслуживания покупателей.',
      publishedAt: daysFromNow(-1),
    },
    {
      title: 'Сезон простуд: как подготовить домашнюю аптечку',
      summary: 'Фармацевты советуют заранее пополнить аптечку жаропонижающими, антисептиками и витаминами и проверить сроки годности.',
      content:
        'С наступлением холодного сезона фармацевты рекомендуют заранее пополнить домашнюю аптечку. В базовый набор входят жаропонижающие, средства для полоскания горла, витамины и антисептики.\n\nПроверьте сроки годности препаратов и условия их хранения. Антибиотики принимайте только по назначению врача.',
      publishedAt: daysFromNow(-4),
    },
    {
      title: 'Антибиотики без рецепта: почему это опасно',
      summary: 'Бесконтрольный приём антибиотиков снижает их эффективность и повышает риск побочных эффектов.',
      content:
        'Антибиотики действуют только на бактерии и не помогают при вирусных инфекциях. Самостоятельный приём может привести к резистентности и побочным эффектам.\n\nВ аптеке «Здоровье+» рецептурные препараты отпускаются только после проверки рецепта. Наш ИИ-помощник поможет разобрать назначение врача.',
      publishedAt: daysFromNow(-8),
    },
    {
      title: 'Доставка лекарств на дом: как оформить заказ',
      summary: 'Оформите заказ в каталоге, укажите адрес — курьер привезёт препараты и покажет статус доставки.',
      content:
        'Теперь оформить заказ в аптеке «Здоровье+» можно онлайн. Выберите препарат в каталоге, добавьте его в заказ и укажите адрес доставки.\n\nДля рецептурных препаратов система предложит ввести рецепт: он пройдёт проверку, препарат будет зарезервирован, а врач получит уведомление.',
      publishedAt: daysFromNow(-12),
    },
    {
      title: 'ИИ-помощник аптеки: проверка рецептов и взаимодействий',
      summary: 'На сайте запущен ИИ-консультант, который помогает разобрать рецепт и проверить совместимость препаратов.',
      content:
        'ИИ-помощник аптеки «Здоровье+» анализирует текст рецепта, подсказывает дозировки и предупреждает о возможных взаимодействиях лекарств.\n\nСервис не заменяет врача: при любых сомнениях проконсультируйтесь со специалистом.',
      publishedAt: daysFromNow(-16),
    },
    {
      title: 'Как правильно хранить лекарства дома',
      summary: 'Температура, свет и влажность влияют на срок годности и эффективность препаратов.',
      content:
        'Большинство препаратов хранят в сухом прохладном месте, защищённом от прямого света. Соблюдайте условия, указанные на упаковке и в инструкции.\n\nНе храните лекарства в ванной комнате и рядом с продуктами. Регулярно проверяйте сроки годности.',
      publishedAt: daysFromNow(-20),
    },
  ]);

  return {
    users: await User.countDocuments(),
    suppliers: suppliers.length,
    medications: medications.length,
    articles: await Article.countDocuments(),
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  connectDb(config.mongodbUri)
    .then(async () => {
      const stats = await seedDatabase({ reset: true });
      console.log('Демо-данные загружены:', stats);
      await disconnectDb();
    })
    .catch(async (error) => {
      console.error('Ошибка наполнения БД:', error.message);
      try {
        await disconnectDb();
      } catch {
        // ignore
      }
      process.exit(1);
    });
}
