import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config.js';

export const AUTH_COOKIE = 'pharmacy_token';

export function signToken(user) {
  return jwt.sign({ id: String(user._id), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function setAuthCookie(res, token) {
  const isSecure = config.nodeEnv === 'production' && config.serverUrl.startsWith('https');
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, { path: '/' });
}

export function extractToken(req) {
  if (req.cookies?.[AUTH_COOKIE]) return req.cookies[AUTH_COOKIE];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export const optionalAuth = async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.id);
    if (user) req.user = user;
  } catch {
    req.user = undefined;
  }
  return next();
};

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      message: 'Требуется авторизация. Войдите в аккаунт, чтобы выполнить действие.',
    });
  }
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Требуется авторизация.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Недостаточно прав: действие доступно только администратору.',
      });
    }
    return next();
  };
}
