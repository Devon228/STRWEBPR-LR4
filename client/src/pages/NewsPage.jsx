import { useEffect, useState } from 'react';
import { metaApi, newsApi } from '../api/pharmacyApi.js';
import DualDate from '../components/DualDate.jsx';

// Декларативная функция: новости аптеки и информация о компании (страница из ЛР3).
export function NewsPage() {
  const [news, setNews] = useState([]);
  const [company, setCompany] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [newsData, companyData] = await Promise.all([
          newsApi.list({ limit: 20 }),
          metaApi.company(),
        ]);
        if (cancelled) return;
        setNews(newsData.items || []);
        setCompany(companyData.company || null);
      } catch (loadError) {
        if (!cancelled) setError(loadError.message || 'Не удалось загрузить новости');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleExpanded = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="page news-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Новости и о компании</span>
          <h1>Новости аптеки «Здоровье+»</h1>
          <p className="muted">
            Страница перенесена из Django-проекта ЛР3. Каждая дата показана в вашем часовом поясе и UTC.
          </p>
        </div>
      </header>

      {loading && <p className="loading">Загрузка новостей...</p>}
      {error && <div className="form-alert form-alert--error">{error}</div>}

      <div className="news-grid">
        {news.map((article) => {
          const expanded = expandedId === article._id;
          return (
            <article key={article._id} className="news-card">
              <header>
                <h2>{article.title}</h2>
                <DualDate date={article.publishedAt} label="Опубликовано" />
              </header>
              <p className="news-card__summary">{article.summary}</p>
              {expanded && <div className="news-card__content pre-line">{article.content}</div>}
              <div className="news-card__footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => toggleExpanded(article._id)}
                >
                  {expanded ? 'Свернуть' : 'Читать полностью'}
                </button>
                <DualDate date={article.updatedAt} label="Изменено" />
              </div>
            </article>
          );
        })}
      </div>

      {company && (
        <section className="company-card">
          <header>
            <span className="eyebrow">О компании</span>
            <h2>{company.name}</h2>
            <p>{company.about}</p>
          </header>
          <div className="company-grid">
            <div>
              <h3>История</h3>
              <ul className="history-list">
                {company.history?.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Реквизиты и контакты</h3>
              <dl className="detail-list">
                <div><dt>Юр. лицо</dt><dd>{company.requisites?.legalName}</dd></div>
                <div><dt>УНП</dt><dd>{company.requisites?.unp}</dd></div>
                <div><dt>Адрес</dt><dd>{company.requisites?.address}</dd></div>
                <div><dt>Телефон</dt><dd>{company.requisites?.phone}</dd></div>
                <div><dt>Email</dt><dd>{company.requisites?.email}</dd></div>
                <div><dt>Часы работы</dt><dd>{company.requisites?.workingHours}</dd></div>
              </dl>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default NewsPage;
