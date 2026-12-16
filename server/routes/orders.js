import { Router } from 'express';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import Order from '../models/Order.js';
import Medication from '../models/Medication.js';
import Prescription from '../models/Prescription.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimiters.js';
import { handleValidation, HttpError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { computeTracking } from '../services/trackingService.js';

const router = Router();

router.use(requireAuth);

const phoneRegex = /^\+?[0-9\s()-]{7,22}$/;
const prescriptionLooksValid = (text) =>
  typeof text === 'string' &&
  text.trim().length >= 10 &&
  /(рецепт|врач|доктор|назначен|rp\.?|амоксициллин|азитримицин|азитромицин|эналаприл|каптоприл)/i.test(text);

const KNOWN_PRESCRIPTION_DRUGS = ['Амоксициллин', 'Азитромицин', 'Эналаприл', 'Каптоприл'];

function canAccessOrder(user, order) {
  return user.role === 'admin' || String(order.user) === String(user._id);
}

// Шаг 1 цепочки Promise: проверка рецепта.
router.post(
  '/check-prescription',
  writeLimiter,
  body('prescriptionText')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Текст рецепта должен быть от 10 до 2000 символов'),
  body('patientName').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Имя пациента слишком длинное'),
  body('doctorName').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Имя врача слишком длинное'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const { prescriptionText, patientName = '', doctorName = '' } = req.body;
    if (!prescriptionLooksValid(prescriptionText)) {
      throw new HttpError(
        422,
        'Рецепт не прошёл проверку: укажите слово «Рецепт», номер, врача и назначенный препарат.',
        [{ field: 'prescriptionText', message: 'Текст не похож на рецепт' }],
      );
    }
    const medications = KNOWN_PRESCRIPTION_DRUGS.filter((name) =>
      prescriptionText.toLowerCase().includes(name.toLowerCase()),
    );
    const prescription = await Prescription.create({
      user: req.user._id,
      patientName: patientName.trim(),
      doctorName: doctorName.trim(),
      prescriptionText: prescriptionText.trim(),
      medications,
      status: 'approved',
      aiAnalysis: 'Формальная проверка рецепта на сервере пройдена.',
      provider: 'server-check',
    });
    res.status(201).json({
      prescription: {
        id: prescription._id,
        status: prescription.status,
        medications: prescription.medications,
        createdAt: prescription.createdAt,
      },
      message: 'Рецепт проверен и подтверждён',
    });
  }),
);

