import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ROLE_LABELS } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import TimezonePanel from './TimezonePanel.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Главная', end: true },
  { to: '/catalog', label: 'Каталог' },
  { to: '/ai', label: 'ИИ-помощник' },
  { to: '/inventory', label: 'Запасы и заказы' },
  { to: '/news', label: 'Новости' },
];

export function Layout() {
  const { user, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    showToast('Вы вышли из аккаунта', 'info');
    navigate('/');
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link to="/" className="brand" aria-label="Аптека Здоровье+ — на главную">
          <span className="brand__logo" aria-hidden="true">
            <svg width="38" height="38" viewBox="0 0 32 32">
              <rect x="1" y="1" width="30" height="30" rx="7" fill="currentColor" />
              <rect x="13" y="6" width="6" height="20" rx="1.5" fill="#fff" />
              <rect x="6" y="13" width="20" height="6" rx="1.5" fill="#fff" />
            </svg>
          </span>
          <span className="brand__text">
            <strong>Аптека «Здоровье+»</strong>
            <small>онлайн-каталог · ИИ-помощник · доставка</small>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Основная навигация">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`.trim()}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm theme-toggle"
            onClick={toggleTheme}
            aria-label="Переключить цветовую тему"
            title="Переключить тему"
          >
            {theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          </button>
          {!loading && user ? (
            <div className="user-chip">
              <span className="user-chip__name" title={user.email}>
                {user.username}
              </span>
              <span className={`role-tag role-tag--${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Выйти
              </button>
            </div>
          ) : (
            !loading && (
              <div className="auth-links">
                <Link className="btn btn-ghost btn-sm" to="/login">
                  Войти
                </Link>
                <Link className="btn btn-primary btn-sm" to="/register">
                  Регистрация
                </Link>
              </div>
            )
          )}
        </div>
      </header>

      <div className="app-layout">
        <aside className="app-sidebar" aria-label="Боковая панель с временем и навигацией">
          <TimezonePanel />

          <section className="sidebar-user" aria-label="Текущий пользователь">
            <h3>Пользователь</h3>
            {user ? (
              <>
                <p className="sidebar-user__name">{user.fullName || user.username}</p>
                <p className="sidebar-user__meta">{user.email}</p>
                <p className="sidebar-user__meta">
                  Роль: <span className={`role-tag role-tag--${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span>
                </p>
                <p className="sidebar-user__meta">Вход: {user.provider}</p>
              </>
            ) : (
              <>
                <p className="sidebar-user__name">Гость</p>
                <p className="sidebar-user__meta">Доступны просмотр, поиск и сортировка.</p>
                <Link className="btn btn-primary btn-sm btn-block" to="/login">
                  Войти в аккаунт
                </Link>
              </>
            )}
          </section>

          <nav className="sidebar-nav" aria-label="Навигация в боковой панели">
            <h3>Разделы сайта</h3>
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`.trim()}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="sidebar-note">
            <strong>Ограничения для гостя</strong>
            <p>
              Неавторизованный пользователь может только просматривать, искать и сортировать данные.
              Изменение каталога, заказы и AI API доступны после входа; запросы гостя ограничены по
              количеству (HTTP 429 при превышении лимита).
            </p>
          </div>
        </aside>

        <main className="app-main">
          <Outlet />
        </main>
      </div>

      <footer className="site-footer">
        <p>
          Учебный проект ЛР4 · Вариант 14 «Аптека» · React + Express + MongoDB · без Bootstrap
        </p>
        <p className="muted small">
          AI API: OVHcloud AI Endpoints, Kilo Gateway, Pollinations; опционально Hugging Face, Azure, Google Healthcare.
        </p>
      </footer>
    </div>
  );
}

export default Layout;
