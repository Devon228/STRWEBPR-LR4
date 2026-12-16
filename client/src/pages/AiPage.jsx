import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { medicationsApi, metaApi } from '../api/pharmacyApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import AiConsultant from '../components/AiConsultant.jsx';
import InteractionChecker from '../components/InteractionChecker.jsx';
import PrescriptionReader from '../components/PrescriptionReader.jsx';
import Badge from '../components/Badge.jsx';

// Декларативная функция: страница ИИ-помощника (вариант 14).
export function AiPage() {
  const { user } = useAuth();
  const [medications, setMedications] = useState([]);
  const [providers, setProviders] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [medsData, providerData] = await Promise.all([
          medicationsApi.list({ limit: 100, sort: 'name', order: 'asc' }),
          metaApi.aiProviders().catch(() => null),
        ]);
        if (cancelled) return;
        setMedications(medsData.items || []);
        setProviders(providerData);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page ai-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Индивидуальное задание · вариант 14</span>
          <h1>ИИ-помощник аптеки</h1>
          <p className="muted">
            PrescriptionReader (функциональный компонент с useState), InteractionChecker (стрелочная функция)
            и AiConsultant (чат с useReducer). Запросы идут на Express, который формирует промпт и обращается
            к бесплатным AI API (OVHcloud, Kilo Gateway, Pollinations; опционально Hugging Face, Azure, Google Healthcare).
          </p>
        </div>
        <Badge color="teal">AI API</Badge>
      </header>

      {!user && (
        <div className="form-alert form-alert--warning">
          ИИ-функции вызывают защищённые маршруты <code>/api/ai/*</code>. Гость получает HTTP 401 —
          <Link to="/login"> войдите в аккаунт</Link>, чтобы протестировать AI API.
        </div>
      )}

      {providers && (
        <div className="provider-strip">
          <span>Провайдеры по цепочке:</span>
          {providers.providers?.map((provider) => (
            <Badge key={provider} color="blue">{provider}</Badge>
          ))}
          <Badge color="amber">{providers.fallback}</Badge>
          {providers.googleHealthcare && <Badge color="purple">google-healthcare</Badge>}
        </div>
      )}

      {loading ? (
        <p className="loading">Загрузка препаратов для проверки взаимодействий...</p>
      ) : (
        <>
          <div className="ai-grid">
            <PrescriptionReader />
            <InteractionChecker medications={medications} />
          </div>
          <AiConsultant />
        </>
      )}
    </div>
  );
}

export default AiPage;
