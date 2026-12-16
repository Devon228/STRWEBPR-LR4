import mongoose from 'mongoose';

const articleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Заголовок обязателен'],
      trim: true,
      minlength: [5, 'Заголовок слишком короткий'],
      maxlength: [200, 'Заголовок слишком длинный'],
    },
    summary: {
      type: String,
      required: [true, 'Краткое содержание обязательно'],
      trim: true,
      minlength: [10, 'Краткое содержание слишком короткое'],
      maxlength: [500, 'Краткое содержание слишком длинное'],
    },
    content: {
      type: String,
      required: [true, 'Текст статьи обязателен'],
      trim: true,
      minlength: [20, 'Текст статьи слишком короткий'],
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

export default mongoose.model('Article', articleSchema);
