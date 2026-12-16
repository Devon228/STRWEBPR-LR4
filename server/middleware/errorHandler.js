import { validationResult } from 'express-validator';

export function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((error) => ({
    field: error.path,
    message: error.msg,
  }));
  return res.status(422).json({
    message: 'Ошибка валидации данных',
    errors,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(422).json({ message: 'Ошибка валидации данных', errors });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Некорректный идентификатор записи' });
  }
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      message: `Запись с таким значением уже существует (${fields.join(', ') || 'уникальное поле'})`,
      errors: fields.map((field) => ({ field, message: 'Значение должно быть уникальным' })),
    });
  }
  if (err?.status) {
    return res.status(err.status).json({ message: err.message, errors: err.errors });
  }
  console.error('[server error]', err);
  return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
}

export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}
