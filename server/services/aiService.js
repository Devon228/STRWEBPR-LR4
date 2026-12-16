import crypto from 'node:crypto';
import { config } from '../config.js';

// Простой кэш ответов AI в памяти процесса: одинаковый промпт не тратит лимит повторно.
const cache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 200;

// Пауза после ошибки провайдера (401/402/429/таймаут), чтобы не ждать его снова каждый запрос.
const PROVIDER_COOLDOWN_MS = {
  'azure-openai': 5 * 60 * 1000,
  huggingface: 3 * 60 * 1000,
  'kilo-gateway': 90 * 1000,
  ovhcloud: 2 * 60 * 1000,
  pollinations: 2 * 60 * 1000,
};
const providerCooldownUntil = new Map();

function cacheKey(system, prompt, json) {
  return crypto.createHash('sha256').update(`${system}\n--\n${prompt}\n--\n${json ? 'json' : 'text'}`).digest('hex');
}

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry;
}

function setCached(key, value) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, { ...value, at: Date.now() });
}

function extractTextFromOpenAIResponse(data, provider) {
  const message = data?.choices?.[0]?.message;
  let text = message?.content;
  if (Array.isArray(text)) {
    text = text.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
  }
  if ((!text || !String(text).trim()) && message?.reasoning) {
    text = message.reasoning;
  }
  if (!text || !String(text).trim()) {
    throw new Error(`${provider}: пустой ответ модели`);
  }
  return String(text).trim();
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function chatCompletions({ url, headers = {}, body, provider, timeoutMs = 30000 }) {
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  }, timeoutMs);
  const raw = await res.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = data?.error?.message || data?.message || raw.slice(0, 200) || res.statusText;
    const error = new Error(`${provider}: HTTP ${res.status} — ${message}`);
    error.status = res.status;
    throw error;
  }
  return extractTextFromOpenAIResponse(data, provider);
}

// --- Провайдеры AI API ---

async function callAzure({ system, prompt, json }) {
  const endpoint = config.ai.azureEndpoint.replace(/\/$/, '');
  const url = `${endpoint}/openai/deployments/${config.ai.azureDeployment}/chat/completions?api-version=${config.ai.azureApiVersion}`;
  const text = await chatCompletions({
    url,
    headers: { 'api-key': config.ai.azureKey },
    provider: 'azure-openai',
    body: {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1400,
      temperature: 0.2,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    },
  });
  return { text, model: config.ai.azureDeployment };
}

async function callHuggingFace({ system, prompt }) {
  // response_format не передаём: не все модели/провайдеры HF его поддерживают.
  // JSON из ответа всё равно извлекается парсером parseJsonFromAi (в т.ч. из ```json ... ```).
  const text = await chatCompletions({
    url: 'https://router.huggingface.co/v1/chat/completions',
    headers: { Authorization: `Bearer ${config.ai.hfToken}` },
    provider: 'huggingface',
    body: {
      model: config.ai.hfModel,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1400,
      temperature: 0.2,
    },
  });
  return { text, model: config.ai.hfModel };
}

async function callOvh({ system, prompt }) {
  // У OVHcloud AI Endpoints бесплатный анонимный лимит считается по каждой модели отдельно,
  // поэтому перебираем модели по очереди — это даёт несколько запросов в минуту.
  const models = [
    'Mistral-Small-3.2-24B-Instruct-2506',
    'gemma-4-26b-a4b',
    'nemotron3-nano-30b',
    'Qwen3.6-27B',
  ];
  let lastError;
  for (const model of models) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const text = await chatCompletions({
        url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
        provider: `ovhcloud:${model}`,
        timeoutMs: 20000,
        body: {
          model,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
          max_tokens: 1800,
          temperature: 0.2,
        },
      });
      return { text, model };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('ovhcloud: все модели недоступны');
}

async function callKilo({ system, prompt, json }) {
  const models = [
    'kilo-auto/free',
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'meta/muse-ember-1.1:free',
  ];
  let lastError;
  for (const model of models) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const text = await chatCompletions({
        url: 'https://ai-gateway.kilo.ai/api/v1/chat/completions',
        provider: `kilo-gateway:${model}`,
        timeoutMs: 25000,
        body: {
          model,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
          max_tokens: 1600,
          temperature: 0.2,
          ...(json ? { response_format: { type: 'json_object' } } : {}),
        },
      });
      return { text, model };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('kilo-gateway: все модели недоступны');
}

