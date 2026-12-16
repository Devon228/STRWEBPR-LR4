import mongoose from 'mongoose';

const phoneRegex = /^\+?[0-9\s()-]{7,22}$/;

const orderItemSchema = new mongoose.Schema(
  {
    medication: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medication',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Количество должно быть не меньше 1'],
      max: [1000, 'Слишком большое количество'],
      validate: {
        validator: Number.isInteger,
        message: 'Количество должно быть целым числом',
      },
    },
    price: {
      type: Number,
      required: true,
      min: [0.01, 'Цена должна быть положительной'],
    },
    requiresPrescription: { type: Boolean, default: false },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: {
      type: String,
      required: [true, 'Имя покупателя обязательно'],
      trim: true,
      minlength: [2, 'Имя должно быть не короче 2 символов'],
      maxlength: [100, 'Имя слишком длинное'],
    },
    phone: {
      type: String,
      required: [true, 'Телефон обязателен'],
      trim: true,
      match: [phoneRegex, 'Некорректный формат телефона'],
    },
    deliveryAddress: {
      type: String,
      required: [true, 'Адрес доставки обязателен'],
      trim: true,
      minlength: [5, 'Адрес слишком короткий'],
      maxlength: [255, 'Адрес слишком длинный'],
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'Заказ должен содержать хотя бы один препарат',
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0.01, 'Сумма заказа должна быть положительной'],
    },
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      default: null,
    },
    prescriptionText: {
      type: String,
      trim: true,
      maxlength: [2000, 'Текст рецепта слишком длинный'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['reserved', 'doctor_notified', 'courier', 'delivered', 'cancelled'],
        message: 'Недопустимый статус заказа',
      },
      default: 'reserved',
    },
    reservedAt: { type: Date, default: Date.now },
    doctorNotifiedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model('Order', orderSchema);
