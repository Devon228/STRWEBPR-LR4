import { Router } from 'express';
import { body } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { handleValidation } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  buildConsultPrompt,
  buildInteractionPrompt,
  buildPrescriptionPrompt,
} from '../services/prompts.js';
import {
  generateText,
  googleHealthcareAnalyze,
  isGoogleHealthcareConfigured,
  parseJsonFromAi,
} from '../services/aiService.js';
import {
  fallbackConsult,
  fallbackInteraction,
  fallbackPrescription,
} from '../services/fallbackAI.js';

const router = Router();

// Все AI-эндпоинты доступны только авторизованным пользователям и имеют отдельный лимит.
router.use(requireAuth, aiLimiter);

const SEVERITIES = ['low', 'medium', 'high'];

function normalizeSeverity(value) {
  const raw = String(value || '').toLowerCase();
  if (SEVERITIES.includes(raw)) return raw;
  if (/high|critical|danger|высок/.test(raw)) return 'high';
  if (/medium|moderate|средн/.test(raw)) return 'medium';
  return 'low';
}

function normalizeInteraction(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!parsed.summary && !parsed.recommendation && !parsed.severity) return null;
  return {
    severity: normalizeSeverity(parsed.severity),
    summary: String(parsed.summary || 'Комментарий модели отсутствует'),
    mechanism: String(parsed.mechanism || ''),
    recommendation: String(parsed.recommendation || 'Проконсультируйтесь с врачом или фармацевтом.'),
  };
}

function normalizePrescription(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  const medsRaw = Array.isArray(parsed.medications) ? parsed.medications : [];
  const medications = medsRaw.map((item) => {
    if (typeof item === 'string') {
      return { name: item, dosage: '', instructions: '' };
    }
    return {
      name: String(item?.name || 'Препарат'),
      dosage: String(item?.dosage || item?.dose || ''),
      instructions: String(item?.instructions || item?.usage || ''),
    };
  });
  if (!parsed.summary && medications.length === 0) return null;
  return {
    summary: String(parsed.summary || 'Анализ рецепта выполнен'),
    medications,
    warnings: Array.isArray(parsed.warnings) ? parsed.warnings.map(String) : [],
    requiresPrescription: Boolean(parsed.requiresPrescription),
    confidence: Number.isFinite(Number(parsed.confidence))
      ? Math.min(1, Math.max(0, Number(parsed.confidence)))
      : 0.7,
  };
}

router.post(
  '/consult',
  body('question')
    .trim()
    .isLength({ min: 3, max: 1000 })
    .withMessage('Вопрос должен быть от 3 до 1000 символов'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const question = req.body.question.trim();
    let built = null;
    try {
      built = buildConsultPrompt(question);
      const ai = await generateText({ system: built.system, prompt: built.userPrompt });
      return res.json({
        answer: ai.text,
        provider: ai.provider,
        model: ai.model,
        cached: ai.cached,
        degraded: false,
        prompt: built.prompt,
      });
    } catch (error) {
      console.warn('[ai consult fallback]', error.message);
      return res.json({
        answer: fallbackConsult(question),
        provider: 'local-fallback',
        model: 'локальные правила',
        cached: false,
        degraded: true,
        prompt: built?.prompt || '',
        warning: 'Внешние AI API недоступны, ответ сформирован локальными правилами.',
      });
    }
  }),
);

router.post(
  '/prescription',
  body('prescriptionText')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Текст рецепта должен быть от 10 до 2000 символов'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const prescriptionText = req.body.prescriptionText.trim();
    const built = buildPrescriptionPrompt(prescriptionText);

    let healthcareEntities = null;
    let healthcareError = null;
    if (isGoogleHealthcareConfigured()) {
      try {
        const result = await googleHealthcareAnalyze(prescriptionText);
        healthcareEntities = result?.entities || null;
      } catch (error) {
        healthcareError = error.message;
        console.warn('[google healthcare]', error.message);
      }
    }

    try {
      const ai = await generateText({ system: built.system, prompt: built.userPrompt, json: true });
      const parsed = parseJsonFromAi(ai.text);
      const normalized = normalizePrescription(parsed);
      if (!normalized) {
        fallbackPrescription(prescriptionText);
        throw new Error('AI вернул ответ не в формате JSON');
      }
      return res.json({
        analysis: normalized,
        provider: ai.provider,
        model: ai.model,
        cached: ai.cached,
        degraded: false,
        prompt: built.prompt,
        healthcareEntities,
        healthcareError,
      });
    } catch (error) {
      console.warn('[ai prescription fallback]', error.message);
      const analysis = fallbackPrescription(prescriptionText);
      if (healthcareEntities?.length) {
        analysis.warnings.push(`Google Healthcare API нашёл сущности: ${healthcareEntities.join(', ')}`);
      }
      return res.json({
        analysis,
        provider: 'local-fallback',
        model: 'локальные правила',
        cached: false,
        degraded: true,
        prompt: built.prompt,
        healthcareEntities,
        healthcareError,
        warning: 'Внешние AI API недоступны или вернули некорректный JSON — использован локальный анализатор.',
      });
    }
  }),
);

router.post(
  '/interaction',
  body('drugA').trim().isLength({ min: 2, max: 120 }).withMessage('Укажите первый препарат (от 2 до 120 символов)'),
  body('drugB').trim().isLength({ min: 2, max: 120 }).withMessage('Укажите второй препарат (от 2 до 120 символов)'),
  handleValidation,
  asyncHandler(async (req, res) => {
    const { drugA, drugB } = req.body;
    const built = buildInteractionPrompt(drugA.trim(), drugB.trim());
    try {
      const ai = await generateText({ system: built.system, prompt: built.userPrompt, json: true });
      const parsed = parseJsonFromAi(ai.text);
      const normalized = normalizeInteraction(parsed);
      if (!normalized) throw new Error('AI вернул ответ не в формате JSON');
      return res.json({
        interaction: normalized,
        drugs: { a: drugA.trim(), b: drugB.trim() },
        provider: ai.provider,
        model: ai.model,
        cached: ai.cached,
        degraded: false,
        prompt: built.prompt,
      });
    } catch (error) {
      console.warn('[ai interaction fallback]', error.message);
      return res.json({
        interaction: fallbackInteraction(drugA.trim(), drugB.trim()),
        drugs: { a: drugA.trim(), b: drugB.trim() },
        provider: 'local-fallback',
        model: 'локальные правила',
        cached: false,
        degraded: true,
        prompt: built.prompt,
        warning: 'Внешние AI API недоступны — использован локальный справочник взаимодействий.',
      });
    }
  }),
);

export default router;
