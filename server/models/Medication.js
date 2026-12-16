import mongoose from 'mongoose';
import { CATEGORIES } from '../constants.js';

const codeRegex = /^MED-\d{3}$/;

const medicationSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Код препарата обязателен'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [32, 'Код слишком длинный'],
      match: [codeRegex, 'Код должен иметь формат MED-001'],
    },
    name: {
      type: String,
      required: [true, 'Название препарата обязательно'],
      trim: true,
      minlength: [2, 'Название должно быть не короче 2 символов'],
      maxlength: [120, 'Название должно быть не длиннее 120 символов'],
    },
    description: {
      type: String,
      required: [true, 'Описание обязательно'],
      trim: true,
      minlength: [10, 'Описание должно быть не короче 10 символов'],
      maxlength: [2000, 'Описание должно быть не длиннее 2000 символов'],
    },
    instruction: {
      type: String,
      required: [true, 'Инструкция обязательна'],
      trim: true,
      minlength: [10, 'Инструкция должна быть не короче 10 символов'],
      maxlength: [3000, 'Инструкция должна быть не длиннее 3000 символов'],
    },
    category: {
      type: String,
      required: [true, 'Категория обязательна'],
      enum: {
        values: CATEGORIES,
        message: 'Недопустимая категория препарата',
      },
    },
    price: {
      type: Number,
      required: [true, 'Цена обязательна'],
      min: [0.01, 'Цена должна быть не меньше 0.01 BYN'],
      max: [100000, 'Цена слишком большая'],
      set: (value) => Math.round(Number(value) * 100) / 100,
    },
    stock: {
      type: Number,
      required: [true, 'Количество на складе обязательно'],
      min: [0, 'Остаток не может быть отрицательным'],
      max: [100000, 'Слишком большое количество'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Остаток должен быть целым числом',
      },
      default: 0,
    },
    expiryDate: {
      type: Date,
      required: [true, 'Срок годности обязателен'],
      validate: {
        validator: (value) => value instanceof Date && !Number.isNaN(value.getTime()),
        message: 'Некорректная дата срока годности',
      },
    },
    prescriptionRequired: {
      type: Boolean,
      default: false,
    },
    manufacturer: {
      type: String,
      trim: true,
      maxlength: [120, 'Название производителя слишком длинное'],
      default: '',
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
);

medicationSchema.index({ name: 'text', code: 'text', description: 'text' });

export default mongoose.model('Medication', medicationSchema);
