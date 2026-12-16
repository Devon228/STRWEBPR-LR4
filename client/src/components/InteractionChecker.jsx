import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { aiApi } from '../api/pharmacyApi.js';
import { SEVERITY_LABELS } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Badge from './Badge.jsx';

const SEVERITY_COLORS = { low: 'green', medium: 'amber', high: 'red' };

// Вариант 14: InteractionChecker — функциональный компонент со стрелочной функцией.
export const InteractionChecker = ({ medications = [] }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [drugA, setDrugA] = useState('');
  const [drugB, setDrugB] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!medications.length) return;
    setDrugA((prev) => {
      if (prev) return prev;
      return medications.find((item) => /ибупрофен/i.test(item.name))?.name || medications[0].name;
    });
    setDrugB((prev) => {
      if (prev) return prev;
      return medications.find((item) => /эналаприл/i.test(item.name))?.name || medications[1]?.name || medications[0].name;
    });
  }, [medications]);

  const onInteractionCheck = async (event) => {
    event.preventDefault();
    setError('');
    if (!user) {
      setError('Войдите в аккаунт, чтобы проверять взаимодействия через AI API.');
      return;
    }
    if (!drugA || !drugB) {
      setError('Выберите оба препарата.');
      return;
    }
    setLoading(true);
    try {
      const data = await aiApi.interaction(drugA, drugB);
      setResult(data);
      showToast(
        data.degraded ? 'AI API недоступен — использован локальный справочник' : `Проверка выполнена (${data.provider})`,
        data.degraded ? 'warning' : 'success',
      );
    } catch (apiError) {
      setError(apiError.message || 'Не удалось проверить взаимодействие');
    } finally {
      setLoading(false);
    }
  };

  const handleSwap = () => {
    setDrugA(drugB);
    setDrugB(drugA);
  };

  const interaction = result?.interaction;

  return (
    <section className="ai-card ai-card--interaction" aria-labelledby="interaction-checker-title">
      <header className="ai-card__header">
        <div>
          <h2 id="interaction-checker-title">Проверка взаимодействий</h2>
          <p className="muted">
            InteractionChecker: выберите два препарата — AI API оценит совместимость и даст рекомендацию.
          </p>
        </div>
        <Badge color="purple">AI API</Badge>
      </header>

      <form className="ai-form" onSubmit={onInteractionCheck} noValidate>
        <div className="interaction-controls">
          <label className="form-field">
            <span>Препарат A</span>
            <select value={drugA} onChange={(event) => setDrugA(event.target.value)}>
              <option value="">Выберите препарат</option>
              {medications.map((item) => (
                <option key={item._id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-ghost btn-swap" onClick={handleSwap} title="Поменять препараты местами">
            ⇄
          </button>
          <label className="form-field">
            <span>Препарат B</span>
            <select value={drugB} onChange={(event) => setDrugB(event.target.value)}>
              <option value="">Выберите препарат</option>
              {medications.map((item) => (
                <option key={item._id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <div className="form-alert form-alert--error">{error}</div>}
        {!user && (
          <div className="form-alert form-alert--warning">
            Для вызова AI API требуется авторизация. <Link to="/login">Войти</Link>
          </div>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={loading || !user}>
            {loading ? 'Проверка...' : 'Проверить взаимодействие'}
          </button>
        </div>
      </form>

      {interaction && (
        <div className={`ai-result interaction-result interaction-result--${interaction.severity}`}>
          <div className="ai-result__meta">
            <Badge color={SEVERITY_COLORS[interaction.severity] || 'blue'}>
              {SEVERITY_LABELS[interaction.severity] || interaction.severity}
            </Badge>
            <Badge color={result.degraded ? 'amber' : 'green'}>
              {result.degraded ? 'локальный справочник' : `провайдер: ${result.provider}`}
            </Badge>
            {result.cached && <Badge color="blue">из кэша</Badge>}
          </div>
          <p><strong>Резюме:</strong> {interaction.summary}</p>
          {interaction.mechanism && <p><strong>Механизм:</strong> {interaction.mechanism}</p>}
          <p><strong>Рекомендация:</strong> {interaction.recommendation}</p>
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
};

export default InteractionChecker;
