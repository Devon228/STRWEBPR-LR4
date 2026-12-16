import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { medicationsApi, newsApi } from '../api/pharmacyApi.js';
import { CATEGORIES } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import MedicationCard from '../components/MedicationCard.jsx';
import DualDate from '../components/DualDate.jsx';

// Декларативный функциональный компонент главной страницы.
export function HomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [featured, setFeatured] = useState([]);
  const [news, setNews] = useState([]);
  const [stats, setStats] = useState({ medications: 0, news: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (searchParams.get('oauth') === 'success') {
      const provider = searchParams.get('provider') === 'github' ? 'GitHub' : 'Google';
      showToast(`Вход через ${provider} выполнен`, 'success');
      navigate('/', { replace: true });
    }
  }, [searchParams, showToast, navigate]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [medsData, newsData] = await Promise.all([
          medicationsApi.list({ limit: 4, sort: 'name', order: 'asc' }),
          newsApi.list({ limit: 2 }),
        ]);
        if (cancelled) return;
        setFeatured(medsData.items || []);
        setNews(newsData.items || []);
        setStats({ medications: medsData.total || 0, news: newsData.total || 0 });
      } catch (loadError) {
        if (!cancelled) setError(loadError.message || 'Не удалось загрузить данные');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOrderClick = (medication) => {
    navigate(`/catalog/${medication._id}`);
  };

  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero__content">
          <span className="eyebrow">Аптека «Здоровье+» · вариант 14</span>
          <h1>Лекарства, рецепты и забота о здоровье — онлайн</h1>
          <p className="hero__lead">
            {user
              ? `${user.fullName || user.username}, добро пожаловать! Вам доступны заказы, управление каталогом и ИИ-помощник.`
              : 'Просматривайте каталог, ищите и сортируйте препараты. Войдите, чтобы оформлять заказы, управлять каталогом и пользоваться ИИ-помощником.'}
          </p>
          <div className="hero__actions">
            <Link className="btn btn-primary" to="/catalog">
              Открыть каталог
            </Link>
            <Link className="btn btn-accent" to="/ai">
              ИИ-помощник
            </Link>
            {!user && (
              <Link className="btn btn-ghost" to="/login">
                Войти / демо-аккаунты
              </Link>
            )}
          </div>
        </div>
        <div className="hero__stats">
          <div className="stat-card">
            <strong>{stats.medications || 12}</strong>
            <span>препаратов в каталоге</span>
          </div>
          <div className="stat-card">
            <strong>{CATEGORIES.length}</strong>
            <span>категорий лекарств</span>
          </div>
          <div className="stat-card">
            <strong>{stats.news || 6}</strong>
            <span>новостей и статей</span>
          </div>
        </div>
      </section>

      <section className="home-section">
        <header className="section-head">
          <div>
            <h2>Возможности сайта</h2>
            <p className="muted">Страницы перенесены из Django-проекта ЛР3 и переписаны на React.</p>
          </div>
        </header>
        <div className="feature-grid">
          <Link to="/catalog" className="feature-card">
            <h3>Каталог лекарств</h3>
            <p>Поиск, фильтрация по категориям, сортировка, карточка препарата и CRUD для авторизованных.</p>
          </Link>
          <Link to="/ai" className="feature-card">
            <h3>ИИ-помощник</h3>
            <p>Анализ рецепта, проверка взаимодействий препаратов и чат-консультант через AI API.</p>
          </Link>
          <Link to="/inventory" className="feature-card">
            <h3>Запасы и заказы</h3>
            <p>Классовый компонент DrugInventory, цепочка заказа рецептурных препаратов и отслеживание доставки.</p>
          </Link>
          <Link to="/news" className="feature-card">
            <h3>Новости и о компании</h3>
            <p>Статьи аптеки, история компании и реквизиты с датами в часовом поясе пользователя и UTC.</p>
          </Link>
        </div>
      </section>

      <section className="home-section">
        <header className="section-head">
          <div>
            <h2>Популярные препараты</h2>
            <p className="muted">Демонстрационные данные из каталога аптеки «Здоровье+».</p>
          </div>
          <Link className="btn btn-secondary btn-sm" to="/catalog">
            Весь каталог
          </Link>
        </header>
        {loading && <p className="loading">Загрузка каталога...</p>}
        {error && <div className="form-alert form-alert--error">{error}</div>}
        <div className="medication-grid">
          {featured.map((medication) => (
            <MedicationCard
              key={medication._id}
              medication={medication}
              onOrder={handleOrderClick}
              compact
            />
          ))}
        </div>
      </section>

      <section className="home-section">
        <header className="section-head">
          <div>
            <h2>Последние новости</h2>
            <p className="muted">Даты публикации показаны в вашем часовом поясе и в UTC.</p>
          </div>
          <Link className="btn btn-secondary btn-sm" to="/news">
            Все новости
          </Link>
        </header>
        <div className="news-preview-grid">
          {news.map((article) => (
            <article key={article._id} className="news-card news-card--preview">
              <h3>{article.title}</h3>
              <p>{article.summary}</p>
              <DualDate date={article.publishedAt} label="Опубликовано" />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default HomePage;