async function callPollinations({ prompt }) {
  const headers = { 'User-Agent': 'pharmacy-lr4-app' };
  if (config.ai.pollinationsKey) {
    const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai&key=${encodeURIComponent(config.ai.pollinationsKey)}`;
    const res = await fetchWithTimeout(url, { headers }, 20000);
    const text = await res.text();
    if (!res.ok) {
      const error = new Error(`pollinations: HTTP ${res.status} — ${text.slice(0, 160)}`);
      error.status = res.status;
      throw error;
    }
    if (!text.trim()) throw new Error('pollinations: пустой ответ');
    return { text: text.trim(), model: 'openai-fast' };
  }
  const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}`;
  const res = await fetchWithTimeout(url, { headers }, 20000);
  const text = await res.text();
  if (!res.ok) {
    const error = new Error(`pollinations: HTTP ${res.status} — ${text.slice(0, 160)}`);
    error.status = res.status;
    throw error;
  }
  if (!text.trim()) throw new Error('pollinations: пустой ответ');
  return { text: text.trim(), model: 'openai-fast' };
}

export function listAiProviders() {
  const available = new Set(['kilo-gateway', 'ovhcloud', 'pollinations']);
  if (config.ai.azureEndpoint && config.ai.azureKey && config.ai.azureDeployment) available.add('azure-openai');
  if (config.ai.hfToken) available.add('huggingface');
  const ordered = config.ai.providerOrder.filter((name) => available.has(name));
  // Провайдеры, которых нет в явном порядке (например, добавили ключи позже), дописываем в конец.
  available.forEach((name) => {
    if (!ordered.includes(name)) ordered.push(name);
  });
  return ordered;
}

export function isGoogleHealthcareConfigured() {
  return Boolean(
    config.ai.googleHealthcareProject && config.ai.googleAccessToken,
  );
}

export async function generateText({ system, prompt, json = false }) {
  const key = cacheKey(system, prompt, json);
  const cached = getCached(key);
  if (cached) return { ...cached, cached: true };

  const available = new Map();
  if (config.ai.azureEndpoint && config.ai.azureKey && config.ai.azureDeployment) {
    available.set('azure-openai', { name: 'azure-openai', run: () => callAzure({ system, prompt, json }) });
  }
  if (config.ai.hfToken) {
    available.set('huggingface', { name: 'huggingface', run: () => callHuggingFace({ system, prompt }) });
  }
  available.set('kilo-gateway', { name: 'kilo-gateway', run: () => callKilo({ system, prompt, json }) });
  available.set('ovhcloud', { name: 'ovhcloud', run: () => callOvh({ system, prompt }) });
  available.set('pollinations', { name: 'pollinations', run: () => callPollinations({ system, prompt }) });

  const orderedNames = config.ai.providerOrder.filter((name) => available.has(name));
  available.forEach((_provider, name) => {
    if (!orderedNames.includes(name)) orderedNames.push(name);
  });
  const providers = orderedNames.map((name) => available.get(name));

  const errors = [];
  let attemptedAny = false;
  for (const provider of providers) {
    const cooldownUntil = providerCooldownUntil.get(provider.name) || 0;
    if (Date.now() < cooldownUntil) {
      const secondsLeft = Math.ceil((cooldownUntil - Date.now()) / 1000);
      errors.push(`${provider.name}: пауза после ошибки (${secondsLeft} с)`);
      continue;
    }
    attemptedAny = true;
    try {
      // eslint-disable-next-line no-await-in-loop
      const output = await provider.run();
      const text = typeof output === 'string' ? output : output.text;
      const model = typeof output === 'string' ? provider.name : output.model || provider.name;
      const result = { text, provider: provider.name, model, cached: false };
      providerCooldownUntil.delete(provider.name);
      setCached(key, { text, provider: provider.name, model });
      return result;
    } catch (error) {
      const cooldownMs = PROVIDER_COOLDOWN_MS[provider.name] ?? 60 * 1000;
      providerCooldownUntil.set(provider.name, Date.now() + cooldownMs);
      errors.push(`${provider.name}: ${error.message}`);
      console.warn(`[ai] ${provider.name} failed: ${error.message} (пауза ${Math.round(cooldownMs / 1000)} с)`);
    }
  }
  if (!attemptedAny) {
    console.warn(`[ai] все провайдеры временно на паузе: ${errors.join('; ')}`);
  }
  const error = new Error('Все AI-провайдеры недоступны');
  error.details = errors;
  throw error;
}

// Опциональная интеграция Google Cloud Healthcare API (вариант 14).
// Требует GOOGLE_HEALTHCARE_PROJECT, GOOGLE_HEALTHCARE_LOCATION и GOOGLE_ACCESS_TOKEN.
export async function googleHealthcareAnalyze(text) {
  if (!isGoogleHealthcareConfigured()) return null;
  const { googleHealthcareProject: project, googleHealthcareLocation: location, googleAccessToken: token } = config.ai;
  const url = `https://healthcare.googleapis.com/v1/projects/${project}/locations/${location}/services/nlp:analyzeEntities`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Goog-User-Project': project,
        'Content-Type': 'application/json',
      },
      // Формат тела по документации Healthcare Natural Language API (analyzeEntities):
      // текст передаётся в documentContent; API понимает только английский текст.
      body: JSON.stringify({ documentContent: text }),
    },
    15000,
  );
  const raw = await res.text();
  if (!res.ok) throw new Error(`google-healthcare: HTTP ${res.status} — ${raw.slice(0, 200)}`);
  const data = JSON.parse(raw);
  const entities = (data.entityMentions || []).map((item) => item.text?.content).filter(Boolean);
  return { entities: [...new Set(entities)] };
}

export function parseJsonFromAi(text) {
  if (!text) return null;
  let cleaned = String(text).trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}
