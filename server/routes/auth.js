import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { body } from 'express-validator';
import User from '../models/User.js';
import { config } from '../config.js';
import {
  clearAuthCookie,
  requireAuth,
  requireRole,
  setAuthCookie,
  signToken,
} from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { handleValidation, HttpError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const usernameChain = body('username')
  .trim()
  .isLength({ min: 3, max: 30 })
  .withMessage('Имя пользователя должно быть от 3 до 30 символов')
  .matches(/^[a-zA-Z0-9_]+$/)
  .withMessage('Имя пользователя: только латинские буквы, цифры и _');

const emailChain = body('email')
  .trim()
  .isEmail()
  .withMessage('Введите корректный email')
  .isLength({ max: 120 })
  .withMessage('Email слишком длинный')
  .normalizeEmail({ gmail_remove_dots: false });

const passwordChain = body('password')
  .isLength({ min: 8, max: 72 })
  .withMessage('Пароль должен быть от 8 до 72 символов')
  .matches(/^(?=.*[A-Za-z])(?=.*\d)/)
  .withMessage('Пароль должен содержать хотя бы одну букву и одну цифру');

function authResponse(user, res) {
  const token = signToken(user);
  setAuthCookie(res, token);
  return { user: user.toPublicJSON(), token };
}

router.post(
  '/register',
  authLimiter,
  usernameChain,
  emailChain,
  passwordChain,
  body('fullName')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 100 })
    .withMessage('ФИО должно быть не длиннее 100 символов'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const { username, email, password, fullName = '' } = req.body;
    const existing = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    }).lean();
    if (existing) {
      const field = existing.email === email.toLowerCase() ? 'email' : 'username';
      return res.status(409).json({
        message: field === 'email' ? 'Пользователь с таким email уже существует' : 'Имя пользователя занято',
        errors: [{ field, message: field === 'email' ? 'Email уже зарегистрирован' : 'Имя пользователя занято' }],
      });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      username,
      email: email.toLowerCase(),
      fullName: fullName.trim(),
      passwordHash,
      role: 'user',
      provider: 'local',
    });
    return res.status(201).json(authResponse(user, res));
  }),
);

router.post(
  '/login',
  authLimiter,
  body('login').trim().notEmpty().withMessage('Введите email или имя пользователя'),
  body('password').notEmpty().withMessage('Введите пароль'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const { login, password } = req.body;
    const user = await User.findOne({
      $or: [{ email: login.toLowerCase() }, { username: login }],
    }).select('+passwordHash');
    if (!user) throw new HttpError(401, 'Неверный логин или пароль');
    if (!user.passwordHash) {
      throw new HttpError(401, `Аккаунт создан через ${user.provider}. Используйте соответствующий способ входа.`);
    }
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) throw new HttpError(401, 'Неверный логин или пароль');
    return res.json(authResponse(user, res));
  }),
);

router.get('/me', (req, res) => {
  res.json({ user: req.user ? req.user.toPublicJSON() : null });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Вы вышли из аккаунта' });
});

router.get('/providers', (_req, res) => {
  res.json({
    local: true,
    google: Boolean(config.google.clientId && config.google.clientSecret),
    github: Boolean(config.github.clientId && config.github.clientSecret),
  });
});

// ---------- OAuth ----------

function setStateCookie(res, state) {
  res.cookie('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/api/auth',
    maxAge: 10 * 60 * 1000,
  });
}

function readStateCookie(req) {
  return req.cookies?.oauth_state || '';
}

async function uniqueUsername(hint) {
  const base =
    String(hint || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 24) || 'user';
  let candidate = base;
  let counter = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await User.exists({ username: candidate })) {
    candidate = `${base.slice(0, 24)}_${counter}`;
    counter += 1;
  }
  return candidate;
}

async function findOrCreateOAuthUser({ provider, providerId, email, fullName, avatarUrl, usernameHint }) {
  const idField = provider === 'google' ? 'googleId' : 'githubId';
  let user = await User.findOne({ [idField]: providerId });
  if (!user && email) user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    const username = await uniqueUsername(usernameHint || `${provider}_${providerId.slice(0, 8)}`);
    const safeEmail = email || `${provider}_${providerId}@oauth.local`;
    user = await User.create({
      username,
      email: safeEmail.toLowerCase(),
      fullName: fullName || '',
      provider,
      [idField]: providerId,
      avatarUrl: avatarUrl || '',
      role: 'user',
    });
    return user;
  }
  let changed = false;
  if (!user[idField]) {
    user[idField] = providerId;
    changed = true;
  }
  if (!user.avatarUrl && avatarUrl) {
    user.avatarUrl = avatarUrl;
    changed = true;
  }
  if (!user.fullName && fullName) {
    user.fullName = fullName;
    changed = true;
  }
  if (changed) await user.save();
  return user;
}

