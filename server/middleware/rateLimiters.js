import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

const windowMs = config.rate.windowMinutes * 60 * 1000;

function limitHandler(label) {
  return (req, res) => {
    res.status(429).json({
      message: `Слишком много запросов (${label}). Повторите попытку позже.`,
      limit: req.rateLimit?.limit,
      remaining: req.rateLimit?.remaining,
      resetTime: req.rateLimit?.resetTime,
    });
  };
}

const baseOptions = {
  windowMs,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: limitHandler('лимит запросов'),
};

// Неавторизованные пользователи: не более RATE_PUBLIC_MAX запросов к API за окно.
export const unauthLimiter = rateLimit({
  ...baseOptions,
  limit: config.rate.publicMax,
  // health и auth-маршруты не блокируем этим лимитом: для входа/регистрации есть authLimiter,
  // чтобы гость всегда мог авторизоваться и получить лимит авторизованного пользователя.
  skip: (req) =>
    Boolean(req.user) ||
    req.originalUrl.startsWith('/api/health') ||
    req.originalUrl.startsWith('/api/auth'),
  keyGenerator: (req) => `anon:${req.ip}`,
  handler: limitHandler('лимит для неавторизованных'),
});

// Авторизованные пользователи: лимит по пользователю, а не по IP.
export const authUserLimiter = rateLimit({
  ...baseOptions,
  limit: config.rate.authMax,
  skip: (req) => !req.user,
  keyGenerator: (req) => `user:${req.user?._id || req.ip}`,
  handler: limitHandler('лимит для пользователя'),
});

// Защита формы входа/регистрации от перебора.
export const authLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: config.rate.loginMax,
  keyGenerator: (req) => `auth:${req.ip}`,
  handler: limitHandler('лимит попыток входа'),
});

// AI-запросы дорогие — отдельный лимит на пользователя.
export const aiLimiter = rateLimit({
  ...baseOptions,
  windowMs: 10 * 60 * 1000,
  limit: config.rate.aiMax,
  keyGenerator: (req) => `ai:${req.user?._id || req.ip}`,
  handler: limitHandler('лимит AI-запросов'),
});

// Ограничение на изменяющие запросы (POST/PUT/PATCH/DELETE).
export const writeLimiter = rateLimit({
  ...baseOptions,
  limit: config.rate.writeMax,
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
  keyGenerator: (req) => `write:${req.user?._id || req.ip}`,
  handler: limitHandler('лимит изменяющих запросов'),
});
