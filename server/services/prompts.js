// Здесь формируются все промпты для AI API.
// Промпт = системная инструкция (роль) + пользовательский текст (запрос).

export const PHARMACIST_SYSTEM_PROMPT =
  'Ты — ИИ-консультант аптеки «Здоровье+». Отвечай кратко, по-русски, понятным языком. ' +
  'Ты не ставишь диагноз и не заменяешь врача: при опасных симптомах рекомендуй обратиться к врачу. ' +
  'Не придумывай препараты, дозировки и цены, если о них не спрашивают.';

export const PRESCRIPTION_SYSTEM_PROMPT =
  'Ты — фармацевтический ассистент, который разбирает текст медицинского рецепта. ' +
  'Верни ответ СТРОГО в виде валидного JSON без markdown-разметки и без пояснений вокруг JSON. ' +
  'Схема ответа: {"summary": string, "medications": [{"name": string, "dosage": string, "instructions": string}], ' +
  '"warnings": [string], "requiresPrescription": boolean, "confidence": number}. ' +
  'confidence — число от 0 до 1. Если данных недостаточно, укажи это в warnings.';

export const INTERACTION_SYSTEM_PROMPT =
  'Ты — клинический фармацевт, проверяющий лекарственные взаимодействия. ' +
  'Верни ответ СТРОГО в виде валидного JSON без markdown-разметки: ' +
  '{"severity": "low" | "medium" | "high", "summary": string, "mechanism": string, "recommendation": string}. ' +
  'severity: low — совместимы, medium — требуется осторожность, high — опасно/противопоказано. ' +
  'Если взаимодействие неизвестно, поставь severity "low" и честно напиши об этом в summary.';

export function buildConsultPrompt(question) {
  const userPrompt = [
    'Ответь на вопрос покупателя аптеки. Если вопрос не о лекарствах и здоровье — вежливо верни разговор к теме аптеки.',
    `Вопрос: ${question}`,
  ].join('\n');
  return {
    system: PHARMACIST_SYSTEM_PROMPT,
    systemPrompt: PHARMACIST_SYSTEM_PROMPT,
    userPrompt,
    prompt: `${PHARMACIST_SYSTEM_PROMPT}\n\n${userPrompt}`,
  };
}

export function buildPrescriptionPrompt(prescriptionText) {
  const userPrompt = [
    'Разбери текст рецепта и выдели препараты, дозировки, способ применения и предупреждения.',
    'Текст рецепта:',
    '"""',
    prescriptionText,
    '"""',
  ].join('\n');
  return {
    system: PRESCRIPTION_SYSTEM_PROMPT,
    systemPrompt: PRESCRIPTION_SYSTEM_PROMPT,
    userPrompt,
    prompt: `${PRESCRIPTION_SYSTEM_PROMPT}\n\n${userPrompt}`,
  };
}

export function buildInteractionPrompt(drugA, drugB) {
  const userPrompt = [
    `Проверь взаимодействие двух препаратов: «${drugA}» и «${drugB}».`,
    'Дай краткое резюме, механизм и практическую рекомендацию.',
  ].join('\n');
  return {
    system: INTERACTION_SYSTEM_PROMPT,
    systemPrompt: INTERACTION_SYSTEM_PROMPT,
    userPrompt,
    prompt: `${INTERACTION_SYSTEM_PROMPT}\n\n${userPrompt}`,
  };
}