router.get('/google', (req, res) => {
  if (!config.google.clientId || !config.google.clientSecret) {
    return res.redirect(`${config.clientUrl}/login?oauth=not_configured&provider=google`);
  }
  const state = crypto.randomBytes(24).toString('hex');
  setStateCookie(res, state);
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get(
  '/google/callback',
  asyncHandler(async (req, res) => {
    const fail = (reason) => res.redirect(`${config.clientUrl}/login?oauth=error&provider=google&reason=${encodeURIComponent(reason)}`);
    const { code, state, error } = req.query;
    if (error) return fail(String(error));
    if (!code || !state || state !== readStateCookie(req)) return fail('state_mismatch');
    res.clearCookie('oauth_state', { path: '/api/auth' });
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        redirect_uri: config.google.callbackUrl,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) return fail('token_exchange_failed');
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json();
    if (!profileRes.ok || !profile.sub) return fail('profile_fetch_failed');
    const user = await findOrCreateOAuthUser({
      provider: 'google',
      providerId: String(profile.sub),
      email: profile.email,
      fullName: profile.name,
      avatarUrl: profile.picture,
      usernameHint: profile.email ? profile.email.split('@')[0] : `google_${profile.sub.slice(0, 8)}`,
    });
    const token = signToken(user);
    setAuthCookie(res, token);
    return res.redirect(`${config.clientUrl}/?oauth=success&provider=google`);
  }),
);

router.get('/github', (req, res) => {
  if (!config.github.clientId || !config.github.clientSecret) {
    return res.redirect(`${config.clientUrl}/login?oauth=not_configured&provider=github`);
  }
  const state = crypto.randomBytes(24).toString('hex');
  setStateCookie(res, state);
  const params = new URLSearchParams({
    client_id: config.github.clientId,
    redirect_uri: config.github.callbackUrl,
    scope: 'read:user user:email',
    state,
  });
  return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

router.get(
  '/github/callback',
  asyncHandler(async (req, res) => {
    const fail = (reason) => res.redirect(`${config.clientUrl}/login?oauth=error&provider=github&reason=${encodeURIComponent(reason)}`);
    const { code, state, error } = req.query;
    if (error) return fail(String(error));
    if (!code || !state || state !== readStateCookie(req)) return fail('state_mismatch');
    res.clearCookie('oauth_state', { path: '/api/auth' });
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.github.clientId,
        client_secret: config.github.clientSecret,
        code: String(code),
        redirect_uri: config.github.callbackUrl,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) return fail('token_exchange_failed');
    const headers = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'pharmacy-lr4-app',
    };
    const profileRes = await fetch('https://api.github.com/user', { headers });
    const profile = await profileRes.json();
    if (!profileRes.ok || !profile.id) return fail('profile_fetch_failed');
    let email = profile.email;
    if (!email) {
      const emailsRes = await fetch('https://api.github.com/user/emails', { headers });
      if (emailsRes.ok) {
        const emails = await emailsRes.json();
        const primary = emails.find((item) => item.primary && item.verified) || emails.find((item) => item.verified);
        email = primary?.email || null;
      }
    }
    const user = await findOrCreateOAuthUser({
      provider: 'github',
      providerId: String(profile.id),
      email,
      fullName: profile.name || profile.login,
      avatarUrl: profile.avatar_url,
      usernameHint: profile.login || `github_${profile.id}`,
    });
    const token = signToken(user);
    setAuthCookie(res, token);
    return res.redirect(`${config.clientUrl}/?oauth=success&provider=github`);
  }),
);

// ---------- Администрирование пользователей (роль admin) ----------

router.get(
  '/users',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users: users.map((user) => user.toPublicJSON()) });
  }),
);

router.patch(
  '/users/:id/role',
  requireAuth,
  requireRole('admin'),
  body('role').isIn(['user', 'admin']).withMessage('Роль должна быть user или admin'),
  handleValidation,
  asyncHandler(async (req, res) => {
    if (String(req.user._id) === req.params.id && req.body.role !== 'admin') {
      throw new HttpError(400, 'Нельзя снять роль администратора с самого себя');
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role: req.body.role },
      { new: true, runValidators: true },
    );
    if (!user) throw new HttpError(404, 'Пользователь не найден');
    res.json({ user: user.toPublicJSON() });
  }),
);

router.delete(
  '/users/:id',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if (String(req.user._id) === req.params.id) {
      throw new HttpError(400, 'Нельзя удалить собственный аккаунт');
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) throw new HttpError(404, 'Пользователь не найден');
    res.json({ message: 'Пользователь удалён' });
  }),
);

export default router;
