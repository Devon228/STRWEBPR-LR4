import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Badge from '../components/Badge.jsx';

const DEMO_ACCOUNTS = [
  { label: 'Администратор', login: 'admin@pharmacy.by', password: 'admin1234', role: 'admin' },
  { label: 'Пользователь', login: 'user@pharmacy.by', password: 'user1234', role: 'user' },
  { label: 'Покупатель из ЛР3', login: 'cust_sidorenko', password: 'demo1234', role: 'user' },
];

// Декларативная функция: вход по логину/паролю и через OAuth (Google, GitHub).
export function LoginPage() {
  const { login, user, providers } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirect = searchParams.get('redirect') || '/';

  const oauthNotice = useMemo(() => {
    const oauth = searchParams.get('oauth');
    const provider = searchParams.get('provider');
    const reason = searchParams.get('reason');
    const providerLabel = provider === 'github' ? 'GitHub' : 'Google';
    if (oauth === 'not_configured') {
      return {
        type: 'warning',
        text: `Вход через ${providerLabel} не настроен. Укажите GOOGLE_CLIENT_ID/SECRET или GITHUB_CLIENT_ID/SECRET в server/.env и перезапустите сервер.`,
      };
    }
    if (oauth === 'error') {
      return {
        type: 'error',
        text: `Не удалось войти через ${providerLabel}${reason ? ` (${reason})` : ''}. Попробуйте ещё раз или войдите по паролю.`,
      };
    }
    return null;
  }, [searchParams]);

  const validate = () => {
    const validation = {};
    if (!loginValue.trim()) validation.login = 'Введите email или имя пользователя';
    if (!password) validation.password = 'Введите пароль';
    return validation;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    setSubmitting(true);
    try {
      const loggedUser = await login(loginValue.trim(), password);
      showToast(`Добро пожаловать, ${loggedUser.fullName || loggedUser.username}!`, 'success');
      navigate(redirect, { replace: true });
    } catch (error) {
      setServerError(error.message || 'Не удалось войти');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoLogin, demoPassword) => {
    setLoginValue(demoLogin);
    setPassword(demoPassword);
    setErrors({});
    setServerError('');
  };

  return (
    <div className="page auth-page">
      <section className="auth-card">
        <header>
          <span className="eyebrow">Аутентификация</span>
          <h1>Вход в аккаунт</h1>
          <p className="muted">
            Локальный вход по логину/паролю (JWT в httpOnly cookie) или через OAuth-провайдеры.
          </p>
        </header>

        {user && (
          <div className="form-alert form-alert--success">
            Вы уже вошли как <strong>{user.username}</strong>. <Link to="/">На главную</Link>
          </div>
        )}

        {oauthNotice && (
          <div className={`form-alert form-alert--${oauthNotice.type}`}>{oauthNotice.text}</div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label className="form-field">
            <span>Email или имя пользователя</span>
            <input
              type="text"
              name="login"
              autoComplete="username"
              value={loginValue}
              onChange={(event) => setLoginValue(event.target.value)}
              placeholder="admin@pharmacy.by"
            />
            {errors.login && <small className="field-error">{errors.login}</small>}
          </label>
          <label className="form-field">
            <span>Пароль</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
            {errors.password && <small className="field-error">{errors.password}</small>}
          </label>
          {serverError && <div className="form-alert form-alert--error">{serverError}</div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Вход...' : 'Войти'}
          </button>
        </form>

        <div className="oauth-divider"><span>или через OAuth</span></div>

        <div className="oauth-buttons">
          <a className="btn btn-oauth" href="/api/auth/google">
            Войти через Google
            <Badge color={providers.google ? 'green' : 'amber'}>
              {providers.google ? 'настроен' : 'не настроен'}
            </Badge>
          </a>
          <a className="btn btn-oauth" href="/api/auth/github">
            Войти через GitHub
            <Badge color={providers.github ? 'green' : 'amber'}>
              {providers.github ? 'настроен' : 'не настроен'}
            </Badge>
          </a>
        </div>
        <p className="muted small">
          Redirect URI для Google: <code>http://localhost:5050/api/auth/google/callback</code>.
          Для GitHub: <code>http://localhost:5050/api/auth/github/callback</code>.
        </p>

        <div className="demo-accounts">
          <h2>Демо-аккаунты</h2>
          <p className="muted small">Нажмите, чтобы подставить логин и пароль (данные из сида MongoDB).</p>
          <div className="demo-accounts__list">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.login}
                type="button"
                className="demo-account"
                onClick={() => fillDemo(account.login, account.password)}
              >
                <strong>{account.label}</strong>
                <span>{account.login} / {account.password}</span>
                <Badge color={account.role === 'admin' ? 'purple' : 'blue'}>
                  {account.role === 'admin' ? 'admin' : 'user'}
                </Badge>
              </button>
            ))}
          </div>
        </div>

        <p className="auth-footer">
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
      </section>
    </div>
  );
}

export default LoginPage;
