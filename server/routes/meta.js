import { Router } from 'express';
import Supplier from '../models/Supplier.js';
import { CATEGORIES } from '../constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isGoogleHealthcareConfigured, listAiProviders } from '../services/aiService.js';

const router = Router();

router.get('/ai-providers', (_req, res) => {
  res.json({
    providers: listAiProviders(),
    fallback: 'local-fallback',
    googleHealthcare: isGoogleHealthcareConfigured(),
  });
});

router.get('/categories', (_req, res) => {
  res.json({ categories: CATEGORIES });
});

router.get(
  '/suppliers',
  asyncHandler(async (_req, res) => {
    const suppliers = await Supplier.find().sort({ name: 1 }).lean();
    res.json({ suppliers });
  }),
);

router.get('/company', (_req, res) => {
  res.json({
    company: {
      name: 'Аптека «Здоровье+»',
      tagline: 'Забота о здоровье с 2010 года',
      about:
        'Сеть аптек «Здоровье+» работает в Беларуси с 2010 года. Мы обеспечиваем доступность лекарств, консультации фармацевтов и удобную доставку заказов.',
      history: [
        '2010 — открытие первой аптеки в Минске.',
        '2015 — запуск онлайн-заказов и самовывоза.',
        '2020 — расширение сети до 12 точек.',
        '2024 — автоматизация учёта продаж и запуск ИИ-помощника.',
      ],
      requisites: {
        legalName: 'ООО «Здоровье+»',
        unp: '123456789',
        address: 'г. Минск, пр-т Независимости, 1',
        phone: '+375 (29) 901-01-01',
        email: 'info@zdravie-plus.by',
        workingHours: 'Ежедневно 08:00–22:00',
      },
    },
  });
});

export default router;
