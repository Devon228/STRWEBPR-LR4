import mongoose from 'mongoose';

const phoneRegex = /^\+?[0-9\s()-]{7,22}$/;
const emailRegex = /^\S+@\S+\.\S+$/;

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Название поставщика обязательно'],
      unique: true,
      trim: true,
      minlength: [2, 'Название поставщика слишком короткое'],
      maxlength: [120, 'Название поставщика слишком длинное'],
    },
    contactPerson: {
      type: String,
      trim: true,
      maxlength: [120, 'Имя контактного лица слишком длинное'],
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      match: [phoneRegex, 'Некорректный формат телефона'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      match: [emailRegex, 'Некорректный формат email поставщика'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [255, 'Адрес слишком длинный'],
      default: '',
    },
  },
  { timestamps: true },
);

export default mongoose.model('Supplier', supplierSchema);
