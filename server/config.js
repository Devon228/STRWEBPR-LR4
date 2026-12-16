import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  port: num(process.env.PORT, 5050),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  serverUrl: process.env.SERVER_URL || `http://localhost:${num(process.env.PORT, 5050)}`,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pharmacy_lr4',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_me_please_use_env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  autoSeed: (process.env.AUTO_SEED || 'true').toLowerCase() !== 'false',
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5050/api/auth/google/callback',
  },
  github: {
    clientId: process.env.GITHUB_CLIENT_ID || '',
    clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
    callbackUrl: process.env.GITHUB_CALLBACK_URL || 'http://localhost:5050/api/auth/github/callback',
  },
  ai: {
    hfToken: process.env.HF_TOKEN || '',
    hfModel: process.env.HF_MODEL || 'openai/gpt-oss-120b',
    azureEndpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
    azureKey: process.env.AZURE_OPENAI_KEY || '',
    azureDeployment: process.env.AZURE_OPENAI_DEPLOYMENT || '',
    azureApiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-10-21',
    googleHealthcareProject: process.env.GOOGLE_HEALTHCARE_PROJECT || '',
    googleHealthcareLocation: process.env.GOOGLE_HEALTHCARE_LOCATION || 'us',
    googleAccessToken: process.env.GOOGLE_ACCESS_TOKEN || '',
    pollinationsKey: process.env.POLLINATIONS_API_KEY || '',
    // Порядок опроса провайдеров. По умолчанию Kilo Gateway (стабильнее и быстрее),
    // затем OVHcloud (бесплатный лимит на модель), затем Pollinations и локальный резерв.
    providerOrder: (process.env.AI_PROVIDER_ORDER || 'azure-openai,huggingface,kilo-gateway,ovhcloud,pollinations')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  },
  rate: {
    publicMax: num(process.env.RATE_PUBLIC_MAX, 150),
    authMax: num(process.env.RATE_AUTH_MAX, 500),
    loginMax: num(process.env.RATE_LOGIN_MAX, 15),
    aiMax: num(process.env.RATE_AI_MAX, 30),
    writeMax: num(process.env.RATE_WRITE_MAX, 60),
    windowMinutes: num(process.env.RATE_WINDOW_MINUTES, 15),
  },
};

