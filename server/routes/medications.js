import { Router } from 'express';
import mongoose from 'mongoose';
import { body, query } from 'express-validator';
import Medication from '../models/Medication.js';
import Supplier from '../models/Supplier.js';
import { CATEGORIES } from '../constants.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimiters.js';
import { handleValidation, HttpError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const SORT_FIELDS = ['name', 'price', 'stock', 'category', 'expiryDate', 'createdAt', 'updatedAt'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

const medicationValidators = (optional = false) => {
  const chain = (field) => (optional ? body(field).optional({ values: 'undefined' }) : body(field));
  return [
    chain('code')
      .if((_value, { req }) => !optional || req.body.code !== undefined)
      .trim()
      .toUpperCase()
      .matches(/^MED-\d{3}$/)
      .withMessage('Код должен иметь формат MED-001 (MED- и три цифры)'),
    chain('name')
      .if((_value, { req }) => !optional || req.body.name !== undefined)
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Название должно быть от 2 до 120 символов'),
    chain('description')
      .if((_value, { req }) => !optional || req.body.description !== undefined)
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage('Описание должно быть от 10 до 2000 символов'),
    chain('instruction')
      .if((_value, { req }) => !optional || req.body.instruction !== undefined)
      .trim()
      .isLength({ min: 10, max: 3000 })
      .withMessage('Инструкция должна быть от 10 до 3000 символов'),
    chain('category')
      .if((_value, { req }) => !optional || req.body.category !== undefined)
      .isIn(CATEGORIES)
      .withMessage(`Категория должна быть одной из: ${CATEGORIES.join(', ')}`),
    chain('price')
      .if((_value, { req }) => !optional || req.body.price !== undefined)
      .isFloat({ min: 0.01, max: 100000 })
      .withMessage('Цена должна быть числом от 0.01 до 100000')
      .toFloat(),
    chain('stock')
      .if((_value, { req }) => !optional || req.body.stock !== undefined)
      .isInt({ min: 0, max: 100000 })
      .withMessage('Остаток должен быть целым числом от 0 до 100000')
      .toInt(),
    chain('expiryDate')
      .if((_value, { req }) => !optional || req.body.expiryDate !== undefined)
      .isISO8601()
      .withMessage('Укажите корректную дату срока годности')
      .custom((value) => {
        if (new Date(value) < startOfToday()) {
          throw new Error('Срок годности не может быть в прошлом');
        }
        return true;
      }),
    chain('prescriptionRequired')
      .optional()
      .isBoolean()
      .withMessage('Флаг рецепта должен быть true или false')
      .toBoolean(),
    chain('isAvailable')
      .optional()
      .isBoolean()
      .withMessage('Флаг наличия должен быть true или false')
      .toBoolean(),
    chain('manufacturer')
      .optional({ values: 'falsy' })
      .trim()
      .isLength({ max: 120 })
      .withMessage('Производитель должен быть не длиннее 120 символов'),
    chain('supplier')
      .optional({ values: 'falsy' })
      .custom((value) => mongoose.Types.ObjectId.isValid(value))
      .withMessage('Некорректный идентификатор поставщика'),
  ];
};

// Публичный просмотр каталога: поиск, фильтрация, сортировка, пагинация.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      search = '',
      category = '',
      sort = 'name',
      order = 'asc',
      page = '1',
      limit = '50',
    } = req.query;

    const sortField = SORT_FIELDS.includes(sort) ? sort : 'name';
    const sortOrder = order === 'desc' ? -1 : 1;
    const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const perPage = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));

    const filter = {};
    if (category && CATEGORIES.includes(category)) filter.category = category;
    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: rx }, { code: rx }, { description: rx }, { manufacturer: rx }];
    }

    const [items, total] = await Promise.all([
      Medication.find(filter)
        .sort({ [sortField]: sortOrder, _id: 1 })
        .skip((currentPage - 1) * perPage)
        .limit(perPage)
        .populate('supplier', 'name phone email address'),
      Medication.countDocuments(filter),
    ]);

    res.json({
      items,
      total,
      page: currentPage,
      limit: perPage,
      pages: Math.max(1, Math.ceil(total / perPage)),
      sort: { field: sortField, order: order === 'desc' ? 'desc' : 'asc' },
    });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор препарата');
    }
    const item = await Medication.findById(req.params.id).populate('supplier', 'name phone email address');
    if (!item) throw new HttpError(404, 'Препарат не найден');
    res.json({ item });
  }),
);

router.post(
  '/',
  requireAuth,
  writeLimiter,
  ...medicationValidators(false),
  handleValidation,
  asyncHandler(async (req, res) => {
    const payload = { ...req.body, createdBy: req.user._id };
    if (!payload.supplier) payload.supplier = null;
    if (payload.supplier) {
      const exists = await Supplier.exists({ _id: payload.supplier });
      if (!exists) throw new HttpError(422, 'Поставщик не найден', [{ field: 'supplier', message: 'Поставщик не найден' }]);
    }
    const item = await Medication.create(payload);
    await item.populate('supplier', 'name phone email address');
    res.status(201).json({ item, message: 'Препарат добавлен в каталог' });
  }),
);

router.put(
  '/:id',
  requireAuth,
  writeLimiter,
  ...medicationValidators(false),
  handleValidation,
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор препарата');
    }
    const payload = { ...req.body };
    if (!payload.supplier) payload.supplier = null;
    const item = await Medication.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate('supplier', 'name phone email address');
    if (!item) throw new HttpError(404, 'Препарат не найден');
    res.json({ item, message: 'Препарат обновлён' });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  writeLimiter,
  ...medicationValidators(true),
  handleValidation,
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор препарата');
    }
    const payload = { ...req.body };
    if (payload.supplier === '') payload.supplier = null;
    const item = await Medication.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate('supplier', 'name phone email address');
    if (!item) throw new HttpError(404, 'Препарат не найден');
    res.json({ item, message: 'Препарат обновлён' });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор препарата');
    }
    const item = await Medication.findByIdAndDelete(req.params.id);
    if (!item) throw new HttpError(404, 'Препарат не найден');
    res.json({ message: 'Препарат удалён', id: req.params.id });
  }),
);

export default router;
