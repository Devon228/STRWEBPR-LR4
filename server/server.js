import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { config } from './config.js';
import { connectDb } from './db.js';
import { optionalAuth } from './middleware/auth.js';
import { authUserLimiter, unauthLimiter } from './middleware/rateLimiters.js';
import { errorHandler } from './middleware/errorHandler.js';
import { listAiProviders } from './services/aiService.js';
import authRoutes from './routes/auth.js';
import medicationRoutes from './routes/medications.js';
import newsRoutes from './routes/news.js';
import metaRoutes from './routes/meta.js';
import aiRoutes from './routes/ai.js';
import orderRoutes from './routes/orders.js';
import Medication from './models/Medication.js';
import { seedDatabase } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const app = express();

app.disable('x-powered-by');
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const allowed = new Set([config.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173']);
      return callback(null, allowed.has(origin) || config.nodeEnv !== 'production');
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    aiProviders: listAiProviders(),
  });
});

// Сначала определяем пользователя (по cookie/JWT), затем применяем лимиты.
app.use('/api', optionalAuth, unauthLimiter, authUserLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/medications', medicationRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/orders', orderRoutes);

// В production сервер раздаёт собранный React (client/dist).
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API-маршрут не найден' });
});

app.use(errorHandler);

export async function startServer({ port = config.port } = {}) {
  await connectDb(config.mongodbUri);
  if (config.autoSeed) {
    const count = await Medication.countDocuments();
    if (count === 0) {
      console.log('[seed] База пустая — наполняем демо-данными...');
      await seedDatabase({ reset: false });
    }
  }
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`[server] API запущено: http://localhost:${port}`);
      console.log(`[server] AI-провайдеры: ${listAiProviders().join(', ')}, local-fallback`);
      resolve(server);
    });
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  startServer().catch((error) => {
    console.error('[server] Не удалось запустить сервер:', error.message);
    if (/ECONNREFUSED|Server selection timed out/i.test(error.message)) {
      console.error('Проверьте, что MongoDB запущена, или выполните `npm run dev:memory` из корня проекта.');
    }
    process.exit(1);
  });
}