// Шаг 2 цепочки Promise: резервирование препаратов на складе и создание заказа.
router.post(
  '/reserve',
  writeLimiter,
  body('items').isArray({ min: 1 }).withMessage('Добавьте хотя бы один препарат'),
  body('items.*.medication').isMongoId().withMessage('Некорректный идентификатор препарата'),
  body('items.*.quantity').isInt({ min: 1, max: 1000 }).withMessage('Количество должно быть целым числом от 1 до 1000').toInt(),
  body('customerName').trim().isLength({ min: 2, max: 100 }).withMessage('Имя покупателя должно быть от 2 до 100 символов'),
  body('phone').trim().matches(phoneRegex).withMessage('Укажите телефон в формате +375 (29) 123-45-67'),
  body('deliveryAddress').trim().isLength({ min: 5, max: 255 }).withMessage('Адрес доставки должен быть от 5 до 255 символов'),
  body('prescriptionId').optional({ values: 'falsy' }).isMongoId().withMessage('Некорректный идентификатор рецепта'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const { items, customerName, phone, deliveryAddress, prescriptionId = null } = req.body;

    let prescription = null;
    if (prescriptionId) {
      prescription = await Prescription.findById(prescriptionId);
      if (!prescription) throw new HttpError(404, 'Рецепт не найден');
      if (String(prescription.user) !== String(req.user._id)) {
        throw new HttpError(403, 'Рецепт принадлежит другому пользователю');
      }
      if (prescription.status !== 'approved') {
        throw new HttpError(422, 'Рецепт не подтверждён');
      }
    }

    const prepared = [];
    for (const item of items) {
      // eslint-disable-next-line no-await-in-loop
      const med = await Medication.findById(item.medication);
      if (!med) throw new HttpError(404, `Препарат ${item.medication} не найден`);
      if (!med.isAvailable) throw new HttpError(409, `Препарат «${med.name}» сейчас недоступен`);
      if (med.stock < item.quantity) {
        throw new HttpError(409, `Недостаточно препарата «${med.name}» на складе (доступно ${med.stock})`);
      }
      if (med.prescriptionRequired && !prescription) {
        throw new HttpError(
          422,
          `Для препарата «${med.name}» требуется проверенный рецепт. Сначала выполните шаг проверки рецепта.`,
        );
      }
      prepared.push({ med, quantity: item.quantity });
    }

    const reserved = [];
    const rollback = async () => {
      await Promise.all(
        reserved.map(({ med, quantity }) =>
          Medication.updateOne({ _id: med._id }, { $inc: { stock: quantity } }),
        ),
      );
    };

    try {
      for (const entry of prepared) {
        // eslint-disable-next-line no-await-in-loop
        const updated = await Medication.findOneAndUpdate(
          { _id: entry.med._id, stock: { $gte: entry.quantity }, isAvailable: true },
          { $inc: { stock: -entry.quantity } },
          { new: true },
        );
        if (!updated) {
          throw new HttpError(409, `Не удалось зарезервировать «${entry.med.name}»: недостаточно остатка`);
        }
        reserved.push(entry);
      }

      const orderItems = prepared.map(({ med, quantity }) => ({
        medication: med._id,
        name: med.name,
        quantity,
        price: med.price,
        requiresPrescription: med.prescriptionRequired,
      }));
      const totalAmount = Math.round(orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;

      const order = await Order.create({
        user: req.user._id,
        customerName: customerName.trim(),
        phone: phone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        items: orderItems,
        totalAmount,
        prescription: prescription?._id || null,
        prescriptionText: prescription?.prescriptionText || '',
        status: 'reserved',
        reservedAt: new Date(),
      });

      res.status(201).json({
        order,
        message: 'Препараты зарезервированы, заказ создан',
      });
    } catch (error) {
      await rollback();
      throw error;
    }
  }),
);

// Шаг 3 цепочки Promise: уведомление врача.
router.post(
  '/:id/notify-doctor',
  writeLimiter,
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор заказа');
    }
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Заказ не найден');
    if (!canAccessOrder(req.user, order)) throw new HttpError(403, 'Нет доступа к заказу');
    if (order.status === 'cancelled') throw new HttpError(400, 'Заказ отменён');
    if (!order.doctorNotifiedAt) {
      order.doctorNotifiedAt = new Date();
      order.status = 'doctor_notified';
      await order.save();
    }
    res.json({ order, message: 'Врач уведомлён о рецептурном заказе' });
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('user', 'username email fullName role')
      .lean();
    res.json({ orders });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор заказа');
    }
    const order = await Order.findById(req.params.id).populate('user', 'username email');
    if (!order) throw new HttpError(404, 'Заказ не найден');
    if (!canAccessOrder(req.user, order)) throw new HttpError(403, 'Нет доступа к заказу');
    res.json({ order });
  }),
);

// Отслеживание доставки (клиент опрашивает этот endpoint через XMLHttpRequest).
router.get(
  '/:id/tracking',
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор заказа');
    }
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Заказ не найден');
    if (!canAccessOrder(req.user, order)) throw new HttpError(403, 'Нет доступа к заказу');

    const tracking = computeTracking(order);
    if (tracking.status !== order.status) {
      order.status = tracking.status;
      if (tracking.status === 'delivered') order.deliveredAt = new Date();
      await order.save();
    }
    res.json({ tracking });
  }),
);

router.delete(
  '/:id',
  writeLimiter,
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор заказа');
    }
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Заказ не найден');
    if (!canAccessOrder(req.user, order)) throw new HttpError(403, 'Нет доступа к заказу');
    if (order.status === 'delivered') throw new HttpError(400, 'Доставленный заказ нельзя отменить');
    if (order.status === 'cancelled') {
      return res.json({ message: 'Заказ уже отменён', order });
    }
    await Promise.all(
      order.items.map((item) =>
        Medication.updateOne({ _id: item.medication }, { $inc: { stock: item.quantity } }),
      ),
    );
    order.status = 'cancelled';
    await order.save();
    res.json({ message: 'Заказ отменён, препараты возвращены на склад', order });
  }),
);

export default router;
