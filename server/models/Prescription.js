import mongoose from 'mongoose';

const prescriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Пользователь обязателен'],
    },
    patientName: {
      type: String,
      trim: true,
      maxlength: [100, 'Имя пациента слишком длинное'],
      default: '',
    },
    doctorName: {
      type: String,
      trim: true,
      maxlength: [100, 'Имя врача слишком длинное'],
      default: '',
    },
    prescriptionText: {
      type: String,
      required: [true, 'Текст рецепта обязателен'],
      trim: true,
      minlength: [10, 'Текст рецепта должен быть не короче 10 символов'],
      maxlength: [2000, 'Текст рецепта слишком длинный'],
    },
    medications: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ['approved', 'rejected'],
        message: 'Статус рецепта должен быть approved или rejected',
      },
      default: 'approved',
    },
    aiAnalysis: {
      type: String,
      default: '',
      maxlength: 5000,
    },
    provider: {
      type: String,
      default: '',
      maxlength: 60,
    },
  },
  { timestamps: true },
);

export default mongoose.model('Prescription', prescriptionSchema);
