import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

// Декларативная функция: регистрация по логину/паролю с клиентской валидацией.
export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    username: '',
    email: '',
    fullName: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = (data) => {
    const validation = {};
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(data.username.trim())) {
      validation.username = '3–30 символов: латинские буквы, цифры, _';
    }
    if (!/^\S+@\S+\.\S+$/.test(data.email.trim())) {
      validation.email = 'Введите корректный email';
    }
    if (data.fullName.trim().length > 100) {
      validation.fullName = 'ФИО должно быть не длиннее 100 символов';
    }
    if (data.password.length < 8 || data.password.length > 72) {
      validation.password = 'Пароль должен быть от 8 до 72 символов';
    } else if (!/^(?=.*[A-Za-z])(?=.*\d)/.test(data.password)) {
      validation.password = 'Пароль должен содержать букву и цифру';
    }
    if (data.password !== data.confirmPassword) {
      validation.confirmPassword = 'Пароли не совпадают';
    }
    return validation;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    const validation = validate(values);
    setErrors((prev) => ({ ...prev, [name]: validation[name] }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    const validation = validate(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    setSubmitting(true);
    try {
      const user = await register({
        username: values.username.trim(),
        email: values.email.trim(),
        fullName: values.fullName.trim(),
        password: values.password,
      });
      showToast(`Аккаунт ${user.username} создан`, 'success');
      navigate('/', { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.errors?.length) {
        const mapped = {};
        error.errors.forEach((item) => {
          mapped[item.field] = item.message;
        });
        setErrors(mapped);
      }
      setServerError(error.message || 'Не удалось зарегистрироваться');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page auth-page">
      <section className="auth-card">
        <header>
          <span className="eyebrow">Регистрация</span>
          <h1>Создать аккаунт</h1>
          <p className="muted">
            После регистрации вам будут доступны CRUD каталога, заказы и AI API.
          </p>
        </header>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <label className="form-field">
              <span>Имя пользователя *</span>
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={values.username}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="ivan_pharm"
                maxLength={30}
              />
              {errors.username && <small className="field-error">{errors.username}</small>}
            </label>
            <label className="form-field">
              <span>Email *</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="user@example.com"
                maxLength={120}
              />
              {errors.email && <small className="field-error">{errors.email}</small>}
            </label>
            <label className="form-field form-field--wide">
              <span>ФИО</span>
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                value={values.fullName}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="Иванов Иван"
                maxLength={100}
              />
              {errors.fullName && <small className="field-error">{errors.fullName}</small>}
            </label>
            <label className="form-field">
              <span>Пароль *</span>
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                value={values.password}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="минимум 8 символов, буква и цифра"
                maxLength={72}
              />
              {errors.password && <small className="field-error">{errors.password}</small>}
            </label>
            <label className="form-field">
              <span>Повторите пароль *</span>
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                value={values.confirmPassword}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="повторите пароль"
                maxLength={72}
              />
              {errors.confirmPassword && <small className="field-error">{errors.confirmPassword}</small>}
            </label>
          </div>
          {serverError && <div className="form-alert form-alert--error">{serverError}</div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Создание...' : 'Зарегистрироваться'}
          </button>
        </form>

        <div className="oauth-divider"><span>или через OAuth</span></div>
        <div className="oauth-buttons">
          <a className="btn btn-oauth" href="/api/auth/google">Зарегистрироваться через Google</a>
          <a className="btn btn-oauth" href="/api/auth/github">Зарегистрироваться через GitHub</a>
        </div>

        <p className="auth-footer">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </section>
    </div>
  );
}

export default RegisterPage;
