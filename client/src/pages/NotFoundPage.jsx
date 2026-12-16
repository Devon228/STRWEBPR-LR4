import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="page">
      <div className="empty-state">
        <h1>404 — страница не найдена</h1>
        <p className="muted">Проверьте адрес или вернитесь на главную страницу.</p>
        <Link className="btn btn-primary" to="/">
          На главную
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
