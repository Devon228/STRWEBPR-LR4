import { useState } from 'react';
import { Link } from 'react-router-dom';
import { aiApi } from '../api/pharmacyApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Badge from './Badge.jsx';

const SAMPLE_PRESCRIPTION =
  'Рецепт № 12345 от 16.12.2026. Врач: Иванова И.И. Пациент: Сидоренко П.А. Назначено: Амоксициллин 500 мг по 1 капсуле 3 раза в день 7 дней.';

// Вариант 14: PrescriptionReader — функциональный компонент с useState (декларативная функция).
export function PrescriptionReader() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [prescriptionText, setPrescriptionText] = useState(SAMPLE_PRESCRIPTION);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTextChange = (event) => {
    setPrescriptionText(event.target.value);
    if (error) setError('');
  };

  const onPrescriptionScan = async (event) => {
    event.preventDefault();
    setError('');
    if (!user) {
      setError('Войдите в аккаунт, чтобы анализировать рецепт через AI API.');
      return;
    }
    if (prescriptionText.trim().length < 10) {
      setError('Текст рецепта должен быть не короче 10 символов.');
      return;
    }
    setLoading(true);
    try {
      const data = await aiApi.prescription(prescriptionText.trim());
      setResult(data);
      showToast(
        data.degraded ? 'AI API недоступен — использован локальный анализ' : `Рецепт проанализирован (${data.provider})`,
        data.degraded ? 'warning' : 'success',
      );
    } catch (apiError) {
      setError(apiError.message || 'Не удалось проанализировать рецепт');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ai-card ai-card--prescription" aria-labelledby="prescription-reader-title">
      <header className="ai-card__header">
        <div>
          <h2 id="prescription-reader-title">Распознавание рецепта</h2>
          <p className="muted">
            PrescriptionReader: введите текст рецепта или вставьте назначение врача — AI API выделит препараты,
            дозировки и предупреждения.
          </p>
        </div>
        <Badge color="teal">AI API</Badge>
      </header>

      <form className="ai-form" onSubmit={onPrescriptionScan} noValidate>
        <label className="form-field">
          <span>Текст рецепта</span>
          <textarea
            name="prescriptionText"
            rows={4}
            value={prescriptionText}
            onChange={handleTextChange}
            placeholder="Например: Рецепт № 123. Врач: ... Назначено: Амоксициллин 500 мг..."
            maxLength={2000}
          />
        </label>
        {error && <div className="form-alert form-alert--error">{error}</div>}
        {!user && (
          <div className="form-alert form-alert--warning">
            Для вызова AI API требуется авторизация. <Link to="/login">Войти</Link>
          </div>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={loading || !user}>
            {loading ? 'Анализ...' : 'Сканировать рецепт'}
          </button>
        </div>
      </form>

      {result && (
        <div className="ai-result" data-degraded={result.degraded ? 'true' : 'false'}>
          <div className="ai-result__meta">
            <Badge color={result.degraded ? 'amber' : 'green'}>
              {result.degraded ? 'локальный резерв' : `провайдер: ${result.provider}`}
            </Badge>
            {result.cached && <Badge color="blue">из кэша</Badge>}
            <span>Уверенность: {Math.round((result.analysis.confidence || 0) * 100)}%</span>
          </div>
          <p className="ai-result__summary">{result.analysis.summary}</p>
          {result.healthcareEntities?.length > 0 && (
            <p className="muted">Google Healthcare API сущности: {result.healthcareEntities.join(', ')}</p>
          )}
          {result.analysis.medications?.length > 0 && (
            <ul className="ai-result__list">
              {result.analysis.medications.map((med, index) => (
                <li key={`${med.name}-${index}`}>
                  <strong>{med.name}</strong>
                  {med.dosage ? ` — ${med.dosage}` : ''}
                  {med.instructions ? `. ${med.instructions}` : ''}
                </li>
              ))}
            </ul>
          )}
          {result.analysis.warnings?.length > 0 && (
            <ul className="ai-result__warnings">
              {result.analysis.warnings.map((warning, index) => (
                <li key={index}>{warning}</li>
              ))}
            </ul>
          )}
          {result.prompt && (
            <details className="prompt-details">
              <summary>Промпт, отправленный в AI</summary>
              <pre>{result.prompt}</pre>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

export default PrescriptionReader;
